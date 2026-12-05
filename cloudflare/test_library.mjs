// node --no-warnings cloudflare/test_library.mjs : the guide pages' lock (api/_library.js, api/g.js, api/_library_route.js) and the
// ways a device gets signed in. Guide files are stand-ins made under this test's own key; Stripe, Resend and the store
// are stubs. Proves: a locked page leaks nothing; a paid order opens its guide; a pass opens what it holds and no
// more; old emailed links still work and now also sign the device in; nothing else unlocks; tests notify nobody.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
Object.assign(process.env, { GUIDE_KEY: crypto.randomBytes(32).toString('hex'), STRIPE_SECRET_KEY: 'sk_test_x', RESEND_API_KEY: 'k', KV_REST_API_URL: 'https://store.test', KV_REST_API_TOKEN: 't' });
const G = require('../api/_guides.js'), L = require('../api/_library.js'), D = require('../api/_districts.js'), LESSONS = require('../api/_lessons.json');

// ---- stand-in files: each guide's page says a secret only that guide holds
const secret = id => `SECRET-TEXT-OF-${id}: nobody without this guide may ever read this sentence.`;
const pageOf = id => `<section class="g-page g-cover">\n<p>${secret(id)} ${'It goes on for a while so the check has sentences to sample. '.repeat(3)}</p>\n</section>\n` +
  [1, 2, 3, 4, 5].map(n => `<section class="g-page">\n<h2>Part ${n} of ${id}</h2>\n<p>Paragraph ${n} of ${id} is also a secret, and long enough to be sampled by the check.</p>\n</section>`).join('\n');
const real = fs.readFileSync, exists = fs.existsSync;
fs.existsSync = p => (/\/guides\/[\w-]+\.(pdf|html)\.enc$/.test(String(p)) ? true : exists(p));
fs.readFileSync = (p, ...a) => {
  const s = String(p), m = /\/guides\/([\w-]+)\.(pdf|html)\.enc$/.exec(s);
  if (m) return G.encrypt(m[2] === 'pdf' ? Buffer.from(`%PDF-1.7\n${secret(m[1])}`) : zlib.gzipSync(pageOf(m[1])));
  if (/\/lessons\/.+\.html\.enc$/.test(s)) return G.encrypt(Buffer.from('<p>LESSON-TEXT</p>'));
  return real(p, ...a);
};

// ---- stubs for the outside world
let mails = [], storeCalls = 0, session = null;
globalThis.fetch = async (url, init) => {
  const u = String(url), json = (o, ok = true) => ({ ok, status: ok ? 200 : 404, json: async () => o, text: async () => JSON.stringify(o) });
  if (u === 'https://store.test/pipeline') { storeCalls++; return json(JSON.parse(init.body).map(() => ({ result: null }))); }
  if (u === 'https://api.resend.com/emails') { mails.push(JSON.parse(init.body)); return json({ id: 're_1' }); }
  if (u.startsWith('https://api.stripe.com/v1/checkout/sessions/')) return session ? json(session) : json({ error: {} }, false);
  if (u.startsWith('https://api.stripe.com/v1/payment_intents/')) return json({ id: 'pi_1' });
  throw new Error('unexpected fetch ' + u);
};
const quiet = async fn => { const [l, e, w] = [console.log, console.error, console.warn]; console.log = console.error = console.warn = () => {}; try { return await fn(); } finally { console.log = l; console.error = e; console.warn = w; } };

// ---- a visitor: keeps cookies between requests like a browser
const visitor = () => {
  const v = { cookie: '' };
  v.ask = (handler, query = {}, { method = 'GET', body, cookie } = {}) => quiet(async () => {
    const out = { headers: {} };
    const res = { setHeader(k, x) { out.headers[k.toLowerCase()] = x; return res; }, getHeader: k => out.headers[k.toLowerCase()], removeHeader(k) { delete out.headers[k.toLowerCase()]; return res; },
      status(c) { out.code = c; return res; }, json(j) { out.body = j; return res; }, send(x) { out.body = x; return res; }, end() { return res; } };
    const c = cookie ?? v.cookie;
    await handler({ method, query, body, headers: { host: 'www.wyattworldwide.com', ...(c ? { cookie: c } : {}) } }, res);
    if (out.headers['set-cookie']) { out.setCookie = out.headers['set-cookie']; if (cookie === undefined) v.cookie = out.setCookie.split(';')[0]; }
    return out;
  });
  return v;
};
const page = require('../api/g.js'), library = (req, res) => page({ ...req, query: { ...req.query, lib: '1' } }, res),   // /api/library is rewritten to /api/g?lib=1 (vercel.json)
  guide = require('../api/guide.js'), district = require('../api/district.js'),
  lesson = require('../api/lesson.js'), order = require('../api/order.js');
