// node --no-warnings cloudflare/test_library.mjs : the guide pages' lock (api/_library.js, api/g.js, api/_library_route.js) and the
// ways a device gets signed in. Guide files are stand-ins made under this test's own key; Stripe, Resend and the store
// are stubs. Proves: a locked page leaks nothing (page, card, PDF); a FREE guide is open to everyone with no cookie; a
// paid order opens its guide; a pass opens what it holds and no more; old emailed links still work and also sign the
// device in; nothing else unlocks; Free Street is open with no pass; the "new guides" email box keeps nothing until
// the address is confirmed; tests notify nobody.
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
let mails = [], storeCalls = 0, session = null, rows = [], customers = [], stripeWrites = [], mailFails = false, counts = {}, storeDown = false;
globalThis.fetch = async (url, init) => {
  const u = String(url), json = (o, ok = true) => ({ ok, status: ok ? 200 : 404, json: async () => o, text: async () => JSON.stringify(o) });
  if (u === 'https://store.test/pipeline') { if (storeDown) return json({}, false); storeCalls++; rows.push(init.body); return json(JSON.parse(init.body).map(c => ({ result: c[0] === 'INCR' ? (counts[c[1]] = (counts[c[1]] || 0) + 1) : null }))); }
  if (u === 'https://api.resend.com/emails') { if (mailFails) return json({ message: 'down' }, false); mails.push({ ...JSON.parse(init.body), idem: init.headers['Idempotency-Key'] }); return json({ id: 're_1' }); }
  if (u.startsWith('https://api.stripe.com/v1/customers')) {
    if (init.method === 'GET') { const e = new URL(u).searchParams.get('email'); return json({ data: customers.filter(c => c.email === e) }); }
    const f = Object.fromEntries(new URLSearchParams(init.body)), id = /customers\/(\w+)/.exec(u)?.[1];
    const c = id ? customers.find(x => x.id === id) : (customers.push({ id: `cus_${customers.length + 1}`, email: f.email, metadata: {} }), customers.at(-1));
    for (const [k, v] of Object.entries(f)) { const m = /^metadata\[(\w+)\]$/.exec(k); if (m) c.metadata[m[1]] = v; }
    stripeWrites.push({ id: c.id, ...f }); return json(c);
  }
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
    await handler({ method, query, body, headers: { host: 'www.wyattworldwide.com', ...(c ? { cookie: c } : {}), ...(body && method === 'POST' ? { 'content-type': 'application/json' } : {}) } }, res);
    if (out.headers['set-cookie']) { out.setCookie = out.headers['set-cookie']; if (cookie === undefined) v.cookie = out.setCookie.split(';')[0]; }
    return out;
  });
  return v;
};
const page = require('../api/g.js'), library = (req, res) => page({ ...req, query: { ...req.query, lib: '1' } }, res),   // /api/library is rewritten to /api/g?lib=1 (vercel.json)
  guide = require('../api/guide.js'), district = require('../api/district.js'),
  lesson = require('../api/lesson.js'), order = require('../api/order.js'), waitlist = require('../api/waitlist.js'), NEWS = require('../api/_news.js');
const QA = 'wyatt+qa-lib@teroir.com';
const LAB = D.BY_DISTRICT['the-lab'].guides, A = LAB[0], OUT = G.GUIDES.find(g => !LAB.includes(g.id) && g.price).id, FREE = G.GUIDES.find(g => !g.price).id;
const text = b => (typeof b === 'string' ? b : Buffer.from(b).toString('latin1'));
const leaks = b => /SECRET-TEXT|is also a secret|%PDF/.test(text(b));
const isOpen = async (v, id) => { const r = await v.ask(page, { id }); assert.ok(r.code === 200 || r.code === 403, `${id}: ${r.code}`); assert.equal(r.code === 200, text(r.body).includes(secret(id)), `${id}: text and status disagree`); return r.code === 200; };
let n = 0; const ok = (cond, what) => { assert.ok(cond, what); n++; };

