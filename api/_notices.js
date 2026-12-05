// Notices: what the site used to email to Wyatt one by one (owner 12-05: the per-sale emails "are annoying").
// Each notice is now a row in the site's store, read by ops for its daily digest:
//   GET /api/booking?feed=notices&since=<ISO>   (same Bearer secret as the booking sync; see api/_booking.js)
//   POST /api/booking?feed=notices               (same secret) writes one "TEST: feed check" row, to prove the feed
// Rules:
//  - a test never reaches anyone: a Stripe test-mode session or a QA address (+qa, opstest) makes no email and no row.
//    Rows hold what the email held (a lead's name, address and note) for KEEP_DAYS, then drop.
//    A preview deploy never emails; it writes rows under the pv: prefix so the feed can be tested.
//  - 'sale', 'claim' and 'reward' notices make a row and no email (Stripe holds each of them too).
//  - 'lead' and 'failure' notices are rows too. ops confirmed it reads the feed on 2026-12-05, so they no longer email
//    Wyatt (EMAILED is empty; ops' daily line puts leads and failures first).
//  - a lead or a failure that could not be stored is always emailed: a notice is never lost in silence.
const crypto = require('crypto');
const Q = require('./_queue');

const N = `${Q.PV}nt`;
const KINDS = new Set(['sale', 'claim', 'reward', 'lead', 'failure']);
const MUST_REACH = new Set(['lead', 'failure']);
const EMAILED = new Set(); // kinds that also email Wyatt: none since ops reads the feed (12-05)
const NOTIFY_TO = ['wyatt@teroir.com'];
const KEEP_DAYS = 90;
const MAX_LIST = 200;
// A QA address: only addresses are looked at (the subject's, the "Email:" line's, the reply-to), never free text,
// so a real lead who types "qa" in a note is still a lead.
const QA = /\+qa|opstest|@x\.co$/i;
const ADDR = /[\w.%+-]+@[\w-]+(?:\.[\w-]+)+/g;
const isTest = (subject, lines = [], replyTo = '') =>
  [...String(subject).match(ADDR) || [], ...lines.filter(l => /^Email:/.test(l)).flatMap(l => l.match(ADDR) || []), ...String(replyTo).match(ADDR) || []].some(a => QA.test(a));
const cut = (v, n) => String(v ?? '').slice(0, n);

async function mail(payload, idem) {
  if (!process.env.RESEND_API_KEY) throw new Error('RESEND_API_KEY missing');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', ...(idem ? { 'Idempotency-Key': idem } : {}) },
    body: JSON.stringify(payload),
  });
  if (!r.ok) throw new Error(`resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

// One row per notice. With an idem key the id is fixed, so a repeat (webhook and success page both arriving) is one row.
async function store(kind, subject, lines, idem) {
  const now = Date.now(), ttl = KEEP_DAYS * 86400;
  const id = idem ? cut(idem, 120) : `${now}-${crypto.randomBytes(6).toString('hex')}`;
  const row = JSON.stringify({ id, at: new Date(now).toISOString(), kind, subject: cut(subject, 300), lines: lines.slice(0, 40).map(l => cut(l, 600)) });
  // one pipeline, and both writes are NX: a repeat changes nothing, and a row is never left out of the index
  await Q.pipe([['SET', `${N}:n:${id}`, row, 'NX', 'EX', ttl], ['ZADD', `${N}:t`, 'NX', now, id], ['ZREMRANGEBYSCORE', `${N}:t`, '-inf', now - ttl * 1000]]);
  return id;
}

// rows written AT or after t (ms), oldest first; inclusive like the booking sync (the reader dedupes on id)
async function since(t) {
  const ids = await Q.pipe([['ZRANGEBYSCORE', `${N}:t`, t, '+inf', 'LIMIT', 0, MAX_LIST + 1]]).then(x => x[0] || []);
  if (!ids.length) return [];
  const rows = await Q.pipe(ids.map(id => ['GET', `${N}:n:${id}`]));
  return rows.map(x => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean);
}

// -> { skipped: 'test' } | { stored: bool, emailed: bool }. Never throws.
//    lines: the email text. feed: the row's lines when they differ (a sale's row carries no download links).
async function notice({ kind, subject, lines, feed, idem, test, from, reply_to }) {
  if (!KINDS.has(kind)) kind = 'failure'; // an unknown kind is treated as the loudest
  const preview = process.env.VERCEL_ENV === 'preview';
  if (!preview && (test || isTest(subject, lines, reply_to))) { console.log(`notice skipped (test): ${kind}`); return { skipped: 'test' }; }
  let stored = false, emailed = false;
  try { await store(kind, subject, feed || lines, idem && `${kind}-${idem}`); stored = true; }
  catch (e) { console.error('notice store failed', kind, e.code || e.message); }
  if (!preview && (EMAILED.has(kind) || (MUST_REACH.has(kind) && !stored))) {
    try { await mail({ from: from || 'Teroir Guides <waitlist@teroir.com>', to: NOTIFY_TO, ...(reply_to ? { reply_to } : {}), subject, text: lines.join('\n') }, idem); emailed = true; }
    catch (e) { console.error('notice email failed', kind, e.message); }
  }
  if (!stored && !emailed) console.error(`NOTICE LOST: ${kind}`); // no personal data in logs
  return { stored, emailed };
}

// The feed reader's own check (POST /api/booking?feed=notices, its secret): one row that should be found, so a zero
// from the feed can be trusted. No email, no personal data. -> the row's id
const selfTest = () => store('failure', 'TEST: feed check', ['A test row written at the feed reader\'s request. No action needed.']);

module.exports = { notice, since, selfTest, isTest, MAX_LIST, KEEP_DAYS, EMAILED };