const QA = 'wyatt+qa-lib@teroir.com';
const LAB = D.BY_DISTRICT['the-lab'].guides, A = LAB[0], OUT = G.GUIDES.find(g => !LAB.includes(g.id) && g.price).id, FREE = G.GUIDES.find(g => !g.price).id;
const text = b => (typeof b === 'string' ? b : Buffer.from(b).toString('latin1'));
const leaks = b => /SECRET-TEXT|is also a secret|%PDF/.test(text(b));
const isOpen = async (v, id) => { const r = await v.ask(page, { id }); assert.ok(r.code === 200 || r.code === 403, `${id}: ${r.code}`); assert.equal(r.code === 200, text(r.body).includes(secret(id)), `${id}: text and status disagree`); return r.code === 200; };
let n = 0; const ok = (cond, what) => { assert.ok(cond, what); n++; };

// 1. LOCKED: no cookie -> 403, and nothing of the guide in the answer (page, PDF, JSON)
for (const id of [A, OUT, FREE]) {
  const v = visitor(), r = await v.ask(page, { id });
  ok(r.code === 403 && !leaks(r.body) && r.body.includes(G.BY_ID[id].title) && !/pdf=1/.test(r.body), `locked page for ${id} leaks nothing`);
  ok(r.headers['cache-control'] === 'private, no-store' && /noindex/.test(r.headers['x-robots-tag']) && /default-src 'none'/.test(r.headers['content-security-policy']) && !r.setCookie, 'locked page: no cache, no index, no script, no cookie');
  const p = await v.ask(page, { id, pdf: '1' });
  ok(p.code === 403 && !leaks(p.body), `locked PDF for ${id} leaks nothing`);
}
{ const v = visitor(), r = await v.ask(library);
  ok(r.code === 200 && JSON.stringify(r.body) === '{"ok":true,"open":[],"passes":[]}' && !r.setCookie, 'library status with no cookie: nothing open, no cookie set');
  ok((await v.ask(page, { id: 'nope' })).code === 404 && (await v.ask(page, { id: A }, { method: 'POST' })).code === 405, 'unknown guide 404, POST 405'); }