// 1. LOCKED: a paid guide with no cookie -> 403, and nothing of the guide in the answer (page, PDF, card JSON)
ok(G.GUIDES.filter(g => !g.price).length === 6 && G.GUIDES.filter(g => g.price).length === 10 && G.GUIDES.every(g => g.paidOnly === !!g.price), 'six free guides, ten paid, and paidOnly follows the price');
for (const g of G.GUIDES.filter(g => g.price)) {
  const id = g.id, v = visitor(), r = await v.ask(page, { id });
  ok(r.code === 403 && !leaks(r.body) && r.body.includes(g.title) && !/pdf=1/.test(r.body), `locked page for ${id} leaks nothing`);
  ok(r.headers['cache-control'] === 'private, no-store' && /noindex/.test(r.headers['x-robots-tag']) && /default-src 'none'/.test(r.headers['content-security-policy']) && !r.setCookie, 'locked page: no cache, no index, no script, no cookie');
  ok(r.body.includes(`unlock · $${g.price / 100}`) && !/pick this guide|day pass/i.test(r.body), `locked page for ${id} says unlock and its price`);
  const p = await v.ask(page, { id, pdf: '1' });
  ok(p.code === 403 && !leaks(p.body), `locked PDF for ${id} leaks nothing`);
  const c = await v.ask(page, { id, card: '1' });
  ok(c.code === 403 && JSON.stringify(c.body) === '{"ok":false,"error":"locked"}' && c.headers['cache-control'] === 'private, no-store' && !c.setCookie, `locked card for ${id} is a bare refusal: no tips, no text`);
}
// 1b. FREE: every free guide is open to everyone, with no cookie and no email (owner 12-05): page, card, PDF
for (const g of G.GUIDES.filter(g => !g.price)) {
  const id = g.id, v = visitor(), r = await v.ask(page, { id });
  ok(r.code === 200 && r.body.includes(secret(id)) && !r.setCookie, `free guide ${id} opens with no cookie`);
  ok(r.headers['cache-control'] === 'private, no-store' && /noindex/.test(r.headers['x-robots-tag']) && /default-src 'none'/.test(r.headers['content-security-policy']), 'free page: no cache, no index, no script');
  const c = await v.ask(page, { id, card: '1' });
  ok(c.code === 200 && c.body.ok && c.body.id === id && c.body.name === g.name && c.body.title === g.title && c.body.html.includes(secret(id)) && /noindex/.test(c.headers['x-robots-tag']) && !c.setCookie, `free card ${id} opens with no cookie`);
  ok(c.body.tips.length === 5 && c.body.tips[0].h === `Part 1 of ${id}` && c.body.tips[0].p.startsWith(`Paragraph 1 of ${id}`), `free card ${id} carries one tip per section (its heading and first line)`);
  const p = await v.ask(page, { id, pdf: '1' });
  ok(p.code === 200 && text(p.body).startsWith('%PDF-') && p.headers['content-type'] === 'application/pdf', `free PDF ${id} downloads with no cookie`);
}
{ // a tip is plain text: tags dropped, entities read, the checklist and the sales page left out
  const t = page.tipsOf('<section class="g-page g-cover"><p>cover</p></section><section class="g-page">\n<h2>A &amp; <em>B</em></h2>\n<ul><li>x</li></ul><p>It&#39;s <strong>one</strong>\n line.</p><p>two</p></section>'
    + '<section class="g-page"><h2>Checklist</h2><p>tick</p></section><section class="g-page g-end"><h2>Next</h2><p>Book at <a href="https://teroir.com/talk">teroir.com/talk</a></p></section><section class="g-page"><h2>No text</h2></section>'
    + '<section class="g-page"><h2>Teroir built this into a system</h2><p>Of the 85 tickets, 78 were requests.</p></section><section class="g-page"><h2>Our numbers</h2><p>At Teroir we ran 85 tickets.</p></section>');
  ok(JSON.stringify(t) === JSON.stringify([{ h: 'A & B', p: "It's one line." }]), 'tips are plain text, one per section with a heading and a line; the checklist and the pages about Teroir are not tips');
  for (const id of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) ok((await visitor().ask(page, { id })).code === 404 && (await visitor().ask(page, { id, card: '1' })).code === 404, `${id} is not a guide (404, not an error)`); }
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
  ok(await isOpen(v, OUT) && !(await isOpen(v, A)), 'the buyer opens the guide they bought, and no other upgrade');
  const card = await v.ask(page, { id: OUT, card: '1' });
  ok(card.code === 200 && card.body.tips.length === 5 && card.body.html.includes(secret(OUT)) && (await v.ask(page, { id: A, card: '1' })).code === 403, 'the buyer gets that guide\'s card (tips and text), and no other');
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
  for (const g of G.GUIDES) ok(await isOpen(v, g.id) === (LAB.includes(g.id) || !g.price), `Lab pass: ${g.id} is ${LAB.includes(g.id) || !g.price ? 'open' : 'locked'}`);
  ok((await v.ask(library)).body.passes.join() === 'the-lab', 'the library lists the pass');
  const u = new URL(/Open your library:\n(\S+)/.exec(mails[0].text)[1]);
  ok(u.searchParams.get('k').split(',').length === 1, 'a pass order emails one library link token (the pass)');
  const v2 = visitor(); await v2.ask(library, Object.fromEntries(u.searchParams));
  ok(await isOpen(v2, A) && !(await isOpen(v2, OUT)), 'the emailed pass link opens the Lab guides on another device'); }
{ const v = visitor(); await v.ask(library, { k: G.tokenOf(G.passFor('rooftop-hq', QA)) });
  for (const g of G.GUIDES) ok(await isOpen(v, g.id), `all-access pass: ${g.id} is open`); }
{ const v = visitor(); await v.ask(library, { k: G.tokenOf(G.passFor('free-street', QA, 365)) });
  for (const g of G.GUIDES.filter(g => g.price)) ok(!(await isOpen(v, g.id)), `a Free Street pass does not open ${g.id}`); }
{ // the district page's own check (ww/district.js sends the passes it keeps) signs the device in too
  const v = visitor(), r = await v.ask(district, { d: 'the-lab', k: G.tokenOf(G.passFor('the-lab', QA)) });
  ok(r.code === 200 && r.body.open === true && r.setCookie && await isOpen(v, A) && !(await isOpen(v, OUT)), 'an old district pass link opens its cards');
  const no = await visitor().ask(district, { d: 'the-lab', k: 'junk' });
  ok(no.code === 200 && no.body.open === false && !no.setCookie, 'a bad pass sets nothing');
  const posted = await visitor().ask(library, {}, { method: 'POST', body: { k: [G.tokenOf(G.passFor('the-lab', QA))] } });
  ok(posted.body.kept.join() === 'the-lab' && (await visitor().ask(library, {}, { method: 'POST', body: { k: ['junk'] } })).body.kept.length === 0 && (await visitor().ask(library)).body.kept === undefined, 'the answer names the passes the posted links prove, and only those');
  ok(posted.body.open.join() === LAB.filter(id => G.BY_ID[id]).sort((a, b) => G.GUIDES.findIndex(g => g.id === a) - G.GUIDES.findIndex(g => g.id === b)).join(), 'a kept pass posted from /free opens its guides'); }

