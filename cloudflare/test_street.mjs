// Free Street (12-06): its portal's scene data, the links in lesson text, and the "no button leads to the page you are
// on" rule, checked without a browser. (The browser walk is scripts/street_e2e.py, run by hand against a preview.)
//   node cloudflare/test_street.mjs
import { createRequire } from 'node:module';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
process.env.GUIDE_KEY = crypto.randomBytes(32).toString('hex');
let n = 0, bad = 0;
const ok = (cond, what) => { n++; if (!cond) { bad++; console.error('FAIL', what); } };

// ---- 1. a written-out address in a lesson becomes a real link
const { linkify } = require('../api/_linkify.js');
const cases = [
  ['<p>https://www.wyattworldwide.com/free</p>', '<p><a href="/free">wyattworldwide.com/free</a></p>', 'our own site: a plain path, opened in place'],
  ['<p>more here: https://teroir.com/free?src=start</p>', '<p>more here: <a href="https://teroir.com/free?src=start" rel="noopener" target="_blank">teroir.com/free</a></p>', 'another site: a new tab, the tracking kept in the link and out of the words'],
  ['<p>the pass on wyattworldwide.com. it opens</p>', '<p>the pass on <a href="/">wyattworldwide.com</a>. it opens</p>', 'our name written bare; the full stop stays outside'],
  ['<p>see https://example.com/a?x=1&amp;y=2, then go</p>', '<p>see <a href="https://example.com/a?x=1&amp;y=2" rel="noopener" target="_blank">example.com/a</a>, then go</p>', 'an escaped & stays escaped in the link'],
  ['<p>(https://example.com/a)</p>', '<p>(<a href="https://example.com/a" rel="noopener" target="_blank">example.com/a</a>)</p>', 'a closing bracket is not part of the address'],
  ['<p>&quot;https://example.com/a&quot;</p>', '<p>&quot;<a href="https://example.com/a" rel="noopener" target="_blank">example.com/a</a>&quot;</p>', 'an escaped quote ends the address'],
  ['<p>http://example.com is not linked</p>', '<p>http://example.com is not linked</p>', 'https only'],
  ['<p>write to wyatt@teroir.com today</p>', '<p>write to wyatt@teroir.com today</p>', 'an email address is not a web address'],
  ['<p>use claude.ai or notes.md</p>', '<p>use claude.ai or notes.md</p>', "a bare name that is not ours is left alone"],
  ['<pre><code>paste https://example.com/x here</code></pre>', '<pre><code>paste https://example.com/x here</code></pre>', 'a prompt to copy is left as it is'],
  ['<p><a href="https://example.com/">https://example.com/</a></p>', '<p><a href="https://example.com/">https://example.com/</a></p>', 'a link is not linked twice'],
  ['<p>https://www.wyattworldwide.com/free#buy and <code>teroir.com</code></p>', '<p><a href="/free#buy">wyattworldwide.com/free</a> and <code>teroir.com</code></p>', 'inline code is left alone'],
  ['<p>https://wyattworldwide.com//other.site/x</p>', '<p><a href="/other.site/x">wyattworldwide.com//other.site/x</a></p>', 'a path with two slashes stays on our site (review 12-06)'],
  ['<p>https://www.wyattworldwide.com/\\other.site and wyattworldwide.com/..//other.site</p>', '<p><a href="/other.site">wyattworldwide.com//other.site</a> and <a href="/other.site">wyattworldwide.com//other.site</a></p>', 'nor does a backslash or a dot-dot path leave it'],
  ['<p>teroir.com.other.site and wyattworldwide.community and teroir.com-x</p>', '<p>teroir.com.other.site and wyattworldwide.community and teroir.com-x</p>', 'a longer name that starts with ours is not ours'],
  ['<p>javascript:alert(1) https://user:pw@example.com/</p>', '<p>javascript:alert(1) https://user:pw@example.com/</p>', 'nothing odd becomes a link'],
];
for (const [inp, want, what] of cases) { const got = linkify(inp); ok(got === want, `linkify, ${what}:\n   got  ${got}\n   want ${want}`); }
ok(linkify(linkify(cases[1][0])) === cases[1][1], 'linkify twice changes nothing more');
// whatever is written, a link is https to another site (new tab) or one plain path on ours: never "//", never another scheme
{ const hosts = ['wyattworldwide.com', 'www.wyattworldwide.com', 'teroir.com', 'example.com'], tails = ['', '/', '//x.io', '/\\x.io', '/\\/x.io', '/..//x.io', '/./\\x.io', '/%2F/x.io', '/a/..//x.io', '/?//x.io', '/#//x.io', '///x.io', '/\t/x.io', ':443//x.io', '.x.io', '@x.io', '/javascript:alert(1)', '/&quot; onclick=&quot;x'];
  let seen = 0;
  for (const h of hosts) for (const t of tails) for (const pre of ['https://', '']) {
    const out = linkify(`<p>${pre}${h}${t}</p>`);
    for (const m of out.matchAll(/<a\b([^>]*)>/g)) { seen++;
      const href = /^ href="([^"]*)"( rel="noopener" target="_blank")?$/.exec(m[1]);
      ok(href && (href[2] ? /^https:\/\/[^/@\\]+\//.test(href[1]) : /^\/(?![\/\\])/.test(href[1])), `linkify of ${pre}${h}${t} makes a safe link (${m[0]})`);
      ok(!href || !href[2] || !/^https:\/\/(?:www\.)?wyattworldwide\.com\//.test(href[1]) , `linkify of ${pre}${h}${t}: our own site is a plain path`);
    }
    ok((out.match(/</g) || []).length === (out.match(/>/g) || []).length && !/<[^>]*\son\w+=/.test(out), `linkify of ${pre}${h}${t} keeps the page whole`);
  }
  ok(seen > 60, `the odd-address sweep made links to check (${seen})`);
}

// ---- 2. the lesson and district answers
const G = require('../api/_guides.js'), C = require('../api/_catalog.js'), D = require('../api/_districts.js'), LESSONS = require('../api/_lessons.json');
const real = fs.readFileSync;
fs.readFileSync = (p, ...a) => (/\/lessons\/.+\.html\.enc$/.test(String(p)) ? G.encrypt(Buffer.from('<p>open the guides page:</p>\n<p>https://www.wyattworldwide.com/free</p>')) : real(p, ...a));
const ask = async (handler, query) => { const out = { headers: {} };
  const res = { setHeader(k, v) { out.headers[k.toLowerCase()] = v; return res; }, getHeader: k => out.headers[k.toLowerCase()], removeHeader() { return res; }, status(c) { out.code = c; return res; }, json(j) { out.body = j; return res; }, send(x) { out.body = x; return res; }, end() { return res; } };
  await handler({ method: 'GET', query, headers: { host: 'www.wyattworldwide.com' } }, res); return out; };
const lesson = require('../api/lesson.js'), district = require('../api/district.js');
{ const r = await ask(lesson, { d: 'free-street', s: LESSONS['free-street'][0].slug });
  ok(r.code === 200 && r.body.html.includes('<a href="/free">wyattworldwide.com/free</a>') && !/>https:/.test(r.body.html), 'the lesson answer carries links, not written-out addresses'); }
const QA = 'wyatt+qa-street@teroir.com';
{ const r = await ask(district, { d: 'free-street' });
  ok(r.body.open && r.body.next && r.body.next.guide.id === C.FREE[0].id && r.body.next.district.id === 'the-lab', 'Free Street names its next steps: the first free guide, then The Lab');
  for (const [i, id] of D.OPEN.entries()) {
    const j = (await ask(district, { d: id, k: G.tokenOf(G.passFor('rooftop-hq', QA, 1)) })).body, after = D.OPEN[i + 1];
    ok(j.open && (after ? j.next.district.id === after : j.next.district === null) && j.next.district?.id !== id, `${id} names the district after it (${after || 'none'}), never itself`);
    ok(id === 'free-street' || j.next.guide === null, `${id}: only the free district sends you to a free guide`);
  }
  const shut = (await ask(district, { d: 'the-lab' })).body; ok(shut.open === false && !('next' in shut) && !('reads' in shut), 'a locked district still says nothing about what is inside');
}
fs.readFileSync = real;

// ---- 3. the pages: no link to the page itself, no written-out address, the path's links match the real lists
const pages = fs.readdirSync(path.join(ROOT, 'ww/d')).filter(f => f.endsWith('.html'));
ok(pages.length >= 4, 'the district pages are there');
for (const f of pages) {
  const html = fs.readFileSync(path.join(ROOT, 'ww/d', f), 'utf8'), id = f.replace(/\.html$/, ''), main = /<main[\s\S]*<\/main>/.exec(html)[0];
  const hrefs = [...main.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)].map(m => m[1]);
  const self = hrefs.filter(h => h === '' || h === '?' || h === '#' || h.replace(/[?#].*$/, '') === `/d/${id}`);
  ok(self.length === 0, `${f}: no link in the page leads to the page itself (${self})`);
  const text = main.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<a\b[\s\S]*?<\/a>/g, '').replace(/<[^>]+>/g, ' ');
  ok(!/https?:\/\/|www\.|\b(?:wyattworldwide|teroir)\.com/.test(text), `${f}: no web address is written out as plain text`);
  ok(/class="d-back"/.test(main) && /<button[^>]*class="d-back"/.test(main), `${f}: the way back from a lesson is a button, not a link to this page`);
}
const fsPage = fs.readFileSync(path.join(ROOT, 'ww/d/free-street.html'), 'utf8');
const step = name => (new RegExp(`data-step="${name}" href="([^"]*)"`).exec(fsPage) || [])[1];
ok(step('door') === `?l=${LESSONS['free-street'][0].slug}`, 'step 1 opens the start page (one level deeper, in place)');
ok(step('guide') === `/free?src=street#read=${C.FREE[0].id}`, `step 2 opens the first free guide's card (${C.FREE[0].id})`);
ok(step('lab') === `/d/${D.OPEN[D.OPEN.indexOf('free-street') + 1]}`, 'step 3 is the next open district');
const noscript = /<noscript>([\s\S]*?)<\/noscript>/.exec(fsPage)[1];
ok(noscript.includes(`href="/g/${C.FREE[0].id}"`) && noscript.includes('href="/d/the-lab"') && !noscript.includes('?l='), 'no script: links that work without it (the guide page the server builds, the next district)');
ok(/<canvas aria-hidden="true" hidden>/.test(fsPage) && /class="portal-screen" role="img" aria-label="[^"]{20,}"/.test(fsPage), 'the scene has a text description; the canvas waits for the script');
ok(/portal-snd" aria-pressed="false"[^>]*hidden/.test(fsPage) && !/autoplay/i.test(fsPage), 'sound starts off, and nothing autoplays');
for (const img of ['free-street-tall.jpg', 'free-street-wide.jpg']) { const p = path.join(ROOT, 'ww/portal', img); ok(fs.existsSync(p) && fs.statSync(p).size > 20e3 && fs.statSync(p).size < 320e3, `${img} is there and light`); }
const css = fs.readFileSync(path.join(ROOT, 'ww/portal/portal.css'), 'utf8');
ok(/prefers-reduced-motion:no-preference\)\{[^}]*animation/.test(css) && !/^[^@]*\banimation:/m.test(css.replace(/@media \(prefers-reduced-motion:no-preference\)\{[\s\S]*?\n\}/g, '').replace(/@keyframes[^\n]*/g, '')), 'the path only pulses when motion is welcome');

// ---- 4. the scene data, and the renderer's first step (data -> dots), in Node
const { rooms: streetRooms } = await import('../ww/portal/scenes/free-street.js');
const { rooms: gulfRooms } = await import('../ww/portal/scenes/gulf.js');   // the hub's beach: scenery only, nothing to tap
const rooms = { ...streetRooms, ...gulfRooms }, SCENERY = new Set(Object.keys(gulfRooms));
const { raster, layout } = await import('../ww/portal/portal.js');
const SHAPES = new Set(['rect', 'arch', 'disc', 'ring', 'poly', 'line', 'sky', 'glow', 'stars', 'water', 'noise', 'sand']);
for (const [name, make] of Object.entries(rooms)) {
  const S = make(), ids = Object.keys(S.lights), index = Object.fromEntries(ids.map((id, i) => [id, i]));
  ok(JSON.stringify(make()) === JSON.stringify(S), `${name}: the scene is the same every time (seeded, no clock, no dice)`);
  ok(JSON.parse(JSON.stringify(S)).layers.length === S.layers.length, `${name}: the scene is plain data (it survives JSON)`);
  ok(S.layers.every((l, i) => i === 0 || l.depth >= S.layers[i - 1].depth), `${name}: layers run back to front`);
  const items = S.layers.flatMap(l => l.items);
  ok(items.every(it => SHAPES.has(it.t)), `${name}: only shapes the renderer knows (${[...new Set(items.map(it => it.t).filter(t => !SHAPES.has(t)))]})`);
  ok(items.every(it => !it.light || it.light in S.lights), `${name}: every shape's light exists`);
  ok(items.every(it => !it.ghost || it.light), `${name}: a ghost shape belongs to a light`);
  ok((SCENERY.has(name) ? S.hotspots.length === 0 : S.hotspots.length >= 1) && S.hotspots.every(h => h.label && h.label.length <= 12 && h.light in S.lights && h.flash && h.at && h.w > 0 && h.h > 0), `${name}: every hotspot has a short label and a light`);
  ok(S.trail.length === 0 || S.trail.length === S.hotspots.length, `${name}: one lit trail per hotspot`);
  ok(S.hotspots.every(h => h.x + h.w / 2 > S.cam.min - 0.5 && h.x + h.w / 2 < S.cam.max + 0.5), `${name}: every hotspot can be reached by the camera`);
  for (const [W, H, cols] of [[780, 975, 90], [1920, 800, 192]]) {   // a phone and a wide screen
    const V = layout(W, H, cols), a = V.cols / V.rows, reach = a / 2 + 0.16;
    const grids = S.layers.map(l => raster(l, V.rows, (S.cam.min - 0.08) * l.depth - reach, (S.cam.max + 0.08) * l.depth + reach, index));
    ok(grids.every(g => g.rgb.length === g.cols * g.rows * 3), `${name} ${W}: every layer becomes a grid of dots`);
    const back = grids[0]; let holes = 0; for (let m = 0; m < back.a.length; m++) if (!back.a[m]) holes++;
    ok(holes === 0, `${name} ${W}: the back layer has no holes (${holes})`);
    for (const h of S.hotspots) ok(grids.some(g => g.cells.has(index[h.light]) && g.cells.get(index[h.light]).length >= 6), `${name} ${W}: the ${h.id} hotspot's light is on the grid`);
    ok(V.cols * V.rows < 16000, `${name} ${W}: few enough dots to redraw every frame (${V.cols * V.rows})`);
  }
}
{ // both ways of drawing start from the same grids: the WebGL backend packs them into textures, the plain one composes them
  const gl = fs.readFileSync(path.join(ROOT, 'ww/dots/gl.js'), 'utf8'), flat = fs.readFileSync(path.join(ROOT, 'ww/dots/flat.js'), 'utf8');
  ok(/getContext\('webgl2'/.test(gl) && /failIfMajorPerformanceCaveat/.test(gl) && /swiftshader/.test(gl), 'the WebGL backend refuses a software GPU (the plain canvas is cheaper there)');
  ok(/gl\.POINTS/.test(gl) && !/new (Float32Array|Uint8Array|Array)\(/.test(gl.slice(gl.indexOf('    draw() {'), gl.indexOf('    onLost('))), 'one point per dot, and a frame allocates nothing');
  ok(/putImageData/.test(flat) && /image-rendering|dots-mask/.test(flat), 'the plain backend is one pixel per dot under a mask of round holes');
  const hub = fs.readFileSync(path.join(ROOT, 'ww/index.html'), 'utf8');
  ok(!/<video/.test(hub) && /class="portal world" id="world" data-scene="world"/.test(hub) && /<canvas aria-hidden="true" hidden>/.test(hub), 'the hub is the live scene: no video is downloaded or decoded behind it (the world itself: test_world.mjs)');
  for (const img of ['tall.jpg', 'wide.jpg']) { const p = path.join(ROOT, 'ww/dusk', img); ok(fs.existsSync(p) && fs.statSync(p).size > 20e3 && fs.statSync(p).size < 320e3, `the hub's still ${img} is there and light`); }
  for (const gone of ['hero.js', 'scene.js', 'tall.mp4', 'tall.webm', 'wide.mp4', 'wide.webm']) ok(!fs.existsSync(path.join(ROOT, 'ww/dusk', gone)), `the old hero's ${gone} is gone`);
  const cards = fs.readFileSync(path.join(ROOT, 'ww/cards.js'), 'utf8');
  ok(/makeFlat/.test(cards) && !/\.arc\(/.test(cards) && /IntersectionObserver/.test(cards) && /visibilitychange/.test(cards), 'the guide cards draw one pixel per dot, only on screen, and never in a hidden tab'); }
{ const S = rooms.street(); ok(JSON.stringify(S.hotspots.map(h => h.id)) === '["door","guide","lab"]', 'the street has the three places the path names, in order');
  ok([...fsPage.matchAll(/data-step="(\w+)"/g)].map(m => m[1]).join() === S.hotspots.map(h => h.id).join(), 'the page\'s steps are the scene\'s hotspots, in the same order'); }
const eng = fs.readFileSync(path.join(ROOT, 'ww/portal/portal.js'), 'utf8');
ok(/prefers-reduced-motion: reduce/.test(eng) && /IntersectionObserver/.test(eng) && /visibilitychange/.test(eng) && /Math\.min\(window\.devicePixelRatio \|\| 1, gov \? 1 : 1\.5\)/.test(eng) && /passive: true/.test(eng), 'the renderer honours reduced motion, stops off screen and in a hidden tab, caps the pixel ratio at 1.5, and listens passively');
ok(!/new (?:window\.)?(?:AudioContext|webkitAudioContext)/.test(eng.replace(/sndBtn\.addEventListener\('click'[\s\S]*?\n    \}\);/, '')), 'sound is only ever started by the speaker button');
ok(!/requestPermission\(\)/.test(eng.replace(/tiltBtn\.addEventListener\('click'[\s\S]*?\n    \}\);/, '')), 'the motion question is only ever asked by the tilt button');

console.log(bad ? `${bad} of ${n} street checks FAILED` : `street: ${n} checks pass`);
process.exit(bad ? 1 : 0);