// 2. THINGS THAT MUST NOT UNLOCK
const far = Date.now() + 864e5;
const good = `${L.COOKIE}=${L.pack({ g: { [A]: far }, p: {} })}`;
const sigKey = body => `${body}.${crypto.createHmac('sha256', G.keys().sig).update(body).digest('base64url')}`;
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const badCookies = {
  'a changed signature': good.slice(0, -3) + (good.endsWith('AAA') ? 'BBB' : 'AAA'),
  'a changed body': good.replace('=', '=A'),
  'no signature': `${L.COOKIE}=${b64({ v: 1, g: { [A]: far }, p: {} })}`,
  'a cookie signed with the download-link key': `${L.COOKIE}=${sigKey(b64({ v: 1, g: { [A]: far }, p: {} }))}`,
  'a download link used as the cookie': `${L.COOKIE}=${G.tokenOf(G.linkFor(A, QA, 30))}`,
  'an ended grant': `${L.COOKIE}=${L.pack({ g: { [A]: Date.now() - 1 }, p: {} })}`,
  'another version': `${L.COOKIE}=${(() => { const body = b64({ v: 2, g: { [A]: far }, p: {} }); return `${body}.${crypto.createHmac('sha256', G.keys().lib).update(body).digest('base64url')}`; })()}`,
  'a very long cookie': `${L.COOKIE}=${'A'.repeat(5000)}`,
  'another cookie name': good.replace(L.COOKIE, 'ww_lib2'),
  'a pass for a district that sells nothing': `${L.COOKIE}=${L.pack({ g: {}, p: { 'free-street': far, vip: far, nope: far } })}`,
};
for (const [what, cookie] of Object.entries(badCookies)) { const r = await visitor().ask(page, { id: A }, { cookie }); ok(r.code === 403 && !leaks(r.body), `${what} does not unlock`); }
ok((await visitor().ask(page, { id: A }, { cookie: good })).code === 200, 'the real cookie does unlock (the instrument works)');
const sign = (d, e, ms) => { const body = b64({ d, e, x: Date.now() + ms }); return sigKey(body); };
const badLinks = {
  'the $29 offer link': G.offerFor(QA),
  'a share link': require('../api/_share.js').meToken('abcd2345'),
  'an ended guide link': sign(A, QA, -1000),
  'a guide link with no email': sign(A, 'not-an-email', 864e5),
  'a link for a guide that does not exist': sign('nope', QA, 864e5),
  'a pass for a district that is not open': sign('district:vip', QA, 864e5),
  'a link signed with another key': (() => { const body = b64({ d: A, e: QA, x: far }); return `${body}.${crypto.createHmac('sha256', 'other').update(body).digest('base64url')}`; })(),
  'the library cookie used as a link': good.split('=')[1],
  'nothing': '', 'junk': 'a.b.c,,%00,<script>',
};
for (const [what, k] of Object.entries(badLinks)) {
  const v = visitor(), r = await v.ask(library, { k, to: A });
  ok(r.code === 303 && r.headers.location === '/free?link=old#guides' && !r.setCookie, `${what}: library link adds nothing`);
  const g = await v.ask(page, { id: A, k });
  ok((k ? g.code === 303 && g.headers.location === `/g/${A}` : g.code === 403 && !leaks(g.body)) && !g.setCookie && !(await isOpen(v, A)), `${what}: guide page link adds nothing`);
  const p = await v.ask(library, {}, { method: 'POST', body: { k: [k] } });
  ok(p.code === 200 && p.body.open.length === 0 && !p.setCookie, `${what}: posted link adds nothing`);
}

// 3. PAID UNLOCK: back from Stripe (/api/order), and from the email's library link on another device
session = { id: 'cs_test_one', livemode: false, payment_status: 'paid', status: 'complete', amount_total: 4900, customer_email: QA,
  metadata: { brand: 'wyattworldwide', guides: OUT, email: QA, src: 'qa-lib' }, payment_intent: { id: 'pi_1', metadata: {} } };
{ const v = visitor(), r = await v.ask(order, { session: 'cs_test_one' });
  ok(r.code === 200 && r.body.links.length === 1 && r.setCookie, 'the paid order answers with links and signs the device in');
  ok(/; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax$/.test(r.setCookie), 'the cookie is httpOnly, secure, same-site');
  ok(!Buffer.from(r.setCookie.split('=')[1].split('.')[0], 'base64url').toString().includes('@'), 'the cookie holds no email');
  ok(await isOpen(v, OUT) && !(await isOpen(v, A)) && !(await isOpen(v, FREE)), 'the buyer opens the guide they bought, and no other');
  const pdf = await v.ask(page, { id: OUT, pdf: '1' });
  ok(pdf.code === 200 && text(pdf.body).startsWith('%PDF-') && pdf.headers['content-type'] === 'application/pdf', 'the buyer downloads its PDF from the page');
  ok((await v.ask(library)).body.open.join() === OUT, 'the library lists it as open');
  // the email: one message, to the buyer; its library link signs in a second device and lands on the guide
  ok(mails.length === 1 && mails[0].to.join() === QA, 'one email, to the buyer (a test order notifies nobody else)');
  const lib = /Open your library:\n(\S+)/.exec(mails[0].text)[1], u = new URL(lib);
  ok(u.origin === 'https://www.wyattworldwide.com' && u.pathname === '/api/library' && u.searchParams.get('to') === OUT, 'the email carries the library link');
  const v2 = visitor(), r2 = await v2.ask(library, Object.fromEntries(u.searchParams));
  ok(r2.headers['referrer-policy'] === 'same-origin' && r2.headers['cache-control'] === 'private, no-store', 'the sign-in redirect is not cached and sends no referrer out');
  ok(r2.code === 303 && r2.headers.location === `/g/${OUT}` && r2.setCookie && await isOpen(v2, OUT) && !(await isOpen(v2, A)), 'the emailed library link opens the guide on another device');
 }

