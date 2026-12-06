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
const PAGES = {   // page: [code budget (HTML + CSS + JS, gzip), first picture budget (raw bytes)]
  'ww/index.html': [75e3, 200e3], 'ww/free.html': [90e3, 60e3],
  'ww/d/the-lab.html': [71e3, 60e3], 'ww/d/the-studio.html': [71e3, 60e3], 'ww/d/rooftop-hq.html': [71e3, 60e3],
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
  rows.push([page, css.length, js.size, code, pic]);
}
// no single heavy file, and the whole folder stays small (the share images are fetched by other sites, not by visitors)
const all = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else all.push(f); } })(path.join(ROOT, 'ww'));
const SHARE = new Set(['og.png', 'og.jpg', 'emblem.png']);
for (const f of all) if (!SHARE.has(path.basename(f))) ok(fs.statSync(f).size <= 260e3, `${path.relative(ROOT, f)} is ${(fs.statSync(f).size / 1e3).toFixed(0)} kB (no file over 260)`);
const total = all.filter(f => !SHARE.has(path.basename(f))).reduce((s, f) => s + fs.statSync(f).size, 0);
ok(total <= 2.2e6, `ww/ holds ${(total / 1e6).toFixed(2)} MB without the share images (budget 2.2)`);
// the renderer's own limits, which keep a frame cheap on a phone
const eng = fs.readFileSync(path.join(ROOT, 'ww/portal/portal.js'), 'utf8');
ok(/gov \? 1 : 1\.5/.test(eng), 'pixel ratio capped at 1.5');
ok(/coarse \? 9600 : 16000/.test(eng), 'the plain renderer draws at most about 9,600 dots on a phone');
if (process.argv.includes('--print')) { console.log('page                        css  js   code kB(gz)  first picture kB'); for (const r of rows) console.log(r[0].padEnd(27), String(r[1]).padEnd(4), String(r[2]).padEnd(4), (r[3] / 1e3).toFixed(1).padEnd(12), (r[4] / 1e3).toFixed(0)); }
console.log(bad ? `${bad} of ${n} budget checks FAILED` : `budget: ${n} checks pass`);
process.exit(bad ? 1 : 0);
