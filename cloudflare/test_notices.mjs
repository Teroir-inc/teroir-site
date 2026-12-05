// node --no-warnings cloudflare/test_notices.mjs : the owner-notice rules (api/_notices.js), on the real store code (redis_d1 over
// in-memory SQLite). Resend is a stub that counts. Proves: tests reach nobody; every notice (sale, free claim, lead,
// failure) is a row and no email; a lead or failure is emailed only when the store is down; the ops feed needs its secret.
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { makeRedis } from './src/redis_d1.js';
const require = createRequire(import.meta.url);

const sql = new DatabaseSync(':memory:');
for (const s of ['CREATE TABLE kv(k TEXT PRIMARY KEY, v TEXT)', 'CREATE TABLE hs(k TEXT, f TEXT, v TEXT, PRIMARY KEY(k,f))', 'CREATE TABLE zs(k TEXT, m TEXT, s REAL, PRIMARY KEY(k,m))', 'CREATE TABLE ke(k TEXT PRIMARY KEY, t TEXT, exp INTEGER)']) sql.exec(s);
const stmt = (q, p = []) => ({ bind: (...b) => stmt(q, b), first: async () => sql.prepare(q).get(...p) ?? null, all: async () => ({ results: sql.prepare(q).all(...p) }), run: async () => sql.prepare(q).run(...p) });
const R = makeRedis({ prepare: q => stmt(q), batch: async list => { for (const s of list) await s.run(); } });

let mails = [], storeUp = true, mailUp = true, buyerDown = false;
globalThis.fetch = async (url, init) => {
  const json = (o, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => o, text: async () => JSON.stringify(o) });
  if (String(url) === 'https://store.test/pipeline') return storeUp ? json(await R(JSON.parse(init.body))) : json({}, false);
  if (String(url) === 'https://api.resend.com/emails') { const m = JSON.parse(init.body); if (!mailUp || (buyerDown && !m.to.includes('wyatt@teroir.com'))) return json({}, false); mails.push(m); return json({ id: 're_1' }); }
  if (String(url).startsWith('https://api.stripe.com/v1/payment_intents/')) return json({ id: 'pi_1' });
  throw new Error('unexpected fetch ' + url);
};
Object.assign(process.env, { KV_REST_API_URL: 'https://store.test', KV_REST_API_TOKEN: 't', RESEND_API_KEY: 'k', GUIDE_KEY: crypto.randomBytes(32).toString('hex'), BOOKING_READ_SECRET: 'feed-secret', STRIPE_SECRET_KEY: 'sk_test_x' });
if (process.env.NOTICE_PREVIEW_CASE) process.env.VERCEL_ENV = 'preview';
const quiet = fn => async (...a) => { const [l, e] = [console.log, console.error]; console.log = console.error = () => {}; try { return await fn(...a); } finally { console.log = l; console.error = e; } };
const N = require('../api/_notices.js'), G = require('../api/_guides.js');
const notice = quiet(N.notice), rows = async () => N.since(0);
const owner = () => mails.filter(m => m.to.includes('wyatt@teroir.com')).length;

if (process.env.NOTICE_PREVIEW_CASE) { // a preview deploy: never an owner email, even for a lead; rows go under pv: (QA rows too, so the feed can be tested)
  assert.deepEqual(await notice({ kind: 'lead', subject: 'l: wyatt+qa-cf@teroir.com', lines: ['x'] }), { stored: true, emailed: false });
  assert.deepEqual(await notice({ kind: 'failure', subject: 'f', lines: ['x'] }), { stored: true, emailed: false });
  assert.equal(mails.length, 0); assert.equal((await rows()).length, 2);
  assert.deepEqual(sql.prepare("SELECT COUNT(*) AS n FROM ke WHERE k NOT LIKE 'pv:nt:%'").get().n, 0);
  process.exit(0);
}
// a sale, a free claim and a share reward: one row each, no email to the owner
for (const kind of ['sale', 'claim', 'reward']) assert.deepEqual(await notice({ kind, subject: `${kind}: a@b.co`, lines: ['x'] }), { stored: true, emailed: false });
assert.equal(owner(), 0); assert.equal((await rows()).length, 3);
// a lead and a failure: a row and no email either (ops reads the feed)
assert.deepEqual(await notice({ kind: 'lead', subject: 'Teroir discovery call: Pat', lines: ['Email: pat@b.co'], reply_to: 'pat@b.co' }), { stored: true, emailed: false });
assert.deepEqual(await notice({ kind: 'failure', subject: 'UNSUBSCRIBE FAILED', lines: ['x'] }), { stored: true, emailed: false });
assert.equal(owner(), 0); assert.equal((await rows()).length, 5);
// an unknown kind is treated as a failure, never dropped
assert.deepEqual(await notice({ kind: 'nope', subject: 's', lines: ['x'] }), { stored: true, emailed: false });
assert.equal((await rows()).find(r => r.subject === 's').kind, 'failure'); // found by subject: rows written in one millisecond have no fixed order
// tests reach nobody: a QA address, the opstest address, a test-mode flag
for (const t of [{ subject: 'Guide sale: $49.00 · wyatt+qa-cf@teroir.com', lines: ['x'] }, { subject: 's', lines: ['Email: opstest@b.co'] }, { subject: 's', lines: ['x'], test: true }])
  for (const kind of ['sale', 'lead', 'failure']) assert.deepEqual(await notice({ kind, ...t }), { skipped: 'test' });