// 5. OLD LINKS KEEP WORKING, and now sign the device in
{ const old = await visitor().ask(guide, { t: G.tokenOf(G.linkFor(FREE, QA, 30)) });
  ok(old.code === 200 && text(old.body).startsWith('%PDF-') && text(old.body).includes(secret(FREE)), 'an old free-guide email link still downloads its PDF');
  const v = visitor(), t = G.tokenOf(G.linkFor(OUT, QA, 30)), r = await v.ask(guide, { t });
  ok(r.code === 200 && text(r.body).startsWith('%PDF-') && r.headers['content-type'] === 'application/pdf', 'an emailed PDF link still downloads the PDF');
  ok(r.setCookie && await isOpen(v, OUT) && !(await isOpen(v, A)), 'and opens that guide\'s page on this device');
  const max = Number(/Max-Age=(\d+)/.exec(r.setCookie)[1]);
  ok(max > 29 * 86400 && max <= 30 * 86400, 'a 30-day link gives 30 days, not more');
  ok((await visitor().ask(guide, { t: sign(OUT, QA, -1000) })).code === 410 && (await visitor().ask(guide, { t: 'x.y' })).code === 404, 'ended and bad PDF links are still refused');
  const les = LESSONS['the-lab'][0];
  const lr = await visitor().ask(lesson, { d: 'the-lab', s: les.slug, k: G.tokenOf(G.passFor('the-lab', QA)) });
  ok(lr.code === 200 && lr.body.html === '<p>LESSON-TEXT</p>', 'a lesson still opens with its pass');
  ok((await visitor().ask(lesson, { d: 'the-lab', s: les.slug, k: '' })).code === 403, 'a lesson is still refused without one');
  const two = await v.ask(guide, { t: G.tokenOf(G.linkFor(A, QA, 730)) });
  ok(two.setCookie && await isOpen(v, A) && await isOpen(v, OUT), 'a second link adds to the library (the first guide stays open)'); }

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
  G.BY_ID[FREE].paidOnly = true;                                            // a free guide that asks for the cookie
  ok((await check(true)).code === 500 && (await visitor().ask(page, { id: FREE })).code === 403, 'self-check fails when a free guide is locked');
  G.BY_ID[FREE].paidOnly = false;
  const ex = fs.existsSync; fs.existsSync = p => (String(p).endsWith(`${OUT}.html.enc`) ? false : ex(p));
  ok((await check(true)).code === 500, 'self-check fails when a guide has no page');
  fs.existsSync = ex;
  ok((await check(true)).code === 200, 'and passes again'); }