// 4. A PASS OPENS WHAT IT HOLDS
session = { ...session, id: 'cs_test_lab', amount_total: 9700, metadata: { brand: 'wyattworldwide', guides: LAB.join(','), email: QA, district: 'the-lab' } };
mails = [];
{ const v = visitor(), r = await v.ask(order, { session: 'cs_test_lab' });
  ok(r.code === 200 && r.body.pass.district === 'the-lab', 'a Lab order answers with the pass');
  for (const g of G.GUIDES) ok(await isOpen(v, g.id) === LAB.includes(g.id), `Lab pass: ${g.id} is ${LAB.includes(g.id) ? 'open' : 'locked'}`);
  ok((await v.ask(library)).body.passes.join() === 'the-lab', 'the library lists the pass');
  const u = new URL(/Open your library:\n(\S+)/.exec(mails[0].text)[1]);
  ok(u.searchParams.get('k').split(',').length === 1, 'a pass order emails one library link token (the pass)');
  const v2 = visitor(); await v2.ask(library, Object.fromEntries(u.searchParams));
  ok(await isOpen(v2, A) && !(await isOpen(v2, OUT)), 'the emailed pass link opens the Lab guides on another device'); }
{ const v = visitor(); await v.ask(library, { k: G.tokenOf(G.passFor('rooftop-hq', QA)) });
  for (const g of G.GUIDES) ok(await isOpen(v, g.id), `all-access pass: ${g.id} is open`); }
{ const v = visitor(); await v.ask(library, { k: G.tokenOf(G.passFor('free-street', QA, 365)) });
  for (const id of [A, OUT, FREE]) ok(!(await isOpen(v, id)), `a Free Street pass does not open ${id}`); }
{ // the district page's own check (ww/district.js sends the passes it keeps) signs the device in too
  const v = visitor(), r = await v.ask(district, { d: 'the-lab', k: G.tokenOf(G.passFor('the-lab', QA)) });
  ok(r.code === 200 && r.body.open === true && r.setCookie && await isOpen(v, A) && !(await isOpen(v, OUT)), 'an old district pass link opens its cards');
  const no = await visitor().ask(district, { d: 'the-lab', k: 'junk' });
  ok(no.code === 200 && no.body.open === false && !no.setCookie, 'a bad pass sets nothing');
  const posted = await visitor().ask(library, {}, { method: 'POST', body: { k: [G.tokenOf(G.passFor('the-lab', QA))] } });
  ok(posted.body.kept.join() === 'the-lab' && (await visitor().ask(library, {}, { method: 'POST', body: { k: ['junk'] } })).body.kept.length === 0 && (await visitor().ask(library)).body.kept === undefined, 'the answer names the passes the posted links prove, and only those');
  ok(posted.body.open.join() === LAB.filter(id => G.BY_ID[id]).sort((a, b) => G.GUIDES.findIndex(g => g.id === a) - G.GUIDES.findIndex(g => g.id === b)).join(), 'a kept pass posted from /free opens its guides'); }

// 5. OLD LINKS KEEP WORKING, and now sign the device in
{ const v = visitor(), t = G.tokenOf(G.linkFor(FREE, QA, 30)), r = await v.ask(guide, { t });
  ok(r.code === 200 && text(r.body).startsWith('%PDF-') && r.headers['content-type'] === 'application/pdf', 'an emailed PDF link still downloads the PDF');
  ok(r.setCookie && await isOpen(v, FREE) && !(await isOpen(v, A)), 'and opens that guide\'s page on this device');
  const max = Number(/Max-Age=(\d+)/.exec(r.setCookie)[1]);
  ok(max > 29 * 86400 && max <= 30 * 86400, 'a 30-day link gives 30 days, not more');
  ok((await visitor().ask(guide, { t: sign(FREE, QA, -1000) })).code === 410 && (await visitor().ask(guide, { t: 'x.y' })).code === 404, 'ended and bad PDF links are still refused');
  const les = LESSONS['the-lab'][0];
  const lr = await visitor().ask(lesson, { d: 'the-lab', s: les.slug, k: G.tokenOf(G.passFor('the-lab', QA)) });
  ok(lr.code === 200 && lr.body.html === '<p>LESSON-TEXT</p>', 'a lesson still opens with its pass');
  ok((await visitor().ask(lesson, { d: 'the-lab', s: les.slug, k: '' })).code === 403, 'a lesson is still refused without one');
  const two = await v.ask(guide, { t: G.tokenOf(G.linkFor(A, QA, 730)) });
  ok(two.setCookie && await isOpen(v, A) && await isOpen(v, FREE), 'a second link adds to the library (the first guide stays open)'); }