assert.equal(owner(), 0); assert.equal((await rows()).length, 6);
assert.equal(N.isTest('pat@x.com'), false); assert.equal(N.isTest('pat@x.co'), true); assert.equal(N.isTest('qa@b.co'), false);
assert.equal(N.isTest('s', ['Email: a@b.co'], 'wyatt+qa-1@teroir.com'), true);
// "qa" or "opstest" in free text (a name, a note) is not a test: the lead still gets through
assert.deepEqual(await notice({ kind: 'lead', subject: 'Teroir discovery call: Opstest Inc +qa', lines: ['Name: Opstest Inc', 'Email: real@b.co', 'Takes up their week: +qa and opstest runs, write me at me+qa@b.co'] }), { stored: true, emailed: false });
assert.ok((await rows()).some(r => r.lines.includes('Email: real@b.co')));
// the same idem key twice (webhook and success page): one row, and the email carries the key so Resend sends it once
await notice({ kind: 'sale', subject: 'Guide sale: one', lines: ['x'], idem: 'guide-sale-cs_1' }); await notice({ kind: 'sale', subject: 'Guide sale: one', lines: ['x'], idem: 'guide-sale-cs_1' });
assert.equal((await rows()).filter(r => r.subject === 'Guide sale: one').length, 1);
// the row and its place in the index are written together, and a repeat never moves it
const z = () => sql.prepare("SELECT s FROM zs WHERE m = 'sale-guide-sale-cs_1'").get().s; const z0 = z();
await new Promise(ok => setTimeout(ok, 5)); await notice({ kind: 'sale', subject: 'Guide sale: one', lines: ['x'], idem: 'guide-sale-cs_1' }); assert.equal(z(), z0);
assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM kv WHERE k LIKE 'nt:n:%'").get().n, sql.prepare("SELECT COUNT(*) AS n FROM zs WHERE k = 'nt:t'").get().n);
// the store is down: a lead or a failure is still emailed; a sale is not (Stripe holds it); nothing throws
storeUp = false; const before = owner();
assert.deepEqual(await notice({ kind: 'lead', subject: 'l', lines: ['x'], reply_to: 'pat@b.co' }), { stored: false, emailed: true });
assert.equal(mails.at(-1).reply_to, 'pat@b.co');
assert.deepEqual(await notice({ kind: 'failure', subject: 'f', lines: ['x'] }), { stored: false, emailed: true });
assert.deepEqual(await notice({ kind: 'sale', subject: 's', lines: ['x'] }), { stored: false, emailed: false });
mailUp = false; assert.deepEqual(await notice({ kind: 'lead', subject: 'l', lines: ['x'] }), { stored: false, emailed: false });
storeUp = mailUp = true; assert.equal(owner(), before + 2);

// deliver(): a live sale makes a row with no download links and no owner email; a test-mode sale makes neither
const session = (id, livemode) => ({ id, livemode, amount_total: 4900, metadata: { guides: 'claude-artifacts', src: 'ig' }, customer_details: { email: 'buyer@b.co' }, payment_intent: { id: 'pi_1', metadata: {} } });
mails = []; const n0 = (await rows()).length;
await quiet(G.deliver)(session('cs_live_a1', true));
assert.equal(mails.length, 1); assert.deepEqual(mails[0].to, ['buyer@b.co']);           // the buyer's guide email only
const sale = (await rows()).find(r => r.id === 'sale-guide-sale-cs_live_a1');
assert.ok(sale && sale.kind === 'sale' && sale.lines.some(l => l === 'Email: buyer@b.co') && !JSON.stringify(sale).includes('/api/guide?t='));
await quiet(G.deliver)(session('cs_test_a2', false));
assert.equal(mails.length, 2); assert.equal(owner(), 0); assert.equal((await rows()).length, n0 + 1);
// deliver(): the buyer's email fails -> a failure row (no links), no owner email, and the error is thrown so Stripe retries
mails = []; buyerDown = true; await assert.rejects(quiet(G.deliver)(session('cs_live_a3', true)));
assert.equal(owner(), 0);
// ... and with the store down as well, the owner is emailed, with the links to forward by hand
storeUp = false; await assert.rejects(quiet(G.deliver)(session('cs_live_a5', true))); storeUp = true;
assert.equal(owner(), 1); assert.ok(mails[0].subject.startsWith('GUIDE DELIVERY FAILED') && mails[0].text.includes('/api/guide?t='));
// the same failure in test mode: still thrown (Stripe retries), and nobody is told
const f0 = [owner(), (await rows()).length]; await assert.rejects(quiet(G.deliver)(session('cs_test_a4', false))); buyerDown = false;
assert.deepEqual([owner(), (await rows()).length], f0);
const fail = (await rows()).find(r => r.id === 'failure-guide-fail-cs_live_a3');
assert.ok(fail && !JSON.stringify(fail).includes('/api/guide?t=') && fail.lines.some(l => l.includes('cs_live_a3')));

