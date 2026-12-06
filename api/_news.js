// wyattworldwide.com/free "get new guides first": the one email ask on the page. Double opt-in.
// Served by api/waitlist.js at /api/waitlist?list=news (not a function of its own: the old Vercel project builds 12 at most).
//   POST { email }             -> one confirm email to that address. No address is stored yet: the signed link carries it.
//                                 (Only a count per network per day is kept, with no address, to stop one sender mailing many.)
//   GET  ?c=<signed link>      -> a page with one button (mail scanners follow GETs, so a GET alone never confirms)
//   POST ?c=<signed link>      -> confirmed: a mark on the Stripe customer (where opt-outs already live: api/_marketing.js)
//                                 and a row in the notices feed for ops' digest (api/_notices.js)
// SENDING a newsletter is not built. A future sender must read news=on, honor unsub (compare unsub_at with news_at)
// and go through sendMarketing (unsubscribe link + postal address).
// A QA address (+qa, opstest) on the live site gets the email and the pages, and writes nothing.
const crypto = require('crypto');
const G = require('./_guides');
const E = require('./_email');
const N = require('./_notices');
const Q = require('./_queue');

const DAYS = 14;                       // how long the confirm link works
const PER_NET = 20;                    // confirm emails one network may ask for in a day (a phone carrier can put many people behind one address)
const R = require('./_room');
const CSP = R.CSP;                   // no script, nothing from outside (api/_room.js)
const KIND = 'news';                   // the link's kind: never a guide id or a district, so it opens nothing (api/_library.js)
const srcOf = v => G.clean(v, 60).replace(/[^\w.\-]/g, '');
const apiBase = req => G.originOf(req).replace(/\/ww$/, '');   // a preview keeps its own host; /api is never under /ww
const pageBase = req => G.originOf(req);
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const confirmEmail = url => E.renderEmail({
  preheader: 'One tap to confirm your email.',
  kicker: 'new guides',
  heading: 'Confirm your email',
  intro: ["Hey, it's Wyatt. Tap the button and I'll tell you first when a new guide is out."],
  buttons: [{ label: 'Confirm my email', url, primary: true }],
  notes: ["If you didn't ask for this, ignore this email and nothing happens."],
  signoff: ['Wyatt', G.SIGNOFF],
});

// a page of the guides room (ww/read.css): the words are ours, the frame is api/_room.js
const page = (b, title, body) => R.room({ b, title, sign: 'guides', room: 'guides', back: '/free', here: 'guides', body: `<article>${body}</article>` });

// what a confirm link proves: { email, src } or null
function read(token) {
  const v = G.verify(G.clean(token, 700));
  if (!v || typeof v.d !== 'string' || !(v.x > Date.now()) || !G.EMAIL_RE.test(String(v.e || ''))) return null;
  const m = /^news(?::([\w.\-]{0,60}))?$/.exec(v.d);
  return m ? { email: String(v.e).toLowerCase(), src: m[1] || '' } : null;
}
// The block an IPv6 address sits in: its first four groups, read from the address written out in full. "::" stands for
// a run of zero groups, so 2001:db8::5:1 and 2001:db8:0:0:9:9:9:9 are one block (2001:db8:0:0); cutting the short form
// at its first four pieces would call them two, and one sender could pass the cap by picking addresses. An IPv4 address
// carried inside IPv6 (::ffff:203.0.113.7) is that IPv4 address. Anything that does not read as IPv6 is returned whole.
function block6(ip) {
  const a = String(ip || '').trim().toLowerCase().replace(/%.*$/, '');                 // no zone (fe80::1%eth0)
  const v4 = /^(?:::ffff:|0{0,4}(?::0{1,4}){4}:ffff:)(\d{1,3}(?:\.\d{1,3}){3})$/.exec(a);
  if (v4) return v4[1];
  const halves = a.split('::');
  if (halves.length > 2) return a;
  const part = h => (h ? h.split(':') : []);
  const head = part(halves[0]), tail = halves.length === 2 ? part(halves[1]) : [];
  const groups = halves.length === 2 ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  if (groups.length !== 8 || !groups.every(g => /^[0-9a-f]{1,4}$/.test(g))) return a;
  return groups.slice(0, 4).map(g => g.replace(/^0+(?=.)/, '')).join(':');
}
const linkFor = (req, email, src) => `${apiBase(req)}/api/waitlist?list=news&c=${G.sign(src ? `${KIND}:${src}` : KIND, email, DAYS)}`;

