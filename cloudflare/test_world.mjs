// The W world (12-06): the hub is one dot-matrix map. Its scene data, its places and doors, and the page's plain list of
// links, checked without a browser. (The browser walk is scripts/world_e2e.py, run by hand against a preview.)
//   node cloudflare/test_world.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0, bad = 0;
const ok = (cond, what) => { n++; if (!cond) { bad++; console.error('FAIL', what); } };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const { rooms, PLACES, XS } = await import('../ww/portal/scenes/world.js');
const { raster, FONT, SMALL } = await import('../ww/portal/portal.js');
const hub = read('ww/index.html'), glue = read('ww/world.js'), css = read('ww/world.css'), gl = read('ww/dots/gl.js');
const SHAPES = new Set(['rect', 'arch', 'disc', 'ring', 'poly', 'line', 'sky', 'glow', 'stars', 'water', 'noise', 'sand', 'text']);
const KMAX = Number((gl.match(/const KMAX = (\d+)/) || [])[1]);
ok(KMAX >= 8, 'the WebGL backend says how many layers it can stack');

// ---- 1. the scene is data: plain, seeded, and within what both renderers can draw
for (const [name, make] of Object.entries(rooms)) {
  const S = make(), ids = Object.keys(S.lights), index = Object.fromEntries(ids.map((id, i) => [id, i]));
  ok(JSON.stringify(make()) === JSON.stringify(S), `${name}: the scene is the same every time (seeded, no clock, no dice)`);
  ok(JSON.stringify(JSON.parse(JSON.stringify(S))) === JSON.stringify(S), `${name}: the scene is plain data (it survives JSON, so another renderer can read it)`);
  ok(S.layers.every((l, i) => i === 0 || l.depth >= S.layers[i - 1].depth), `${name}: layers run back to front`);
  ok(S.layers.length <= KMAX, `${name}: no more layers than the WebGL backend stacks (${S.layers.length} of ${KMAX})`);
  ok(ids.length <= 1024, `${name}: no more lights than the lights texture holds (${ids.length})`);
  const items = S.layers.flatMap(l => l.items);
  ok(items.every(it => SHAPES.has(it.t)), `${name}: only shapes the renderer knows (${[...new Set(items.map(it => it.t).filter(t => !SHAPES.has(t)))]})`);
  ok(items.every(it => !it.light || it.light in S.lights), `${name}: every shape's light exists`);
  for (const it of items.filter(it => it.t === 'text')) {   // the renderer says so out loud, but a sign is checked here before any browser
    const face = it.small ? SMALL : FONT, miss = [...new Set([...it.s.replace(/[ \n]/g, '')].filter(ch => !face[ch]))];
    ok(!miss.length, `${name}: every letter of ${JSON.stringify(it.s)} is in its ${it.small ? 'small' : '5x7'} face (missing ${JSON.stringify(miss)})`);
    ok(!it.plate || !it.plate.posts || it.plate.post, `${name}: a sign plate with posts names their colour`);
    ok(!it.hot || S.hotspots.some(h => h.id === it.hot), `${name}: a panel that is a door's tap area names a door that exists (${it.hot})`);
  }
  ok(S.hotspots.length >= 1 && S.hotspots.every(h => /^[a-z]+([ .][a-z]+)?$/.test(h.label) && h.label.length <= 12 && h.light in S.lights && h.flash && h.at && h.w > 0 && h.h > 0), `${name}: every door has one or two words and a light`);
  ok(S.hotspots.every(h => h.href || h.room), `${name}: every door leads somewhere`);
  ok(S.hotspots.every(h => !h.room || h.room in rooms), `${name}: a door into a room names a room that exists`);
  // drawn at a phone's and a wide screen's dot size: every layer becomes a grid, every door's light is on it
  for (const [unit, a] of [[95, 0.8], [130, 1.9]]) {
    const grids = S.layers.map(l => { const B = l.box || [(S.cam ? S.cam.min : -1) - a, 0, (S.cam ? S.cam.max : 1) + a, 1]; return raster(l, unit, B[0] < -3 ? -1.2 : B[0], B[2] > 4 ? 3.2 : B[2], index, B[1], B[3], a); });
    ok(grids.every(g => g.rgb.length === g.cols * g.rows * 3 && g.cols > 1 && g.rows > 0), `${name} @${unit}: every layer becomes a grid of dots`);
    for (const h of S.hotspots) ok(grids.some(g => g.cells.has(index[h.light]) && g.cells.get(index[h.light]).length >= 4), `${name} @${unit}: the ${h.id} door's light is on the grid`);
    if (name === 'world') {
      const t = grids.find(g => g.cells.has(index.title));
      ok(t && t.cells.get(index.title).length > 120, `world @${unit}: the title is drawn in dots (${t ? t.cells.get(index.title).length : 0})`);
      const back = grids[0]; let holes = 0; for (let m = 0; m < back.a.length; m++) if (!back.a[m]) holes++;
      ok(holes === 0, `world @${unit}: the sky has no holes, from the beach to above the roof (${holes})`);
    }
  }
}