// 7. a preview address keeps its links under /ww; the real host never does
{ const out = { headers: {} }, res = { setHeader(k, x) { out.headers[k.toLowerCase()] = x; return res; }, removeHeader() {}, status(c) { out.code = c; return res; }, send(x) { out.body = x; return res; }, end() { return res; } };
  await page({ method: 'GET', query: { id: A }, headers: { host: 'x.teroir-site.pages.dev' } }, res);
  ok(out.body.includes('href="/ww/free#guides"') && G.originOf({ headers: { host: 'x.teroir-site.pages.dev' } }) === 'https://x.teroir-site.pages.dev/ww', 'preview links stay on the preview');
  ok(G.originOf({ headers: { host: 'www.wyattworldwide.com' } }) === 'https://www.wyattworldwide.com' && G.originOf({ headers: { host: 'evil.pages.dev' } }) === 'https://teroir.com', 'real and unknown hosts are unchanged'); }

// 8. /api/library is an address on the gate function (the rewrite in vercel.json, which the worker reads)
{ const vj = JSON.parse(real(new URL('../vercel.json', import.meta.url), 'utf8'));
  ok(vj.rewrites.some(r => r.source === '/api/library' && r.destination === '/api/g?lib=1'), '/api/library is rewritten to the gate function');
  const plain = await visitor().ask(page, { id: A, lib: '0' });
  ok(plain.code === 403 && typeof plain.body === 'string', 'only lib=1 reaches the library route'); }