// the confirmed mark. -> 'new' | 'already' | 'test'
async function record({ email, src }, req) {
  const live = !/^(sk|rk)_test_/.test(String(process.env.STRIPE_SECRET_KEY || ''));
  if (live && N.isTest('', [`Email: ${email}`])) return 'test';
  const found = (await G.stripe('GET', 'customers', { email, limit: 10 })).data;
  if (found.some(c => c.metadata?.news === 'on')) return 'already';
  const meta = { brand: G.BRAND, news: 'on', news_at: new Date().toISOString(), news_src: src || 'direct' };
  if (found[0]) await G.stripe('POST', `customers/${found[0].id}`, { metadata: meta });
  else await G.stripe('POST', 'customers', { email, description: 'New guides list (wyattworldwide.com/free)', metadata: meta });
  await G.notify(`New guides list: ${email}${src ? ` · ${src}` : ''}`, ['Wants: to hear about new guides (confirmed by email)', `Email: ${email}`,
    `Came from: ${src || '(direct)'}`, `Confirmed: ${meta.news_at}`, `Country: ${G.clean(req.headers['x-vercel-ip-country'], 4) || 'unknown'}`],
    `news-${crypto.createHash('sha256').update(email).digest('hex').slice(0, 24)}`, { kind: 'claim' }); // a row, no email to Wyatt: Stripe holds the mark too
  return 'new';
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Referrer-Policy', 'same-origin');
  const html = (status, title, body) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Content-Security-Policy', CSP); return res.status(status).send(page(pageBase(req), title, body)); };
  const back = R.door('guides', `${pageBase(req)}/free`);

  // ---- the confirm link
  if (req.query?.c !== undefined) {
    const who = read(req.query.c);
    if (!who) return html(400, 'Link not valid', `<h1>That link is not valid or has expired.</h1><p>Type your email on the guides page again and I'll send a fresh one.</p>${back}`);
    if (req.method === 'GET' || req.method === 'HEAD') {
      return html(200, 'Confirm your email', `<h1>Confirm your email?</h1><p>You will hear first when a new guide is out. You can leave any time.</p>
<form method="post" action="/api/waitlist?list=news&amp;c=${encodeURIComponent(G.clean(req.query.c, 700))}">${R.door('Confirm my email')}</form>`);
    }
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ ok: false, error: 'method' }); }
    try { await record(who, req); }
    catch (e) {
      console.error('news confirm failed', e.message); // loud: the person said yes and we could not write it down
      await G.notify('NEW GUIDES LIST: CONFIRM FAILED', [`Could not record a confirmed sign-up: ${e.message}`, `Email: ${who.email}`, 'Add them by hand (Stripe customer metadata news=on).'], undefined, { kind: 'failure' });
      return html(502, 'Try again', `<h1>Something went wrong.</h1><p>Please tap the link in your email again in a minute, or email wyatt@teroir.com.</p>${back}`);
    }
    return html(200, 'You are on the list', `<h1>You're on the list.</h1><p>I'll tell you first when a new guide is out.</p>${back}`);
  }

  // ---- the sign-up box
  const b = typeof req.body === 'object' && req.body ? req.body : {};
  const wantsJson = String(req.headers['content-type'] || '').includes('application/json');
  const reply = (status, body) => {
    if (wantsJson) return res.status(status).json(body);
    if (body.ok) { res.setHeader('Location', `${pageBase(req)}/free?news=sent#news`); return res.status(303).end(); }
    return res.status(status).send(body.error === 'email' ? 'Please go back and check your email address.' : body.error === 'busy' ? 'Too many tries from this network today. Please try again tomorrow.' : 'Something went wrong. Please go back and try again, or email wyatt@teroir.com.');
  };
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false, error: 'method' }); }
  // bots: a filled trap field (no person sees it) gets a quiet yes and nothing is sent
  if (G.clean(b.website, 200)) return reply(200, { ok: true });
  // a submit within 2.5 s of the page loading is said out loud, never dropped in silence: a person taps again and it
  // goes. t is the visitor's own clock, so a clock that runs ahead (a time in the future) is not held against them.
  const gap = Date.now() - Number(b.t);
  if (Number(b.t) > 0 && gap >= 0 && gap < 2500) return reply(429, { ok: false, error: 'fast' });
  const email = G.clean(b.email, 200).toLowerCase();
  if (!G.EMAIL_RE.test(email)) return reply(400, { ok: false, error: 'email' });
  // one network may ask for a few confirm emails a day (so the box cannot be used to mail many addresses). The count
  // holds no address. If the store is down the email still goes: the per-address rule below still holds.
  // An IPv6 sender holds a whole block of addresses, so it is counted by the block (its first four groups, see block6).
  const ip = String(req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '').split(',')[0].trim();
  const net = Q.netOf(ip.includes(':') ? { headers: { 'x-forwarded-for': block6(ip) } } : req), day = new Date().toISOString().slice(0, 10);
  if (net) {
    try { const k = `${Q.PV}nw:n:${net}:${day}`, [n] = await Q.pipe([['INCR', k], ['EXPIRE', k, 2 * 86400]]); if (Number(n) > PER_NET) return reply(429, { ok: false, error: 'busy' }); }
    catch (e) { console.error('news count failed', e.code || e.message); }
  }
  try {
    // one confirm email per person per day, however often the box is sent (the key repeats, so the mail service drops
    // repeats). The key is made from the address without its +tag, so a+1@ and a+2@ are one person.
    const idem = `news-confirm-${crypto.createHash('sha256').update(Q.norm(email) || email).digest('hex').slice(0, 24)}-${day}`;
    await G.send({ from: G.FROM, to: [email], reply_to: 'wyatt@teroir.com', subject: 'Confirm your email for new guides', ...confirmEmail(linkFor(req, email, srcOf(b.src))) }, idem)
      .catch(e => { if (!/resend 409/.test(e.message)) throw e; }); // 409: today's confirm email already went
  } catch (e) {
    console.error('news sign-up failed', e.message);
    return reply(502, { ok: false, error: 'send' });
  }
  return reply(200, { ok: true }); // the same answer whether or not the address is already on the list
};
Object.assign(module.exports, { read, linkFor, confirmEmail, record, DAYS, PER_NET, block6 });