// ---- 2. the places: the road the camera rides, and what the brief names
const W = rooms.world(), K = rooms.sky();
ok(PLACES.map(p => p.id).join() === 'home,free-street,lab,studio,rooftop,socials', 'the places, in order: the beach, Free Street, the lab, the studio, the rooftop, the socials');
ok(JSON.stringify(W.places) === JSON.stringify(PLACES) && W.minWidth > 0, 'the world room rides that road, and a tall phone sees at least its least width');
ok(PLACES.every((p, i) => i === 0 || (p.x === PLACES[i - 1].x) !== (p.y === PLACES[i - 1].y)), 'each stretch of the road runs one way only: across, or up');
ok(PLACES[0].x === 0 && PLACES[0].y === 0 && PLACES[1].x > PLACES[0].x && PLACES[1].y === 0, 'home is the beach; Free Street is one swipe to the right');
ok(PLACES.slice(2).every((p, i) => p.x === XS && p.y < PLACES[i + 1].y), 'from Free Street the road climbs: lab, studio, rooftop, socials');
// a door belongs to a place, and is in sight from it on a narrow phone (0.8 units across) without any swiping
for (const h of W.hotspots) {
  const p = PLACES.find(x => x.id === h.place);
  ok(!!p, `the ${h.id} door belongs to a place (${h.place})`);
  if (p) ok(Math.abs(h.x + h.w / 2 - p.x) < 0.4 - h.w / 4 && h.y + h.h / 2 - p.y > -0.3 && h.y + h.h - p.y < 1, `the ${h.id} door is in sight from ${p.id}`);
}
const door = id => W.hotspots.find(h => h.id === id) || {};
ok(door('guides').place === 'free-street' && door('guides').href === '/free?src=hub', 'the shop on Free Street opens the free guides (counted as coming from the hub)');
ok(door('lab').href === '/d/the-lab' && door('studio').href === '/d/the-studio' && door('rooftop').href === '/d/rooftop-hq', 'the lab, the studio and the rooftop open their own pages');
ok(W.hotspots.filter(h => h.place === 'free-street' && /^\/(free|d\/)/.test(h.href || '') && !(h.href || '').includes('#')).length === 1, 'Free Street has one door in: the shop (the district is the shop)');
{ // 12-07 (owner): a newsstand kiosk on the street; the free newsletter is a magazine on its rack, the papers on its counter the log
  const tw = W.layers.find(l => l.id === 'tower').items, mag = door('news'), log = door('log');
  ok(mag.place === 'free-street' && mag.href === '/free?src=hub#news' && mag.light === 'magazine' && W.lights.magazine && W.lights.magazine.on && W.lights.magazine.bloom > 0, 'the newsletter is the lit magazine on the kiosk (it opens the newsletter in the shop, counted as coming from the hub)');
  ok(log.place === 'free-street' && log.href === '/blog' && tw.some(it => it.t === 'text' && it.s === 'NEWS' && it.small), 'the kiosk says NEWS; the papers on its counter are the log');
  ok(mag.x >= door('guides').x + door('guides').w && log.x >= mag.x + mag.w - 1e-9 && mag.w / 0.8 * 360 >= 36 && mag.h / 0.8 * 360 >= 36 && log.w / 0.8 * 360 >= 30, `the kiosk stands right of the shop door, its two things side by side and finger-sized (${(mag.w / 0.8 * 360).toFixed(0)} x ${(mag.h / 0.8 * 360).toFixed(0)} px, log ${(log.w / 0.8 * 360).toFixed(0)} px)`);
  const mI = tw.findIndex(it => it.light === 'magazine' && it.t === 'rect' && !it.ghost); ok(mI > tw.findIndex(it => it.light === 'shop'), 'the kiosk is drawn in front of the shop front'); }
