// node cloudflare/test_reading.mjs : the READING pages of wyattworldwide.com (ww/read.css): the log built by
// scripts/blog_build.js, the 404 page, and the pages the worker writes on api/_room.js (the guide reader, a locked
// guide, confirm, unsubscribe, a download link that does not work). Run in the deploy. It keeps four promises:
//   one look    read.css's palette holds the same values as ww/tokens.css and the dot world's own colours
//   efficient   a reading page is its HTML plus ONE stylesheet: no script file, no web-font or other outside request,
//               and both stay inside a size budget
//   comfortable every heading and sign can be drawn by the dot font (no letter falls back to another font); motion
//               is off under reduced motion
//   his words   every built log page is exactly what the template makes from its post (nothing hand-edited, nothing stale)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let n = 0;
const ok = (cond, what) => { if (!cond) { console.error(`FAIL: ${what}`); process.exit(1); } n++; };

const css = read('ww/read.css'), tokens = read('ww/tokens.css'), portal = read('ww/portal/portal.css');
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
const valueOf = (sheet, name) => { const m = new RegExp(`(?:^|[;{\\s])${name}\\s*:\\s*([^;}]+)`).exec(noComments(sheet)); return m ? m[1].trim().replace(/\s+/g, ' ').toLowerCase() : null; };

// ---- one look
for (const name of ['--ink', '--cream', '--muted', '--coral', '--peach', '--pink', '--cyan', '--line-dim', '--edge', '--text-label', '--track-label']) {
  const a = valueOf(css, name), b = valueOf(tokens, name);
  ok(a && b && a.replace(/ /g, '') === b.replace(/ /g, ''), `read.css ${name} (${a}) is ww/tokens.css's (${b})`);
}
ok(valueOf(css, '--dot-night') === '#0b0a12' && portal.includes('#0b0a12'), "the night is the portal screen's own colour");
// the status line's colours, once the world's portal.css carries a status line (shared renderer, 12-06)
if (portal.includes('.portal-status')) for (const name of ['--dot-dim', '--dot-amber', '--dot-lit']) ok(portal.includes(valueOf(css, name)), `read.css ${name} is a colour of the portal's status line`);

// ---- efficient: the stylesheet
const bare = noComments(css);
ok(!/@import/.test(bare) && [...bare.matchAll(/url\(([^)]*)\)/g)].every(m => m[1].startsWith('data:font/woff2;base64,')), 'read.css asks for nothing: no @import, no url() but the font inside it');
const font = /url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\)/.exec(css);
ok(font && Buffer.from(font[1], 'base64').equals(fs.readFileSync(path.join(ROOT, 'scripts/ww_read/dots.woff2'))), 'the dot font inside read.css is scripts/ww_read/dots.woff2 (made by dotfont.py)');
const gz = s => zlib.gzipSync(s, { level: 9 }).length;
ok(css.length <= 24000 && gz(css) <= 8000, `read.css stays small (${css.length} bytes, ${gz(css)} gzipped; budget 24000 / 8000)`);
ok(/prefers-reduced-motion:\s*reduce\)\s*\{[^}]*view-transition[^}]*animation:none/.test(bare), 'reduced motion: the room-to-room transition is off');
ok(!/animation:[^;}]*infinite/.test(bare), 'nothing on a reading page moves on its own');
ok(/@view-transition\{navigation:auto\}/.test(bare), 'rooms opt in to the page transition (browsers without it load the page plainly)');

