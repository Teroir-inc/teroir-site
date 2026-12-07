// Free Street (12-06): the links in lesson text, the "no button leads to the page you are on" rule, and the guide shop:
// Free Street is a room now (inside the shop, ww/portal/scenes/shop.js on the guides page), with what it offers as
// things in the room. Checked without a browser. (The browser walk is scripts/shop_e2e.py, run against a preview.)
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
  if (id !== 'free-street') ok(/class="d-back"/.test(main) && /<button[^>]*class="d-back"/.test(main), `${f}: the way back from a lesson is a button, not a link to this page`);
}
// Free Street's old address is a way in to the shop: it opens the room, and a link to a lesson opens "start here" there
const fsPage = fs.readFileSync(path.join(ROOT, 'ww/d/free-street.html'), 'utf8');
ok(/location\.replace\(\(location\.pathname\.indexOf\('\/ww\/'\)===0\?'\/ww':''\)\+'\/free'\+\(\/\[\?&\]l=\/\.test\(location\.search\)\?'#start':''\)\)/.test(fsPage), "Free Street's old address goes into the shop (and a lesson link opens the note there); a preview address keeps its /ww");
ok(/<noscript><meta http-equiv="refresh" content="0;url=\/free"><\/noscript>/.test(fsPage) && /<a class="btn" href="\/free">/.test(fsPage) && /<link rel="canonical" href="https:\/\/www\.wyattworldwide\.com\/free">/.test(fsPage), 'no script: the same way in, as a refresh and a plain link; search engines are told the shop is the page');
const shopPage = fs.readFileSync(path.join(ROOT, 'ww/free.html'), 'utf8'), roomJs = fs.readFileSync(path.join(ROOT, 'ww/room.js'), 'utf8'), roomCss = fs.readFileSync(path.join(ROOT, 'ww/room.css'), 'utf8'), freeJs = fs.readFileSync(path.join(ROOT, 'ww/free.js'), 'utf8');
ok(/<canvas aria-hidden="true" hidden>/.test(shopPage) && /class="portal-screen" role="img" aria-label="[^"]{20,}"/.test(shopPage), 'the room has a text description; the canvas waits for the script');
ok(!/autoplay/i.test(shopPage) && !/class="steps"|data-step=/.test(shopPage) && !fs.existsSync(path.join(ROOT, 'ww/portal/scenes/free-street.js')), 'nothing autoplays; the 1-2-3 step tiles and the old street scene are gone (the room leads)');
{ const p = path.join(ROOT, 'ww/portal/shop-tall.jpg'); ok(fs.existsSync(p) && fs.statSync(p).size > 15e3 && fs.statSync(p).size < 60e3, 'shop-tall.jpg (the still before the script draws) is there and light'); }
const css = fs.readFileSync(path.join(ROOT, 'ww/portal/portal.css'), 'utf8');
ok(!/^[^@]*\banimation:/m.test(css.replace(/@media \(prefers-reduced-motion:no-preference\)\{[\s\S]*?\n\}/g, '').replace(/@keyframes[^\n]*/g, '')), 'nothing in the scene\'s stylesheet moves unless motion is welcome');