// 9. FREE STREET is open to everyone (owner 12-05: value before email): its page data and its lessons need no pass.
//    Every other district still needs its pass.
{ const r = await visitor().ask(district, { d: 'free-street' });
  ok(r.code === 200 && r.body.open === true && r.body.email === '' && r.body.guides.length === 0 && r.body.reads.length === LESSONS['free-street'].length && !r.setCookie, 'Free Street opens with no pass: its lessons, no email, no downloads, no cookie');
  ok(!/day pass|inbox/i.test(JSON.stringify(r.body.district)), 'Free Street no longer asks for a day pass');
  const les = LESSONS['free-street'][0], lr = await visitor().ask(lesson, { d: 'free-street', s: les.slug });
  ok(lr.code === 200 && lr.body.html === '<p>LESSON-TEXT</p>', 'a Free Street lesson opens with no pass');
  const withPass = await visitor().ask(district, { d: 'free-street', k: G.tokenOf(G.passFor('free-street', QA, 365)) });
  ok(withPass.body.open === true && withPass.body.email === QA && withPass.body.guides.length === 0, 'an old Free Street pass link still opens it');
  for (const d of D.DISTRICTS.filter(d => d.id !== 'free-street' && d.status === 'open')) {
    const shut = await visitor().ask(district, { d: d.id });
    ok(shut.code === 200 && shut.body.open === false && !shut.body.reads && !shut.body.guides, `${d.id} still needs its pass`);
    for (const l of LESSONS[d.id] || []) ok((await visitor().ask(lesson, { d: d.id, s: l.slug })).code === 403, `${d.id} lesson ${l.slug} still needs its pass`);
    ok((await visitor().ask(district, { d: d.id, k: G.tokenOf(G.passFor('free-street', QA, 365)) })).body.open === false, `a Free Street pass does not open ${d.id}`);
  }
  ok(D.DISTRICTS.filter(d => d.free).map(d => d.id).join() === 'free-street' && D.BY_DISTRICT['free-street'].guides.length === 0, 'only Free Street is free, and it holds no guides'); }