ok(door('socials').room === 'sky' && K.hotspots.some(h => h.room === 'world' && h.place === 'socials'), 'the dish opens the night sky, and the sky has a way back to the roof');
ok(door('log').href === '/blog' && door('teroir').href === 'https://teroir.com/?src=wyattworldwide', 'the log and teroir.com have a home in the world');
{ // the way to teroir.com is a freeway exit sign on the LEFT of the beach (owner 12-06): nothing on the right reads as a second way to Free Street
  const t = door('teroir'), near = W.layers.find(l => l.id === 'near'), sign = near.items.find(it => it.t === 'text' && /^TEROIR\n/.test(it.s));
  ok(t.place === 'home' && t.x >= -0.4 && t.x + t.w <= 0.12 && t.x + t.w / 2 < -0.1 && t.w / 0.8 * 360 >= 44 && t.h / 0.8 * 360 >= 44, `the teroir.com sign is on the left half of the home screen, and finger-sized (${t.x} to ${(t.x + t.w).toFixed(2)})`);
  ok(sign && sign.s === 'TEROIR\n\u2196' && sign.align === 'l' && sign.plate && sign.plate.c[1] > sign.plate.c[0] * 2 && sign.plate.c[1] > sign.plate.c[2] && Math.min(...sign.plate.edge) > 200, 'it is drawn as an exit sign: a green panel with a pale edge, the name in dot letters, the arrow up and to the left');
  ok(sign.x >= t.x && sign.x < t.x + 0.1 && sign.y >= t.y && sign.y < t.y + t.h, 'the place you tap is the sign itself');
  // the panel as the renderer draws it (12-07: the small dot letters), at the dots per unit of a short wide desktop, a desktop,
  // a phone and a phone with small dots; on an iPhone (WebGL, 90 dots across at 112 a unit) it is about 30% of the width
  const ids = Object.keys(W.lights), LI = Object.fromEntries(ids.map((k, i) => [k, i])), SUN = 0.09, HOR = 0.58;
  const drawn = U => { const g = raster(near, U, -0.7, 0.7, LI, 0.2, 1.05, 1.5), key = c => c.join(), pl = new Set([key(sign.plate.c), key(sign.plate.edge)]); let l = 1e9, r = -1e9, top = 1e9, bot = -1e9, palm = 0, sun = 0;
    const post = key(sign.plate.post || [84, 80, 104]);   // (the posts were plain rects before 12-07)
    for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) { const m = j * g.cols + i; if (!g.a[m]) continue; const c = key([g.rgb[m * 3], g.rgb[m * 3 + 1], g.rgb[m * 3 + 2]]), x = g.x0 + (i + 0.5) / U, y = g.y0 + (j + 0.5) / U;
      if (pl.has(c)) { l = Math.min(l, i); r = Math.max(r, i); top = Math.min(top, j); bot = Math.max(bot, j); }
      else if (c !== post && x > -0.1 && Math.hypot(x - SUN, y - HOR) < 0.078 + 0.03) sun++; }   // anything of the near layer (a palm) over the sun's disc, with a margin for the wind
    for (let j = top; j <= bot; j++) for (let i = l; i <= r; i++) { const m = j * g.cols + i, c = key([g.rgb[m * 3], g.rgb[m * 3 + 1], g.rgb[m * 3 + 2]]); if (!pl.has(c) && c !== key(sign.c) && !(j === top || j === bot || i === l || i === r)) palm++; }   // inside the panel: only the panel and its letters
    return { w: r - l + 1, h: bot - top + 1, L: g.x0 + l / U, R: g.x0 + (r + 1) / U, T: g.y0 + top / U, B: g.y0 + (bot + 1) / U, palm, sun, box: g.boxes.find(b => b.hot === 'teroir') }; };
  for (const U of [50, 60, 80, 86, 112]) {   // 50: below the 58 a unit where the old fixed tap area lost the panel
    const d = drawn(U);
    ok(d.w === 27 && d.h === 18, `at ${U} dots a unit the panel is 27 by 18 dots: TEROIR in the 3 by 5 letters and the 7 by 7 arrow under it (${d.w} by ${d.h})`);
    const bx = d.box, e = 1e-9;   // the tap area is the panel the renderer drew (12-07: a fixed area missed it below about 58 dots a unit and took empty water above it)
    ok(bx && Math.abs(bx.x - d.L) < e && Math.abs(bx.x + bx.w - d.R) < e && Math.abs(bx.y - d.T) < e && Math.abs(bx.y + bx.h - d.B) < e, `at ${U} dots a unit the tap area is exactly the drawn panel (${bx ? [bx.x, bx.y, bx.w, bx.h].map(v => v.toFixed(3)) : 'none'} vs ${[d.L, d.T, d.R - d.L, d.B - d.T].map(v => v.toFixed(3))})`);
    ok(d.palm === 0 && d.sun === 0, `at ${U} dots a unit nothing stands in front of the sign, and no palm in front of the sun (${d.palm} dots on the sign, ${d.sun} on the sun)`);
  }
  for (const U of [66, 89, 112]) {   // the far headland's mast stands at x 0.3 above the horizon: no palm crown may rise up under it (review 12-07: it read as a spike out of the palm)
    const g = raster(near, U, -0.7, 0.7, LI, 0.2, 1.05, 1.5); let top = 9;
    for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) { const x = g.x0 + (i + 0.5) / U; if (g.a[j * g.cols + i] && Math.abs(x - 0.3) < 0.035) top = Math.min(top, g.y0 + (j + 0.5) / U); }
    ok(top > 0.64, `at ${U} dots a unit nothing near rises under the far mast (the highest dot there is at y ${top.toFixed(3)}; the headland's foot is at 0.58)`);
  }
  { const d = drawn(112); ok(d.w / 90 >= 0.26 && d.w / 90 <= 0.34 && d.w * 390 / 90 >= 100, `on an iPhone (90 dots across) the sign is about 30% of the width (${Math.round(100 * d.w / 90)}%, ${Math.round(d.w * 390 / 90)} px of 390)`); }
  ok(!W.hotspots.some(h => h.place === 'home' && h.id !== 'teroir' && h.x + h.w / 2 < 0.15), 'nothing else to tap stands on the left of the beach');
  { const A = SMALL['\u2196'], g = raster(near, 112, -0.7, 0.7, LI, 0.2, 1.05, 1.5), post = (sign.plate.post || []).join(), panel = new Set([sign.plate.c.join(), sign.plate.edge.join()]);   // what the renderer draws, not how its source reads (12-07)
    let low = -1, under = 0; for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) { const m = j * g.cols + i; if (!g.a[m]) continue; const c = [g.rgb[m * 3], g.rgb[m * 3 + 1], g.rgb[m * 3 + 2]].join(); if (panel.has(c)) low = Math.max(low, j); }
    for (let j = low + 1; j < g.rows; j++) for (let i = 0; i < g.cols; i++) { const m = j * g.cols + i; if (g.a[m] && [g.rgb[m * 3], g.rgb[m * 3 + 1], g.rgb[m * 3 + 2]].join() === post) under++; }
    ok(A && A[0] === 7 && A.length === 8 && sign.small === true && low > 0 && under >= 4, `the renderer knows the small face and its exit arrow, draws the sign's panel round its words and stands its posts under it (${under} post dots below the panel)`); } }
