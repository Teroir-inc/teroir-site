// wyattworldwide.com/free "get new guides first": the one email ask on the page. Double opt-in.
// Served by api/waitlist.js at /api/waitlist?list=news (not a function of its own: the old Vercel project builds 12 at most).
//   POST { email }             -> one confirm email to that address. NOTHING is stored yet: the signed link carries the address.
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

const DAYS = 14;                       // how long the confirm link works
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

const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="color-scheme" content="light"><title>${esc(title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&family=Inter:wght@400;700&display=swap">
<link rel="stylesheet" href="/ww/tokens.css"><link rel="stylesheet" href="/ww/realm.css"></head>
<body><main class="stage"><article class="card">${body}</article></main></body></html>`;

// what a confirm link proves: { email, src } or null
function read(token) {
  const v = G.verify(G.clean(token, 700));
  if (!v || typeof v.d !== 'string' || !(v.x > Date.now()) || !G.EMAIL_RE.test(String(v.e || ''))) return null;
  const m = /^news(?::([\w.\-]{0,60}))?$/.exec(v.d);
  return m ? { email: String(v.e).toLowerCase(), src: m[1] || '' } : null;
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
  const html = (status, title, body) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.status(status).send(page(title, body)); };
  const back = `<p><a href="${esc(pageBase(req))}/free">Back to the guides</a></p>`;

  // ---- the confirm link
  if (req.query?.c !== undefined) {
    const who = read(req.query.c);
    if (!who) return html(400, 'Link not valid', `<h1>That link is not valid or has expired.</h1><p>Type your email on the guides page again and I'll send a fresh one.</p>${back}`);
    if (req.method === 'GET' || req.method === 'HEAD') {
      return html(200, 'Confirm your email', `<h1>Confirm your email?</h1><p>You will hear first when a new guide is out. You can leave any time.</p>
<form method="post" action="/api/waitlist?list=news&amp;c=${encodeURIComponent(G.clean(req.query.c, 700))}"><button class="btn wide" type="submit">Confirm my email</button></form>`);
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
    return res.status(status).send('Something went wrong. Please email wyatt@teroir.com.');
  };
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false, error: 'method' }); }
  // bots: a filled honeypot, or a submit faster than a person can type, gets a quiet success and nothing is sent
  const t = Number(b.t);
  if (G.clean(b.website, 200) || (t && Date.now() - t < 2500)) return reply(200, { ok: true });
  const email = G.clean(b.email, 200).toLowerCase();
  if (!G.EMAIL_RE.test(email)) return reply(400, { ok: false, error: 'email' });
  try {
    // one confirm email per address per day, however often the box is sent (the key repeats, so the mail service drops repeats)
    const idem = `news-confirm-${crypto.createHash('sha256').update(email).digest('hex').slice(0, 24)}-${new Date().toISOString().slice(0, 10)}`;
    await G.send({ from: G.FROM, to: [email], reply_to: 'wyatt@teroir.com', subject: 'Confirm your email for new guides', ...confirmEmail(linkFor(req, email, srcOf(b.src))) }, idem)
      .catch(e => { if (!/resend 409/.test(e.message)) throw e; }); // 409: today's confirm email already went
  } catch (e) {
    console.error('news sign-up failed', e.message);
    return reply(502, { ok: false, error: 'send' });
  }
  return reply(200, { ok: true }); // the same answer whether or not the address is already on the list
};
Object.assign(module.exports, { read, linkFor, confirmEmail, record, DAYS });
