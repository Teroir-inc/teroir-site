// Shared helpers for wyattworldwide.com/free (served from this project; teroir.com/free redirects there): the guide catalog, signed download links, Stripe and Resend calls.
// Files starting with "_" in api/ are not routes on Vercel.
const crypto = require('crypto');
const D = require('./_districts');
const N = require('./_notices');
const { renderEmail } = require('./_email');

// The guide list itself lives in _catalog.js (so _districts.js can count it too).
const { GUIDES } = require('./_catalog');
const PRICE_BUNDLE = 49900;
const OFFER_PRICE = 2900, OFFER_DAYS = 1; // the free-guide email's offer: any paid guide at $29 for 24 hours from the claim
const offerFor = email => sign('offer29', email, OFFER_DAYS);
const offerOk = t => { const o = verify(t); return o && o.d === 'offer29' && o.x > Date.now() && EMAIL_RE.test(o.e) ? o : null; };
const BY_ID = Object.fromEntries(GUIDES.map(g => [g.id, g]));

// The guide shop is Wyatt's personal brand (wyattworldwide.com); Stripe stays Teroir's, tagged brand=wyattworldwide.
const BRAND = 'wyattworldwide';
// Links in emails and Stripe returns go back to the site the visitor came from.
const originOf = req => { const h = String(req.headers.host || '').toLowerCase();
  if (/^[\w-]+\.teroir-site\.pages\.dev$/.test(h)) return `https://${h}/ww`; // a Cloudflare preview: its wyattworldwide.com pages sit under /ww
  return /^(teroir\.com|www\.teroir\.com|wyattworldwide\.com|www\.wyattworldwide\.com|[\w-]+\.vercel\.app)$/.test(h) ? `https://${/wyattworldwide/.test(h) ? 'www.wyattworldwide.com' : h.replace(/^www\./, '')}` : 'https://teroir.com'; };
const FROM = 'Wyatt Horton <wyatt@teroir.com>';
const EMAIL_RE = /^[^\s@<>"]{1,100}@[^\s@<>"]{1,100}\.[^\s@<>"]{2,24}$/;
const DAY = 86400e3;

const clean = (v, n) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').replace(/[<>]/g, '').trim().slice(0, n);
const b64u = buf => Buffer.from(buf).toString('base64url');

function keys() {
  const k = process.env.GUIDE_KEY;
  if (!k || k.length < 32) throw new Error('GUIDE_KEY missing');
  const h = s => crypto.createHash('sha256').update(s + '|' + k).digest();
  return { enc: h('enc'), sig: h('sig'), lib: h('lib') }; // lib: the library cookie's own key (api/_library.js)
}

// A download link token: which guide, for which email, until when. Signed, not encrypted.
function sign(d, e, days) {
  const body = b64u(JSON.stringify({ d, e, x: Date.now() + days * DAY }));
  return body + '.' + b64u(crypto.createHmac('sha256', keys().sig).update(body).digest());
}
function verify(t) {
  const [body, mac] = String(t || '').split('.');
  if (!body || !mac) return null;
  const want = crypto.createHmac('sha256', keys().sig).update(body).digest();
  const got = Buffer.from(mac, 'base64url');
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return null;
  try { return JSON.parse(Buffer.from(body, 'base64url')); } catch { return null; }
}

// guides/<id>.pdf.enc layout: 12-byte IV, 16-byte GCM tag, then ciphertext.
// Decrypts with Web Crypto (async), which Node and Cloudflare both have. Cloudflare's runtime has no Node
// createDecipheriv: every download failed there from the 12-04 cutover until this change. Web Crypto wants the tag last.
async function decrypt(buf) {
  const subtle = globalThis.crypto.subtle;
  const key = await subtle.importKey('raw', keys().enc, 'AES-GCM', false, ['decrypt']);
  return Buffer.from(await subtle.decrypt({ name: 'AES-GCM', iv: buf.subarray(0, 12) }, key, Buffer.concat([buf.subarray(28), buf.subarray(12, 28)])));
}
function encrypt(buf) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keys().enc, iv);
  const out = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), out]);
}