ok(['instagram', 'tiktok', 'youtube', 'x', 'video'].every(id => K.hotspots.some(h => h.id === id && /^https:\/\//.test(h.href))), 'the sky holds Instagram, TikTok, YouTube, X and the latest video');
const words = [...W.layers, ...K.layers].flatMap(l => l.items).filter(it => it.t === 'text').map(it => it.s);
ok(JSON.stringify(words) === '["WYATT\\nWORLDWIDE","FREE","NEWS","TEROIR\\n\u2196"]', `the only words drawn in dots are the title, the shop's sign, the kiosk's sign and the exit sign to teroir.com (${JSON.stringify(words)})`);

// ---- 3. the page: one world, no cards, and every place as a plain link for no-script, screen readers and crawlers
ok(!/ring-item|class="pnl|<video/.test(hub), 'no hub cards are left, and no video');
ok(/<section class="portal world" id="world" data-scene="world"/.test(hub) && /<canvas aria-hidden="true" hidden>/.test(hub) && /role="img" aria-label="[^"]{20,}"/.test(hub), 'the world is the page: a scene with a text description');
ok(/<title>wyatt worldwide<\/title>/.test(hub) && /<meta name="description" content="[^"]{30,}">/.test(hub) && /<link rel="canonical" href="https:\/\/www\.wyattworldwide\.com\/">/.test(hub) && /<h1[^>]*>wyatt worldwide<\/h1>/.test(hub), 'title, description, canonical address and a heading are in the page');
const list = (hub.match(/<nav class="world-list" id="places"[\s\S]*?<\/nav>/) || [''])[0];
ok(list && !/\shidden[\s>=]/.test(list) && !/<noscript/.test(hub.slice(0, hub.indexOf(list))), 'the list of places is always in the page (not hidden, not script-made)');
for (const h of [...W.hotspots, ...K.hotspots]) if (h.href) ok(list.includes(`href="${h.href.replace(/&/g, '&amp;')}"`), `the list links to ${h.id} (${h.href})`);
for (const h of W.hotspots) ok(new RegExp(`<li data-spot="${h.id}"`).test(list), `the list has a line for the ${h.id} door`);
ok([...list.matchAll(/data-place="([a-z-]+)"/g)].every(m => PLACES.some(p => p.id === m[1])), 'the list names only places that exist');
for (const p of PLACES.slice(1)) ok(/^[a-z-]+$/.test(p.id), `#${p.id} is a deep link`);
ok(/location\.hash/.test(read('ww/portal/boot.js')) && /hashchange/.test(glue) && /replaceState/.test(glue), 'a deep link lands on its place, and moving keeps the address in step');
ok((list.match(/class="lock"/g) || []).length === 3 && /setLock\(/.test(glue), 'the three locked doors show their price at the door');
ok(!/fetch\(|\/api\//.test(glue) && !/<p>[^<]{160,}<\/p>/.test(list), 'the page decides nothing about passes (the server does), and has no paragraphs');
ok(/ArrowRight/.test(glue) && /ArrowUp/.test(glue) && /data-go="left"/.test(hub) && /data-go="up"/.test(hub) && /world-map/.test(hub) && /world-map/.test(glue), 'arrow keys, chevrons and the dot map are wired');
{ const tok = read('ww/tokens.css'); ok(/touch-action:none/.test(css) && /@view-transition\{navigation:auto\}/.test(tok) && /prefers-reduced-motion:reduce\)\{::view-transition/.test(tok), 'the world owns its touches, and page changes fade unless motion is reduced'); }
// ---- 4. the guides page is a room (inside the shop); no page shows a strip of the world any more (12-06: every place is a setting you are inside)
{ const free = read('ww/free.html');
  ok(/<section class="portal room" id="room" data-scene="shop"/.test(free) && !/strip\.js|class="portal strip"/.test(free), 'the guides page is a room now (inside the shop), not a strip over a page: cloudflare/test_street.mjs holds it');
  ok(!fs.existsSync(path.join(ROOT, 'ww/strip.js')) && !/\.portal\.strip|strip-back/.test(read('ww/portal/portal.css')) && !fs.readdirSync(path.join(ROOT, 'ww/portal')).some(f => /^strip-/.test(f)), 'the strip is retired: its script, its styles and its stills are gone');
  }
// ---- 5. one look (phase 3), and every place a room (12-06): each district page is a room of its own (the scenes: ww/portal/
// scenes/rooms.js; cloudflare/test_street.mjs holds what is in them), and every page of the world wears the same frame
{ const frame = read('ww/realm.css'), rcss = read('ww/room.css');
  for (const [file, place, room] of [['ww/d/the-lab.html', 'lab', 'lab'], ['ww/d/the-studio.html', 'studio', 'studio'], ['ww/d/rooftop-hq.html', 'rooftop', 'rooftop']]) {
    const html = read(file), spot = W.hotspots.find(h => h.id === place);
    ok(new RegExp(`<body class="is-room">[\\s\\S]*<section class="portal room" id="room" data-scene="rooms" data-room="${room}"`).test(html) && !/class="portal strip"|strip\.js|strip-back/.test(html), `${file} is a room (${room}), not a strip over a page`);
    ok(spot && spot.href === '/' + file.replace(/^ww\//, '').replace(/\.html$/, ''), `${file}: the door at ${place} in the world is this page's own door`);
    ok(rcss.includes(`.portal[data-scene=rooms][data-room=${room}]{--portal-tall:url(/ww/portal/${room}-tall.jpg);--portal-wide:url(/ww/portal/${room}-tall.jpg)}`), `${file}: the room has its own still for before the script draws`);
    ok(/<h1 data-part="buy lessons files">[a-z ]+<\/h1>/.test(html) && /<h2 class="d-title"><\/h2>/.test(html), `${file}: one page title in dot letters; a lesson's title is a second-level heading`);
  }
  for (const file of ['ww/index.html', 'ww/free.html', 'ww/d/free-street.html', 'ww/d/the-lab.html', 'ww/d/the-studio.html', 'ww/d/rooftop-hq.html']) {
    const html = read(file), head = html.slice(0, html.indexOf('</head>'));
    ok(!/fonts\.googleapis|fonts\.gstatic|realm\.js|ring\.css|ww\/scene\//.test(html), `${file}: no web fonts and none of the old sketch backdrops`);
    ok(head.indexOf('/ww/tokens.css') < head.indexOf('/ww/dotfont.css') && head.indexOf('/ww/dotfont.css') < head.indexOf('/ww/realm.css') && head.indexOf('/ww/dotfont.css') > 0, `${file}: tokens, the dot letters, then the frame`);
    ok(/<header class="hud"><a class="mark" href="\/">wyatt<b>\.<\/b>worldwide<\/a><nav aria-label="Pages"><a href="\/"[^>]*>hub<\/a><a href="\/free"[^>]*>guides<\/a><a href="\/blog">log<\/a><\/nav><\/header>/.test(html), `${file}: the same bar (the wordmark; hub, guides, log)`);
  }
  { const title = W.layers.flatMap(l => l.items).find(it => it.t === 'text' && /WORLDWIDE/.test(it.s));
    ok(title && title.full === true, 'the big title is made for the whole view (section 6: a strip leaves it out)'); }
  { const tok = read('ww/tokens.css'); ok(!/\.neon|\.chrome|\.hud-frame|\.gate-meter|--glass|--frost|backdrop-filter|@import/.test(tok), 'the tokens file carries none of the old look (frosted panels, retired pieces) and imports nothing'); }
  { const sk = W.layers.flatMap(l => l.items).filter(it => it.light === 'dish').length; ok(sk >= 9, `the dish sends: its feed and two arcs of dots share one light (${sk} lit dots)`); }
  for (const gone of ['ww/realm.js', 'ww/realm-gl.js', 'ww/ring.js', 'ww/ring.css', 'ww/scene']) ok(!fs.existsSync(path.join(ROOT, gone)), `${gone} is gone`);
  ok(/--font-dots:"WW Dots"/.test(frame) && /html\{[^}]*background:var\(--dot-night\)/.test(frame) && /\.stage\{[^}]*background:var\(--cream\)/.test(frame) && !/backdrop-filter:var\(--frost\);/.test(frame.replace(/-webkit-backdrop-filter:none;backdrop-filter:none/g, '')), 'the frame: night page, cream sheet, dot letters, no frosted panels');
  { const rd = read('ww/read.css'); for (const name of ['--dot-night', '--dot-off', '--dot-lit', '--dot-dim', '--dot-amber']) { const v = s => (new RegExp(name + ':\\s*([^;}]+)').exec(s) || [])[1]; ok(v(frame) && v(rd) && v(frame).toLowerCase() === v(rd).toLowerCase(), `the frame's ${name} is the reading rooms' (${v(frame)})`); } }
  { const face = read('ww/dotfont.css'), rd = read('ww/read.css'), f = (face.match(/@font-face\{[^}]+\}/) || [])[0]; ok(f && rd.includes(f), "ww/dotfont.css holds the same dot letters as the reading rooms' stylesheet"); }
}
// ---- 6. what the renderer DOES (12-07): ww/portal/portal.js mounted in a pretend page (cloudflare/portal_page.mjs) and
// driven like a visitor, on a clock this test owns. These were lines of its source matched by regexes; a correct change
// failed a deploy (#188). The browser walks (scripts/world_e2e.py) prove the same in real engines.
{
const { page } = await import('./portal_page.mjs');
const noErr = e => ok(!e.length, `the renderer reported no error in the pretend page (${e.slice(0, 2)})`);
const world = async (o = {}, m = {}) => { const P = await page(o); P.mount(rooms, m); P.run(100); return P; };
const at = (P, id) => { P.api.go(id, true); P.run(50); return P.settle(); };
const spotOf = (P, id) => { const s = P.api._state(), h = s.hot.find(x => x.id === id), pc = 390 / s.cols, a = s.cols / s.unit; return [(h.x + h.w / 2 - s.cam * h.d + a / 2) * s.unit * pc, (h.y + h.h / 2 - s.camY * h.dY - (1 - s.rows / s.unit)) * s.unit * pc]; };
{ // the drag rules (world_e2e section 10 proves them in real engines)
  const P = await world(); at(P, 'studio');
  P.drag(0, 60, { n: 4, dt: 12 }); const a1 = P.settle(); P.drag(0, -60, { n: 4, dt: 12 }); const a2 = P.settle();
  ok(a1 === 'rooftop' && a2 === 'studio', `a short quick flick goes one place each way (${a1}, ${a2})`);
  P.drag(0, 48, { n: 12, dt: 30, hold: 250 }); const b1 = P.settle(); P.drag(0, 78, { n: 12, dt: 30, hold: 250 }); const b2 = P.settle();
  ok(b1 === 'studio' && b2 === 'rooftop', `a slow 40 px pull is a nudge (${b1}); a slow 70 px pull goes on (${b2})`);
  at(P, 'studio');
  // a busy phone: the same quick flick, but the page gets round to the lift 200 ms late; the lift's own time says it came 12 ms after the last move
  P.ptr('pointerdown', 195, 470); for (let k = 1; k <= 4; k++) { P.run(12); P.ptr('pointermove', 195, 470 + 15 * k); }
  const lift = P.now + 12; P.run(200); P.ptr('pointerup', 195, 530, { timeStamp: lift }); const c1 = P.settle();
  ok(c1 === 'rooftop', `a quick flick handled late by a busy page is still a flick: its speed comes from the events' own times (${c1})`);
  noErr(P.close()); }
{ // a lost pointer, a lost window
  const P = await world(); at(P, 'studio');
  P.drag(0, 120, { n: 10, dt: 16, end: null }); const mid = P.api._state().camY; P.screen.releasePointerCapture(1); const r1 = P.settle();
  ok(mid < -2.1 && r1 === 'rooftop', `a lost pointer capture ends the drag where it is (${r1})`);
  at(P, 'studio'); P.drag(0, 120, { n: 10, dt: 16, end: null }); P.win.dispatchEvent(new (globalThis.CustomEvent)('blur')); const r2 = P.settle();
  ok(r2 === 'rooftop', `a window that loses focus ends the drag too (${r2})`);
  // WebKit says "lost" late, inside the NEXT touch: that must not end the new one before it is a drag
  at(P, 'studio'); P.ptr('pointerdown', 195, 470); P.run(16); P.ptr('pointermove', 195, 473); P.screen.dispatchEvent(new (globalThis.CustomEvent)('lostpointercapture', { pointerId: 1 }));
  for (let k = 1; k <= 8; k++) { P.run(16); P.ptr('pointermove', 195, 473 + 15 * k); } P.run(16); P.ptr('pointerup', 195, 593); const r3 = P.settle();
  ok(r3 === 'rooftop', `a late "lost" from the touch before does not end a touch that has not taken the pointer (${r3})`);
  noErr(P.close()); }
{ // taps
  const P = await world(); at(P, 'free-street'); const [x, y] = spotOf(P, 'guides');
  P.ptr('pointerdown', x, y); P.run(40); P.ptr('pointerup', x, y); P.run(1500);
  ok(P.hits.length === 1 && P.hits[0].id === 'guides', `a tap on a door goes in (${JSON.stringify(P.hits.map(h => h.id))})`);
  noErr(P.close()); }
{ const P = await world(); at(P, 'home'); const [x, y] = spotOf(P, 'log'); P.hits.length = 0;
  P.ptr('pointerdown', x, y - 14); P.run(30); P.ptr('pointermove', x, y - 7); P.run(30); P.ptr('pointermove', x, y); P.run(30); P.ptr('pointerup', x, y); P.run(1500);
  ok(P.hits.length === 0 && P.api.place === 'home', `a 14 px swipe the scene did not take (up and down on the beach) ends on a door and opens nothing (${JSON.stringify(P.hits.map(h => h.id))})`);
  noErr(P.close()); }
{ // the wheel
  const P = await world({ coarse: false }); at(P, 'studio');
  const e = P.wheel(100); const r1 = P.settle(); at(P, 'studio'); P.run(600); P.wheel(100); P.run(100); P.wheel(100); P.run(150); P.wheel(100); const r2 = P.settle();
  ok(e.defaultPrevented && !e.passiveIgnored && r1 === 'rooftop', `a wheel turn walks one place and keeps the page from scrolling (${r1})`);
  ok(r2 === 'rooftop', `a trackpad that keeps sending after the fingers lift walks no further (${r2})`);
  noErr(P.close()); }
{ // reduced motion, the pixel ratio, off screen, hidden
  const P = await world({ reduced: true }); P.api.go('lab'); const s = P.api._state();
  ok(P.api.place === 'lab' && Math.abs(s.camY - P.api.places().find(p => p.id === 'lab').y) < 1e-6 && !s.running, `with reduced motion a place is a cut (at once, no frames: running ${s.running})`);
  noErr(P.close()); }
{ const P = await world({ dpr: 3 }); ok(P.api._state().dpr <= 1.5 + 1e-9, `the pixel ratio is capped at 1.5 on a 3x phone (${P.api._state().dpr})`);
  P.run(3000); ok(P.api._state().running, 'on screen and shown it keeps running');
  P.seeIt(false); P.run(200); let f0 = P.api._state().frames; P.run(2000); ok(P.api._state().frames === f0, `scrolled off screen it draws nothing (${P.api._state().frames - f0} frames in 2 s)`); P.seeIt(true); P.run(500); f0 = P.api._state().frames; P.run(1000); ok(P.api._state().frames - f0 >= 10, `back on screen it draws again (${P.api._state().frames - f0} frames in 1 s)`);
  globalThis.document.hidden = true; globalThis.document.dispatchEvent(new (globalThis.CustomEvent)('visibilitychange')); P.run(200); f0 = P.api._state().frames; P.run(2000);
  ok(P.api._state().frames === f0, `in a hidden tab it draws nothing (${P.api._state().frames - f0} frames in 2 s)`);
  globalThis.document.hidden = false; globalThis.document.dispatchEvent(new (globalThis.CustomEvent)('visibilitychange')); f0 = P.api._state().frames; P.run(1000);
  ok(P.api._state().frames - f0 >= 10, `shown again it draws again (${P.api._state().frames - f0} frames in 1 s)`);
  noErr(P.close()); }
{ const P = await world(); const ls = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].flatMap(t => P.screen.listeners(t));
  ok(ls.length >= 4 && ls.every(l => l.passive), `it listens to the pointer passively (${ls.length} listeners)`);
  noErr(P.close()); }
{ // the strip leaves the title out
  const P = await world({ w: 390, h: 200 }, { span: 0.45 }); const seen = P.api._state().seen; noErr(P.close());
  const Q = await world(); const seen2 = Q.api._state().seen; noErr(Q.close());
  ok(!seen.includes('title') && seen2.includes('title'), `a strip leaves the big title out (it would crop it); the full view has it`);
}
}

for (const img of ['world-tall.jpg', 'world-wide.jpg', 'shop-tall.jpg', 'lab-tall.jpg', 'studio-tall.jpg', 'rooftop-tall.jpg']) { const p = path.join(ROOT, 'ww/portal', img); ok(fs.existsSync(p) && fs.statSync(p).size > 8e3 && fs.statSync(p).size < 320e3, `the still ${img} is there and light`); }

console.log(bad ? `${bad} of ${n} world checks FAILED` : `world: ${n} checks pass`);
await import('./test_3d.mjs');   // 12-07: the 3D scenes' contract (ww/3d/SCENE-API.md) runs with the world's checks in the deploy
process.exit(bad || process.exitCode ? 1 : 0);