// the waitlist: a real signup is a lead row and an owner email; a QA signup reaches only the signer; nothing on record -> 502
const waitlist = quiet(require('../api/waitlist.js'));
const post = async body => { const out = {}; const res = { setHeader() {}, status(c) { out.code = c; return res; }, json(j) { out.body = j; return res; }, send() { return res; }, redirect() { out.code = 303; return res; }, end() { return res; } };
  await waitlist({ method: 'POST', headers: { 'content-type': 'application/json' }, query: {}, body }, res); return out; };
mails = []; let r = await post({ email: 'lead@b.co', name: 'Lee', interest: 'business' });
assert.equal(r.code, 200); assert.equal(owner(), 0); assert.equal(mails.length, 1); assert.ok((await rows()).some(x => x.kind === 'lead' && x.lines.includes('Email: lead@b.co')));
storeUp = false; mails = []; r = await post({ email: 'lead3@b.co', interest: 'business' }); storeUp = true;   // store down: the lead is emailed instead
assert.equal(r.code, 200); assert.equal(owner(), 1); assert.equal(mails.find(m => m.to.includes('wyatt@teroir.com')).reply_to, 'lead3@b.co');
mails = []; r = await post({ email: 'wyatt+qa-x@teroir.com', interest: 'business' });
assert.equal(r.code, 200); assert.equal(owner(), 0); assert.equal(mails.length, 1);
storeUp = false; mailUp = false; r = await post({ email: 'lead2@b.co', interest: 'business' }); assert.equal(r.code, 502); storeUp = mailUp = true;

// the feed: ops' secret, oldest first, since= is inclusive
const feed = quiet(require('../api/_booking.js'));
const get = async (query, auth) => { const out = {}; const res = { setHeader() {}, status(c) { out.code = c; return res; }, json(j) { out.body = j; return res; }, end() { return res; } };
  await feed({ method: 'GET', headers: auth ? { authorization: auth } : {}, query }, res); return out; };
assert.equal((await get({ feed: 'notices' })).code, 401); assert.equal((await get({ feed: 'notices' }, 'Bearer wrong')).code, 401);
r = await get({ feed: 'notices', since: '1970-01-01T00:00:00Z' }, 'Bearer feed-secret');
assert.equal(r.code, 200); assert.equal(r.body.more, false); assert.equal(r.body.notices.length, (await rows()).length);
assert.deepEqual(r.body.notices.map(x => x.at), r.body.notices.map(x => x.at).sort());
const last = r.body.notices.at(-1);
assert.deepEqual((await get({ feed: 'notices', since: last.at }, 'Bearer feed-secret')).body.notices.at(-1), last);
assert.equal((await get({ feed: 'notices', since: '2999-01-01T00:00:00Z' }, 'Bearer feed-secret')).body.notices.length, 0);
assert.equal((await get({ feed: 'other' }, 'Bearer feed-secret')).code, 400);
assert.ok(Array.isArray((await get({}, 'Bearer feed-secret')).body.bookings));          // the booking sync is unchanged
// the reader's own check: POST with the secret writes one TEST row (no email); without the secret nothing is written
const postFeed = async (query, auth) => { const out = {}; const res = { setHeader() {}, status(c) { out.code = c; return res; }, json(j) { out.body = j; return res; }, end() { return res; } };
  await feed({ method: 'POST', headers: auth ? { authorization: auth } : {}, query, on() { throw new Error('the body must not be read'); } }, res); return out; };
mails = []; const t0 = (await rows()).length;
assert.equal((await postFeed({ feed: 'notices' })).code, 401); assert.equal((await postFeed({ feed: 'notices' }, 'Bearer wrong')).code, 401);
assert.equal((await postFeed({ feed: 'other' }, 'Bearer feed-secret')).code, 400); assert.equal((await rows()).length, t0);
r = await postFeed({ feed: 'notices' }, 'Bearer feed-secret'); assert.equal(r.code, 200); assert.ok(r.body.ok && r.body.id);
const made = (await get({ feed: 'notices' }, 'Bearer feed-secret')).body.notices.find(x => x.id === r.body.id);
assert.ok(made && made.kind === 'failure' && made.subject === 'TEST: feed check'); assert.equal(mails.length, 0); assert.equal((await rows()).length, t0 + 1);
assert.equal((await postFeed({}, 'Bearer feed-secret').catch(() => ({ code: 'cal path' }))).code, 'cal path');   // no feed= -> the Cal.com webhook path, as before

// a preview never emails the owner and writes its rows under pv: (a separate process: the prefix is read at load)
const { spawnSync } = await import('node:child_process'); const { fileURLToPath } = await import('node:url');
const pv = spawnSync(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url)], { env: { ...process.env, NOTICE_PREVIEW_CASE: '1' }, encoding: 'utf8' });
assert.equal(pv.status, 0, 'preview case failed: ' + pv.stderr.slice(-400));
console.log('notices: every kind is a row and no email, tests silent, store-down fallback, deliver, waitlist, feed, its self-check and preview pass');