// ---- the pages
const chars = new Set([...read('scripts/ww_read/dotfont.chars.txt')]);
const TEXT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ' };
const text = h => h.replace(/<[^>]+>/g, '').replace(/&(#39|[a-z]+);/g, (m, k) => TEXT[k] ?? m);
function checkPage(name, html, { budget = 14000, sheets: want = ['/ww/read.css'], pictures = [] } = {}) {
  const head = html.slice(0, html.indexOf('</head>'));
  const sheets = [...head.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].map(m => /href="([^"]+)"/.exec(m[0])[1]);
  ok(sheets.join() === want.join(), `${name}: its stylesheets are ${want.join(' + ')} and no other (found ${sheets.join(', ') || 'none'})`);
  ok(!/<script(?![^>]*type="application\/ld\+json")/.test(html), `${name}: no script`);
  ok(!/fonts\.g(oogleapis|static)\.com|rel="preconnect"/.test(html), `${name}: no web-font request`);
  ok(!/<img\b|<video\b|<canvas\b|<iframe\b/.test(pictures.reduce((h, src) => h.replace(new RegExp(`<img src="${src.replace(/[.]/g, '\\.')}"[^>]*>`, 'g'), ''), html).replace(/<div class="post-body[\s\S]*<\/div>(?=[\s\S]*<\/article>)/, '')), `${name}: no image, video or canvas in the page's frame` + (pictures.length ? ` (but its own ${pictures.length} pictures)` : ''));
  ok(!/\sstyle="/.test(html), `${name}: no inline styles`);
  ok(html.length <= budget || /class="post-body/.test(html), `${name}: the frame is small (${html.length} bytes)`);
  ok(/<header class="top">[\s\S]*class="band[\s\S]*class="sign"[\s\S]*<nav class="bar"/.test(html) && /<main id="main" class="sheet">/.test(html) && /<a class="skip" href="#main">/.test(html), `${name}: the room's frame (band, ways out, sheet, skip link)`);
  ok((html.match(/<h1\b/g) || []).length === 1, `${name}: one h1`);
  // words in the frame: one or two each
  for (const nav of html.match(/<nav\b[\s\S]*?<\/nav>/g) || []) for (const a of nav.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) || []) {
    const words = text(a).trim().split(/\s+/).filter(Boolean);
    ok(words.length >= 1 && words.length <= 2, `${name}: a way out is one or two words ("${text(a).trim()}")`);
  }
  // every letter a dot heading or sign needs is in the dot font
  const dotted = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>|<h2\b[^>]*>([\s\S]*?)<\/h2>|class="sign">([\s\S]*?)<\/span>\s*<\/(?:a|h1|button)>|class="(?:price|dots)">([\s\S]*?)<\/p>/g)].map(m => text(m[1] ?? m[2] ?? m[3] ?? m[4]));
  ok(dotted.length >= 1, `${name}: has dot letters`);
  for (const t of dotted) { const miss = [...t].filter(c => c !== '\n' && !chars.has(c)); ok(!miss.length, `${name}: the dot font draws every letter of "${t.trim().slice(0, 60)}" (missing ${JSON.stringify(miss.join(''))})`); }
}

// ---- the log: built pages are exactly what the template makes from the posts
const B = require('../scripts/blog_build.js');
const bad = B.stale(ROOT);
ok(bad.length === 0, `every built log page matches its post and the template (not: ${bad.join(', ')}); run node scripts/blog_build.js`);
{ // a post that does not parse changes nothing on disk (the pages are made before any is removed); a page with no post goes
  const os = require('node:os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ww-log-')), bd = path.join(tmp, B.BD);
  try {
    fs.cpSync(path.join(ROOT, B.BD), bd, { recursive: true });
    const all = () => fs.readdirSync(bd).filter(f => /\.(html|xml)$/.test(f)).sort().map(f => `${f}:${fs.readFileSync(path.join(bd, f), 'utf8').length}`).join();
    const before = all();
    fs.writeFileSync(path.join(bd, 'posts', '2099-01-01-broken.md'), 'no front matter here\n');
    let threw = false; try { B.build(tmp); } catch { threw = true; }
    ok(threw && all() === before, 'a broken post stops the build and every page is still there');
    fs.unlinkSync(path.join(bd, 'posts', '2099-01-01-broken.md'));
    fs.writeFileSync(path.join(bd, 'gone-post.html'), 'x');
    B.build(tmp);
    ok(!fs.existsSync(path.join(bd, 'gone-post.html')) && all() === before && B.stale(tmp).length === 0, 'a good build removes a page with no post and leaves the rest as built');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
// on a post the band is a big way back to tap; it is the same link as the bar's "log", so it is out of the keyboard's and a screen reader's way
ok(/<a class="band band-s" href="\/blog" aria-hidden="true" tabindex="-1">/.test(read(`${B.BD}/${B.pages(ROOT).posts[0].slug}.html`)), 'a post: the band link is not a second "log" for keyboard or screen reader');
const { files, posts } = B.pages(ROOT);
ok(posts.length >= 13, 'the log has its posts');
for (const [name, html] of Object.entries(files)) if (name.endsWith('.html')) checkPage(`blog/${name}`, html);
for (const p of posts) {
  const html = files[`${p.slug}.html`];
  ok(html.includes(`<div class="post-body">\n${B.md(p.body)}\n  </div>`), `blog/${p.slug}: the post's words are its markdown, untouched`);
  ok(files['index.html'].includes(`<a href="/blog/${p.slug}">`), `blog index links ${p.slug}`);
}
// the instrument: a page that breaks the promises is caught
{
  const good = files['index.html'];
  const caught = fn => { const exit = process.exit, err = console.error; let hit = false; process.exit = () => { hit = true; throw new Error('x'); }; console.error = () => {};
    try { fn(); } catch { } process.exit = exit; console.error = err; return hit; };
  const before = n;
  ok(caught(() => checkPage('x', good.replace('</head>', '<script src="/ww/realm.js" defer></script></head>'))), 'control: a script is caught');
  ok(caught(() => checkPage('x', good.replace('</head>', '<link rel="stylesheet" href="/ww/tokens.css"></head>'))), 'control: a second stylesheet is caught');
  ok(caught(() => checkPage('x', good.replace('>guides</a>', '>all the free guides</a>'))), 'control: a wordy way out is caught');
  ok(caught(() => checkPage('x', good.replace('<span class="sign">log</span>', '<span class="sign">lög</span>'))), 'control: a letter the dot font lacks is caught');
  n = before + 4;
}

// ---- the 404 page (static; Pages serves ww/404.html for anything missing under /ww/, so on wyattworldwide.com)
{
  const html = read('ww/404.html');
  checkPage('404', html);
  ok(/<meta name="robots" content="noindex">/.test(html) && /<a class="door" href="\/">/.test(html), '404: not indexed, and a door home');
}

// ---- /ig (static, 12-14): the Instagram bio link. The guides as a plain list for the in-app browser: no script, no 3D,
// served AT /ig (no redirect), every guide but the property-management one, each a link to its page or a form to Checkout.
{
  const html = read('ww/ig.html'), cat = require('../api/_catalog.js'), vj = JSON.parse(read('vercel.json'));
  checkPage('/ig', html);
  ok(!vj.redirects.some(r => /^\/ig(\/|$)/.test(r.source)) && !(vj.rewrites || []).some(r => /^\/ig(\/|$)/.test(r.source)), '/ig: served at its own address (no redirect or rewrite takes it elsewhere)');
  ok(/<meta name="robots" content="noindex">/.test(html) && !/data-scene|data-3d|class="portal|<canvas|\/ww\/3d\//.test(html), '/ig: not indexed (it repeats /free), and nothing of the 3D world');
  const body = text(html.slice(html.indexOf('<body')));
  ok(!/teroir|property|tenant|landlord/i.test(body), '/ig: no Teroir or property management in what the page says');
  for (const g of cat.GUIDES) {
    const pm = /property manag|tenant|landlord/i.test(`${g.name} ${g.title} ${g.blurb}`);
    const free = html.includes(`<a href="/g/${g.id}">`), paid = html.includes(`<input type="hidden" name="item" value="${g.id}"><input type="hidden" name="src" value="ig-bio"><button type="submit">`);
    if (pm) ok(!free && !paid && !html.includes(g.id), `/ig: ${g.id} (property management) is not listed`);
    else ok(g.price ? paid && !free : free && !paid, `/ig: ${g.id} is listed as ${g.price ? 'a Checkout button' : 'a link to its page'}`);
  }
  ok(html.includes('<input type="hidden" name="item" value="bundle"><input type="hidden" name="src" value="ig-bio">'), '/ig: the all-access pass is there too');
  ok((html.match(/<form /g) || []).length === (html.match(/<form action="\/api\/checkout" method="post">/g) || []).length, '/ig: every form goes to Checkout, as a plain post');
  ok(/\.shelf a,\.shelf button\{[^}]*min-height:44px/.test(css), '/ig: every row is at least 44 px to tap');
}

// ---- /card (static, 12-14): the QR code on his metal business card. His name, "save contact" (the vCard), his socials and
// his sites. Plain for a phone camera or an in-app browser: no script, no 3D, served AT /card, his personal brand only.
{
  const html = read('ww/card.html'), vj = JSON.parse(read('vercel.json'));
  checkPage('/card', html);
  ok(!vj.redirects.some(r => /^\/card(\/|$)/.test(r.source)) && !(vj.rewrites || []).some(r => /^\/card(\/|$)/.test(r.source)), '/card: served at its own address (no redirect or rewrite takes it elsewhere)');
  ok(!/data-scene|data-3d|class="portal|<canvas|\/ww\/3d\//.test(html), '/card: nothing of the 3D world');
  const body = text(html.slice(html.indexOf('<body')));
  ok(!/teroir|property|tenant|landlord/i.test(body), '/card: no Teroir or property management in what the page says');
  ok(!/href="(?:tel|mailto|sms):/.test(html) && !/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(html.slice(html.indexOf('<body')).replace(/<[^>]+>/g, ' ')), '/card: no phone or email on the page');
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  const at = s => main.indexOf(s);
  ok(at('<h1>wyatt horton</h1>') >= 0 && at('<h1>wyatt horton</h1>') < at('<a class="door" href="/wyatt.vcf"') && at('<a class="door" href="/wyatt.vcf"') < at('id="social-h"') && at('id="social-h"') < at('id="sites-h"'),
    '/card: top to bottom, his name, then "save contact", then socials, then sites');
  for (const u of ['https://www.instagram.com/_wyattworldwide_/', 'https://www.youtube.com/channel/UCNuHk2QIYh6yZo_xX4RPTYA', 'https://www.tiktok.com/@wyatt.hortton', 'https://x.com/WyattHorton'])
    ok(main.includes(`<a href="${u}" rel="me noopener">`), `/card: links ${u}`);
  ok(main.includes('<a href="/ig">') && main.includes('<a href="/">'), '/card: links the free guides (/ig) and the home page');
  ok(!/<a class="door"[^>]*\sdownload\b/.test(html), '/card: "save contact" has no download attribute (iPhone Safari would save a file, not open the add-contact sheet)');
  // 12-15 (owner): all centred, every link a raised key that presses down, heavier dot words. Scoped to body.qr-card so /ig and
  // the other reading pages keep their look.
  ok(/<body class="[^"]*\bqr-card\b/.test(html), '/card: the body carries qr-card (the card-only look)');
  const cardRules = bare.match(/[^{}]*\{[^{}]*\}/g).filter(r => /qr-card/.test(r.slice(0, r.indexOf('{'))));
  ok(cardRules.every(r => r.slice(0, r.indexOf('{')).split(',').every(sel => sel.trim().startsWith('.qr-card '))), '/card: every card-only rule is scoped under .qr-card');
  const rule = sel => cardRules.filter(r => r.slice(0, r.indexOf('{')).split(',').map(x => x.trim()).includes(sel)).map(r => r.slice(r.indexOf('{'))).join('');
  ok(/text-align:center/.test(rule('.qr-card .sheet')), '/card: everything centred');
  ok(/box-shadow:[^;}]*0 6px 0/.test(rule('.qr-card .shelf a')) && /box-shadow:[^;}]*0 7px 0/.test(rule('.qr-card .door')) && /translateY\(6px\)/.test(rule('.qr-card .shelf a:active')) && /translateY\(6px\)/.test(rule('.qr-card .door:active')), '/card: the links and "save contact" are raised keys that press down');
  ok(/min-height:(6\d|7\d)px/.test(rule('.qr-card .shelf a')) && /min-height:(6\d|7\d)px/.test(rule('.qr-card .door')), '/card: every key is a big tap target (64px or more)');
  ok(['.qr-card h1', '.qr-card .shelf-h', '.qr-card .door .sign'].every(sel => /-webkit-text-stroke:\.0\d+em/.test(rule(sel))), '/card: the dot words (name, socials, sites, save contact) are drawn heavier');
  const vh = vj.headers.filter(h => h.source === '/wyatt.vcf' || h.source === '/ww/wyatt.vcf');
  ok(vh.length === 2 && vh.every(h => h.headers.some(x => x.key === 'Content-Type' && /^text\/vcard\b/.test(x.value))), '/card: the vCard is served as text/vcard, at /wyatt.vcf and /ww/wyatt.vcf');
}

// ---- /aircats (static, 12-16): the Instagram bio link for AirCats, Wyatt's grandma's handmade mic wind covers. /ig's plain
// frame and /card's raised key: no script, no 3D. "buy" is the Stripe Payment Link; after paying, Stripe sends the buyer to
// /aircats/thanks. The pictures are AI preview renders and must say so. His personal brand: no Teroir, no phone or address.
{
  const html = read('ww/aircats.html'), thanks = read('ww/aircats/thanks.html'), vj = JSON.parse(read('vercel.json'));
  const PICS = ['/ww/aircats/beanie.webp', '/ww/aircats/wrap.webp', '/ww/aircats/wrap-on.webp'];
  checkPage('/aircats', html, { pictures: PICS });
  checkPage('/aircats/thanks', thanks);
  for (const [name, page] of [['/aircats', html], ['/aircats/thanks', thanks]]) {
    const body = page.slice(page.indexOf('<body'));
    ok(!vj.redirects.some(r => r.source.startsWith('/aircats')) && !(vj.rewrites || []).some(r => r.source.startsWith('/aircats')), `${name}: served at its own address`);
    ok(/<body class="[^"]*\bqr-card\b[^"]*\baircats\b/.test(page), `${name}: /card's look (qr-card) plus its own (aircats)`);
    ok(!/data-scene|data-3d|class="portal|<canvas|\/ww\/3d\//.test(page), `${name}: nothing of the 3D world`);
    ok(!/teroir|property|tenant|landlord/i.test(text(body)) && !/teroir/i.test(body), `${name}: no Teroir or property management (his personal brand)`);
    ok(!/href="(?:tel|mailto|sms):/.test(page) && !/\d{3}[) .-]+\d{3}[ .-]\d{4}/.test(text(body)) && !/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(text(body)), `${name}: no phone or email`);
    ok(!/\bapple\b[^<]*(logo|®|™)|apple-logo|/i.test(page), `${name}: no Apple logo or mark`);
  }
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>')), words = text(main);
  const buy = [...main.matchAll(/<a class="door" href="([^"]+)"/g)].map(m => m[1]);
  ok(buy.length === 1 && /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+$/.test(buy[0]), `/aircats: one big "buy" key, to the Stripe Payment Link (found ${buy.join(' ')})`);
  ok(/<a class="door"[^>]*><span class="sign">buy<\/span><\/a>/.test(main), '/aircats: the key says "buy" in dots (the /card key)');
  ok(main.includes('<p class="price">$10 + shipping</p>'), '/aircats: the price is "$10 + shipping"');
  ok(/for the mic on wired Apple EarPods/.test(words) && /Not made by or affiliated with Apple\./.test(words), '/aircats: "for wired Apple EarPods" (naming what it fits), and not affiliated with Apple');
  ok(!/EarPods(?:'s|’s|\s+(?:wind|cover|cat|case))/i.test(words) && !/\bEarpods\b|\bearpod\b/.test(words), '/aircats: "EarPods" only as the name of what it fits, spelled as Apple does');
  ok(/Beanie/.test(words) && /Wrap/.test(words) && /Velcro/.test(words), '/aircats: the two styles, Beanie and Wrap (Velcro)');
  ok(/Handmade — ships in about 1–2 weeks\./.test(words) && /US only\./.test(words), '/aircats: handmade, ships in about 1–2 weeks, US only');
  ok(/<figcaption class="note">Preview render — real photos coming<\/figcaption>/.test(main), '/aircats: the pictures are labelled as preview renders');
  const imgs = [...main.matchAll(/<img\b[^>]*>/g)].map(m => m[0]);
  ok(imgs.length === PICS.length && imgs.every((t, i) => t.includes(`src="${PICS[i]}"`) && /\swidth="\d+" height="\d+"/.test(t) && /alt="Preview render: /.test(t)), '/aircats: each picture has its size (no jump) and an alt that says it is a render');
  for (const p of PICS) { const f = path.join(ROOT, p.slice(1)), b = fs.readFileSync(f); ok(b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' && b.length <= 20000, `/aircats: ${p} is a small webp (${b.length} bytes)`); }
  ok(/<h1>thank you<\/h1>/.test(thanks) && /ships in about 1–2 weeks/.test(text(thanks)) && thanks.includes('<a href="/aircats">'), '/aircats/thanks: thanks, when it ships, and a way back');
  const arule = sel => bare.match(/[^{}]*\{[^{}]*\}/g).filter(r => r.slice(0, r.indexOf('{')).split(',').map(x => x.trim()).includes(sel)).map(r => r.slice(r.indexOf('{'))).join('');
  ok(bare.match(/[^{}]*\{[^{}]*\}/g).filter(r => /\.aircats\b/.test(r.slice(0, r.indexOf('{')))).every(r => r.slice(0, r.indexOf('{')).split(',').every(sel => sel.trim().startsWith('.aircats '))), '/aircats: every aircats-only rule is scoped under .aircats');
  ok(/grid-template-columns:1fr 1fr/.test(arule('.aircats .styles')) && /height:auto/.test(arule('.aircats img')), '/aircats: the two styles side by side, pictures scale to the column');
}

// ---- the pages the worker writes. Stand-in guide files under this test's own key; Stripe, mail and the store are stubs.
const crypto = require('node:crypto');
Object.assign(process.env, { GUIDE_KEY: crypto.randomBytes(32).toString('hex'), STRIPE_SECRET_KEY: 'sk_test_x', RESEND_API_KEY: 'k', KV_REST_API_URL: 'https://store.test', KV_REST_API_TOKEN: 't' });
const G = require('../api/_guides.js'), R = require('../api/_room.js');
const stand = id => `<section class="g-page g-cover">\n<p>Cover of ${id}.</p>\n</section>\n<section class="g-page">\n<h2>Part one of ${id}</h2>\n<p>Text.</p>\n<div class="tpl"><div class="tl">Template: x</div><pre><code>do [this]\n</code></pre></div>\n</section>`;
const realRead = fs.readFileSync;
fs.readFileSync = (p, ...a) => { const m = /\/guides\/([\w-]+)\.(pdf|html)\.enc$/.exec(String(p)); return m ? G.encrypt(m[2] === 'pdf' ? Buffer.from('%PDF-1.7') : zlib.gzipSync(stand(m[1]))) : realRead(p, ...a); };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ data: [] }), text: async () => '{}' });
const ask = async (h, query, { method = 'GET', host = 'www.wyattworldwide.com' } = {}) => {
  const o = { headers: {} }, res = { setHeader(k, v) { o.headers[k.toLowerCase()] = v; return res; }, removeHeader() { return res; }, status(c) { o.code = c; return res; }, send(b) { o.body = b; return res; }, json(b) { o.body = JSON.stringify(b); return res; }, end() { return res; } };
  await h({ method, query, headers: { host }, body: {} }, res); return o;
};
const quiet = async fn => { const e = console.error; console.error = () => {}; try { return await fn(); } finally { console.error = e; } };
const g = require('../api/g.js'), unsub = require('../api/unsub.js'), guide = require('../api/guide.js'), waitlist = require('../api/waitlist.js');
// The worker's pages carry their styles inside them (one round trip to first paint): read.css, and guide.css on an open
// guide. Nothing is linked. The policy allows exactly those two sheets by hash, so the test hashes what the page
// carries itself, after the worker's email marking (cloudflare/src/email_off.js), which must leave styles alone.
const { emailOff } = await import('./src/email_off.js');
const oneLine = t => noComments(t).replace(/\s*\n\s*/g, ' ').trim();
const WANT = { read: oneLine(read('ww/read.css')), guide: oneLine(read('ww/guide.css')) };
const NONE = { sheets: [], budget: 30000 };
const sha = t => `'sha256-${crypto.createHash('sha256').update(t).digest('base64')}'`;
const styled = (name, o, want) => {
  const page = emailOff(o.body), head = page.slice(0, page.indexOf('</head>'));
  const got = [...head.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1]);
  ok(got.length === want.length && got.every((t, i) => t === WANT[want[i]]) && !/<style/.test(page.slice(head.length)), `${name}: carries ${want.join(' + ')} inside its head, as the files are, and no other style`);
  const allowed = (/style-src ([^;]*);/.exec(policy(o)) || [])[1] || '';
  ok(got.every(t => allowed.split(' ').includes(sha(t))) && !/'self'|unsafe|https?:/.test(allowed), `${name}: the policy allows the styles it carries, by hash, and no other`);
};
const policy = o => o.headers['content-security-policy'] || '';
const sealed = (name, o, want = ['read']) => { ok(/default-src 'none'/.test(policy(o)) && !/googleapis|gstatic|unsafe|script/.test(policy(o)) && /font-src 'self' data:/.test(policy(o)),
  `${name}: the page's policy allows no script and nothing from outside (the dot font is inside the stylesheet)`); styled(name, o, want); };
ok(g.CSP === R.CSP, "the guide pages' policy is the room's");
// every guide: its page (free: open; paid: the door with its price), and its title in dots
for (const x of G.GUIDES) {
  const o = await ask(g, { id: x.id });
  ok(o.code === (x.price ? 403 : 200), `/g/${x.id} answers ${x.price ? 'locked' : 'open'}`);
  checkPage(`/g/${x.id}`, o.body, NONE); sealed(`/g/${x.id}`, o, x.price ? ['read'] : ['read', 'guide']);
  ok(o.body.includes(`<h1 id="g-h">${R.esc(x.title)}</h1>`) && /<a class="band band-s" href="\/free#guides" aria-hidden="true" tabindex="-1"><span class="sign">guides<\/span><\/a>/.test(o.body), `/g/${x.id}: its title is the h1, the band leads back to the guides`);
  if (x.price) ok(o.body.includes(`<button class="door" type="submit"><span class="sign">unlock · $${x.price / 100} <span aria-hidden="true">›</span></span></button>`) && !/pdf=1|post-body|g-body/.test(o.body.slice(o.body.indexOf('</head>'))), `/g/${x.id}: locked: one door with its price, no guide text, no PDF link`);
  else ok(o.body.includes(`<div class="post-body g-body">\n${stand(x.id)}\n  </div>`) && (o.body.match(new RegExp(`href="/api/g\\?id=${x.id}&amp;pdf=1"`, 'g')) || []).length === 2, `/g/${x.id}: open: the guide's text as stored, and its PDF link at the top and the end`);
}
{ // not a guide; a host that is not wyattworldwide.com keeps its links under /ww
  const no = await ask(g, { id: 'nope' }); ok(no.code === 404, 'an unknown guide is a 404'); checkPage('/g/nope', no.body, NONE); sealed('/g/nope', no);
  const other = await ask(g, { id: G.GUIDES.find(x => !x.price).id }, { host: 'teroir.com' });
  ok(/href="\/ww\/free#guides"/.test(other.body) && /href="\/ww\/blog"/.test(other.body) && /<a class="mark" href="\/ww\/">/.test(other.body), 'on another host the ways out stay under /ww');
}
{ // unsubscribe: the bad link, the question (a GET never unsubscribes: it shows one door, a form's button)
  const bad = await ask(unsub, { t: 'x' }); ok(bad.code === 400, 'unsubscribe: a bad link is refused'); checkPage('unsub bad link', bad.body, NONE); sealed('unsub', bad);
  const q = await ask(unsub, { t: G.sign('unsub', 'qa+reading@example.com', 30) });
  ok(q.code === 200 && /<form method="post" action="\/api\/unsub\?t=[^"]+"><button class="door" type="submit"><span class="sign">Unsubscribe /.test(q.body), 'unsubscribe: the question is a form with one door');
  checkPage('unsub question', q.body, NONE); sealed('unsub question', q);
}
{ // confirm (the new-guides list): bad link, the question, the yes
  const bad = await ask(waitlist, { list: 'news', c: 'x' }); ok(bad.code === 400, 'confirm: a bad link is refused'); checkPage('confirm bad link', bad.body, NONE); sealed('confirm', bad);
  const c = G.sign('news', 'qa+reading@example.com', 14);
  const q = await ask(waitlist, { list: 'news', c });
  ok(q.code === 200 && /<form method="post"[^>]*><button class="door door-s" type="submit"><span class="sign">Confirm my email /.test(q.body), 'confirm: the question is a form with one door');
  checkPage('confirm question', q.body, NONE); sealed('confirm question', q);
  const yes = await quiet(() => ask(waitlist, { list: 'news', c }, { method: 'POST' }));
  ok(yes.code === 200 && /on the list/.test(yes.body), 'confirm: the yes page'); checkPage('confirm yes', yes.body, NONE); sealed('confirm yes', yes);
}
{ // a download link that does not work
  const bad = await quiet(() => ask(guide, { t: 'x.y' })); ok(bad.code === 404 && /not valid/.test(bad.body) && /<h1 class="band band-s"><span class="sign">guides<\/span><\/h1>/.test(bad.body), 'a bad download link gets the page, not a PDF; its heading is the band (no words added)'); checkPage('download link', bad.body, NONE); sealed('download link', bad);
}
{ // control: a style the policy does not know is not allowed by it
  const o = await ask(unsub, { t: 'x' }), allowed = /style-src ([^;]*);/.exec(policy(o))[1].split(' ');
  ok(!allowed.includes(sha(WANT.read + ' ')) && allowed.includes(sha(WANT.read)), 'control: one more byte in a style and the policy no longer allows it');
}
{ // control: a label too long for a phone is refused when the page is made, not shipped wrapped
  let threw = false; try { R.door('a label that is much too long for it'); } catch { threw = true; }
  ok(threw && /class="door door-s"/.test(R.door('Confirm my email')) && /class="door"/.test(R.door('guides', '/free')), 'control: a door refuses a label over 18 letters; 14 to 18 get the small dots');
}
// a door never wraps: its label fits a 390 px phone (sheet 350 px wide) at its dot pitch. Widths are the font's own.
{
  const src = read('scripts/ww_read/dotfont.py');
  const wide = c => { if (c === ' ' || c === ' ') return 3; const key = c === "'" ? `"'"` : c === '\\' ? `'\\\\\\\\'` : `'${c}'`; const at = src.indexOf(`\n ${key}: `); ok(at > 0, `the dot font's source has ${c}`);
    const line = src.slice(at, src.indexOf('\n', at + 1)); return Math.max(...[...line.matchAll(/'([#.]*)'/g)].map(m => m[1].length)) + 1; };
  for (const label of [...G.GUIDES.filter(x => x.price).map(x => `unlock · $${x.price / 100}`), 'guides', 'home', 'free guides', 'Unsubscribe', 'Confirm my email']) {
    const cells = 2 + [...`${label} ›`].reduce((a, c) => a + wide(c), 0), pitch = label.length > 13 ? 3 : 4;
    ok(cells * pitch <= 350, `the door "${label}" fits a phone (${cells} dots at ${pitch} px = ${cells * pitch} px)`);
  }
}
// guide.css serves two frames (read.css here, tokens.css + realm.css on /free): every name it uses is defined in both
{
  const gcss = noComments(read('ww/guide.css'));
  for (const name of new Set([...gcss.matchAll(/var\((--[\w-]+)/g)].map(m => m[1]))) ok(valueOf(css, name) !== null && valueOf(tokens, name) !== null, `guide.css uses ${name}, which read.css and tokens.css both define`);
  ok(!/@import|fonts\.googleapis/.test(gcss), 'guide.css asks for nothing outside this site');
}
ok(/\.bar a\{[^}]*min-width:44px;min-height:44px/.test(css) && /\.foot a\{[^}]*min-width:44px;min-height:44px/.test(css), 'every way out is at least 44 px to tap, both ways');
ok(/\.sheet :focus-visible[^{]*\{outline-color:var\(--ink\)\}/.test(css), 'on the cream sheet the focus ring is ink (cyan is lost on cream)');
console.log(`reading pages: ${n} checks passed`);