// ---- 4. the scene data, and the renderer's first step (data -> dots), in Node
const { rooms: shopRooms, FREE: SHOP_FREE, PAID: SHOP_PAID, BACK: SHOP_BACK, DEN: SHOP_DEN } = await import('../ww/portal/scenes/shop.js');
const { rooms: placeRooms, COUNTS } = await import('../ww/portal/scenes/rooms.js');   // the lab, the studio, the rooftop
const streetRooms = { ...shopRooms, ...placeRooms };
const { rooms: gulfRooms } = await import('../ww/portal/scenes/gulf.js');   // the hub's beach: scenery only, nothing to tap
const rooms = { ...streetRooms, ...gulfRooms }, SCENERY = new Set(Object.keys(gulfRooms));
const { raster, layout } = await import('../ww/portal/portal.js');
const SHAPES = new Set(['rect', 'arch', 'disc', 'ring', 'poly', 'line', 'text', 'sky', 'glow', 'stars', 'water', 'noise', 'sand']);
for (const [name, make] of Object.entries(rooms)) {
  const S = make(), ids = Object.keys(S.lights), index = Object.fromEntries(ids.map((id, i) => [id, i]));
  ok(JSON.stringify(make()) === JSON.stringify(S), `${name}: the scene is the same every time (seeded, no clock, no dice)`);
  ok(JSON.parse(JSON.stringify(S)).layers.length === S.layers.length, `${name}: the scene is plain data (it survives JSON)`);
  ok(S.layers.every((l, i) => i === 0 || l.depth >= S.layers[i - 1].depth), `${name}: layers run back to front`);
  const items = S.layers.flatMap(l => l.items);
  ok(items.every(it => SHAPES.has(it.t)), `${name}: only shapes the renderer knows (${[...new Set(items.map(it => it.t).filter(t => !SHAPES.has(t)))]})`);
  ok(items.every(it => !it.light || it.light in S.lights), `${name}: every shape's light exists`);
  ok(items.every(it => !it.ghost || it.light), `${name}: a ghost shape belongs to a light`);
  ok((SCENERY.has(name) ? S.hotspots.length === 0 : S.hotspots.length >= 1) && S.hotspots.every(h => (h.label === undefined ? h.pick === true || (h.kind === 'pan' && h.pan >= S.cam.min && h.pan <= S.cam.max) : h.label.length <= 12) && h.light in S.lights && h.flash && h.at && h.w > 0 && h.h > 0), `${name}: every hotspot has a light, and a short label unless it is a thing you pick up`);
  ok(S.trail.length === 0 || S.trail.length === S.hotspots.length, `${name}: one lit trail per hotspot`);
  ok(S.hotspots.every(h => h.x + h.w / 2 > S.cam.min - 0.5 && h.x + h.w / 2 < S.cam.max + 0.5), `${name}: every hotspot can be reached by the camera`);
  for (const [W, H, cols] of S.minWidth ? [[780, 1500, 72], [720, 1150, 64]] : [[780, 975, 90], [1920, 800, 192]]) {   // a phone and a wide screen; a room (it has a least width) is a tall room on every screen: a tall phone and a short one
    const V = layout(W, H, cols), unit = S.minWidth ? Math.min(V.rows, Math.floor(V.cols / S.minWidth)) : V.rows, a = V.cols / unit, reach = a / 2 + 0.16;
    const grids = S.layers.map(l => raster(l, unit, (S.cam.min - 0.08) * l.depth - reach, (S.cam.max + 0.08) * l.depth + reach, index, 1 - V.rows / unit, 1, a));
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
  ok(!fs.existsSync(path.join(ROOT, 'ww/dusk')), 'the old hero (its videos, script, styles and stills) is gone: the hub draws the world');
  const cards = fs.readFileSync(path.join(ROOT, 'ww/cards.js'), 'utf8');
  ok(/makeFlat/.test(cards) && !/\.arc\(/.test(cards) && /IntersectionObserver/.test(cards) && /visibilitychange/.test(cards), 'the guide cards draw one pixel per dot, only on screen, and never in a hidden tab'); }
// ---- 5. the shop is the district: what it offers is in the room as things, and the page says what each thing does
{ const S = rooms.shop(), ids = S.hotspots.map(h => h.id), by = Object.fromEntries(S.hotspots.map(h => [h.id, h]));
  const slidesOn = [...shopPage.matchAll(/class="gc-slide"[^>]*data-guide="([a-z0-9-]+)"([^>]*)>/g)].map(m => ({ id: m[1], free: /data-free/.test(m[2]), pass: /data-pass/.test(m[2]) }));
  ok(slidesOn.length === C.FREE.length + C.UPGRADES.length + 1 && slidesOn.filter(x => x.free).map(x => x.id).join() === C.FREE.map(g => g.id).join(), 'the page holds a card for every guide in the catalog, the free ones first');
  ok(SHOP_FREE.join() === C.FREE.map(g => g.id).join() && SHOP_PAID.join() === C.UPGRADES.map(g => g.id).join(), 'the books on the shelves are the catalog: the free guides, then the upgrades, in its order');
  ok(slidesOn.every(x => by[x.id] && by[x.id].kind === 'guide' && by[x.id].pick) && slidesOn.find(x => x.pass).id === 'bundle', 'every card on the page is a thing in the room (a book, or the gold ticket for the pass)');
  ok(ids.length === new Set(ids).size && ids.filter(id => !slidesOn.some(x => x.id === id)).sort().join() === 'back,backroom,den,front,news,note,out,up', 'besides the guides the room has the bell, the note, the door out, the ladder up, and the curtains between its three parts (and their ways back), and nothing else');
  for (const id of SHOP_FREE) ok(S.lights[by[id].light].on === true, `the free guide ${id} is lit on its shelf`);
  ok(SHOP_PAID.every(id => S.lights[by[id].light].on === false), 'an upgrade is dark until it is yours');
  // 12-07, the guides suite: three parts in a row (the free room, the BACKROOM, THE DEN); the camera stands at one of them
  const VIEWS = [0, SHOP_BACK, SHOP_DEN], viewOf = h => VIEWS.find(c => h.x + h.w / 2 > c - 0.43 && h.x + h.w / 2 < c + 0.43);
  ok(S.minWidth === 0.86 && S.hotspots.every(h => viewOf(h) !== undefined && h.y + h.h / 2 > -0.3 && h.y + h.h / 2 < 1), 'everything you can tap is on a phone screen when the camera stands in its part of the room (each part is 0.86 wide; a short phone shows it from -0.3 down)');
  ok(SHOP_FREE.every(id => viewOf(by[id]) === 0) && SHOP_PAID.every(id => viewOf(by[id]) === SHOP_BACK) && viewOf(by.bundle) === SHOP_DEN && ['out', 'up', 'news', 'note', 'backroom'].every(id => viewOf(by[id]) === 0), 'the free guides are in the free room, the ten upgrades in the backroom, the pass in the den');
  ok(by.backroom.pan === SHOP_BACK && by.den.pan === SHOP_DEN && by.front.pan === 0 && by.back.pan === SHOP_BACK && viewOf(by.den) === SHOP_BACK && viewOf(by.front) === SHOP_BACK && viewOf(by.back) === SHOP_DEN && S.cam.min === 0 && S.cam.max === SHOP_DEN && S.cam.start === 0, 'a curtain takes you through to the next part, and each part has its way back; the camera starts in the free room');
  { const texts = S.layers.flatMap(l => l.items).filter(it => it.t === 'text').map(it => it.s);
    ok(texts.includes('FREE') && texts.includes('BACKROOM') && texts.includes('THE DEN') && texts.length === 3, `the signs say FREE, BACKROOM and THE DEN, exactly (${texts.join(' / ')})`);
    const sign = id => S.layers.flatMap(l => l.items).find(it => it.t === 'text' && it.s === id);
    ok(S.lights[sign('BACKROOM').light].buzz > 0 && S.lights[sign('BACKROOM').light].bloom > 0 && S.lights[sign('THE DEN').light].bloom > 0, 'BACKROOM is a buzzing neon (and THE DEN glows)'); }
  ok(S.lights.chain && S.lights.chain.on === true && S.lights['chain-down'] && S.lights['chain-down'].on === false && S.layers.flatMap(l => l.items).filter(it => it.light === 'chain').length >= 10, 'the gold chain hangs across THE DEN until the pass is held here (then it drops)');
  ok([...SHOP_FREE, ...SHOP_PAID].every(id => S.lights[`g-${id}`] && S.lights[`g-${id}`].on === false && S.lights[`g-${id}`].bloom > 0), 'every guide has a glow, off until this device opens or buys it');
  ok(S.layers.length >= 3 && S.layers.some(l => l.depth < 1) && S.layers.some(l => l.depth > 1) && S.fine > 1 && S.fine <= 1.25, 'depth: a back wall that slides slower and things near you that slide faster; finer dots where the GPU draws them');
  { const fj = fs.readFileSync(path.join(ROOT, 'ww/free.js'), 'utf8');
    ok(/withRoom\(p => p\.setLight\(`g-\$\{id\}`, on\)\)/.test(fj) && /p\.setLight\('chain', false\); p\.setLight\('chain-down', true\)/.test(fj) && /own\(j\.open \|\| \[\], \(j\.passes \|\| \[\]\)\.includes\('rooftop-hq'\)\)/.test(fj) && /for \(const id of opened\) glow\(id\)/.test(fj) && !/localStorage\.setItem\('ww-(?!opened|walk|passes)/.test(fj), 'the page lights a guide it opened (ww-opened) or holds (the server\'s library answer), and drops the chain once the pass is held; no new stored keys (privacy lists every one)'); }
  ok(S.hotspots.every(h => h.w / S.minWidth * 360 >= 36 && h.h / S.minWidth * 360 >= 36), `every thing is big enough for a finger on a 360 px phone (smallest ${Math.round(Math.min(...S.hotspots.map(h => Math.min(h.w, h.h))) / S.minWidth * 360)} px)`);
  { let over = 0; for (const a of S.hotspots) for (const b of S.hotspots) if (a !== b && a.x < b.x + b.w - 1e-9 && b.x < a.x + a.w - 1e-9 && a.y < b.y + b.h - 1e-9 && b.y < a.y + a.h - 1e-9) over++; ok(over === 0, `no two things share a spot (${over / 2} overlaps)`); }
  ok(by.out.label && by.up.label && by.note.label && !by.out.pick && !by.up.pick, 'the door out and the ladder up are ways (the scene goes through them); they and the note are the only words in the room besides the sign');
  ok(S.steps === false && S.trail.length === 0, 'the room has no step tiles: it is one setting you move through');
  // the page: its list of things says what each one does
  const thing = id => (new RegExp(`<a data-thing="${id}"( data-open="([a-z]+)")? href="([^"]*)"`).exec(shopPage) || []);
  ok(thing('note')[2] === 'note' && thing('news')[2] === 'news' && thing('up')[3] === `/d/${D.OPEN[D.OPEN.indexOf('free-street') + 1]}` && !thing('up')[2] && thing('out')[3] === '/#free-street' && !thing('out')[2], 'the note and the bell bring the sheet up; the ladder goes up to the next open district; the door goes back to Free Street in the world');
  ok(/class="portal room" id="room" data-scene="shop"/.test(shopPage) && /<nav class="room-list" id="things"/.test(shopPage) && /<main id="main" class="stage wide sheet">/.test(shopPage) && /<button type="button" class="sheet-close" aria-label="Close">/.test(shopPage), 'the page is the room, a list of its things, and a sheet with a way to close it');
  ok(/\.gc-slide\[data-guide\]/.test(roomJs) && /a\.dataset\.open = 'guides'/.test(roomJs) && /a\.href = `#g=\$\{s\.dataset\.guide\}`/.test(roomJs), 'the list gets every guide card as a thing (a keyboard and a screen reader reach them all)');
  ok(/history\.pushState\(\{ sheet: pushed \+ 1 \}/.test(roomJs) && /addEventListener\('popstate'/.test(roomJs) && /closing = true; try \{ history\.go\(-pushed\); \}/.test(roomJs) && /if \(closing\) return shut\(\)/.test(roomJs) && /e\.key === 'Escape'/.test(roomJs) && /sheet\.inert = true/.test(roomJs), 'a sheet is a step in the address: back closes it, so do the close button, Escape and the shade; closed, it is out of reach');
  ok(/sessionStorage\.setItem\('ww-arrive'/.test(roomJs) && /!calm\.matches\) sessionStorage/.test(roomJs) && /classList\.add\('no-room'\)/.test(roomJs), "a way out hands the door's light to the next page (not when motion is reduced); a scene that cannot start leaves a plain page");
  ok(/html\.js:not\(\.no-room\) body\.is-room\{height:100svh/.test(roomCss) && /\.sheet\{position:fixed/.test(roomCss) && /visibility:hidden/.test(roomCss) && !/^[^@]*\btransition:/m.test(roomCss.replace(/@media \(prefers-reduced-motion:no-preference\)\{[\s\S]*?\n\}/g, '')), 'with script the room fills the screen and the sheet waits out of sight; it only slides when motion is welcome');
  ok(freeJs.includes(`/api/lesson?d=free-street&s=${LESSONS['free-street'][0].slug}&k=`) && /addEventListener\('ww:open'/.test(freeJs) && /id="start"[^>]*hidden/.test(shopPage), 'the note opens the district\'s start page in the sheet, asked from the server when it is first opened');
  // the door's light is carried from page to page
  const hub = fs.readFileSync(path.join(ROOT, 'ww/index.html'), 'utf8'), ARR = /<script>\(function\(d\)\{d\.classList\.add\('js'\);try\{var a=JSON\.parse\(sessionStorage\.getItem\('ww-arrive'\)[\s\S]{0,80}?removeItem\('ww-arrive'\)[\s\S]{0,200}?prefers-reduced-motion: reduce[\s\S]{0,400}?setTimeout\(function\(\)\{var p=document\.querySelector\('\.portal'\);if\(!p\|\|!p\.portal\|\|\(p\.classList\.contains\('room'\)&&!d\.classList\.contains\('room-on'\)\)\)\{d\.classList\.add\('no-room'\);d\.classList\.remove\('arriving','sheet-open'\)\}\},7000\)\}\)\(document\.documentElement\)<\/script>/;
  ok(ARR.test(hub) && ARR.test(shopPage) && hub.match(ARR)[0] === shopPage.match(ARR)[0], 'the hub and the room start the same way: a page entered through a door opens in that door\'s light (once, and not when motion is reduced); if no scene has started after 7 s the page itself falls back to a plain page (it does not wait for a script that may not have loaded)');
  ok(/const bare = \(\) => \{ const q = new URLSearchParams\(location\.search\); for \(const k of \[\.\.\.ASKS, 'news', 'l'\]\) q\.delete\(k\)/.test(roomJs) && /history\.replaceState\(null, '', bare\(\)\)/.test(roomJs), 'a sheet opened by a link is closed for good: the address no longer asks for it, so "back" does not bring it up again (review 12-06)');
  ok(/\.catch\(\(\) => \{ document\.documentElement\.classList\.remove\('arriving'\); \}\)/.test(fs.readFileSync(path.join(ROOT, 'ww/portal/boot.js'), 'utf8')), 'a scene that fails to load leaves the still picture, not the light');
  const world = fs.readFileSync(path.join(ROOT, 'ww/world.js'), 'utf8'), boot = fs.readFileSync(path.join(ROOT, 'ww/portal/boot.js'), 'utf8'), pcss = fs.readFileSync(path.join(ROOT, 'ww/portal/portal.css'), 'utf8');
  // the rule's effect, read from the parsed stylesheet (12-07: not its exact text): while arriving, the scene's screen is painted
  // in the light handed on (var(--arrive)) as round dots on the night colour, also once the scene is live
  const arriveRule = c => { const rules = [...c.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].split(',').map(x => x.trim().replace(/\s+/g, ' ')), decl: Object.fromEntries(m[2].split(';').filter(Boolean).map(d => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()])) }));
    const bg = sel => rules.filter(r => r.sel.includes(sel)).map(r => r.decl.background || r.decl['background-image'] || '').pop() || '';
    return ['html.arriving .portal .portal-screen', 'html.arriving .portal.is-live .portal-screen'].every(s => { const b = bg(s); return /radial-gradient\(circle closest-side,\s*var\(--arrive\)/.test(b) && /#0b0a12/i.test(b); }); };
  ok(/sessionStorage\.setItem\('ww-arrive'/.test(world) && /arrive: window\.__arrive \|\| null/.test(boot) && /^try \{ sessionStorage\.removeItem\('ww-arrive'\); \} catch \{\}/m.test(boot) && arriveRule(pcss), "a door on the hub hands its light on; the next page shows that light in dots until its scene opens out of it");
  {   // the first frame (12-06, WebKit showed an all-black frame at every room page): nothing black before the scene's own first frame
    const gl1 = fs.readFileSync(path.join(ROOT, 'ww/dots/gl.js'), 'utf8'), rcss1 = fs.readFileSync(path.join(ROOT, 'ww/room.css'), 'utf8');
    ok(/getContext\('webgl2', \{ alpha: true,/.test(gl1) && /gl\.colorMask\(true, true, true, true\); gl\.clearColor\(G\.bg\[0\], G\.bg\[1\], G\.bg\[2\], 1\); gl\.clear\(gl\.COLOR_BUFFER_BIT\);\n\s*gl\.colorMask\(true, true, true, false\);/.test(gl1), 'the WebGL canvas is see-through until its first frame (an opaque one is a black rectangle until then), and every frame it draws is opaque from edge to edge');
    ok(/if \(!drawn && K\) \{ drawn = true; canvas\.dispatchEvent\(new CustomEvent\('dots:drawn', \{ bubbles: true \}\)\); \}/.test(gl1) && /root\.addEventListener\('dots:drawn', \(\) => \{ drawn = true; n = 0; \}, \{ once: true \}\)/.test(boot) && /kind === 'gl' \? drawn && n >= 4 : n >= 2\) \|\| all > 240/.test(boot), 'the door\'s light (or the still) stays until the WebGL scene says its first frame is drawn, and three frames more; the plain canvas keeps its two frames; a scene that never draws lets go after 240 frames (not by the clock: a background tab runs none)');
    const wcss1 = fs.readFileSync(path.join(ROOT, 'ww/world.css'), 'utf8'), GRAD = 'linear-gradient\\((#[0-9a-f]{6},){9}#[0-9a-f]{6}\\)';
    const stills = [...rcss1.matchAll(/^(\.portal\[[^{]+)\{--portal-tall:url\(/gm)].map(m => m[1]), tiny = sel => new RegExp('^' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{--portal-tiny:' + GRAD + '\\}$', 'm').test(rcss1);
    ok(stills.length === 4 && stills.every(tiny) && /^html:not\(\.arriving\) \.portal\.room:not\(\.is-live\) \.portal-screen\{background-image:var\(--portal-tall\),var\(--portal-tiny\)\}$/m.test(rcss1), `every room's stylesheet carries the room's colours as a gradient under its still (a picture file is painted a frame late), so the first paint is never a black screen; never over the door's light (${stills.filter(tiny).length} of ${stills.length})`);
    ok(new RegExp('^\\.portal\\[data-scene=world\\]\\{--portal-tiny:' + GRAD + ';--portal-tiny-wide:' + GRAD + '\\}$', 'm').test(wcss1) && /^html:not\(\.arriving\) \.portal\.world:not\(\.is-live\) \.portal-screen\{background-image:var\(--portal-tall\),var\(--portal-tiny\)\}$/m.test(wcss1) && /^@media \(min-width:760px\)\{html:not\(\.arriving\) \.portal\.world:not\(\.is-live\) \.portal-screen\{background-image:var\(--portal-wide\),var\(--portal-tiny-wide\)\}\}$/m.test(wcss1), 'the hub too: its tall still and its wide one each have their gradient');
  }
}
// ---- 6. the lab, the studio and the rooftop are rooms too (12-06): their lessons and guides are things, a locked room is dark
// and every thing in it is the way to buy, the way on is UP. Nothing of a lesson is in what a visitor without a pass is sent.
{ const PAGES6 = [['the-lab', 'lab', '/d/the-studio', '/free'], ['the-studio', 'studio', '/d/rooftop-hq', '/d/the-lab'], ['rooftop-hq', 'rooftop', '/#sky', '/d/the-studio']];
  const roomsJs = ['rooms', 'room-kit', 'room-lab', 'room-studio', 'room-rooftop'].map(f => fs.readFileSync(path.join(ROOT, `ww/portal/scenes/${f}.js`), 'utf8')).join('\n'), dJs = fs.readFileSync(path.join(ROOT, 'ww/district.js'), 'utf8'), roomJs = fs.readFileSync(path.join(ROOT, 'ww/room.js'), 'utf8');
  const shopHead = (fs.readFileSync(path.join(ROOT, 'ww/free.html'), 'utf8').match(/<script>\(function\(d\)\{d\.classList\.add\('js'\)[\s\S]*?<\/script>/) || [])[0];
  for (const [id, name, up, down] of PAGES6) {
    const S = rooms[name](), by = Object.fromEntries(S.hotspots.map(h => [h.id, h])), d = D.BY_DISTRICT[id], html = fs.readFileSync(path.join(ROOT, `ww/d/${id}.html`), 'utf8');
    const lessons = S.hotspots.filter(h => h.kind === 'lesson'), files = S.hotspots.filter(h => h.kind === 'files');
    ok(lessons.length === LESSONS[id].length && COUNTS[name].lessons === LESSONS[id].length && lessons.every((h, k) => h.id === `l${k + 1}` && h.n === k + 1 && h.pick), `${name}: one thing for each of its ${LESSONS[id].length} lessons, in order`);
    ok(files.length === (d.guides === 'all' ? 1 : d.guides.length) && files.every((h, k) => h.id === `g${k + 1}` && h.pick), `${name}: its deep guides are things (${files.length})`);
    ok(by.lock && by.lock.kind === 'buy' && by.lock.label === '' && S.lights.lock.on === true && by.up && by.down && by.up.kind === 'up' && by.down.kind === 'down' && !by.up.pick && !by.down.pick, `${name}: the lit terminal is the way to buy (the page writes the price on it); a way up and a way down`);
    ok([...lessons, ...files].every(h => S.lights[h.light].on === false) && (!by.list || S.lights.list.on === false), `${name}: a locked room is dark (every lesson and guide starts unlit; the page lights them for a pass)`);
    { const views = S.views || [0], viewOf = h => views.find(c => h.x + h.w / 2 > c - 0.43 && h.x + h.w / 2 < c + 0.43);   // (12-07: the rooftop is three parts in a row; a part's things are on screen when the camera stands there)
      ok(S.minWidth === 0.86 && S.steps === false && views[0] === S.cam.start && views[views.length - 1] === S.cam.max && S.hotspots.every(h => viewOf(h) !== undefined && h.y + h.h / 2 > -0.3 && h.y + h.h / 2 < 1), `${name}: everything you can tap is on a phone screen, in its part of the room`);
      const pans = S.hotspots.filter(h => h.kind === 'pan');
      ok(views.length === 1 ? pans.length === 0 && S.cam.min === S.cam.max : views.every((c, k) => k === views.length - 1 || pans.some(h => viewOf(h) === c && h.pan === views[k + 1])) && views.every((c, k) => k === 0 || pans.some(h => viewOf(h) === c && h.pan === views[k - 1])), `${name}: from each part of the room a way on to the next and a way back`);
      ok(viewOf(by.down) === views[0] && viewOf(by.lock) === views[0], `${name}: the way in (the hatch) and the terminal are where you arrive`); }
    ok(S.hotspots.every(h => h.w / S.minWidth * 360 >= 36 && h.h / S.minWidth * 360 >= 36), `${name}: every thing is big enough for a finger on a 360 px phone (smallest ${Math.round(Math.min(...S.hotspots.map(h => Math.min(h.w, h.h))) / S.minWidth * 360)} px)`);
    { let over = 0; for (const a of S.hotspots) for (const b of S.hotspots) if (a !== b && a.x < b.x + b.w - 1e-9 && b.x < a.x + a.w - 1e-9 && a.y < b.y + b.h - 1e-9 && b.y < a.y + a.h - 1e-9) over++; ok(over === 0, `${name}: no two things share a spot (${over / 2} overlaps)`); }
    // the padlock on the terminal is there only while its lights are on (owner 12-07: an open room's terminal has no padlock): with every
    // light off the whole screen is one colour, and the padlock's and the keyhole's dots are dots that only their own lights change
    for (const U of [62, 75, 112]) {
      const ids = Object.keys(S.lights), g = raster(S.layers.find(l => l.id === 'room'), U, -0.5, 0.5, Object.fromEntries(ids.map((k, i) => [k, i])), -0.4, 1, 0.86);
      const tags = { lock: 0, 'lock-pad': 0, 'lock-key': 0 }, cols = new Set();
      for (let m = 0; m < g.cols * g.rows; m++) { const id = ids[g.tag[m] - 1]; if (id in tags) { tags[id]++; cols.add(`${g.rgb[m * 3]},${g.rgb[m * 3 + 1]},${g.rgb[m * 3 + 2]}`); } }
      ok(cols.size === 1 && tags.lock > 20 && tags['lock-pad'] >= 6 && tags['lock-key'] >= 1 && S.lights['lock-pad'].on === true && S.lights['lock-key'].on === true && S.lights['lock-pad'].fixed && S.lights['lock-key'].fixed && Math.max(...S.lights['lock-key'].c) < 80,
        `${name}: at ${U} dots a unit the terminal's screen, its padlock (${tags['lock-pad']} dots) and the keyhole (${tags['lock-key']}) are one colour until their lights are on (${cols.size} colours), so an open room shows no padlock`);
    }
    // the page
    const thing = t => (new RegExp(`<a data-thing="${t}"([^>]*) href="([^"]*)"`).exec(html) || []);
    ok(thing('up')[2] === up && thing('down')[2] === down && / data-kind="buy" data-rest data-open="buy"/.test(thing('lock')[1] || '') && thing('lock')[2] === '#buy', `${name}: the page's list has the way up (${up}), the way down (${down}), and one entry that takes every other thing to the way to buy`);
    ok(new RegExp(`<a data-thing="lock"[^>]*>[a-z ]+</a> <span class="lock">\\$${d.price / 100}</span>`).test(html) && html.includes(`<input type="hidden" name="item" value="district-${id}">`) && /class="card d-locked" data-part="buy" hidden/.test(html), `${name}: the price ($${d.price / 100}) is in the list, and the buy form is a part of the sheet`);
    ok((html.match(/<script>\(function\(d\)\{d\.classList\.add\('js'\)[\s\S]*?<\/script>/) || [])[0] === shopHead && /<link rel="stylesheet" href="\/ww\/room\.css">/.test(html) && /<script type="module" src="\/ww\/room\.js"><\/script>/.test(html) && /<main id="main" class="stage sheet" data-buy="buy">/.test(html), `${name}: the same start as the shop (the door's light, the plain-page fallback), the room's shell, and the sheet`);
    ok(!/class="card gate|class="steps"|data-step=|strip/.test(html), `${name}: no gate card, no step tiles, no strip`);
    for (const l of LESSONS[id]) ok(!html.includes(l.slug) && !roomsJs.includes(l.slug) && !dJs.includes(l.slug) && !html.toLowerCase().includes(l.title.toLowerCase()), `${name}: nothing of the lesson "${l.slug}" is in the page, the scene or the script (the server sends it to a pass)`);
  }
  ok(/setLock\('lock', `\$\$\{Math\.round\(j\.district\.price \/ 100\)\}`, 'unlock'\)/.test(dJs) && /if \(!isOpen\) \{ if \(w\.show !== 'buy'\) say\('buy'/.test(dJs), 'a locked room: the price the server names stands on the terminal, and whatever was asked for, the sheet shows the way to buy');
  ok(/reads\.forEach\(\(l, k\) => entry\(\{ thing: `l\$\{k \+ 1\}`, open: 'lesson', id: l\.slug \}/.test(dJs) && /reads\.forEach\(\(l, k\) => p\.setLight\(`l\$\{k \+ 1\}`, true\)\)/.test(dJs) && /p\.setLock\('lock', '', ''\); for \(const k of \['lock', 'lock-pad', 'lock-key'\]\) p\.setLight\(k, false\);/.test(dJs), 'with a pass: each lesson thing gets its name in the list and its light; the terminal goes dark and the padlock leaves it');
  ok(/\/api\/lesson\?d=\$\{encodeURIComponent\(id\)\}&s=\$\{encodeURIComponent\(slug\)\}&k=\$\{K\}/.test(dJs) && !/pushState|replaceState\(\{/.test(dJs.slice(dJs.indexOf("const box = document.getElementById('district')"), dJs.indexOf('// a locked district page: buy its pass'))), 'a lesson is asked from the server when its thing is opened; the room (ww/room.js) keeps the address, not this script');
  ok(/a\[data-kind="\$\{CSS\.escape\(kind\)\}"\]/.test(roomJs) && /a\[data-rest\]/.test(roomJs) && /v: kind === 'up' \? 'down' : kind === 'down' \? 'up' : ''/.test(roomJs) && /document\.addEventListener\('ww:show'/.test(roomJs), 'the room finds a thing by its own entry, then its kind, then the entry that takes the rest; a way up says you arrive from below');
  ok(/\.catch\(\(\) => \{ if \(isOpen === null\) isOpen = false; \$\('\.d-error'\)\.hidden = false; act\(\); \}\)/.test(dJs) && /'ww:shut', \(\) => \{ wanted = null; asked\+\+;/.test(dJs), 'no answer from the server: the sheet says so and offers nothing to buy (a pass holder is not asked to pay again); a lesson that arrives after the sheet was closed is dropped');
  ok(/\.is-room \.stage \.foot\{color:var\(--muted\)\}\.is-room \.stage \.foot a\{color:var\(--ink\)\}/.test(fs.readFileSync(path.join(ROOT, 'ww/room.css'), 'utf8')), 'the foot of a sheet is ink on cream (it was light on cream: not readable)');
  // polish (part c)
  ok(/const rest = list\.querySelector\('a\[data-open="lessons"\]'\) \|\| list\.querySelector\('a\[data-open="lesson"\]'\) \|\| list\.querySelector\('a\[data-open="files"\]'\); if \(rest\) rest\.setAttribute\('data-rest', ''\)/.test(dJs), 'in an open room the terminal has nothing to sell: a tap on it shows what the room holds');
  ok(/if \(up && up\.getAttribute\('href'\) === d\.getAttribute\('href'\)\) d\.addEventListener\('click'/.test(dJs) && /document\.addEventListener\('ww:shut', \(\) => up\.click\(\), \{ once: true \}\); x\.click\(\)/.test(dJs), 'the "next district" link after the last lesson puts the sheet away and climbs the ladder (a plain link when the ladder leads elsewhere)');
  ok(/if \(e\.key !== 'Tab' \|\| !up \|\| html\.classList\.contains\('gr-on'\) \|\| html\.classList\.contains\('no-room'\)\) return;/.test(roomJs) && /f\[e\.shiftKey \? f\.length - 1 : 0\]\.focus\(\)/.test(roomJs), 'an open sheet keeps the keyboard: Tab goes round inside it');
  { const freeJs = fs.readFileSync(path.join(ROOT, 'ww/free.js'), 'utf8'), shop = shopRooms.shop();
    ok(/for \(const id of j\.open \|\| \[\]\) p\.setLight\(`b-\$\{id\}`, true\)/.test(freeJs) && SHOP_PAID.every(id => shop.lights[`b-${id}`] && shop.lights[`b-${id}`].on === false) && SHOP_FREE.every(id => shop.lights[`b-${id}`].on === true), 'on the shop\'s shelves a free guide is lit, an upgrade is dark, and the page lights the upgrades the server says this device holds'); }
  const world = fs.readFileSync(path.join(ROOT, 'ww/world.js'), 'utf8');
  ok(/if \(location\.hash === '#sky'\) \{ api\.go\('socials', true\); api\.setRoom\('sky'\); \}/.test(world), 'the rooftop\'s dish goes UP: the hub opens on the night sky for #sky');
  const rcss = fs.readFileSync(path.join(ROOT, 'ww/room.css'), 'utf8');
  ok(/\.sheet\[data-show\] \[data-part\]\{display:none\}/.test(rcss) && ['buy', 'lesson', 'lessons', 'files'].every(k => rcss.includes(`.sheet[data-show=${k}] [data-part~=${k}]:not([hidden])`)), 'the sheet shows only the part that was asked for, and never a part the server has not opened');
}
// ---- what the renderer does in a room (12-07): ww/portal/portal.js mounted in a pretend page (cloudflare/portal_page.mjs) and
// driven like a visitor. These were lines of its source matched by regexes (a correct change failed a deploy, #188); the
// hub's drag, wheel, taps, reduced motion, pixel ratio and hidden tab are test_world.mjs section 6.
{
  const { page } = await import('./portal_page.mjs');
  const noErr = e => ok(!e.length, `the renderer reported no error in the pretend page (${e.slice(0, 2)})`);
  const { rooms: worldRooms } = await import('../ww/portal/scenes/world.js');
  const spotOf = (P, id) => { const s = P.api._state(), h = s.hot.find(x => x.id === id), pc = 390 / s.cols, a = s.cols / s.unit; return [(h.x + h.w / 2 - s.cam * h.d + a / 2) * s.unit * pc, (h.y + h.h / 2 - s.camY * h.dY - (1 - s.rows / s.unit)) * s.unit * pc]; };
  const chip = (P, id) => P.root.querySelector('.portal-labels').children[P.api._state().hot.findIndex(h => h.id === id)];
  { // entered through the hatch: it starts in the door's light and opens out of it, from the hatch
    const P = await page(); P.mount(placeRooms, { room: 'lab', arrive: [255, 220, 160], arriveVia: 'down' }); const s0 = P.api._state(); P.run(300);
    const s = P.api._state(), h = s.hot.find(x => x.id === 'down'); P.run(1500); const s2 = P.api._state();
    ok(s0.white === 1 && s0.Z === 1.5 && s2.white === 0 && s2.Z === 1, `a scene entered through a door starts in that light and opens out of it (white ${s0.white} -> ${s2.white}, zoom ${s0.Z} -> ${s2.Z})`);
    ok(Math.abs(s.focus[0] - (h.x + h.w / 2 - s.cam)) < 1e-6 && Math.abs(s.focus[1] - (h.y + h.h * 0.55 - s.camY - (1 - s.rows / s.unit))) < 1e-6, `the room opens out from the hatch you came through (${s.focus.map(v => v.toFixed(3))})`);
    // the page may name a thing; a thing with no name gets no chip
    P.api.setLock('up', null, 'the roof'); P.run(100);
    ok(chip(P, 'up').textContent === 'the roof', `the page may name a thing (${chip(P, 'up').textContent})`);
    ok(chip(P, 'lock').style.visibility !== 'visible' && chip(P, 'up').style.visibility === 'visible', 'a thing with no label gets no chip (the terminal); a named one does (the ladder)');
    // the page may switch a light
    const lit0 = P.api._state().lit.includes('l1'); P.api.setLight('l1', true); P.run(1500); const lit1 = P.api._state().lit.includes('l1'); P.api.setLight('l1', false); P.run(1500); const lit2 = P.api._state().lit.includes('l1');
    ok(!lit0 && lit1 && !lit2, `the page may switch a light on and off (the first lesson's light: ${lit0} -> ${lit1} -> ${lit2})`);
    noErr(P.close()); }
  { const P = await page({ reduced: true }); P.mount(placeRooms, { room: 'lab', arrive: [255, 220, 160] }); const s0 = P.api._state(); noErr(P.close());
    ok(s0.white === 0 && s0.Z === 1, 'with reduced motion a room entered through a door is a cut (no light to open out of)'); }
  { // a thing in the room is picked up with a short lean: no light, and the page opens it half way
    const P = await page(); P.mount(placeRooms, { room: 'lab' }); P.run(300);
    const id = P.api._state().hot.find(h => h.id !== 'up' && h.id !== 'down' && h.id !== 'lock').id, [x, y] = spotOf(P, id);
    P.ptr('pointerdown', x, y); P.run(30); P.ptr('pointerup', x, y); let zMax = 1, wMax = 0, hitAt = -1;
    for (let k = 0; k < 40; k++) { P.run(16); const s = P.api._state(); zMax = Math.max(zMax, s.Z); wMax = Math.max(wMax, s.white); if (hitAt < 0 && P.hits.length) hitAt = k * 16; }
    const s = P.api._state();
    ok(P.hits.length === 1 && P.hits[0].id === id && zMax > 1.15 && zMax < 1.25 && wMax === 0 && s.Z === 1 && hitAt > 100 && hitAt < 280, `a thing (${id}) is picked up with a short lean (zoom up to ${zMax.toFixed(2)}), no light (${wMax}), opened half way (${hitAt} ms) and the scene comes back (${s.Z})`);
    noErr(P.close()); }
  { // sound and the motion question: only ever from their buttons
    const P = await page({ buttons: true }); P.mount(worldRooms, {}); P.run(200); P.api.go('free-street', true); P.run(100);
    P.drag(0, 120); P.run(800); P.wheel(100); P.run(800); const [x, y] = spotOf(P, 'guides'); P.ptr('pointerdown', x, y); P.run(30); P.ptr('pointerup', x, y); P.run(1500);
    for (const k of ['ArrowRight', 'ArrowUp', 'Enter', ' ']) P.win.dispatchEvent(Object.assign(new (globalThis.CustomEvent)('keydown', { bubbles: true }), { key: k }));
    P.win.dispatchEvent(new (globalThis.CustomEvent)('hashchange')); P.api.enter('lab'); P.run(6000);
    const a0 = P.audio, q0 = P.asked;
    P.root.querySelector('.portal-snd').click(); P.root.querySelector('.portal-tilt').click(); P.run(100);
    ok(a0 === 0 && P.audio === 1, `sound is only ever started by the speaker button (${a0} before it, after a drag, a wheel, taps, keys, a door and 6 s; ${P.audio} after)`);
    ok(q0 === 0 && P.asked === 1, `the motion question is only ever asked by the tilt button (${q0} before it, ${P.asked} after)`);
    noErr(P.close()); }
}
{ // 12-07 (owner's screenshot): the hole mask over a guide card's picture ran down over its label row and struck through the letters.
  // portal.css gives every mask height:100% (a scene's whole screen); a card's screen also holds its label row, so the card's
  // rule must set its own height. Read from the parsed stylesheets: the card mask's height comes from its 4:3 picture.
  const rules = f => [...fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].trim(), d: Object.fromEntries(m[2].split(';').filter(x => x.includes(':')).map(x => [x.slice(0, x.indexOf(':')).trim(), x.slice(x.indexOf(':') + 1).trim()])) }));
  const card = rules('ww/carousel.css').filter(r => r.sel.split(',').map(x => x.trim()).includes('.gc-screen .dots-mask')).reduce((o, r) => ({ ...o, ...r.d }), {});
  const general = rules('ww/portal/portal.css').filter(r => r.sel.split(',').map(x => x.trim()).includes('.dots-mask')).reduce((o, r) => ({ ...o, ...r.d }), {});
  ok(card['aspect-ratio'] === '4/3' && (card.height === 'auto' || !general.height), `a guide card's hole mask is as tall as its 4:3 picture, not its whole screen with the label row (card height: ${card.height}, scene rule: ${general.height})`); }
{ // 12-07 (owner): the studio is an art-deco cinema palace: a gold proscenium, red velvet seats, a giant screen
  const S = rooms.studio(), by = Object.fromEntries(S.hotspots.map(h => [h.id, h])), L = S.lights, items = S.layers.flatMap(l => l.items);
  ok(by.l1.w > 0.4 && by.l1.h > 0.4 && ['g1', 'g2', 'g3'].every(k => by[k] && by[k].kind === 'files' && by[k].y > by.l1.y + by.l1.h), `the giant screen is the lesson (${by.l1.w.toFixed(2)} x ${by.l1.h.toFixed(2)}); the three reels below it are the guides`);
  ok(L.gilt && L.bulbA && L.bulbB && items.filter(it => it.t === 'arch' && it.c && it.c[0] > 2 * it.c[1]).length >= 18 && S.layers.find(l => l.id === 'near').items.length >= 5, 'a gilt frame, marquee bulbs, rows of red velvet seats, the front row near you'); }
{ // 12-07 (owner: "all three ideas combined"): the rooftop is the nightclub, the sky lounge and the VIP helipad, under an extreme neon skyline
  const S = rooms.rooftop(), V = S.views, by = Object.fromEntries(S.hotspots.map(h => [h.id, h])), at = h => V.find(c => Math.abs(h.x + h.w / 2 - c) < 0.43), L = Object.keys(S.lights);
  ok(V.length === 3 && at(by.l1) === V[0] && at(by.lock) === V[0] && at(by.down) === V[0] && at(by.g1) === V[1] && at(by.up) === V[2], 'the rooftop: the DJ booth (the lesson), the terminal and the hatch in the club; the gold case (every guide) in the sky lounge; the dish (UP) on the helipad');
  ok(L.filter(k => /^search/.test(k)).length >= 4 && L.filter(k => /^laser/.test(k)).length >= 5 && ['fire1', 'fire2'].every(k => S.lights[k].buzz > 0) && S.lights.pool && S.lights.navR && L.filter(k => /^tower/.test(k)).length >= 20, 'searchlights, lasers off the pad, two flickering fire pits, the pool, the helicopter\'s lights, a neon skyline');
  const d = S.layers.map(l => l.depth); ok(d.length === 4 && d.every((x, k) => !k || x > d[k - 1]) && d[0] < 0.1 && d[1] < 0.5 && d[2] === 1 && d[3] > 1 && S.fine > 1 && S.fine <= 1.25, `depth: the sky, the skyline, the roof and the things near you each slide at their own speed (${d.join(' < ')})`); }
console.log(bad ? `${bad} of ${n} street checks FAILED` : `street: ${n} checks pass (lesson links, the district answers, the shop as a room)`);
process.exit(bad ? 1 : 0);