// 10. "GET NEW GUIDES FIRST" (api/_news.js behind /api/waitlist?list=news): double opt-in. Nothing is kept until the
//     address is confirmed; a GET (a mail scanner) never confirms; a QA address writes nothing on the live site.
{ const news = (query, opt) => visitor().ask(waitlist, { list: 'news', ...query }, opt);
  const reset = () => { mails = []; rows = []; customers = []; stripeWrites = []; storeCalls = 0; };
  const WHO = 'reader@example.org';
  reset();
  const sent = await news({}, { method: 'POST', body: { email: ` ${WHO.toUpperCase()} `, src: 'qa-box', t: Date.now() - 9000 } });
  ok(sent.code === 200 && sent.body.ok === true && mails.length === 1 && mails[0].to.join() === WHO && mails[0].subject === 'Confirm your email for new guides', 'the box sends one confirm email, to the address typed');
  ok(stripeWrites.length === 0 && storeCalls === 0 && customers.length === 0, 'nothing is kept before the address is confirmed');
  const link = new URL(/https:\/\/\S+list=news\S+/.exec(mails[0].text)[0]), q = Object.fromEntries(link.searchParams);
  ok(link.origin === 'https://www.wyattworldwide.com' && link.pathname === '/api/waitlist' && q.list === 'news' && NEWS.read(q.c).email === WHO && NEWS.read(q.c).src === 'qa-box', 'the email carries a signed confirm link');
  ok(mails[0].idem && mails[0].idem === (await news({}, { method: 'POST', body: { email: WHO } }), mails[1].idem), 'a second send the same day repeats the mail key (the mail service drops the repeat)');
  const seen = await news(q);
  ok(seen.code === 200 && /<form method="post"/.test(seen.body) && /Confirm my email/.test(seen.body) && stripeWrites.length === 0 && storeCalls === 0, 'opening the link (a GET) shows a button and confirms nothing');
  ok(/noindex/.test(seen.headers['x-robots-tag']) && seen.headers['cache-control'] === 'no-store' && seen.headers['referrer-policy'] === 'same-origin' && /default-src 'none'/.test(seen.headers['content-security-policy']) && /frame-ancestors 'none'/.test(seen.headers['content-security-policy']), 'the confirm page is not cached, not indexed, runs no script, cannot be framed, and sends no referrer out');
  const yes = await news(q, { method: 'POST' });
  ok(yes.code === 200 && /on the list/.test(yes.body) && customers.length === 1 && customers[0].email === WHO && customers[0].metadata.news === 'on' && customers[0].metadata.news_src === 'qa-box' && customers[0].metadata.unsub === undefined, 'the button confirms: a mark on the customer, and the opt-out mark is untouched');
  ok(storeCalls === 1 && rows[0].includes(WHO) && rows[0].includes('New guides list') && mails.length === 2, 'and one row in the notices feed, with no email to anyone');
  const again = await news(q, { method: 'POST' });
  ok(again.code === 200 && stripeWrites.length === 1 && storeCalls === 1, 'confirming twice writes once');
  // an address that is already a customer (a buyer who opted out of marketing): the mark is added, unsub is left as it is
  reset(); customers.push({ id: 'cus_buyer', email: WHO, metadata: { unsub: '1', free_guide: 'x' } });
  await news(q, { method: 'POST' });
  ok(stripeWrites.length === 1 && stripeWrites[0].id === 'cus_buyer' && customers.length === 1 && customers[0].metadata.news === 'on' && customers[0].metadata.unsub === '1' && !('metadata[unsub]' in stripeWrites[0]), 'an existing customer gets the mark; their opt-out is not cleared');
  // refusals
  reset();
  const tok = (d, e, ms) => sign(d, e, ms);
  for (const [what, c] of Object.entries({ 'an ended link': tok('news', WHO, -1000), 'a guide link': G.tokenOf(G.linkFor(A, WHO, 30)), 'a pass': G.tokenOf(G.passFor('the-lab', WHO)), 'an unsubscribe-style link': tok('unsub', WHO, 864e5),
    'a link with no email': tok('news', 'nobody', 864e5), 'a changed link': q.c.slice(0, -2) + (q.c.endsWith('AA') ? 'BB' : 'AA'), 'junk': 'a.b', 'nothing': '' })) {
    const g = await news({ c }), p = await news({ c }, { method: 'POST' });
    ok(g.code === 400 && p.code === 400 && stripeWrites.length === 0 && storeCalls === 0, `${what} confirms nothing`);
  }
  // the confirm link is not a key to anything else
  { const v = visitor(), r = await v.ask(library, { k: q.c, to: A }), p = await v.ask(library, {}, { method: 'POST', body: { k: [q.c] } });
    ok(!r.setCookie && !p.setCookie && p.body.open.length === 0 && !(await isOpen(v, A)) && (await visitor().ask(district, { d: 'the-lab', k: q.c })).body.open === false && (await visitor().ask(guide, { t: q.c })).code !== 200, 'a confirm link opens no guide, no pass and no download'); }
  for (const [what, body] of Object.entries({ 'a bad address': { email: 'not-an-email' }, 'no address': {}, 'a header in the address': { email: 'a@b.co\nBcc: x@y.co' } })) {
    const r = await news({}, { method: 'POST', body });
    ok(r.code === 400 && r.body.error === 'email' && mails.length === 0, `${what} sends nothing`);
  }
  { const r = await news({}, { method: 'POST', body: { email: WHO, website: 'http://spam' } });
    ok(r.code === 200 && r.body.ok === true && mails.length === 0, 'a filled trap field gets a quiet yes and no email'); }
  // a real person is never dropped in silence: too fast is said out loud; a phone clock that runs ahead still gets the email
  { const fast = await news({}, { method: 'POST', body: { email: WHO, t: Date.now() - 300 } });
    ok(fast.code === 429 && fast.body.ok === false && fast.body.error === 'fast' && mails.length === 0, 'a submit within 2.5 s is told to tap again (never a silent yes)');
    for (const [what, t] of Object.entries({ 'a phone clock 60 s ahead': Date.now() + 60000 - 20000, 'a phone clock a day ahead': Date.now() + 864e5, 'no time at all': undefined, 'a time that is not a number': 'x', 'a slow typist': Date.now() - 20000 })) {
      mails = []; const r = await news({}, { method: 'POST', body: { email: WHO, t } });
      ok(r.code === 200 && r.body.ok === true && mails.length === 1, `${what}: the confirm email goes`);
    }
    mails = []; }
  // one person, one confirm email a day: the mail key ignores a +tag and gmail dots
  { const key = async email => { mails = []; await news({}, { method: 'POST', body: { email } }); return mails[0].idem; };
    ok(await key('some.one+1@gmail.com') === await key('someone+2@gmail.com') && await key('a+1@example.org') === await key('a@example.org') && await key('a@example.org') !== await key('b@example.org'), 'a +tag or a gmail dot does not make a new person');
    mails = []; }
  // one network, a few confirm emails a day (the box cannot be used to mail many addresses); the count holds no address
  { const from = (email, ip) => { const out = { headers: {} }, res = { setHeader(k, x) { out.headers[k.toLowerCase()] = x; return res; }, status(c) { out.code = c; return res; }, json(j) { out.body = j; return res; }, send(x) { out.body = x; return res; }, end() { return res; } };
      return quiet(() => waitlist({ method: 'POST', query: { list: 'news' }, body: { email }, headers: { host: 'www.wyattworldwide.com', 'content-type': 'application/json', 'x-forwarded-for': ip } }, res)).then(() => out); };
    reset(); counts = {};
    for (let i = 1; i <= NEWS.PER_NET; i++) ok((await from(`p${i}@example.org`, '203.0.113.9')).code === 200, `network: email ${i} of ${NEWS.PER_NET} goes`);
    const over = await from('p99@example.org', '203.0.113.9');
    ok(over.code === 429 && over.body.error === 'busy' && mails.length === NEWS.PER_NET, 'one more from the same network is refused, out loud');
    ok((await from('p99@example.org', '203.0.113.10')).code === 200 && mails.length === NEWS.PER_NET + 1, 'another network is not held back');
    for (let i = 1; i <= NEWS.PER_NET; i++) await from(`v${i}@example.org`, `2001:db8:1:2:${i.toString(16)}::1`);
    ok((await from('v99@example.org', '2001:db8:1:2:ffff::9')).code === 429 && (await from('v99@example.org', '2001:db8:1:3::9')).code === 200, 'an IPv6 sender is counted by its block, not by each address in it');
    // the same block written the short way: 2001:db8::<n>:1 is 2001:db8:0:0:0:0:<n>:1, so every one of these is block 2001:db8:0:0
    for (let i = 1; i <= NEWS.PER_NET; i++) await from(`s${i}@example.org`, `2001:db8::${i.toString(16)}:1`);
    ok((await from('s99@example.org', '2001:db8::ff:9')).code === 429 && (await from('s98@example.org', '2001:0db8:0000:0000:1:2:3:4')).code === 429 && (await from('s97@example.org', '2001:db8:0:1::9')).code === 200,
      'an IPv6 block is the same block however its addresses are written ("::" and leading zeros), and the next block is not held back');
    { const b6 = NEWS.block6; ok(b6('2001:db8::5:1') === '2001:db8:0:0' && b6('2001:db8:1:2:ffff::9') === '2001:db8:1:2' && b6('::ffff:203.0.113.7') === '203.0.113.7' && b6('fe80::1%eth0') === 'fe80:0:0:0' && b6('1::2::3') === '1::2::3', 'block6: written out in full first; an IPv4 address inside IPv6 is that IPv4 address; a broken address is left whole'); }
    ok(rows.length > 0 && rows.every(r => !/@|example\.org|203\.0\.113/.test(r)), 'the count keeps no address and no IP');
    storeDown = true; const still = await from('p1@example.org', '203.0.113.9'); storeDown = false;
    ok(still.code === 200, 'with the store down the sign-up still goes (the per-address rule still holds)');
    reset(); counts = {}; }
  ok((await news({})).code === 405 && (await news({ c: q.c }, { method: 'DELETE' })).code === 405, 'only POST signs up; only GET and POST reach the confirm link');
  mailFails = true;
  const down = await news({}, { method: 'POST', body: { email: WHO } });
  ok(down.code === 502 && down.body.ok === false && down.body.error === 'send', 'a mail failure is told to the visitor, not hidden');
  mailFails = false;
  // no script: the plain form post lands back on the page
  { const out = { headers: {} }, res = { setHeader(k, x) { out.headers[k.toLowerCase()] = x; return res; }, status(c) { out.code = c; return res; }, json(j) { out.body = j; return res; }, send(x) { out.body = x; return res; }, end() { return res; } };
    await quiet(() => waitlist({ method: 'POST', query: { list: 'news' }, body: { email: WHO }, headers: { host: 'www.wyattworldwide.com', 'content-type': 'application/x-www-form-urlencoded' } }, res));
    ok(out.code === 303 && out.headers.location === 'https://www.wyattworldwide.com/free?news=sent#news', 'a plain form post goes back to the page'); }
  // a preview keeps its links on the preview; /api is never under /ww
  ok(NEWS.linkFor({ headers: { host: 'x.teroir-site.pages.dev' } }, WHO, '').startsWith('https://x.teroir-site.pages.dev/api/waitlist?list=news&c='), 'a preview confirm link stays on the preview');
  // QA on the live site: the email and the pages work, nothing is written
  reset(); process.env.STRIPE_SECRET_KEY = 'sk_live_x';
  await news({}, { method: 'POST', body: { email: QA } });
  const qc = new URL(/https:\/\/\S+list=news\S+/.exec(mails[0].text)[0]).searchParams.get('c'), qa = await news({ c: qc }, { method: 'POST' });
  ok(mails.length === 1 && qa.code === 200 && /on the list/.test(qa.body) && stripeWrites.length === 0 && storeCalls === 0 && customers.length === 0, 'a QA address on the live site writes nothing and notifies nobody');
  process.env.STRIPE_SECRET_KEY = 'sk_test_x';
  // the waitlist function still serves its own lists
  ok(require('../api/_news.js') !== waitlist && (await visitor().ask(waitlist, {}, { method: 'GET' })).code === 405, 'the waitlist address without list=news is still the waitlist'); }