// Stripe's API takes form encoding with bracketed keys: a[b][0][c]=v
function form(obj, pre = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = pre ? `${pre}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out); else out.append(key, String(v));
  }
  return out;
}
async function stripe(method, path, params) {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error('STRIPE_SECRET_KEY missing');
  const q = params ? form(params).toString() : '';
  const r = await fetch(`https://api.stripe.com/v1/${path}${method === 'GET' && q ? '?' + q : ''}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: method === 'GET' ? undefined : q,
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`stripe ${r.status}: ${j.error?.message || ''}`.slice(0, 200));
  return j;
}

async function send(payload, idem) {
  if (!process.env.RESEND_API_KEY) throw new Error('RESEND_API_KEY missing');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', ...(idem ? { 'Idempotency-Key': idem } : {}) },
    body: JSON.stringify(payload),
  });
  if (!r.ok) throw new Error(`resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
// A notice for ops' daily digest (api/_notices.js): a row in the store; an email only for a lead or a failure; nothing for a test.
// opt: { kind: 'sale'|'claim'|'reward'|'lead'|'failure' (default 'failure'), test, feed (row lines, when not the email's) }
const notify = (subject, lines, idem, opt = {}) => N.notice({ kind: opt.kind || 'failure', subject, lines, idem, test: opt.test, feed: opt.feed });

const linkFor = (id, email, days) => `https://www.wyattworldwide.com/api/guide?t=${sign(id, email, days)}`;
const SIGNOFF = 'WyattWorldwide · wyattworldwide.com';
// a district pass: a signed link that opens that district's pages on wyattworldwide.com (two years, like the guides)
const passFor = (district, email, days = 730) => `${D.WW}/d/${district}?k=${sign(`district:${district}`, email, days)}`;
// the library link: it signs this device in (api/_library_route.js, served at /api/library, checks the links it carries and sets the cookie), then opens
// guide `to`, or the guide cards on /free. `tokens`: guide links' tokens, or one pass token.
const tokenOf = url => String(url).split(/[?&][tk]=/)[1] || '';
const libraryFor = (tokens, to) => `${D.WW}/api/library?k=${tokens.join(',')}${to ? `&to=${to}` : ''}`;
const LIBRARY_BUTTON = { label: 'Open your library', note: 'Your guides on the site · no login needed' };

const dl = (links, primary) => l => ({ label: links.length > 1 ? `Download: ${l.title}` : 'Download the guide', url: l.url, note: links.length > 1 ? null : l.title, primary });
// The buyer's email (html + text). Buttons only in the HTML; each URL on its own line in the text.
const paidEmail = ({ pass, links, library }) => renderEmail({
  preheader: pass ? `Your pass to ${pass.name} and your guides are inside.` : 'Your download links are inside.',
  kicker: pass ? 'pass unlocked' : 'order complete',
  heading: pass ? `Your pass to ${pass.name}` : links.length > 1 ? 'Your guides' : 'Your guide',
  intro: [`Hey, it's Wyatt. Thanks for buying${pass ? ` a pass to ${pass.name}` : links.length > 1 ? ' the guides' : ''}.`],
  buttons: [
    ...(pass ? [{ label: `Open ${pass.name}`, url: pass.url, note: 'Your pass · no login needed', primary: true }] : []),
    ...links.slice(0, pass ? 0 : 1).map(dl(links, true)),
    ...(library ? [{ ...LIBRARY_BUTTON, url: library }] : []),
    ...links.slice(pass ? 0 : 1).map(dl(links, false)),
  ],
  notes: ['These links work for two years. Save the PDFs somewhere you will see them again.',
    'Questions, or want something like this built for your business? Reply to this email or write support@teroir.com.'],
  signoff: ['Wyatt', SIGNOFF],
});

// A paid Checkout Session (payment_intent expanded) -> its links; emails them once.
// Both the success page (api/order) and the Stripe webhook call this. The delivered flag on the payment intent
// stops repeats, and the Resend idempotency key stops a double email if both arrive at the same moment.
async function deliver(s) {
  // a cart recovered from an expired session (abandoned-checkout email): if Stripe did not carry our metadata over,
  // take it from the original session, so the buyer still gets what they picked
  if (!s.metadata?.guides && /^cs_(live|test)_\w+$/.test(String(s.recovered_from || ''))) {
    const orig = await stripe('GET', `checkout/sessions/${s.recovered_from}`);
    s = { ...s, metadata: { ...(orig.metadata || {}), ...(s.metadata || {}) } };
  }
  const email = String(s.metadata?.email || s.customer_email || s.customer_details?.email || '').toLowerCase();
  const guides = String(s.metadata?.guides || '').split(',').map(g => BY_ID[g]).filter(Boolean);
  const links = guides.map(g => ({ id: g.id, title: g.title, url: linkFor(g.id, email, 730) }));
  const dist = D.BY_DISTRICT[s.metadata?.district];
  const pass = dist ? { district: dist.id, name: dist.name, url: passFor(dist.id, email) } : null;
  // one link that signs the buyer's device into their library: the pass when there is one (it holds its guides), else the guide links
  const library = links.length || pass ? libraryFor(pass && (dist.guides === 'all' || guides.every(g => dist.guides.includes(g.id))) ? [tokenOf(pass.url)] : [...(pass ? [tokenOf(pass.url)] : []), ...links.map(l => tokenOf(l.url))],
    links.length === 1 && !pass ? links[0].id : '') : null;
  const pi = s.payment_intent;
  if ((links.length || pass) && pi && typeof pi === 'object' && !pi.metadata?.delivered) {
    const sale = `$${(s.amount_total / 100).toFixed(2)} · ${email}`;
    let sent;
    try {
      sent = await send({
      from: FROM, to: [email], reply_to: 'wyatt@teroir.com',
      subject: pass ? `Your pass to ${pass.name}` : links.length > 1 ? 'Your guides' : `Your guide: ${links[0].title}`,
      ...paidEmail({ pass, links, library }),
      }, `guide-order-${s.id}`);
    } catch (e) {
      // loud: the owner gets the error and the buyer's links to forward by hand; Stripe retries the webhook
      await notify(`GUIDE DELIVERY FAILED: ${sale}`, [`The buyer's email did not send: ${e.message}`, '',
        'Send these links to the buyer yourself:', ...(pass ? [`${pass.name} pass:`, pass.url] : []), ...links.flatMap(l => [`${l.title}:`, l.url]), '', `Stripe session: ${s.id}`], `guide-fail-${s.id}`,
        { kind: 'failure', test: s.livemode === false, // the row carries no links: the retry below, or the buyer's success page, sends them
          feed: [`The buyer's email did not send: ${e.message}`, `Stripe session: ${s.id}`, 'Stripe retries the webhook, which sends it again.',
            `If it is still not delivered, open ${D.WW}/free?paid=${s.id} to send it again.`] });
      throw e;
    }
    await stripe('POST', `payment_intents/${pi.id}`, { metadata: { delivered: new Date().toISOString(), resend_id: String(sent?.id || '') } });
    // the sale's row for ops' digest (no email to Wyatt, owner 12-05). No download links in the row: Stripe holds the sale,
    // and the buyer's pass link or a new order email brings fresh ones.
    await notify(`Guide sale: ${sale}`, [
      `Bought: ${[pass && `${pass.name} pass`, ...guides.map(g => g.title)].filter(Boolean).join(', ')}`, `Paid: $${(s.amount_total / 100).toFixed(2)}`,
      `Email: ${email}`, `Came from: ${s.metadata?.src || '(direct)'}`, `Stripe session: ${s.id}`,
      `Buyer email accepted by Resend: ${sent?.id || '(no id)'} (if the buyer can't find it: Resend → Emails → this id shows delivered, bounced or junked)`],
      `guide-sale-${s.id}`, { kind: 'sale', test: s.livemode === false });
  }
  return { email, links, pass, library };
}

module.exports = { keys, tokenOf, libraryFor, LIBRARY_BUTTON, DAY, paidEmail, SIGNOFF, passFor, BRAND, originOf, OFFER_PRICE, offerFor, offerOk, deliver, FROM, GUIDES, BY_ID, PRICE_BUNDLE, EMAIL_RE, clean, sign, verify, encrypt, decrypt, stripe, send, notify, linkFor };
