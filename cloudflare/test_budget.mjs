// The W site's weight budget (12-06, phase 3 of the world brief: "efficient"). For each page of the world (the hub, the
// guides page, the district pages) this adds up what a first visit downloads from us before the page works: its HTML, its
// stylesheets, its scripts (and what they import), and the still picture a phone shows first. It fails the deploy when a
// page grows past its budget, when a page asks another site for anything in its head, or when a single file is heavy.
//   node cloudflare/test_budget.mjs          (add --print for the table)
// Budgets are compressed bytes (gzip, what the network carries). They sit about a fifth above the 12-06 numbers: room to
// work, not room to double. Raise one only with a reason in the commit.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0, bad = 0;
const ok = (cond, what) => { n++; if (!cond) { bad++; console.error('FAIL', what); } };
const file = u => path.join(ROOT, u.replace(/^\//, '').split(/[?#]/)[0]);
const gz = f => zlib.gzipSync(fs.readFileSync(f), { level: 9 }).length;

// a script and everything it imports (static imports, and the scene a page names for the renderer's dynamic import)
function scripts(u, seen = new Set()) {
  if (seen.has(u)) return seen; seen.add(u);
  const src = fs.readFileSync(file(u), 'utf8'), dir = path.posix.dirname(u);
  for (const m of src.matchAll(/(?:^|[\s;])import\s*(?:[^'"()]*?from\s*)?['"](\.{1,2}\/[^'"]+)['"]/g)) scripts(path.posix.normalize(path.posix.join(dir, m[1])), seen);
  return seen;
}
// 12-09 (owner: "every room-to-room transition must run at the SAME speed"): the rooms and the guide shop +2 kB for the one
// door speed every page now shares (ww/portal/motion.js, its use in the portal and boot, and the dissolve's CSS)
const PAGES = {   // page: [code budget (HTML + CSS + JS, gzip), first picture budget (raw bytes)]
  'ww/index.html': [75e3, 200e3], 'ww/free.html': [92e3, 60e3],
  'ww/d/the-lab.html': [73e3, 60e3], 'ww/d/the-studio.html': [73e3, 60e3], 'ww/d/rooftop-hq.html': [73e3, 60e3],
};
const rows = [];
{ const way = fs.readFileSync(path.join(ROOT, 'ww/d/free-street.html'), 'utf8');   // Free Street's old address: a way in to the guide shop, nothing more
  ok(way.length < 4000 && !/<script[^>]+src=|<img|data-scene/.test(way) && /location\.replace\(/.test(way), `ww/d/free-street.html is a way in to the shop and carries nothing of its own (${way.length} bytes)`); }
for (const [page, [codeMax, picMax]] of Object.entries(PAGES)) {
  const html = fs.readFileSync(path.join(ROOT, page), 'utf8'), head = html.slice(0, html.indexOf('</head>'));
  ok(!/<(?:link|script)[^>]+(?:href|src)="https?:\/\//.test(head.replace(/<link rel="(?:canonical|alternate)"[^>]*>/g, '')), `${page}: the head asks no other site for anything (fonts, scripts, styles)`);
  ok(!/<video|<iframe/.test(html), `${page}: no video and no frame in the page itself`);
  const css = [...html.matchAll(/<link rel="stylesheet" href="(\/ww\/[^"]+)"/g)].map(m => m[1]);
  const js = new Set();
  for (const m of html.matchAll(/<script[^>]+src="(\/ww\/[^"]+)"/g)) for (const u of scripts(m[1])) js.add(u);
  const scene = (html.match(/data-scene="([a-z0-9-]+)"/) || [])[1];
  if (scene) for (const u of scripts(`/ww/portal/scenes/${scene}.js`)) js.add(u);
  for (const u of css) if (fs.existsSync(file(u))) ok(!/@import|url\(\s*["']?https?:/.test(fs.readFileSync(file(u), 'utf8')), `${page}: ${u} pulls nothing from another site (no @import, no outside url)`);
  const missing = [...css, ...js].filter(u => !fs.existsSync(file(u)));
  ok(missing.length === 0, `${page}: every stylesheet and script it names exists (${missing})`);
  if (missing.length) continue;
  const code = gz(path.join(ROOT, page)) + css.reduce((s, u) => s + gz(file(u)), 0) + [...js].reduce((s, u) => s + gz(file(u)), 0);
  ok(code <= codeMax, `${page}: HTML + CSS + JS is ${(code / 1e3).toFixed(1)} kB compressed (budget ${codeMax / 1e3})`);
  // the first picture: the still a phone shows before the canvas draws (named by a stylesheet for this page's scene)
  const roomOf = (html.match(/class="portal room"[^>]*data-room="([a-z-]+)"/) || [])[1];   // a page that names one room of a scene file has that room's still
  const sheet = css.map(u => fs.readFileSync(file(u), 'utf8')).join('\n'), place = (html.match(/class="portal strip"[^>]*data-place="([a-z-]+)"/) || [])[1];
  const pick = /class="portal strip"/.test(html) ? (sheet.match(new RegExp(`\\.portal\\.strip\\[data-place=${place}\\]\\{--portal-tall:url\\(([^)]+)\\)`)) || sheet.match(/\.portal\.strip\{[^}]*--portal-tall:url\(([^)]+)\)/) || [])[1]
    : (sheet.match(new RegExp(`\\.portal\\[data-scene=${scene}\\]${roomOf ? `\\[data-room=${roomOf}\\]` : ''}\\{--portal-tall:url\\(([^)]+)\\)`)) || [])[1];
  ok(pick && fs.existsSync(file(pick)), `${page}: its first picture exists (${pick})`);
  const pic = pick && fs.existsSync(file(pick)) ? fs.statSync(file(pick)).size : 0;
  ok(pic > 0 && pic <= picMax, `${page}: its first picture is ${(pic / 1e3).toFixed(0)} kB (budget ${picMax / 1e3})`);
  const av = pick && fs.existsSync(file(pick.replace(/\.jpg$/, '.avif'))) ? fs.statSync(file(pick.replace(/\.jpg$/, '.avif'))).size : 0;
  rows.push([page, css.length, js.size, code, pic, av]);
}
// 12-07: every still also comes as AVIF (about 60% of the bytes) to the browsers that take it, through an @supports line that
// scripts/still_tiny.py writes with the JPEG's hash: a still remade without running it fails here, not as an old picture
let stills = 0;
for (const name of ['ww/room.css', 'ww/world.css']) {
  const css = fs.readFileSync(path.join(ROOT, name), 'utf8');
  for (const m of css.matchAll(/^(\.portal\[[^{]+)\{--portal-tall:url\((\/ww\/portal\/[a-z-]+)\.jpg\);--portal-wide:url\((\/ww\/portal\/[a-z-]+)\.jpg\)\}/gm)) {
    const [, sel, tall, wide] = m, sha = u => crypto.createHash('sha1').update(fs.readFileSync(file(u + '.jpg'))).digest('hex').slice(0, 12); stills++;
    const set = u => `image-set(url(${u}.avif) type("image/avif"),url(${u}.jpg) type("image/jpeg"))`;
    const want = `@supports (background-image:image-set("x.avif" type("image/avif"))){${sel}{--portal-tall:${set(tall)};--portal-wide:${set(wide)}}}/* jpg ${sha(tall)} ${sha(wide)} */`;
    ok(css.split('\n').includes(want), `${name} ${sel}: the AVIF line is there and was made from these very JPEGs (else: scripts/still_tiny.py --write)`);
    for (const u of new Set([tall, wide])) {
      const a = fs.existsSync(file(u + '.avif')) ? fs.statSync(file(u + '.avif')).size : 0, j = fs.statSync(file(u + '.jpg')).size;
      ok(a > 0 && a < j, `${u}.avif exists and is lighter than its JPEG (${(a / 1e3).toFixed(0)} kB against ${(j / 1e3).toFixed(0)})`);
    }
  }
}
ok(stills === 5, `the four rooms and the hub each have their still (${stills})`);
// no single heavy file, and the whole folder stays small (the share images are fetched by other sites, not by visitors)
const all = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else all.push(f); } })(path.join(ROOT, 'ww'));
const SHARE = new Set(['og.png', 'og.jpg', 'emblem.png']);
// 12-07 (brief 2026-12-07-ww-3d: "raise the ww/ budget as needed, with a written reason"): the 3D world needs three.js.
// It is one pinned file, loaded only by the 3D engine, once, cached for a year by its ?v= stamp; it has its own limits.
const VENDOR = 'ww/3d/vendor/three.min.js';
if (fs.existsSync(path.join(ROOT, VENDOR))) { const raw = fs.statSync(path.join(ROOT, VENDOR)).size, z = gz(path.join(ROOT, VENDOR)); ok(raw <= 800e3 && z <= 200e3, `${VENDOR} is ${(raw / 1e3).toFixed(0)} kB, ${(z / 1e3).toFixed(0)} kB compressed (its own budget: 800 / 200)`); }
const VENDORS = new Set([path.join(ROOT, VENDOR)]);
// 12-08 (same brief, the rooms' models): a 3D room's models (ww/3d/models/*.glb) load only in 3D and only for the room
// that lists them, so a visitor fetches one room's share, never the folder. They get their own limits, as three.js does:
// each at most 200 kB (the raea cap), all of them at most 1.5 MB; the rest of ww/ keeps the 2.2 MB budget.
const MODELS = all.filter(f => path.relative(ROOT, f).startsWith(path.join('ww', '3d', 'models') + path.sep) && f.endsWith('.glb'));
const modelsTotal = MODELS.reduce((s, f) => s + fs.statSync(f).size, 0);
for (const f of MODELS) ok(fs.statSync(f).size <= 200e3, `${path.relative(ROOT, f)} is ${(fs.statSync(f).size / 1e3).toFixed(0)} kB (a model, at most 200)`);
ok(modelsTotal <= 1.5e6, `the 3D models hold ${(modelsTotal / 1e6).toFixed(2)} MB (their own budget: 1.5)`);
for (const f of MODELS) VENDORS.add(f);
for (const f of all) if (!SHARE.has(path.basename(f)) && !VENDORS.has(f)) ok(fs.statSync(f).size <= 260e3, `${path.relative(ROOT, f)} is ${(fs.statSync(f).size / 1e3).toFixed(0)} kB (no file over 260)`);
const total = all.filter(f => !SHARE.has(path.basename(f)) && !VENDORS.has(f)).reduce((s, f) => s + fs.statSync(f).size, 0);
ok(total <= 2.2e6, `ww/ holds ${(total / 1e6).toFixed(2)} MB without the share images (budget 2.2)`);
// the renderer's own limits, which keep a frame cheap on a phone
const eng = fs.readFileSync(path.join(ROOT, 'ww/portal/portal.js'), 'utf8');
ok(/gov \? 1 : 1\.5/.test(eng), 'pixel ratio capped at 1.5');
ok(/coarse \? 9600 : 16000/.test(eng), 'the plain renderer draws at most about 9,600 dots on a phone');
if (process.argv.includes('--print')) { console.log('page                        css  js   code kB(gz)  first picture kB (AVIF)'); for (const r of rows) console.log(r[0].padEnd(27), String(r[1]).padEnd(4), String(r[2]).padEnd(4), (r[3] / 1e3).toFixed(1).padEnd(12), (r[4] / 1e3).toFixed(0), `(${(r[5] / 1e3).toFixed(0)})`); }
console.log(bad ? `${bad} of ${n} budget checks FAILED` : `budget: ${n} checks pass`);
process.exit(bad ? 1 : 0);