// 11. THE PAGE: what ww/free.html must and must not say now (the cards themselves are checked by scripts/guide_counts.py)
{ const html = real(new URL('../ww/free.html', import.meta.url), 'utf8'), js = real(new URL('../ww/free.js', import.meta.url), 'utf8');
  ok(!/pick this guide|day pass|share with 3|id="gd-form"|\/api\/claim"/i.test(html), 'the page has no "pick this guide", no day pass, no claim form, no share block');
  ok((html.match(/type="email"/g) || []).length === 1 && html.includes('action="/api/waitlist?list=news"') && html.includes('get new guides first.'), 'the only email ask on the page is the "new guides" box');
  const PM = /property manag|tenant|landlord/i;   // the personal-brand shelf leaves the property-management guide off (scripts/guide_counts.py)
  for (const g of G.GUIDES.filter(g => PM.test(`${g.title} ${g.blurb}`))) ok(!html.includes(`data-guide="${g.id}"`) && !html.includes(`/g/${g.id}"`), `${g.id}: not on the personal shelf`);
  for (const g of G.GUIDES.filter(g => !PM.test(`${g.title} ${g.blurb}`))) ok(html.includes(`<h2>${g.name}</h2>`) && (g.price ? html.includes(`data-guide="${g.id}" data-label=`) && !html.includes(`href="/g/${g.id}"`) : html.includes(`<a class="btn-ghost gc-go" href="/g/${g.id}">unlock `)), `${g.id}: its name is on its card, and ${g.price ? 'it sells' : 'it opens with a plain link too'}`);
  ok((html.match(/data-free>/g) || []).length === G.GUIDES.filter(g => !g.price && !PM.test(`${g.title} ${g.blurb}`)).length && (html.match(/>unlock · <span class="gc-amt">\$\d+<\/span>/g) || []).length === 10 && html.includes('unlock all · <span class="gc-amt">$499</span>'), 'each free card on the shelf says unlock, ten say unlock and a price, one says unlock all');
  ok(!leaks(html) && !leaks(js) && !/"tips"|gc-tiplist">/.test(html), 'no guide text or tips are in the page or its script');
  ok(!/teroir/i.test(html.replace(/https:\/\/teroir\.com\/privacy/g, '')), 'the personal-brand shop names no Teroir (the privacy policy link aside)'); }

fs.readFileSync = real; fs.existsSync = exists;
console.log(`library: ${n} checks pass (locked pages leak nothing, free guides open with no cookie, paid unlock, passes, old links, ${Object.keys(badCookies).length} bad cookies and ${Object.keys(badLinks).length} bad links refused, Free Street open, new-guides box is double opt-in, self-check catches a broken lock)`);
