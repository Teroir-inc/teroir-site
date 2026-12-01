// Inbound leads from the pilot pages (orchestrator-approved 11-30). Rides on api/waitlist.js (?list=...) so it adds no function.
//   POST ?list=site     /websites "tell us about your business": business, trade, state, email, current site (optional), note.
//   POST ?list=aicheck  /ai-check: runs the free check on the site they typed (api/_aicheck.js), shows it, and emails them a copy.
//                       optin=1 means "Wyatt can email me about fixing these"; only opted-in checks reach Wyatt's inbox.
//   GET  ?list=leads&since=<ISO>  lead-dev / ops desk sync (Bearer BOOKING_READ_SECRET): leads at or after then, oldest first.
// Emails to the visitor's (unverified) address never repeat free text they typed; only the checked site's hostname.
// Every lead is stored (Upstash, ld:*, pv: prefix on previews) and kept KEEP_DAYS. No IP is stored, only a short network hash
// used for the rate limits. Nothing personal is logged.
const crypto = require('crypto');
const Q = require('./_queue');
const A = require('./_aicheck');

const L = `${Q.PV}ld`;
const KEEP_DAYS = 400;
const MAX_LIST = 200;
const NOTIFY_TO = ['wyatt@teroir.com'];
const FROM = 'Teroir <hello@teroir.com>';
const EMAIL_RE = /^[^\s@<>"]{1,100}@[^\s@<>"]{1,100}\.[^\s@<>"]{2,24}$/;
const STATES = new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR'.split(' '));
// per hour from one network, per day per email, per day per checked site
const LIMITS = { net: [6, 3600], email: [4, 86400], site: [8, 86400] };
// Emails never state a price or link a payment page (DECISIONS 11-30): they link the page where the price lives.

const clean = (v, n) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').replace(/[<>]/g, '').trim().slice(0, n);
const sha = v => crypto.createHash('sha256').update(String(v)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

async function send(payload) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!r.ok) throw new Error(`resend ${r.status}`);
  return r.json();
}

// true when any limit is over. Fails open only if the store is down (the honeypot and timer still apply).
async function overLimit(keys) {
  const cmds = [];
  for (const [kind, id] of keys) { if (!id) continue; const k = `${L}:rl:${kind}:${id}`; cmds.push(['INCR', k], ['EXPIRE', k, LIMITS[kind][1], 'NX']); }
  if (!cmds.length) return false;
  try {
    const out = await Q.pipe(cmds);
    return keys.filter(([, id]) => id).some(([kind], i) => Number(out[i * 2]) > LIMITS[kind][0]);
  } catch { return false; }
}

async function store(rec) {
  const id = crypto.randomBytes(9).toString('base64url');
  const t = Date.now();
  const flat = Object.entries({ id, ...rec, created_at: new Date(t).toISOString() }).flatMap(([k, v]) => [k, String(v ?? '')]);
  await Q.pipe([['HSET', `${L}:l:${id}`, ...flat], ['EXPIRE', `${L}:l:${id}`, KEEP_DAYS * 86400], ['ZADD', `${L}:t`, t, id],
    ['ZREMRANGEBYSCORE', `${L}:t`, '-inf', t - KEEP_DAYS * 86400000]]);
  return id;
}

async function list(req, res) {
  const auth = String(req.headers.authorization || '');
  const secret = process.env.BOOKING_READ_SECRET;
  if (!secret || !auth.startsWith('Bearer ') || !same(auth.slice(7), secret)) return res.status(401).json({ ok: false, error: 'auth' });
  const since = Date.parse(String((req.query || {}).since || '1970-01-01'));
  if (!Number.isFinite(since)) return res.status(400).json({ ok: false, error: 'since' });
  const ids = await Q.pipe([['ZRANGEBYSCORE', `${L}:t`, since, '+inf', 'LIMIT', 0, MAX_LIST + 1]]).then(x => x[0] || []);
  const rows = ids.length ? await Q.pipe(ids.slice(0, MAX_LIST).map(id => ['HGETALL', `${L}:l:${id}`])) : [];
  const leads = rows.map(r => { const o = {}; for (let i = 0; r && i < r.length; i += 2) o[r[i]] = r[i + 1]; return o; }).filter(o => o.id);
  return res.status(200).json({ ok: true, leads, more: ids.length > MAX_LIST });
}

