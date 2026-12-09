// test_3d.mjs: the W world's 3D scenes held to their contract (ww/3d/SCENE-API.md). Each scene in ww/3d/scenes/ is
// built in node (no WebGL; a stand-in canvas) and checked: it builds, its spots and ways lead somewhere, its things are
// tappable meshes with known kinds, the page's ids are there, it keeps the budgets, and under reduced motion it is still.
//   node --no-warnings cloudflare/test_3d.mjs        (also run by test_world.mjs, so the deploy runs it)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const THREE = await import(pathToFileURL(path.join(ROOT, 'ww/3d/vendor/three.min.js')).href);
const kit = await import(pathToFileURL(path.join(ROOT, 'ww/3d/kit.js')).href);
let n = 0, bad = 0;
const ok = (cond, what) => { n++; if (!cond) { bad++; console.error('FAIL', what); } };

ok(THREE.REVISION === '187', `three.js is the pinned 0.187 (${THREE.REVISION})`);
const KINDS = new Set(['lesson', 'files', 'list', 'buy', 'up', 'down', 'guide', 'pick', 'news', 'note', 'door', 'link', 'out']);
const NEEDS = { rooftop: ['lock', 'up', 'down', 'l1', 'g1'], studio: ['lock', 'up', 'down', 'l1', 'g1', 'g2', 'g3'], lab: ['lock', 'up', 'down', 'list', 'l1', 'l16', 'g1', 'g2', 'g3'], den: ['bundle'] };
const { GLTFLoader } = await import(pathToFileURL(path.join(ROOT, 'ww/3d/vendor/gltf.min.js')).href);
const load = name => { const f = path.join(ROOT, 'ww/3d/models', `${name}.glb`); if (!/^[a-z0-9-]+$/.test(name) || !fs.existsSync(f)) return Promise.reject(new Error(`no model ${name}`)); const b = fs.readFileSync(f); return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '').then(g => g.scene); };
{ // the doors between the 2D world and the 3D rooms (12-08: only some rooms run in 3D), both ways
  const { doorURL, panInto3d } = await import(pathToFileURL(path.join(ROOT, 'ww/portal/doors3d.js')).href);
  const den = doorURL('https://www.wyattworldwide.com/free', 'den');
  ok(new URL(den).searchParams.get('room') === 'den' && new URL(den).hash === '', '2D to 3D: the den curtain opens /free?room=den');
  ok(panInto3d('den', ['den'], true) && !panInto3d('den', ['den'], false) && !panInto3d('backroom', ['den'], true) && !panInto3d('den', [], true) && !panInto3d('den', ['den'], true, 'den'),
    '2D to 3D: only a curtain into a room that runs in 3D here, only with WebGL2, never the room the address already names');
  const back = new URL(doorURL('https://www.wyattworldwide.com/free?room=den', 'shop', 'backroom'));
  ok(back.searchParams.get('room') === 'shop' && back.hash === '#backroom', '3D to 2D: the den way back opens /free?room=shop#backroom (boot gives the 2D shop at its backroom curtain)');
  ok(doorURL('https://x.test/free?3d=1&room=shop', 'den', 'den').includes('3d=1') && doorURL('https://x.test/free', 'Den!') === '' && new URL(doorURL('https://x.test/free', 'den', 'x y')).hash === '',
    'doors keep the rest of the address, refuse a bad scene name, and drop a bad spot');
  { // a place still in 2D (a scene's flat list, 12-08: BACKROOM until its 3D passes): the 3D way in and a door arriving there open the 2D page at it
    const f = new URL(doorURL('https://www.wyattworldwide.com/free', 'shop', 'backroom', true));
    ok(f.searchParams.get('flat') === '1' && f.searchParams.get('room') === 'shop' && f.hash === '#backroom', 'flat door: /free?room=shop&flat=1#backroom (the 2D shop at its backroom curtain)');
    ok(new URL(doorURL('https://x.test/free?flat=1&room=shop', 'shop', 'front')).searchParams.get('flat') === null, 'a door back into 3D drops the flat mark');
    const bootSrc = fs.readFileSync(path.join(ROOT, 'ww/portal/boot.js'), 'utf8');
    ok(/const want3d = !!scene3d && rooms3d\.includes\(scene3d\) && !flatHere && atHere;/.test(bootSrc) && /else if \(flatHere && rooms3d\.includes\(scene3d\) && webgl2\(\)/.test(bootSrc) && /rooms3d = q\.get\('3d'\) === '0' \? \[\]/.test(bootSrc),
      'boot: a flat page keeps only its own room in 2D (the den stays reachable in 3D; ?3d=0 still means all 2D) and its curtain back to the front goes to 3D');
    // 12-09 (owner): the hub opens on the 2D dusk beach; its 3D starts at the street (data-3d-at), and the alley has a way back out
    const hub = fs.readFileSync(path.join(ROOT, 'ww/index.html'), 'utf8'), alleySrc = fs.readFileSync(path.join(ROOT, 'ww/3d/scenes/alley.js'), 'utf8'), worldSrc = fs.readFileSync(path.join(ROOT, 'ww/world.js'), 'utf8');
    ok(/id="world"[^>]*data-3d="alley street"[^>]*data-3d-at="free-street"/.test(hub) && /const atHere = !at3d \|\| scenes3d\.includes\(q\.get\('room'\)\) \|\| location\.hash === '#' \+ at3d;/.test(bootSrc)
      && /e\.detail\.id !== at3d/.test(bootSrc) && /history\.replaceState\(null, '', out\.pathname \+ out\.search\); location\.assign\(to\.href\)/.test(bootSrc),
      'hub: / opens the 2D beach; /#free-street, ?room= and the 2D step onto the street open the 3D alley, with the beach left under it in the history');
    ok(/thing\(\{ id: 'beach', kind: 'link'[^\n]*label: '‹ the beach'/.test(alleySrc) && /if \(id === 'beach'\) return '\/';/.test(worldSrc), 'alley: "‹ the beach" goes out to / (the 2D beach)');
    const eng = fs.readFileSync(path.join(ROOT, 'ww/3d/engine.js'), 'utf8'), shopSrc = fs.readFileSync(path.join(ROOT, 'ww/3d/scenes/shop.js'), 'utf8');
    ok(/if \(flat\.includes\(arrive\) && !opts\.still\) \{ location\.replace\(doorURL\(location\.href, id, arrive, true\)\); return; \}/.test(eng)
      && /if \(t\.go && flat\.includes\(t\.go\)\) \{ location\.assign\(doorURL\(location\.href, sceneId, t\.go, true\)\); return; \}/.test(eng), 'engine: a way or a door into a flat place goes to the 2D page there');
    ok(!/flat: \[[^\]]*'backroom'/.test(shopSrc) && /id: 'backroom', kind: 'way', go: 'backroom'/.test(shopSrc), 'shop: BACKROOM is in 3D (12-08, gates a-g pass), no longer flat, and the curtain is a way to it');
  }
  const boot = fs.readFileSync(path.join(ROOT, 'ww/portal/boot.js'), 'utf8'), engine = fs.readFileSync(path.join(ROOT, 'ww/3d/engine.js'), 'utf8'), portal = fs.readFileSync(path.join(ROOT, 'ww/portal/portal.js'), 'utf8');
  ok(/addEventListener\('portal:pan'[\s\S]{0,200}panInto3d\(id, rooms3d, webgl2\(\)[\s\S]{0,120}location\.assign\(doorURL\(location\.href, id\)\)/.test(boot), 'boot: the 2D world sends a curtain into a 3D room through doors3d');
  ok(/if \(t\.to\) \{ const href = doorURL\(location\.href, t\.to\.scene, t\.to\.spot\); if \(href\) \{ if \(reduced\) location\.assign\(href\); else leanIn\(t, true, href\); return; \} \}/.test(engine)
    && /if \(href\) \{ handOff\([^\n]*location\.assign\(href\); \}/.test(engine), 'engine: every door into another scene goes through doors3d (3D there, or the 2D world at that place), after its lean');
  { // 12-09 (owner): every room-to-room transition at the SAME speed: one constant, one curve, used by every door
    const motion = fs.readFileSync(path.join(ROOT, 'ww/portal/motion.js'), 'utf8'), css = fs.readFileSync(path.join(ROOT, 'ww/portal/portal.css'), 'utf8');
    const m = await import(pathToFileURL(path.join(ROOT, 'ww/portal/motion.js')).href);
    ok(m.DOOR_S >= 0.6 && m.DOOR_S <= 1.0 && Math.abs(m.doorEase(0.5) - 0.5) < 1e-9 && m.doorEase(0) === 0 && m.doorEase(1) === 1 && /cubic-bezier\(0\.65, 0, 0\.35, 1\)/.test(motion), `motion: one door speed (${m.DOOR_S} s) on one curve (cubic in-out, the same in CSS)`);
    ok(/const dur = reduced \? 0 : DOOR_S;/.test(engine) && /dur: way \? DOOR_S : 0\.35/.test(engine) && /lean = \{ t: 0, dur: DOOR_S, arrive: true/.test(engine) && !/kit\.clamp\(len \/ 2\.1/.test(engine),
      'engine: walks between places, doors out and the way in all take DOOR_S (no more distance-scaled walks)');
    ok(/kind: 'in', t0: now\(\), dur: DOOR_S/.test(portal) && /kind: 'out', t0: now\(\) \+ 0\.12, dur: DOOR_S/.test(portal) && /kind: 'out', t0: now\(\), dur: DOOR_S, wait/.test(portal) && /\(now\(\) - glide\.t0\) \/ DOOR_S/.test(portal) && !/dt \* 6\.5\); if \(Math\.abs\(sTo - sPos\)/.test(portal),
      'portal (2D): through a door, out of one, from room to room and from place to place all take DOOR_S');
    ok(/var\(--door-s,\.8s\) var\(--door-ease,ease\)/.test(css) && /DOOR_S \* 1000 \+ 50/.test(boot) && /calm \? 0 : DOOR_S \* 1000/.test(boot), 'pages: the dissolve out and the fade in run on the same --door-s, set from DOOR_S');
  }
  ok(/else if \(opts\.place && S\.cam\) \{ const h = hot\.find\(x => x\.id === opts\.place && x\.pan !== undefined\); if \(h\) cam = camTo = clamp\(h\.pan, S\.cam\.min, S\.cam\.max\); \}/.test(portal), 'portal: a room of curtains opens looking through the curtain the address names');
}
{ // the engine's framing: 50 degrees across by default, a portrait override only on a portrait screen
  const { framing } = await import(pathToFileURL(path.join(ROOT, 'ww/3d/engine.js')).href);
  const S0 = { spots: { a: {} } }, S1 = { camera: { portrait: { vfov: 66, eye: 1.7, pitch: 6 } }, spots: { a: {}, b: { portrait: { vfov: 70 } } } };
  const hfov = (v, asp) => 2 * Math.atan(Math.tan(v * Math.PI / 360) * asp) * 180 / Math.PI;
  ok(Math.abs(hfov(framing(S0, 'a', 390 / 844).fov, 390 / 844) - 50) < 0.01, 'framing: portrait default keeps 50 degrees across');
  ok(framing(S1, 'a', 390 / 844).fov === 66 && framing(S1, 'a', 390 / 844).eye === 1.7 && framing(S1, 'a', 390 / 844).pitch === 6, 'framing: scene portrait override at 390x844');
  ok(framing(S1, 'b', 390 / 844).fov === 70 && framing(S1, 'b', 390 / 844).eye === 1.7, 'framing: a spot overrides the scene');
  const { dotPitch, PITCH } = await import(pathToFileURL(path.join(ROOT, 'ww/3d/engine.js')).href);
  ok(dotPitch('phone') === PITCH.phone && PITCH.phone === 1.5 && dotPitch('phone', '?pitch=1.5') === 1.5 && dotPitch('phone', '?pitch=1.4') === PITCH.phone && dotPitch('desktop', '?pitch=2.5') === 2.5 && dotPitch('phone', '?pitch=40') === PITCH.phone && dotPitch('x') === PITCH.desktop, 'dots: one pitch per device class; ?pitch= within 2 to 8 overrides it');
  const { gradeKnots, GRADE } = await import(pathToFileURL(path.join(ROOT, 'ww/3d/engine.js')).href);
  const mono = a => a.every((v, i) => i === 0 || v >= a[i - 1]), dark = Array.from({ length: 1000 }, (_, i) => 0.3 * i / 1000), bar = Array.from({ length: 1000 }, (_, i) => { const p = i / 1000, k = [0, ...GRADE.at, 1], o = [0, ...GRADE.to, 1]; let j = 0; while (p > k[j + 1]) j++; return o[j] + (o[j + 1] - o[j]) * (p - k[j]) / (k[j + 1] - k[j]); });
  { const [ki, ko] = gradeKnots(dark); ok(ki.length === 7 && mono(ki) && mono(ko) && ko[0] === 0 && ko[6] === 1, 'grade: 7 rising knots, black stays black, white stays white');
    ok(ko.slice(1, 6).every((v, i) => v <= Math.max(ki[i + 1], 0.004) * GRADE.gain + 1e-9) && ko[3] > ki[3], 'grade: the mid-tones of a dark frame are lifted toward the bar, each dot by at most the gain'); }
  { const [ki, ko] = gradeKnots(bar); ok(ki.slice(1, 6).every((v, i) => Math.abs(v - ko[i + 1]) < 0.02), "grade: a frame already graded like the bar is left alone"); }
  ok(GRADE.vignette.edge > 0 && GRADE.vignette.bottom > 0 && GRADE.vignette.edge + GRADE.vignette.bottom <= 0.8 + 1e-9, 'grade: the vignette darkens, never blacks out (the darkest corner keeps 20% or more)');
  { const [ki, ko] = gradeKnots(dark); ok(ko[1] <= ki[1] + 1e-9 && ko[2] <= ki[2] + 1e-9, 'grade: the darkest share (p05, p25) is never lifted'); }
  { const [ki, ko] = gradeKnots(new Array(500).fill(0)); ok(mono(ki) && ki[6] === 1 && ko.every(v => v >= 0 && v <= 1), 'grade: an all-black frame gives valid knots'); }
  const L = framing(S1, 'a', 16 / 9); ok(hfov(L.fov, 16 / 9) >= 50 - 1e-6 && L.eye === null && L.pitch === 0, 'framing: landscape unchanged');
}
const withModels = async (mod, ctx) => {   // a scene's listed models, read from disk as the engine fetches them
  if (Array.isArray(mod.models)) { ctx.models = {}; for (const n of mod.models) ctx.models[n] = await load(n); }
  return ctx;
};
const ctxFor = (tier, reduced) => ({ THREE, kit, tier, reduced, rand: kit.seeded, canvas: kit.stubCanvas, shadowSlots: { n: 0 }, load });

const dir = path.join(ROOT, 'ww/3d/scenes'), files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort() : [];
// the motion kit: in range, out of sync, shed-able, and its shader hooks still where three.js keeps them
{
  const nz = kit.noise(3), vs = Array.from({ length: 2000 }, (_, i) => nz(i * 0.37));
  ok(vs.every(v => v >= 0 && v <= 1) && Math.max(...vs) - Math.min(...vs) > 0.5, 'motion: noise stays in 0..1 and moves');
  const a = Array.from({ length: 200 }, (_, i) => nz(i * 0.1)), b = Array.from({ length: 200 }, (_, i) => nz(20 + i * 0.1));
  ok(a.some((v, i) => Math.abs(v - b[i]) > 0.1), 'motion: noise does not repeat after 20 s');
  const fl = kit.flicker({ seed: 2, depth: 0.3, drop: 0.5 }), fv = Array.from({ length: 4000 }, (_, i) => fl(i * 0.01));
  ok(fv.every(v => v > 0 && v <= 1) && fv.some(v => v < 0.2) && fv.filter(v => v > 0.69).length > 3000, 'motion: flicker wobbles within depth and now and then drops out');
  const bl = kit.blink({ seed: 4, on: 0.5, off: 1.5 }), b2 = kit.blink({ seed: 9, on: 0.5, off: 1.5 });
  const on = Array.from({ length: 20000 }, (_, i) => bl(i * 0.01)), on2 = Array.from({ length: 20000 }, (_, i) => b2(i * 0.01));
  const duty = on.reduce((x, y) => x + y, 0) / on.length;
  ok(duty > 0.15 && duty < 0.35 && on.some((v, i) => v !== on2[i]), `motion: blink is on about a quarter of the time (${duty.toFixed(2)}) and two seeds differ`);
  const c = { THREE, kit, tier: 2, reduced: false, rand: kit.seeded, canvas: kit.stubCanvas, shadowSlots: { n: 0 } };
  const P = kit.particles(c, { count: 100 }); kit.motion(c).thin(0.5);
  ok(P.points.isPoints && P.live === 50 && P.points.geometry.drawRange.count === 50, 'motion: the governor halves the particles');
  const fake = src => ({ uniforms: {}, vertexShader: src.vertexShader, fragmentShader: src.fragmentShader });
  const m1 = kit.mat(c, { color: 0x804040 }); kit.sway(c, m1, { amp: 0.06 }); kit.glint(c, m1, {});
  const sh = fake(THREE.ShaderLib.physical); m1.onBeforeCompile(sh, null);
  ok(/transformed \+= vec3/.test(sh.vertexShader) && /objectNormal = normalize\(objectNormal - ax/.test(sh.vertexShader) && sh.uniforms.uSwayT === kit.motion(c).time,
    'motion: sway reaches the vertex shader (three.js still has begin_vertex and beginnormal_vertex)');
  ok(/totalEmissiveRadiance \+= vec3/.test(sh.fragmentShader) && /vGlintW = /.test(sh.vertexShader) && 'uGlint' in sh.uniforms, 'motion: glint reaches the fragment shader (three.js still has emissivemap_fragment)');
  ok(m1.customProgramCacheKey().includes('sway') && m1.customProgramCacheKey().includes('glint'), 'motion: a swayed, glinting material compiles its own program');
  { const r = kit.mat(c, {}), b = kit.mat(c, {}); kit.glint(c, r, { color: [255, 0, 0] }); kit.glint(c, b, { color: [0, 0, 255] });
    ok(r.customProgramCacheKey() !== b.customProgramCacheKey(), 'motion: two glint colours compile two programs'); }
  { const m = kit.mat(c, {}); kit.sway(c, m, {}); kit.sway(c, m, {}); kit.glint(c, m, {}); kit.glint(c, m, {}); const sh2 = fake(THREE.ShaderLib.physical); m.onBeforeCompile(sh2, null);
    ok((sh2.vertexShader.match(/uniform float uSwayT/g) || []).length === 1 && (sh2.fragmentShader.match(/uniform float uGlint/g) || []).length === 1, 'motion: a second sway or glint on one material is a no-op, not a redefinition'); }
  kit.motion(c).tick(3.5); ok(kit.motion(c).time.value === 3.5, 'motion: the clock reaches every helper');
  // the texture makers: colour, relief and roughness from one drawing; one material per distinct request (the budget)
  { const kinds = ['wood', 'plaster', 'panel', 'fabric', 'metal'], ms = kinds.map(k => kit.surface(c, k, { tone: [150, 110, 80], repeat: [2, 3] }));
    ok(ms.every(m => m.isMeshStandardMaterial && m.map && m.bumpMap && m.roughnessMap === m.bumpMap && m.bumpScale > 0 && m.map.repeat.x === 2 && m.map.repeat.y === 3), 'kit: surface() gives colour, bump and roughness for every kind, repeated as asked');
    ok(kit.surface(c, 'wood', { tone: [150, 110, 80], repeat: [2, 3] }) === ms[0] && kit.surface(c, 'wood', { tone: [150, 110, 81], repeat: [2, 3] }) !== ms[0], 'kit: surface() shares one material per distinct request');
    let threw = false; try { kit.surface(c, 'velour'); } catch { threw = true; } ok(threw, 'kit: surface() refuses a kind it has no drawing for'); }
  // the shared city (kit.city): no lights of its own, within its 5 textures, every named part there, still under reduced motion
  { const cc = { THREE, kit, tier: 2, reduced: false, rand: kit.seeded, canvas: kit.stubCanvas, shadowSlots: { n: 0 } }, C = kit.city(cc, { facing: 0.4, height: 60 }); let L = 0; C.group.traverse(o => { if (o.isLight) L++; });
    ok(L === 0 && C.textures.length <= 5 && ['city-sky', 'city-sun', 'city-sea', 'city-far', 'city-mid', 'city-club', 'city-searchlights', 'city-beacons', 'city-aircraft', 'city-stars'].every(n => C.group.getObjectByName(n)), 'kit: city() adds no lights, at most 5 textures, and every named part');
    const cr = { THREE, kit, tier: 1, reduced: true, rand: kit.seeded, canvas: kit.stubCanvas, shadowSlots: { n: 0 } }, R = kit.city(cr, {}), snap = () => { const a = []; R.group.updateMatrixWorld(true); R.group.traverse(o => { a.push(...o.matrixWorld.elements); for (const m of [].concat(o.material || [])) if (m.color) a.push(m.color.r, m.color.g); }); return a; };
    R.update(1 / 30, 1); const a0 = snap(); for (let i = 2; i < 40; i++) R.update(1 / 30, i); ok(snap().every((x, i) => x === a0[i]), 'kit: city() is still under reduced motion'); }
}
for (const f of files) {
  const id = f.replace(/\.js$/, ''), mod = await import(pathToFileURL(path.join(dir, f)).href);
  ok(mod.meta && mod.meta.id === id && typeof mod.meta.name === 'string' && typeof mod.build === 'function', `${id}: exports meta { id: '${id}', name } and build(ctx)`);
  let S; try { S = await mod.build(await withModels(mod, ctxFor(2, false))); } catch (e) { ok(false, `${id}: build() throws (${e.message})`); continue; }
  ok(S.root && S.root.isObject3D, `${id}: build returns a root Object3D`);
  { // every labelled thing keeps its chip at the start view unless it names another place (12-08: a rule on `spot` hid the lab's 4 doors live)
    const { chipHere } = await import(pathToFileURL(path.join(ROOT, 'ww/3d/engine.js')).href), start = S.start || Object.keys(S.spots || {})[0];
    const lab = (S.things || []).filter(t => t.label), here = lab.filter(t => chipHere(t, start)), away = lab.filter(t => t.place && t.place !== start);
    ok(here.length >= 1 && here.length + away.length === lab.length && lab.every(t => chipHere({ ...t, place: undefined }, start)),
      `${id}: ${here.length} of ${lab.length} labelled things may show a chip at the start view (${start}); only a thing's own place hides it, never its walk-up spot`);
    if (id === 'lab') ok(['up', 'down', 'lock'].every(k => here.some(t => t.id === k)), 'lab: its door chips (up, down, lock) show at the start view');
  }
  // a scene's inventory: the named objects its build must contain, attached and visible (a line of code hidden behind a
  // trailing // comment once dropped a room's curtains without a sound, and the room was judged without them)
  if (mod.inventory !== undefined && S.root) {
    ok(Array.isArray(mod.inventory) && mod.inventory.length > 0, `${id}: inventory is a non-empty list of names`);
    for (const nm of mod.inventory || []) { const o = S.root.getObjectByName(nm); let vis = !!o; for (let p = o; p; p = p.parent) if (!p.visible) vis = false; ok(!!o && vis, `${id}: inventory '${nm}' is in the built scene and visible`); }
  }
  const spots = S.spots || {}, ids = Object.keys(spots);
  ok(ids.length >= 1 && spots[S.start], `${id}: a start spot that exists (${S.start})`);
  const box = new THREE.Box3().setFromObject(S.root).expandByScalar(0.5);
  for (const [k, sp] of Object.entries(spots)) {
    const p = new THREE.Vector3(...sp.pos);
    ok(Array.isArray(sp.pos) && Array.isArray(sp.look) && box.containsPoint(p), `${id}: spot ${k} stands inside the place`);
    ok(sp.fly || (sp.pos[1] >= 1.2 && sp.pos[1] <= 2.0), `${id}: spot ${k} is at eye height (${sp.pos[1]})`);
  }
  for (const [k, pth] of Object.entries(S.paths || {})) {
    const [a, b] = k.split('>'), via = pth && pth.via, pts = Array.isArray(pth) ? pth : pth && pth.pts;
    ok(spots[a] && spots[b], `${id}: path ${k} joins two spots`);
    ok(Array.isArray(pts) && pts.every(p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)), `${id}: path ${k} is points, or { via, pts, stay }`);
    ok(!via || (S.passages && S.passages[via] && typeof S.passages[via].open === 'function'), `${id}: path ${k} passes through a passage that exists (${via})`);
  }
  const things = S.things || [], seen = new Set(), inRoot = new Set(); S.root.traverse(o => inRoot.add(o));
  for (const t of things) {
    ok(typeof t.id === 'string' && !seen.has(t.id), `${id}: thing ${t.id} has a unique id`); seen.add(t.id);
    ok(t.to ? t.kind === 'way' && /^[a-z0-9-]+$/.test(t.to.scene || '') && fs.existsSync(path.join(dir, `${t.to.scene}.js`)) : true, `${id}: thing ${t.id} leads to a scene that exists (${t.to && t.to.scene})`);
    ok(t.go || t.to ? t.kind === 'way' : KINDS.has(t.kind), `${id}: thing ${t.id} has a known kind (${t.kind}; a thing with go is a way)`);
    ok(!t.spot || spots[t.spot], `${id}: thing ${t.id} is seen from a spot that exists (${t.spot})`);
    ok(t.mesh && inRoot.has(t.mesh), `${id}: thing ${t.id}'s mesh is in the place`);
    ok(!t.go || spots[t.go], `${id}: thing ${t.id} leads to a spot that exists (${t.go})`);
    ok(!t.light || (S.lights && S.lights[t.light]), `${id}: thing ${t.id}'s light exists (${t.light})`);
  }
  for (const need of NEEDS[id] || []) ok(seen.has(need), `${id}: the page's thing ${need} is there`);
  for (const [k, l] of Object.entries(S.lights || {})) ok(typeof l.set === 'function' && typeof l.on === 'boolean', `${id}: light ${k} can be switched`);
  // budgets
  let tris = 0, lights = 0, casters = 0; const texs = new Set();
  S.root.traverse(o => {
    if (o.isLight && !o.isAmbientLight && !o.isHemisphereLight) { lights++; if (o.castShadow) casters++; }
    if (o.isMesh && o.geometry) { const g = o.geometry, c = g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0); tris += c / 3 * (o.isInstancedMesh ? o.count : 1); }
    for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) if (v && v.isTexture) texs.add(v);
  });
  ok(tris <= 150e3, `${id}: ${Math.round(tris / 1e3)}k triangles (budget 150k)`);
  // the albedo floor (mentor-aa 12-08): a surface painted near-black gives light nothing to bounce off. Every lit,
  // non-metal material's base colour has a brightest sRGB channel of 0x38 or more; a big surface (two sides 1.5 m or more:
  // walls, floors, ceilings, curtains) 0x60 or more. Textured materials are judged by their tint only.
  { const low = new Set(), big = new Set(), bb = new THREE.Box3(), sz = new THREE.Vector3();
    S.root.updateMatrixWorld(true);
    S.root.traverse(o => { if (!o.isMesh || o.isInstancedMesh) return;
      for (const m of [].concat(o.material)) { if (!m || !m.isMeshStandardMaterial || (m.metalness ?? 0) >= 0.9 || !m.color) continue;
        const h = m.color.getHex(), v = Math.max(h >> 16, (h >> 8) & 255, h & 255), nm = `${o.name || o.parent?.name || o.geometry.type} #${h.toString(16).padStart(6, '0')}`;
        if (v < 0x38) low.add(nm);
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).getSize(sz);
        // (a curtain counts whole: it is built of halves under a group named curtain-*)
        let cur = false; for (let p = o; p; p = p.parent) if (/^curtain-/.test(p.name || '')) cur = true;
        const d = [sz.x, sz.y, sz.z].sort((a, b) => b - a);
        if ((cur || (d[0] >= 1.5 && d[1] >= 0.75)) && v < 0x60) big.add(nm); } });
    ok(!low.size, `${id}: no base colour under sRGB 0x38 (${[...low].slice(0, 6).join(', ')})`);
    ok(!big.size, `${id}: walls, floors, ceilings and curtains 0x60 or lighter (${[...big].slice(0, 6).join(', ')})`); }
  ok(lights <= 8 + (S.extraLights || 0) && (S.extraLights || 0) <= 4, `${id}: ${lights} lights (budget 8)`);
  ok(texs.size <= 24, `${id}: ${texs.size} textures (budget 24)`);
  ok(!S.environment || S.environment.isTexture, `${id}: its environment (what metal reflects) is a texture`);
  ok(casters <= 2, `${id}: ${casters} shadow-casting lights at tier 2 (at most 2)`);
  { const big = [...texs].filter(t => t.image && (t.image.width > 1024 || t.image.height > 1024)); ok(!big.length, `${id}: no texture over 1024 px (${big.map(t => t.image.width + 'x' + t.image.height)})`); }
  { const T1 = await mod.build(await withModels(mod, ctxFor(1, false))); let c1 = 0; T1.root.traverse(o => { if (o.isLight && o.castShadow) c1++; }); ok(c1 <= 1, `${id}: ${c1} shadow-casting lights at tier 1 (at most 1)`); T1.dispose && T1.dispose(); }
  // it runs, and under reduced motion it is still
  try { for (let i = 0; i < 100; i++) S.update && S.update(1 / 30, i / 30); ok(true, `${id}: update runs`); } catch (e) { ok(false, `${id}: update throws (${e.message})`); }
  ok(typeof S.status === 'function' && typeof S.status() === 'string', `${id}: status() is a string`);
  { const rc = await withModels(mod, ctxFor(1, true)), R = await mod.build(rc), snap = () => {   // everything that could move or change: matrices, vertices, colours, opacity, light
      const a = []; R.root.updateMatrixWorld(true);
      R.root.traverse(o => {
        a.push(...o.matrixWorld.elements);
        if (o.geometry && o.geometry.attributes && o.geometry.attributes.position) { const p = o.geometry.attributes.position.array; let h = 0; for (let i = 0; i < p.length; i += 7) h += p[i] * (i % 13 + 1); a.push(h); }
        if (o.isInstancedMesh) { let h = 0; for (let i = 0; i < o.instanceMatrix.array.length; i += 5) h += o.instanceMatrix.array[i]; a.push(h); }
        for (const m of [].concat(o.material || [])) { if (m.color) a.push(m.color.r, m.color.g, m.color.b); if (m.emissive) a.push(m.emissive.r, m.emissive.g, m.emissive.b, m.emissiveIntensity); a.push(m.opacity); }
        if (o.isLight) a.push(o.intensity, o.color.r, o.color.g, o.color.b);
      });
      return a; };
    // as the engine runs it: under reduced motion the motion clock is frozen (S.freezeAt, else 7.3 s), ticks and update alike
    const F = R.freezeAt ?? 7.3, step = () => { rc.motion && rc.motion.tick(F); R.update && R.update(1 / 30, F); };
    step(); const a = snap(); for (let i = 1; i < 60; i++) step(); const b = snap();
    ok(a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-6), `${id}: nothing moves or flickers under reduced motion (after its first frame)`); R.dispose && R.dispose(); }
  S.dispose && S.dispose();
}
// the kit itself
{ const ctx = ctxFor(2, false), c = kit.curtain(ctx, { width: 2, height: 2.6 }), g = c.halves[1].g.attributes.position.array;
  c.open(0); const shutX = Math.min(...[...g].filter((_, i) => i % 3 === 0)); c.open(1); const openX = Math.min(...[...g].filter((_, i) => i % 3 === 0));
  ok(shutX < 0.01 && openX > 0.5, `kit: a curtain's right half reaches the middle when shut and is drawn to the side when open (${shutX.toFixed(2)} -> ${openX.toFixed(2)})`); }
// every model on disk is small, and loads
{ const mdir = path.join(ROOT, 'ww/3d/models'), glbs = fs.existsSync(mdir) ? fs.readdirSync(mdir).filter(f => f.endsWith('.glb')) : [];
  for (const f of glbs) { const sz = fs.statSync(path.join(mdir, f)).size; ok(sz <= 200e3, `model ${f} is ${(sz / 1e3).toFixed(0)} kB (at most 200)`); try { const sc = await load(f.replace(/\.glb$/, '')); let m = 0; sc.traverse(o => { if (o.isMesh) m++; }); ok(m > 0, `model ${f} loads and holds meshes (${m})`); } catch (e) { ok(false, `model ${f} loads (${e.message})`); } } }
console.log(bad ? `${bad} of ${n} 3d checks FAILED` : `3d: ${n} checks pass (${files.length} scenes)`);
if (bad) process.exitCode = 1;