// 6. THE DEPLOY SELF-CHECK sees a broken lock (guide.recheck() forgets the kept pass, as a new deploy does)
{ const check = async fresh => { if (fresh) guide.recheck(); return (await visitor().ask(guide, { check: '1' })); };
  const r = await check(true);
  ok(r.code === 200 && JSON.stringify(r.body) === JSON.stringify({ ok: true, guides: G.GUIDES.length, pages: G.GUIDES.length, gate: 'locked' }), 'self-check passes with the lock in place');
  const holds = L.holds; L.holds = () => true;                              // a lock that opens for everyone
  ok((await check(false)).code === 200, 'a pass is kept for a few minutes (the public address does not redo the work per hit)');
  ok((await check(true)).code === 500, 'self-check fails when the lock opens for everyone');
  L.holds = holds;                                                          // the lock is right again
  ok((await check(false)).code === 200, 'a failure is never kept: the next ask runs in full and passes');
  L.holds = () => false;                                                    // a lock that opens for no one
  ok((await check(true)).code === 500, 'self-check fails when buyers are locked out');
  L.holds = holds;
  const ex = fs.existsSync; fs.existsSync = p => (String(p).endsWith(`${OUT}.html.enc`) ? false : ex(p));
  ok((await check(true)).code === 500, 'self-check fails when a guide has no page');
  fs.existsSync = ex;
  ok((await check(true)).code === 200, 'and passes again'); }

// 7. a preview address keeps its links under /ww; the real host never does
{ const out = { headers: {} }, res = { setHeader(k, x) { out.headers[k.toLowerCase()] = x; return res; }, removeHeader() {}, status(c) { out.code = c; return res; }, send(x) { out.body = x; return res; }, end() { return res; } };
  await page({ method: 'GET', query: { id: A }, headers: { host: 'x.teroir-site.pages.dev' } }, res);
  ok(out.body.includes('href="/ww/free#guides"') && G.originOf({ headers: { host: 'x.teroir-site.pages.dev' } }) === 'https://x.teroir-site.pages.dev/ww', 'preview links stay on the preview');
  ok(G.originOf({ headers: { host: 'www.wyattworldwide.com' } }) === 'https://www.wyattworldwide.com' && G.originOf({ headers: { host: 'evil.pages.dev' } }) === 'https://teroir.com', 'real and unknown hosts are unchanged'); }

// 8. /api/library is an address, not a function: the old Vercel project (the rollback until it is retired) builds at most 12
{ const vj = JSON.parse(real(new URL('../vercel.json', import.meta.url), 'utf8')), fns = fs.readdirSync(new URL('../api/', import.meta.url)).filter(f => /^[^_].*\.js$/.test(f));
  ok(vj.rewrites.some(r => r.source === '/api/library' && r.destination === '/api/g?lib=1'), '/api/library is rewritten to the gate function');
  ok(fns.length <= 12 && !fns.includes('library.js'), `the site has ${fns.length} functions (12 at most)`);
  const plain = await visitor().ask(page, { id: A, lib: '0' });
  ok(plain.code === 403 && typeof plain.body === 'string', 'only lib=1 reaches the library route'); }

fs.readFileSync = real; fs.existsSync = exists;
console.log(`library: ${n} checks pass (locked pages leak nothing, paid unlock, passes, old links, ${Object.keys(badCookies).length} bad cookies and ${Object.keys(badLinks).length} bad links refused, self-check catches a broken lock)`);