module.exports = async (req, res) => {
  const kind = clean((req.query || {}).list, 20);
  if (kind === 'leads') {
    if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ ok: false, error: 'method' }); }
    try { return await list(req, res); } catch (e) { console.error('leads list failed', e.code || 'error'); return res.status(503).json({ ok: false, error: 'store' }); }
  }
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false, error: 'method' }); }
  const b = typeof req.body === 'object' && req.body ? req.body : {};
  const wantsJson = String(req.headers['content-type'] || '').includes('application/json');
  const page = kind === 'aicheck' ? '/ai-check' : '/websites';
  const reply = (status, body) => {
    if (wantsJson) return res.status(status).json(body);
    if (body.ok) { res.setHeader('Location', `${page}?sent=1#form`); return res.status(303).end(); }
    return res.status(status).send('Something went wrong. Please email wyatt@teroir.com.');
  };

  // bots: a filled honeypot, or a submit faster than a person can type, gets a quiet success and nothing happens
  const t = Number(b.t);
  if (clean(b.website, 200) || (t && Date.now() - t < 2500)) return reply(200, { ok: true, items: [], passed: 0, total: 0 });

  const email = clean(b.email, 200).toLowerCase();
  if (!EMAIL_RE.test(email) || Q.isDisposable(email)) return reply(400, { ok: false, error: 'email' });
  const src = clean(b.src, 60).replace(/[^\w.\-]/g, '');
  const business = clean(b.business, 120);
  if (!process.env.RESEND_API_KEY) { console.error('leads: RESEND_API_KEY missing'); return reply(500, { ok: false, error: 'config' }); }
  const country = clean(req.headers['x-vercel-ip-country'], 4) || 'unknown';

  if (kind === 'site') {
    const trade = clean(b.trade, 120);
    const state = clean(b.state, 4).toUpperCase();
    const current = clean(b.current, 200);
    const note = clean(b.note, 500);
    if (!business || !trade) return reply(400, { ok: false, error: 'fields' });
    if (await overLimit([['net', Q.netOf(req)], ['email', email]])) return reply(429, { ok: false, error: 'limit' });
    let id;
    try { id = await store({ kind: 'site', email, business, trade, state: STATES.has(state) ? state : '', current, note, src, country }); }
    catch (e) { console.error('leads store failed', e.code || 'error'); }
    try {
      await send({ from: FROM, to: NOTIFY_TO, reply_to: email, subject: `Website lead: ${business} · ${trade}${src ? ` · ${src}` : ''}`,
        text: [`Business: ${business}`, `What they do: ${trade}`, `State: ${STATES.has(state) ? state : '(not given)'}`, `Email: ${email}`,
          `Current site: ${current || '(none)'}`, `Note: ${note || '(none)'}`, `Came from: ${src || '(direct)'}`, `Lead id: ${id || '(not stored)'}`,
          `Country: ${country}`, '', 'Reply to this email to answer them directly.'].join('\n') });
    } catch (e) {
      console.error('leads notify failed', e.message);
      if (!id) return reply(502, { ok: false, error: 'send' });
    }
    try {
      await send({ from: FROM, to: [email], reply_to: 'wyatt@teroir.com', subject: 'Your website with Teroir',
        text: ['Thanks for telling us about your business.', '', 'Wyatt will email you to set up a short call. He’ll ask what you need and answer your questions.',
          '', 'You see your site and say yes before anything goes live.', '', 'Wyatt Horton', 'Founder, Teroir', 'https://teroir.com'].join('\n') });
    } catch (e) { console.error('leads confirmation failed', e.message); }
    return reply(200, { ok: true });
  }

  if (kind === 'aicheck') {
    const target = A.normalize(b.url);
    if (!target) return reply(400, { ok: false, error: 'url' });
    const optin = ['1', 'on', 'true', 'yes'].includes(clean(b.optin, 5).toLowerCase());
    if (await overLimit([['net', Q.netOf(req)], ['email', email], ['site', target.hostname]])) return reply(429, { ok: false, error: 'limit' });
    const r = await A.check(target.href);
    if (!r.ok) return reply(r.error === 'url' ? 400 : 422, r);
    let id;
    try { id = await store({ kind: 'aicheck', email, business, url: r.site, optin: optin ? 'yes' : 'no', score: `${r.passed}/${r.total}`, src, country }); }
    catch (e) { console.error('leads store failed', e.code || 'error'); }
    const lines = r.items.map(i => `${i.ok ? '[ok]  ' : '[fix] '}${i.line}`);
    try {
      await send({ from: FROM, to: [email], reply_to: 'wyatt@teroir.com', subject: `Your free AI check: ${r.passed} of ${r.total} look good`,
        text: [`Here is your free check for ${r.site}.`, '', ...lines, '',
          'This free check reads your home page only. The full check goes further: Wyatt checks your site\'s main pages and what AI assistants say when someone asks about a business like yours, then sends you a written list of fixes.',
          'See the full check: https://teroir.com/ai-check#full', '', 'Questions? Just reply to this email.', '', 'Wyatt Horton', 'Founder, Teroir'].join('\n') });
    } catch (e) { console.error('aicheck report email failed', e.message); r.emailed = false; }
    if (optin) {
      try {
        await send({ from: FROM, to: NOTIFY_TO, reply_to: email, subject: `AI check lead: ${business || r.site} · ${r.passed}/${r.total}${src ? ` · ${src}` : ''}`,
          text: [`Site: ${r.site}`, `Business: ${business || '(not given)'}`, `Email: ${email}`, 'They said you can email them about fixes.', '', ...lines, '',
            `Came from: ${src || '(direct)'}`, `Lead id: ${id || '(not stored)'}`, `Country: ${country}`].join('\n') });
      } catch (e) { console.error('aicheck notify failed', e.message); }
    }
    return reply(200, { ok: true, site: r.site, items: r.items, passed: r.passed, total: r.total, emailed: r.emailed !== false });
  }

  return reply(400, { ok: false, error: 'list' });
};
