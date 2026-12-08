// lab.js: the lab in 3D (brief 2026-12-07-ww-3d, scene e): future biotech. A white, clean, quiet room: hex-tiled floor,
// light strips in the ceiling, a DNA helix turning in a tall glass column, bioreactors on the bench, a hologram cell
// over its projector, plants in a grow cabinet, a robot arm, and a curved wall of sixteen screens. The things you tap
// keep the 2D room's ids and kinds (ww/portal/scenes/rooms.js), so ww/district.js lights them:
//   l1..l16     kind 'lesson'  the sixteen screens on the back wall (each wakes with a pass)
//   g1, g2, g3  kind 'files'   three bioreactor flasks on the bench (their liquid glows with a pass)
//   list        kind 'list'    the tablet on its stand by the screens: the lessons by name
//   lock        kind 'buy'     the terminal by the door: lit, a padlock on its screen, while locked
//   up          kind 'up'      the glass lift on the left wall, the studio's pink light in it: up, to the studio
//   down        kind 'down'    the hatch in the floor, warm light from the guide shop below: down, to the guides
// Units are metres. You come in at z = 0 and look along -z to the screens.
import { canvasTex, gradient, merge, put, beamMaterial, beamGeo, switchable, motes, boxM, hitBox, envGlow, glitterPath } from '../rooms-kit.js';

export const meta = { id: 'lab', name: 'the.lab' };

const W = 15, L = 15.5, H = 4.2;
const RH = 7.2, WZ = -9.6, XL = -0.1, XR = 6.1, WX1 = 6.1, SX = 5.0, WTOP = 7.05, WSILL = 0.35;   // the penthouse: room height, the window wall's z, the side walls, the glass's right edge, top and sill   // the room: x -7.5..7.5, z 0..-15.5, ceiling 4.2 m
const LABC = [120, 255, 214], CYAN = [43, 232, 255], PINK = [255, 79, 176], WARM = [255, 180, 100], GOLDC = [255, 205, 96];
const LESSONS = 16;

export const models = ['lab-bioreactor', 'room-stand'];   // raea models (ww/3d/models/src), preloaded by the engine into ctx.models
// inventory: the named objects the build must contain (cloudflare/test_3d.mjs fails if one is missing: a line of
// code hidden behind a trailing comment once dropped the studio's curtains without a sound)
export const inventory = ['helix-column', 'hologram', 'hologram-pedestal', 'island-bench', 'sample-cart', 'clock', 'plant', 'stool', 'extinguisher', 'flask-bench', 'window', 'pendant-lamps'];

export function build(ctx) {
  const reactorModel = ctx.models['lab-bioreactor'];
  const { THREE, kit, tier = 1, reduced = false } = ctx, q = [0.45, 0.7, 1][tier] ?? 1, r = ctx.rand(57);
  const root = new THREE.Group(); root.name = 'lab';
  const lights = {}, things = [], spots = {}, tickers = [], states = [], disposables = [];
  const keep = x => (disposables.push(x), x);
  const M = kit.motion(ctx), counts = {};
  let cityTick = null;
  const std = o => keep(new THREE.MeshStandardMaterial(o));
  const basic = o => keep(new THREE.MeshBasicMaterial(o));
  const mesh = (geo, mat, { cast = true, receive = true } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m; };
  const white = std({ color: 0xe8eef2, roughness: 0.45, metalness: 0.05 }), steel = std({ color: 0xb8c4cc, roughness: 0.25, metalness: 0.85 });
  const dark = std({ color: 0x646e76, roughness: 0.4, metalness: 0.5 }), rubber = std({ color: 0x484e52, roughness: 0.9 });
  const col = c => new THREE.Color(`rgb(${c.join(',')})`);

  // ---------------------------------------------------------------- the room: hex floor, white panelled walls, light strips
  const fog = new THREE.Fog(0x2a3250, 120, 1400), background = new THREE.Color(0x1a2036);   // the penthouse: the city is far, the fog only at its edge
  // what steel and glass reflect: a white room, bright strips overhead, teal from the helix and the screens
  const environment = envGlow(ctx, [[0, '#6a767c'], [0.2, '#4a565c'], [0.5, '#323e44'], [0.55, '#262e32'], [1, '#1c2226']],
    [[0.25, 0.02, 0.08, '#e8f8ff'], [0.75, 0.02, 0.08, '#e8f8ff'], [0.5, 0.45, 0.07, '#40c8a8'], [0.1, 0.45, 0.04, '#c04898']]);
  // the floor: big pale square tiles with fine seams (v2: hex tiles under hex shadows read as one muddle)
  const hexTex = canvasTex(ctx, 256, 256, (g, w, h) => {
    g.fillStyle = '#dcc49c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8c7454'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
  }, { repeat: true });
  hexTex.repeat.set(W / 0.9, (L + 3) / 0.9);
  const floor = mesh(new THREE.PlaneGeometry(W, L + 3), kit.surface(ctx, 'wood', { tone: [150, 118, 92], repeat: [W, L + 3], plank: 0.22, seed: 3 })   /* texture (owner 12-08): resin tiles with joints and relief */, { cast: false });
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -L / 2 + 1.5); root.add(floor);
  const panelTex = canvasTex(ctx, 256, 256, (g, w, h) => {
    g.fillStyle = '#e6ecee'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#a4b2b8'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
    g.fillStyle = '#f2f6f7'; g.fillRect(3, 3, w - 6, 40);
  }, { repeat: true });
  panelTex.repeat.set(L / 1.6, H / 1.6);
  const wallMat = std({ map: panelTex, roughness: 0.6, color: 0x4f8a92 });   // v11: deep teal walls against the warm floor (mentor: the reference's blue sea and orange wood)   // v2: a white, daylit room (the new bar: mean 85-115)
  // the penthouse (owner 12-08): a double-height room cut like a stage set (no near wall), its far wall one window on the city
  const wallS = (w, h, seed) => kit.surface(ctx, 'panel', { tone: [79, 138, 146], repeat: [w, h], panel: [1.2, 1.8], seed });   // teal panelled walls, textured (owner 12-08)
  for (const [x, ry] of [[XL, Math.PI / 2], [XR, -Math.PI / 2]]) { const wl = mesh(new THREE.PlaneGeometry(2.5 - WZ, RH), wallS(2.5 - WZ, RH, 5)); wl.position.set(x, RH / 2, (2.5 + WZ) / 2); wl.rotation.y = ry; root.add(wl); }
  {   // lab-p9 (judges): the glass runs the whole back wall, so no pier
    const band = mesh(new THREE.PlaneGeometry(WX1 - XL, RH - WTOP), wallS(WX1 - XL, RH - WTOP, 7)); band.position.set((XL + WX1) / 2, (WTOP + RH) / 2, WZ); root.add(band);
    const sillW = mesh(new THREE.BoxGeometry(WX1 - XL, WSILL, 0.3), wallMat); sillW.position.set((XL + WX1) / 2, WSILL / 2, WZ); root.add(sillW); }
  // the ceiling, white, round a hex-lattice skylight over the aisle: the sun through it lays hexagons on the floor (v2 key)
  const SKX0 = 0.2, SKX1 = 6.2, SKZ0 = -1.2, SKZ1 = -8.6;   // the skylight's opening, over the aisle
  { const c = mesh(new THREE.BoxGeometry(XR - XL, 0.15, 2.5 - WZ), kit.surface(ctx, 'plaster', { tone: [111, 150, 156], repeat: [XR - XL, 2.5 - WZ], seed: 8 })); c.position.set((XL + XR) / 2, RH + 0.07, (2.5 + WZ) / 2); root.add(c); }
  // a teal line along the foot of each wall
  {
    // (no ceiling fixtures: strips read as floating sticks and panels as floating bricks through the dots, judges r5, r6;
    // the light comes from the hemisphere and the key spot)
    const foot = [put(new THREE.BoxGeometry(0.03, 0.03, L), XL + 0.02, 0.06, -L / 2), put(new THREE.BoxGeometry(0.03, 0.03, L), XR - 0.02, 0.06, -L / 2)];
    root.add(mesh(merge(ctx, foot), basic({ color: col(LABC).multiplyScalar(1.8), toneMapped: false }), { cast: false, receive: false }));
  }
  // light: a cool sky through the strips (hemisphere), and the key: a ceiling spot on the helix (the one that throws shadows)
  root.add(new THREE.HemisphereLight(0x9ab4ff, 0x6a5a58, 0.55));
  // the key: the sun through the skylight, high and from behind you, so the lattice's hexagons fall on the aisle's floor
  const key = new THREE.DirectionalLight(0xc8c8ff, 3.4); key.position.set(2.4, 24, -45); key.target.position.set(3.0, 0, -5.0);   /* the penthouse: the dusk sky through the window, the mullions' lattice on the floor */   /* v2: from the far end, so the hexagons fall toward you, backlit */
  if (kit.shadowCaster(ctx, key)) { const c = key.shadow.camera; c.left = -6; c.right = 6; c.top = 8; c.bottom = -8; c.near = 25; c.far = 75; key.shadow.normalBias = 0.03; }
  root.add(key, key.target);
  const benchKey = new THREE.SpotLight(0xffc890, 4, 10, 0.9, 0.7, 1.4);   /* the warm practical: the pendant over the aisle */   /* v2: was 35, a hot spot through the dots */ benchKey.position.set(3.95, 3.2, -5.6); benchKey.target.position.set(3.6, 0, -6.6);
  root.add(benchKey, benchKey.target);

  // ---------------------------------------------------------------- the helix: DNA turning in a tall glass column
  const HX = 1.95, HZ = -7.9;   // v11: forward of the partition, the hero at ~43% of the frame (mentor 12-08)   // v2: in the clean room, at the end of the aisle, seen through the partition's door
  {
    const g = new THREE.Group(); g.position.set(HX, 0, HZ); root.add(g);
    g.name = 'helix-column';
    // the base: brushed steel that takes the helix's light, a lit band round it and a pale top edge (judges u2: a black
    // base read as a hole in the floor); it casts no shadow of its own (that one fell off to the side, unexplained)
    const base = mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.5, 40), std({ color: 0x6a7a80, roughness: 0.3, metalness: 0.7 }), { cast: false }); base.position.y = 0.25; g.add(base);
    { const band = mesh(new THREE.TorusGeometry(1.01, 0.035, 6, 64), basic({ color: col(LABC).multiplyScalar(0.8), toneMapped: false }), { cast: false, receive: false }); band.rotation.x = Math.PI / 2; band.position.y = 0.26; g.add(band);
      // a soft dark contact shadow on the floor round it (judges c1: the base touched nothing)
      const sh = mesh(new THREE.CircleGeometry(1.15, 40), basic({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }), { cast: false, receive: false }); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.006; g.add(sh); }
    const cap = mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.3, 40), std({ color: 0x6a7a80, roughness: 0.3, metalness: 0.7 })); cap.position.y = H - 0.15; g.add(cap);
    // its underside a dim lit disc: from below, a dark one read as an open hole (judges u3)
    { const under = mesh(new THREE.CircleGeometry(0.8, 40), basic({ color: col(LABC).multiplyScalar(0.3), toneMapped: false }), { cast: false, receive: false }); under.rotation.x = Math.PI / 2; under.position.y = H - 0.31; g.add(under); }
    const capRing = mesh(new THREE.TorusGeometry(0.96, 0.03, 8, 48), basic({ color: col(LABC).multiplyScalar(1.1), toneMapped: false }), { cast: false }); capRing.rotation.x = Math.PI / 2; capRing.position.y = H - 0.31; g.add(capRing);   // a lit rim, so the cap reads against the dark ceiling
    // a dark tinted core behind the strands (mentor p4: the hero lost its separation against the bright glass)
    { const core = mesh(new THREE.CylinderGeometry(0.74, 0.74, H - 0.9, 40, 1, true), std({ color: 0x60687a, roughness: 0.9, side: THREE.BackSide }), { cast: false }); core.position.y = H / 2; g.add(core); }
    const glassCol = mesh(new THREE.CylinderGeometry(0.8, 0.8, H - 0.8, 40, 1, true), (() => { const m = kit.glass(ctx, 0xbff8ec); m.opacity = 0.07; m.clearcoat = 0; m.specularIntensity = 0; m.envMapIntensity = 0.3; return m; })()   /* no highlight: the helix's own light made a white blob on it (judges u5) */, { cast: false, receive: false }); glassCol.position.y = H / 2 + 0.1; g.add(glassCol);
    const helix = new THREE.Group(); helix.position.y = 0.7; g.add(helix);
    // its teal on the gloss floor: a streak toward you, like the sun's path on the sea (the homepage's hero)
    // the helix as two smooth strands (cyan and magenta: the bar's second hue) and a few thick rungs with dark gaps, so
    // the twist reads through the dots (judges u1: sixty-four beads each a dot wide blew out to a white smear)
    const TURNS = 3.2, RR = 0.42, HH = 3.6;
    const strand = ph => keep(new THREE.TubeGeometry(new (class extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * TURNS * Math.PI * 2 + ph; return o.set(Math.cos(a) * RR, t * HH, Math.sin(a) * RR); } })(), 160, 0.04, 8, false));
    const strandA = new THREE.Mesh(strand(0), std({ color: 0x3a6a70, emissive: col(CYAN), emissiveIntensity: 0.95, roughness: 0.3 }));
    const strandB = new THREE.Mesh(strand(Math.PI), std({ color: 0x6a3a5a, emissive: col(PINK), emissiveIntensity: 0.9, roughness: 0.3 }));
    const NR = 22, rungG = keep(new THREE.CylinderGeometry(0.028, 0.028, 1, 6)); rungG.rotateZ(Math.PI / 2);
    const rungs = new THREE.InstancedMesh(rungG, std({ color: 0x18302c, emissive: new THREE.Color(0xd8fff0), emissiveIntensity: 0.9, roughness: 0.4 }), NR);   /* bright: judges u3 saw no rungs */
    const m = new THREE.Matrix4(), qq = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < NR; i++) {
      const t = (i + 0.5) / NR, a = t * TURNS * Math.PI * 2;
      qq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a); s.set(RR * 2, 1, 1); rungs.setMatrixAt(i, m.compose(new THREE.Vector3(0, t * HH, 0), qq, s));
    }
    helix.add(strandA, strandB, rungs);
    // caps on the strands' ends, so they don't stop as if cut
    for (const [sm, ph] of [[strandA, 0], [strandB, Math.PI]]) for (const t of [0, 1]) { const a = t * TURNS * Math.PI * 2 + ph, c = new THREE.Mesh(keep(new THREE.SphereGeometry(0.08, 10, 8)), sm.material); c.position.set(Math.cos(a) * RR, t * HH, Math.sin(a) * RR); helix.add(c); }
    // the glass's two edges as seen from the start (its rim, judges u1)
    { const edge = basic({ color: col(LABC).multiplyScalar(0.9), toneMapped: false }), dx = 0.968 * 0.8, dz = 0.249 * 0.8;
      for (const k of [-1, 1]) { const e = mesh(new THREE.CylinderGeometry(0.035, 0.035, H - 0.8, 6), edge, { cast: false, receive: false }); e.position.set(k * dx, 0.5 + (H - 0.8) / 2, k * dz); g.add(e); }
    }
    const glow = new THREE.PointLight(col(CYAN), 5, 6, 1.6); glow.position.set(0.9, 1.0, 0.9); g.add(glow);
    const glow2 = new THREE.PointLight(col(PINK), 4, 5, 1.6); glow2.position.set(-0.9, 0.9, 0.6); g.add(glow2);   /* teal and magenta pools on the floor (mentor) */
    const shaft = new THREE.Mesh(keep(beamGeo(ctx, H - 1, 0.75, 0.75, 32)), beamMaterial(ctx, col(LABC), { strength: 0.004, fall: 0.3 })); shaft.position.y = 0.5; g.add(shaft); disposables.push(shaft.material);
    tickers.push((dt, t) => { helix.rotation.y = t * 0.5; });   /* the hero: 4.8 rpm, the rungs sweep several dots a second */
    // the particles rising in the column
    // bubbles rising up the column, wobbling, fading at the cap (alive: the hero's company)
    const bub = kit.particles(ctx, { count: 90, box: { x: [HX - 0.6, HX + 0.6], y: [0.6, H - 0.5], z: [HZ - 0.6, HZ + 0.6] }, drift: [0, 0.45, 0], wobble: 0.06, size: 0.1, color: [190, 255, 236], power: 1.1, twinkle: 0.4, fade: 'top', seed: 21, name: 'bubbles' });
    root.add(bub.points); counts.bubbles = bub;
  }

  // ---------------------------------------------------------------- the hologram table: a cell floating over its projector
  {
    const g = new THREE.Group(); g.position.set(-2.6, 0, -8.2); root.add(g);   /* v2: left of the aisle, out of the first view (it split the focus) */
    g.name = 'hologram';
    // grey: in white it glared under its own lens
    const ped = mesh(new THREE.CylinderGeometry(0.5, 0.65, 0.9, 32), std({ color: 0x5a666e, roughness: 0.4, metalness: 0.3 })); ped.position.y = 0.45; g.add(ped);
    ped.name = 'hologram-pedestal';
    const lens = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 32), basic({ color: col(CYAN).multiplyScalar(1.6), toneMapped: false }), { cast: false }); lens.position.y = 0.92; g.add(lens);
    // the cell: a soft membrane (a light shell, brighter at its rim), rings of latitude, a nucleus and organelles inside
    const cell = new THREE.Group(); cell.position.y = 1.95; cell.scale.setScalar(1.5); g.add(cell);
    const add = o => keep(new THREE.MeshBasicMaterial({ color: o, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const membrane = add(col(CYAN).multiplyScalar(0.16)); membrane.side = THREE.DoubleSide;
    cell.add(new THREE.Mesh(keep(new THREE.SphereGeometry(0.44, 32, 20)), membrane));
    const ringMat = add(col(CYAN).multiplyScalar(0.55));
    for (let k = -2; k <= 2; k++) { const rr = 0.44 * Math.cos(k * 0.5); const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(rr, 0.004, 4, 48)), ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.44 * Math.sin(k * 0.5); cell.add(ring); }
    const orgMat = add(col(LABC).multiplyScalar(0.7)), orgG = keep(new THREE.SphereGeometry(0.035, 10, 8));
    for (let k = 0; k < 9; k++) { const o = new THREE.Mesh(orgG, orgMat), a = k * 2.4, rr = 0.18 + 0.12 * ((k * 7) % 3) / 2; o.position.set(Math.cos(a) * rr, ((k * 5) % 7) / 7 * 0.4 - 0.2, Math.sin(a) * rr); o.scale.set(1.6, 0.8, 1); cell.add(o); }
    const nucleus = new THREE.Mesh(keep(new THREE.SphereGeometry(0.15, 24, 16)), std({ color: 0x5a3050, emissive: col(PINK), emissiveIntensity: 1.4, transparent: true, opacity: 0.85 })); nucleus.position.y = 1.75; g.add(nucleus);
    const cone = new THREE.Mesh(keep(beamGeo(ctx, 0.8, 0.4, 0.5, 24)), beamMaterial(ctx, col(CYAN), { strength: 0.12, fall: 1.2 })); cone.position.y = 0.94; g.add(cone); disposables.push(cone.material);
    tickers.push((dt, t) => { cell.rotation.set(t * 0.2, t * 0.31, 0); nucleus.rotation.y = -t * 0.5; cell.position.y = nucleus.position.y = 1.75 + 0.05 * Math.sin(t * 1.3); });
  }

  // ---------------------------------------------------------------- the bench (right): bioreactors (g1..g3), a robot arm, petri dishes
  {
    const BX = 5.2, BZ = -6.8, BL = 5.0;
    const top = mesh(boxM(ctx, 1.3, 0.06, BL, 1), std({ color: 0x4a5860, roughness: 0.2, metalness: 0.3 })); top.position.set(BX, 0.93, BZ); root.add(top);
    const body = mesh(boxM(ctx, 1.2, 0.9, BL - 0.1, 1), white); body.position.set(BX + 0.02, 0.45, BZ); root.add(body);
    const handles = []; for (let k = 0; k < 5; k++) handles.push(put(new THREE.BoxGeometry(0.03, 0.03, 0.5), BX - 0.62, 0.72, BZ - BL / 2 + 0.7 + k * 1.25));
    root.add(mesh(merge(ctx, handles), steel));
    const strip = mesh(new THREE.BoxGeometry(0.02, 0.02, BL), basic({ color: col(LABC).multiplyScalar(0.45), toneMapped: false }), { cast: false }); strip.position.set(BX - 0.66, 0.9, BZ); root.add(strip);
    // petri dishes, a rack of tubes
    const dishes = [];
    for (let k = 0; k < 6; k++) dishes.push(put(new THREE.CylinderGeometry(0.09, 0.09, 0.025, 20), BX + (k % 2) * 0.22 - 0.2, 0.975, BZ + 2.0 + Math.floor(k / 2) * 0.22, { tint: [0.9, 1, 0.95] }));
    root.add(mesh(merge(ctx, dishes), std({ vertexColors: true, roughness: 0.1, transparent: true, opacity: 0.75 })));
    const tubes = []; const tubeCols = [LABC, PINK, CYAN, GOLDC, LABC, PINK];
    for (let k = 0; k < 6; k++) tubes.push(put(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), BX + 0.25, 1.05, BZ - 2.6 + k * 0.06, { tint: tubeCols[k].map(v => v / 128) }));
    root.add(mesh(merge(ctx, tubes), std({ vertexColors: true, emissive: 0x204040, roughness: 0.2 })));
    // the robot arm, pausing over a dish
    const arm = new THREE.Group(); arm.position.set(BX + 0.3, 0.96, BZ + 0.6); root.add(arm);
    const a0 = mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.12, 24), white); a0.position.y = 0.06; arm.add(a0);
    const j1 = new THREE.Group(); j1.position.y = 0.14; arm.add(j1);
    const l1m = mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.55, 16), white); l1m.position.y = 0.27; j1.add(l1m);
    const j2 = new THREE.Group(); j2.position.y = 0.55; j1.add(j2);
    const knuckle = mesh(new THREE.SphereGeometry(0.08, 16, 12), dark); j2.add(knuckle);
    const l2m = mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.45, 16), white); l2m.position.y = 0.22; j2.add(l2m);
    const tip = mesh(new THREE.ConeGeometry(0.04, 0.1, 12), dark); tip.position.y = 0.48; tip.rotation.x = Math.PI; j2.add(tip);
    const tipLight = mesh(new THREE.SphereGeometry(0.015, 8, 6), basic({ color: col(LABC).multiplyScalar(1.1), toneMapped: false }), { cast: false }); tipLight.position.y = 0.43; j2.add(tipLight);
    j1.rotation.z = 0.5; j2.rotation.z = 1.7;
    tickers.push((dt, t) => { j1.rotation.y = 0.6 * Math.sin(t * 0.4); j1.rotation.z = 0.45 + 0.1 * Math.sin(t * 0.7); j2.rotation.z = 1.65 + 0.15 * Math.sin(t * 0.7 + 1); });
    // the three bioreactors: g1..g3
    const COLS = [LABC, PINK, GOLDC];
    const reactorGlass = kit.glass(ctx, 0xe8fff8);
    const flaskLamp = new THREE.PointLight(0xc0ffe8, 6, 5, 1.8); flaskLamp.position.set(BX - 0.6, 1.9, BZ - 1.2); root.add(flaskLamp);
    const ls = [];
    COLS.forEach((c, k) => {
      const g = new THREE.Group(); g.position.set(BX - 0.05, 0.96, BZ - 2.0 + k * 0.85 - 0.2); root.add(g);
      // a raea model (ww/3d/models/src/lab-bioreactor.ts): the glass vessel, its steel base, tie rods, headplate, motor
      // and probes, and the culture, which glows with its pass
      const liquidMat = std({ color: col(c).multiplyScalar(0.25), emissive: col(c), emissiveIntensity: 2.0, roughness: 0.15, transparent: true, opacity: 0.9 });
      const br = kit.model(ctx, reactorModel.clone(), { glass: reactorGlass, steel, liquid: liquidMat });
      disposables.push(...br.geos); br.parts.glass.castShadow = false; br.parts.liquid.castShadow = false; g.add(br.group);
      const pipe = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6), steel); pipe.position.set(0.07, 0.6 + 0.45, 0.03); g.add(pipe);
      const id = `g${k + 1}`;
      lights[id] = switchable(ctx, id, { mats: [liquidMat], pulse: 0.1 });
      ls.push(lights[id]);
      const bubbles = motes(ctx, 18, [-0.1, 0.08, -0.1, 0.1, 0.3, 0.1], { color: col(c).getHex(), size: 0.012, drift: [0, 0.2, 0], seed: 30 + k, twinkle: 5 });
      g.add(bubbles.points); tickers.push((dt, t) => bubbles.update(t * lights[id].k));
      states.push(() => { bubbles.points.visible = lights[id].k > 0.05; });
      thing(id, 'files', hitBox(ctx, g, 0.75, 1.1, 0.75, 0, 0.45, 0), { flash: c });
    });
    states.push(() => { flaskLamp.intensity = 6 * Math.max(...ls.map(L => L.k)); });
    spots.g1 = { pos: [3.2, 1.65, -6.0], look: [BX, 1.1, BZ - 1.2] };
    spots.g2 = { ...spots.g1 }; spots.g3 = { ...spots.g1 };
  }

  // ---------------------------------------------------------------- the grow cabinet (left, by the lift): plants under pink-white light
  {
    const g = new THREE.Group(); g.position.set(-W / 2 + 0.55, 0, -11.6); g.rotation.y = Math.PI / 2; root.add(g);
    const box = mesh(boxM(ctx, 2.4, 2.4, 0.9, 1), white); box.position.y = 1.2; g.add(box);
    const inner = mesh(new THREE.PlaneGeometry(2.2, 2.1), std({ color: 0x60706a, emissive: 0xffd0f0, emissiveIntensity: 0.25 }), { cast: false }); inner.position.set(0, 1.2, 0.455); g.add(inner);
    const leaves = [];
    for (let shelf = 0; shelf < 3; shelf++) for (let k = 0; k < 7; k++) {
      const x = -0.95 + k * 0.32, y = 0.3 + shelf * 0.7;
      for (let b = 0; b < 4; b++) leaves.push(put(new THREE.IcosahedronGeometry(0.07 + r() * 0.04, 0), x + (r() - 0.5) * 0.12, y + 0.08 + b * 0.05, 0.3 + (r() - 0.5) * 0.12, { tint: [0.3 + r() * 0.2, 0.75 + r() * 0.25, 0.4] }));
    }
    g.add(mesh(merge(ctx, leaves), std({ vertexColors: true, roughness: 0.8 }), { cast: false }));
    const growBars = []; for (let shelf = 0; shelf < 3; shelf++) growBars.push(put(new THREE.BoxGeometry(2.1, 0.03, 0.06), 0, 0.62 + shelf * 0.7, 0.35));
    g.add(mesh(merge(ctx, growBars), basic({ color: new THREE.Color(0xff80e0).multiplyScalar(2), toneMapped: false }), { cast: false }));
    const glass = mesh(new THREE.PlaneGeometry(2.3, 2.3), kit.glass(ctx, 0xffe8f8), { cast: false, receive: false }); glass.position.set(0, 1.2, 0.46); g.add(glass);
  }

  // ---------------------------------------------------------------- the wall bench (left): a run of white benching against the
  // wall, a reagent shelf over it with its bottles, a centrifuge and a microscope; what makes the room a working lab
  {
    const X = -6.95, Z0 = -2.2, Z1 = -7.4, D = 0.75, len = Z0 - Z1, zc = (Z0 + Z1) / 2;
    const top = mesh(boxM(ctx, D + 0.05, 0.05, len, 1), std({ color: 0x4a5a62, roughness: 0.18, metalness: 0.2 })); top.position.set(X + 0.02, 0.92, zc); root.add(top);
    const body = mesh(boxM(ctx, D, 0.88, len - 0.04, 1), white); body.position.set(X, 0.44, zc); root.add(body);
    const doors = []; for (let k = 0; k < 6; k++) doors.push(put(new THREE.BoxGeometry(0.02, 0.6, len / 6 - 0.06), X + D / 2 + 0.01, 0.48, Z0 - (k + 0.5) * len / 6));
    root.add(mesh(merge(ctx, doors), std({ color: 0xd6dee4, roughness: 0.5 })));
    const shelf = mesh(new THREE.BoxGeometry(0.32, 0.03, len), white); shelf.position.set(-7.32, 1.75, zc); root.add(shelf);
    const brackets = []; for (let k = 0; k <= 4; k++) brackets.push(put(new THREE.BoxGeometry(0.3, 0.12, 0.02), -7.33, 1.68, Z0 - 0.1 - k * (len - 0.2) / 4));
    root.add(mesh(merge(ctx, brackets), steel));
    // bottles: amber, clear and blue reagent bottles, and a few flasks, in a row along the shelf
    const bottles = [], tints = [[0.55, 0.3, 0.08], [0.85, 0.92, 0.95], [0.2, 0.45, 0.85], [0.9, 0.9, 0.9]];
    for (let k = 0; k < 22; k++) {
      const z = Z0 - 0.2 - k * (len - 0.4) / 21 + (r() - 0.5) * 0.05, tint = tints[(k * 7 + (k >> 2)) % 4], h = 0.14 + r() * 0.12, rad = 0.035 + r() * 0.025;
      bottles.push(put(new THREE.CylinderGeometry(rad, rad, h, 10), -7.3, 1.765 + h / 2, z, { tint }));
      bottles.push(put(new THREE.CylinderGeometry(rad * 0.45, rad * 0.45, 0.04, 8), -7.3, 1.765 + h + 0.02, z, { tint: [0.12, 0.12, 0.14] }));
    }
    root.add(mesh(merge(ctx, bottles), std({ vertexColors: true, roughness: 0.15, metalness: 0.0, transparent: true, opacity: 0.88 })));
    // the centrifuge: a squat drum, its lid, a small lit readout
    const cf = new THREE.Group(); cf.position.set(X + 0.05, 0.945, -3.1); root.add(cf);
    const drum = mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.28, 28), white); drum.position.y = 0.14; cf.add(drum);
    const lid = mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.04, 28), dark); lid.position.y = 0.3; cf.add(lid);
    const read = mesh(new THREE.PlaneGeometry(0.1, 0.05), basic({ color: col(LABC).multiplyScalar(0.8) }), { cast: false }); read.position.set(0.23, 0.18, 0); read.rotation.y = Math.PI / 2; cf.add(read);
    // the microscope: base, pillar, arm, stage, two eyepieces
    const ms = new THREE.Group(); ms.position.set(X + 0.05, 0.945, -5.6); ms.rotation.y = Math.PI / 2; root.add(ms);
    const parts = [put(new THREE.BoxGeometry(0.22, 0.04, 0.28), 0, 0.02, 0), put(new THREE.BoxGeometry(0.06, 0.34, 0.06), 0, 0.2, -0.1),
      put(new THREE.BoxGeometry(0.06, 0.06, 0.2), 0, 0.36, -0.02), put(new THREE.BoxGeometry(0.16, 0.02, 0.14), 0, 0.16, 0.02),
      put(new THREE.CylinderGeometry(0.025, 0.03, 0.14, 12), 0, 0.27, 0.06), put(new THREE.CylinderGeometry(0.016, 0.016, 0.12, 10), -0.025, 0.42, 0.04, { rx: -0.5 }),
      put(new THREE.CylinderGeometry(0.016, 0.016, 0.12, 10), 0.025, 0.42, 0.04, { rx: -0.5 })];
    ms.add(mesh(merge(ctx, parts), std({ color: 0xeef2f4, roughness: 0.35, metalness: 0.2 })));
  }

  // ---------------------------------------------------------------- the screens: sixteen lessons on a curved wall (l1..l16)
  {
    // one atlas for all sixteen pictures (a texture each would break the budget): a cell scan, a graph, a helix, a readout
    const atlas = canvasTex(ctx, 1024, 512, (g, w, h) => {
      const cw = w / 4, ch = h / 4;
      for (let n = 0; n < LESSONS; n++) {
        const x0 = (n % 4) * cw, y0 = Math.floor(n / 4) * ch, kind = n % 4;
        g.fillStyle = '#04131a'; g.fillRect(x0, y0, cw, ch);
        g.strokeStyle = '#2be8d6'; g.fillStyle = '#2be8d6'; g.lineWidth = 2;
        if (kind === 0 && g.beginPath) { for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(x0 + 30 + r() * (cw - 60), y0 + 25 + r() * (ch - 50), 6 + r() * 16, 0, 6.3); g.stroke(); } }
        if (kind === 1 && g.beginPath) { g.beginPath(); g.moveTo(x0 + 10, y0 + ch - 20); for (let k = 0; k <= 20; k++) g.lineTo(x0 + 10 + k * (cw - 20) / 20, y0 + ch - 20 - (0.2 + 0.7 * r()) * (ch - 40) * k / 20); g.stroke(); }
        if (kind === 2 && g.beginPath) { for (const ph of [0, Math.PI]) { g.beginPath(); for (let k = 0; k <= 40; k++) { const xx = x0 + 10 + k * (cw - 20) / 40, yy = y0 + ch / 2 + Math.sin(k * 0.45 + ph) * ch * 0.3; k ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } }
        if (kind === 3) for (let k = 0; k < 7; k++) g.fillRect(x0 + 14, y0 + 16 + k * 15, 30 + r() * (cw - 70), 6);
        g.fillStyle = '#ff4fb0'; g.fillRect(x0 + cw - 26, y0 + 10, 14, 6);   // a status pip
        g.strokeStyle = '#78ffd6'; g.lineWidth = 3; g.strokeRect(x0 + 3, y0 + 3, cw - 6, ch - 6);
      }
    });
    const R = 7, CZ = -7.9, PW = 0.46, PH = 0.28;
    const frames = [];
    for (let n = 0; n < LESSONS; n++) {
      const cx = (n % 4) - 1.5, cy = Math.floor(n / 4), a = 0;   // the penthouse: a bank on the pier right of the glass, face-on
      const x = SX + cx * (PW + 0.07), z = WZ + 0.05, y = 3.75 - cy * (PH + 0.07);
      const geo = new THREE.PlaneGeometry(PW, PH), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, ((n % 4) + uv.getX(i)) / 4, 1 - (Math.floor(n / 4) + 1 - uv.getY(i)) / 4);
      const m = std({ color: 0x3a3e42, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 1.4, roughness: 0.2 });
      const p = mesh(geo, m, { cast: false }); p.position.set(x, y, z); root.add(p);
      frames.push(put(new THREE.BoxGeometry(PW + 0.08, PH + 0.08, 0.05), x, y, z, { ry: -a }));
      const id = `l${n + 1}`;
      lights[id] = switchable(ctx, id, { mats: [m], pulse: 0.04, floor: 0.5 });   // off: on standby, dim, not black
      const hb = hitBox(ctx, root, PW + 0.1, PH + 0.1, 0.2, x, y, z + 0.1); hb.rotation.y = -a;
      thing(id, 'lesson', hb, { flash: n % 2 ? CYAN : LABC });
    }
    const fr = mesh(merge(ctx, frames), dark); fr.position.z = -0.03; root.add(fr);
    { const bd = mesh(new THREE.BoxGeometry(4 * (PW + 0.07) + 0.12, 4 * (PH + 0.07) + 0.12, 0.04), std({ color: 0x606870, roughness: 0.6, metalness: 0.4 })); bd.position.set(SX, 3.75 - 1.5 * (PH + 0.07), WZ + 0.0); root.add(bd); }
    // the wall's own light: one cool fill that brightens as screens wake
    const wallLamp = new THREE.PointLight(0x7affe0, 0, 9, 1.6); wallLamp.position.set(SX, 3, WZ + 1.8); root.add(wallLamp);
    states.push(() => { let k = 0; for (let n = 1; n <= LESSONS; n++) k += lights[`l${n}`].k; wallLamp.intensity = 0.8 + 1.2 * k; });
    spots.l1 = { pos: [0, 1.65, -10.6], look: [0, 2.4, CZ - R], yaw: [-55, 55], pitch: [-20, 40] };
    for (let n = 2; n <= LESSONS; n++) spots[`l${n}`] = spots.l1;
  }
  // list: the tablet on its stand, beside the screens
  {
    const g = new THREE.Group(); g.position.set(4.55, 0, -5.3); g.rotation.y = -0.35; root.add(g);
    const pole = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 10), steel); pole.position.y = 0.58; g.add(pole);
    const foot = mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.04, 24), dark); foot.position.y = 0.02; g.add(foot);
    const tab = mesh(new THREE.BoxGeometry(0.5, 0.34, 0.025), dark); tab.position.set(0, 1.22, 0); tab.rotation.x = -0.6; g.add(tab);
    const listTex = canvasTex(ctx, 128, 96, (c, w, h) => { c.fillStyle = '#03100c'; c.fillRect(0, 0, w, h); c.fillStyle = '#9affe0'; for (let k = 0; k < 7; k++) c.fillRect(10, 10 + k * 12, k % 2 ? 70 : 100, 5); });
    const scrMat = std({ color: 0x383a3c, emissive: 0xffffff, emissiveMap: listTex, emissiveIntensity: 1.8 });
    const scr = mesh(new THREE.PlaneGeometry(0.44, 0.28), scrMat, { cast: false }); scr.position.z = 0.014; tab.add(scr);
    lights.list = switchable(ctx, 'list', { mats: [scrMat], pulse: 0.06 });
    thing('list', 'list', hitBox(ctx, g, 0.9, 1.6, 0.9), { flash: LABC });
    spots.list = { pos: [3.8, 1.65, -3.6], look: [4.55, 1.2, -5.3] };
  }
  // lock: the terminal by the door, right
  {
    const g = new THREE.Group(); g.position.set(4.45, 0, -7.4); g.rotation.y = -0.2; root.add(g);   // fixed view: right of the aisle, in frame
    // the stand: a raea model (ww/3d/models/src/room-stand.ts); its head is tipped back 16 degrees at 1.28 m, the screen
    // and the padlock sit in the recess in its face
    const st = kit.model(ctx, ctx.models['room-stand'].clone(), { body: white, band: basic({ color: col(LABC).multiplyScalar(1.2), toneMapped: false }) }); disposables.push(...st.geos); g.add(st.group);
    const head = new THREE.Group(); head.position.set(0, 1.28, 0); head.rotation.x = -16 * Math.PI / 180; g.add(head);
    const screenMat = std({ color: 0x3c3830, emissive: 0xffcd60, emissiveIntensity: 0.2, roughness: 0.2 });
    const screen = mesh(new THREE.PlaneGeometry(0.64, 0.42), screenMat, { cast: false }); screen.position.z = 0.032; head.add(screen);
    const padMat = std({ color: 0x3c3830, emissive: 0x2a1a06, emissiveIntensity: 1, roughness: 0.3 });
    const pad = new THREE.Group(); pad.position.set(0, -0.02, 0.042); head.add(pad);
    pad.add(mesh(new THREE.BoxGeometry(0.16, 0.13, 0.015), padMat, { cast: false }));
    const shackle = mesh(new THREE.TorusGeometry(0.052, 0.014, 8, 20, Math.PI), padMat, { cast: false }); shackle.position.y = 0.065; pad.add(shackle);
    const keyhole = mesh(new THREE.CircleGeometry(0.018, 14), basic({ color: 0xffcd60 }), { cast: false }); keyhole.position.set(0, 0.005, 0.009); pad.add(keyhole);
    const lamp = new THREE.PointLight(0xffc060, 1.5, 2.5, 1.8); lamp.position.set(0, 1.4, 0.5); g.add(lamp);
    lights.lock = switchable(ctx, 'lock', { mats: [screenMat], lamps: [lamp], on: true, pulse: 0.12 });
    lights['lock-pad'] = switchable(ctx, 'lock-pad', { objs: [pad], on: true });
    lights['lock-key'] = switchable(ctx, 'lock-key', { objs: [keyhole], on: true });
    thing('lock', 'buy', hitBox(ctx, g, 1.1, 1.9, 0.9), { label: 'unlock ›', at: [g.position.x, 2.05, g.position.z], flash: GOLDC });
    spots.lock = { pos: [3.8, 1.65, -5.0], look: [4.45, 1.15, -7.4] };
  }
  // up: the glass lift on the left wall, the studio's pink light in its shaft
  {
    const g = new THREE.Group(); g.position.set(0.85, 0, -8.8); root.add(g);   // the penthouse: by the left wall, before the glass
    const tube = mesh(new THREE.CylinderGeometry(0.95, 0.95, H, 40, 1, true), kit.glass(ctx, 0xffd8f0), { cast: false, receive: false }); tube.position.y = H / 2; g.add(tube);
    const ringsG = []; for (const y of [0.04, 2.5, H - 0.05]) ringsG.push(put(new THREE.TorusGeometry(0.96, 0.04, 8, 48), 0, y, 0, { rx: Math.PI / 2 }));
    g.add(mesh(merge(ctx, ringsG), steel));
    const car = mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 40), dark); car.position.y = 0.05; g.add(car);
    const shaftLight = new THREE.Mesh(keep(beamGeo(ctx, H, 0.85, 0.85, 32)), beamMaterial(ctx, col(WARM), { strength: 0.14, fall: 0.25 })); shaftLight.rotation.x = Math.PI; shaftLight.position.y = H; g.add(shaftLight); disposables.push(shaftLight.material);
    const lamp = new THREE.PointLight(col(WARM), 3, 5, 1.6); lamp.position.set(0, 2.8, 0); g.add(lamp);   /* amber, half: the lift stops competing with the helix (mentor p4) */
    const arrow = mesh(new THREE.ConeGeometry(0.12, 0.2, 3), basic({ color: col(WARM).multiplyScalar(1.4), toneMapped: false }), { cast: false }); arrow.position.set(0.4, 2.6, 0.92); g.add(arrow);
    lights.up = switchable(ctx, 'up', { lamps: [lamp], on: true, pulse: 0.12 });
    thing('up', 'up', hitBox(ctx, g, 2.2, 3.0, 2.2, 0, 1.5, 0), { label: '↑ the studio', at: [g.position.x + 0.3, 2.4, g.position.z + 1.0], flash: PINK });
    spots.up = { pos: [1.8, 1.65, -6.6], look: [0.85, 1.6, -8.8] };
  }
  // down: the hatch in the floor, the guide shop's warm light coming up
  {
    const g = new THREE.Group(); g.position.set(3.25, 0, -5.0); root.add(g);   // fixed view: in the floor beyond the sun's stripes
    const rim = mesh(new THREE.BoxGeometry(1.5, 0.06, 1.2), steel); g.add(rim);
    const holeMat = std({ color: 0x40302a, emissive: col(LABC), emissiveIntensity: 0.7 });
    for (let k = 0; k < 3; k++) { const rung = mesh(new THREE.BoxGeometry(0.9, 0.04, 0.05), white, { cast: false }); rung.position.set(0, -0.05 - k * 0.22, -0.3 + k * 0.28); g.add(rung); }   /* a ladder going down */
    const hole = mesh(new THREE.PlaneGeometry(1.3, 1.0), holeMat, { cast: false }); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.035; g.add(hole);
    for (const x of [-0.55, 0.55]) { const rail = mesh(new THREE.TorusGeometry(0.28, 0.022, 8, 20, Math.PI), white); rail.position.set(x, 0.04, 0.1); rail.rotation.y = Math.PI / 2; g.add(rail); }   /* ladder hoops, low: the tall rails read as black poles */
    const glow = new THREE.Mesh(keep(beamGeo(ctx, 2.0, 0.6, 0.8, 16)), beamMaterial(ctx, col(LABC), { strength: 0.06, fall: 1.8 })); g.add(glow); disposables.push(glow.material);
    lights.down = switchable(ctx, 'down', { mats: [holeMat], on: true, pulse: 0.1 });
    thing('down', 'down', hitBox(ctx, g, 2.0, 1.6, 1.8), { label: '↓ guides', at: [g.position.x, 0.45, g.position.z], flash: WARM });
    spots.down = { pos: [2.9, 1.65, -2.6], look: [3.25, 0, -5.0] };
  }

  // ---------------------------------------------------------------- v2: the island bench, the cart
  // the island bench: the aisle's left side, white benching with monitors, racks and a microscope
  {
    const X = 0.9, Z0 = -2.6, Z1 = -5.9, D = 1.2, len = Z0 - Z1, zc = (Z0 + Z1) / 2;
    const top = mesh(boxM(ctx, D + 0.06, 0.05, len, 1), std({ color: 0x56666e, roughness: 0.2, metalness: 0.2 })); top.position.set(X, 0.93, zc); top.name = 'island-bench'; root.add(top);
    const body = mesh(boxM(ctx, D, 0.9, len - 0.04, 1), white); body.position.set(X, 0.45, zc); root.add(body);
    const doors = []; for (let k = 0; k < 6; k++) doors.push(put(new THREE.BoxGeometry(0.02, 0.62, len / 6 - 0.06), X + D / 2 + 0.01, 0.5, Z0 - (k + 0.5) * len / 6));
    root.add(mesh(merge(ctx, doors), std({ color: 0xd2dade, roughness: 0.5 })));
    // a shelf over it on two posts, and two monitors facing the aisle
    const posts = [put(new THREE.BoxGeometry(0.05, 1.0, 0.05), X, 1.45, Z0 - 0.3), put(new THREE.BoxGeometry(0.05, 1.0, 0.05), X, 1.45, Z1 + 0.3), put(new THREE.BoxGeometry(0.4, 0.03, len - 0.4), X, 1.95, zc)];
    root.add(mesh(merge(ctx, posts), steel));
    const monTex = canvasTex(ctx, 256, 160, (c, w, h) => { c.fillStyle = '#062226'; c.fillRect(0, 0, w, h); c.strokeStyle = '#5cffd8'; c.lineWidth = 6; if (c.beginPath) { c.beginPath(); for (let k = 0; k <= 24; k++) { const x = 12 + k * (w - 24) / 24, y = h * 0.6 - Math.sin(k * 0.7) * h * 0.25; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); } c.fillStyle = '#ff4fb0'; c.fillRect(14, 14, 60, 10); c.fillStyle = '#2b9be8'; c.fillRect(14, 30, 90, 8); });
    monTex.wrapS = THREE.RepeatWrapping; M.ticks.push(t => { monTex.offset.x = (t * 0.12) % 1; });
    for (const z of [Z0 - 0.9, Z0 - 2.4]) {
      const m = new THREE.Group(); m.position.set(X + 0.25, 0.96, z); m.rotation.y = Math.PI / 2 - 0.25; root.add(m);
      const scr = mesh(new THREE.BoxGeometry(0.9, 0.55, 0.04), dark); scr.position.y = 0.55; m.add(scr);
      const face = mesh(new THREE.PlaneGeometry(0.84, 0.49), std({ color: 0x383a3c, emissive: 0xffffff, emissiveMap: monTex, emissiveIntensity: 1.1 }), { cast: false }); face.position.set(0, 0.55, 0.021); m.add(face);
      const st = mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), steel); st.position.y = 0.15; m.add(st);
    }
    // racks of coloured tubes along the aisle edge
    const tubes = [], cols = [PINK, CYAN, GOLDC, LABC];
    for (let k = 0; k < 14; k++) tubes.push(put(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), X + 0.45, 1.04, Z0 - 1.6 - k * 0.05, { tint: cols[k % 4].map(v => v / 255) }));
    root.add(mesh(merge(ctx, tubes), std({ vertexColors: true, emissive: 0x101818, roughness: 0.2 })));
  }
  // the near thing: a sample cart parked at the aisle's left, cut by the frame
  {
    const g = new THREE.Group(); g.position.set(0.2, 0, -1.4); g.rotation.y = 0.15; root.add(g); g.name = 'sample-cart';
    const parts = [put(new THREE.BoxGeometry(0.62, 0.04, 0.9), 0, 0.92, 0), put(new THREE.BoxGeometry(0.62, 0.04, 0.9), 0, 0.5, 0), put(new THREE.BoxGeometry(0.62, 0.04, 0.9), 0, 0.14, 0)];
    for (const x of [-0.29, 0.29]) for (const z of [-0.42, 0.42]) parts.push(put(new THREE.BoxGeometry(0.035, 0.9, 0.035), x, 0.53, z));
    g.add(mesh(merge(ctx, parts), std({ color: 0xf4f7f8, roughness: 0.4, metalness: 0.2 })));
    const handle = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 8), steel); handle.rotation.z = Math.PI / 2; handle.position.set(0, 1.12, 0.5); g.add(handle);
    for (const x of [-0.3, 0.3]) { const up = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 8), steel); up.position.set(x, 1.0, 0.5); g.add(up); }
    const trays = [], cols = [[0.95, 0.35, 0.6], [0.2, 0.75, 0.95], [0.95, 0.8, 0.35]];
    for (let k = 0; k < 3; k++) trays.push(put(new THREE.BoxGeometry(0.5, 0.08, 0.24), 0, 0.98, -0.3 + k * 0.29, { tint: cols[k] }));
    g.add(mesh(merge(ctx, trays), std({ vertexColors: true, roughness: 0.5 })));
    const box = mesh(new THREE.BoxGeometry(0.4, 0.22, 0.5), std({ color: 0x3aa0c8, roughness: 0.5 })); box.position.set(0, 0.63, 0); g.add(box);
    for (const x of [-0.27, 0.27]) for (const z of [-0.4, 0.4]) { const w = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 14), rubber); w.rotation.z = Math.PI / 2; w.position.set(x, 0.05, z); g.add(w); }
  }

  // ---------------------------------------------------------------- v2 alive (owner 12-07): moving light first
  {
    // the sun drifts as clouds pass and the hour turns: the skylight's hexagons slide across the aisle, the light breathes
    const nx = kit.noise(71), nz = kit.noise(73), ni = kit.noise(79), base = key.position.clone();
    M.ticks.push(t => { key.position.set(base.x + (nx(t * 0.08) - 0.5) * 3, base.y, base.z + (nz(t * 0.07) - 0.5) * 2); key.intensity = 3.4 * (0.85 + 0.25 * ni(t * 0.15)); });
    // dust in the sun under the skylight
    const dust = kit.particles(ctx, { count: 140, box: { x: [0.2, 4.4], y: [0.4, 3.2], z: [-9.2, -2.0] }, drift: [0.03, -0.04, 0.02], wobble: 0.12, size: 0.018, color: [255, 236, 200], power: 0.45, twinkle: 0.7, seed: 31, name: 'dust' });
    root.add(dust.points); counts.dust = dust;
    // vapour spilling off the bioreactor bench's edge and sinking
    const vap = kit.particles(ctx, { count: 70, box: { x: [4.2, 4.7], y: [0.1, 0.95], z: [-8.8, -5.2] }, drift: [-0.05, -0.12, 0], wobble: 0.08, size: 0.09, color: [220, 250, 245], power: 0.35, twinkle: 0.3, fade: 'top', seed: 37, name: 'vapour' });
    root.add(vap.points); counts.vapour = vap;
    // LEDs along both benches, each on its own schedule
    const LEDC = [LABC, PINK, CYAN, GOLDC];
    for (let k = 0; k < 14; k++) {
      const onR = k < 7, x = onR ? 4.56 : 1.51, z = -3.6 - (k % 7) * 0.75;
      const m = basic({ color: col(LEDC[k % 4]).multiplyScalar(1.6), toneMapped: false });
      const led = mesh(new THREE.BoxGeometry(0.03, 0.09, 0.26), m, { cast: false, receive: false }); led.position.set(x, 0.8, z); root.add(led);
      const b = kit.blink({ seed: 100 + k, on: 0.3 + (k % 3) * 0.4, off: 0.6 + (k % 5) * 0.5, jitter: 0.6 });
      M.ticks.push(t => { led.visible = b(t) > 0; });
    }
    // the island's monitors scroll their traces
  }

  // v2: things a stranger names at a glance, in the first view (gate (e))
  {
    // a big wall clock over the open door, on the partition's head
    const clk = new THREE.Group(); clk.position.set(SX, 4.65, WZ + 0.04); root.add(clk); clk.name = 'clock';
    const face = mesh(new THREE.CircleGeometry(0.34, 40), std({ color: 0xd8d2c4, roughness: 0.5 }), { cast: false }); clk.add(face);
    const rim = mesh(new THREE.TorusGeometry(0.35, 0.06, 8, 40), std({ color: 0x3c3a38, roughness: 0.4 }), { cast: false }); clk.add(rim);
    const hands = [put(new THREE.BoxGeometry(0.03, 0.22, 0.01), 0, 0.1, 0.01), put(new THREE.BoxGeometry(0.025, 0.28, 0.01), 0.1, 0.06, 0.012, { rz: -1.1 })];
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; hands.push(put(new THREE.BoxGeometry(0.02, 0.06, 0.01), Math.sin(a) * 0.28, Math.cos(a) * 0.28, 0.008, { rz: -a })); }
    clk.add(mesh(merge(ctx, hands), basic({ color: 0x1a1a1a }), { cast: false }));
    const sec = mesh(new THREE.BoxGeometry(0.012, 0.3, 0.01), basic({ color: 0xd02040 }), { cast: false }); sec.geometry.translate(0, 0.12, 0); sec.position.z = 0.016; clk.add(sec);
    M.ticks.push(t => { sec.rotation.z = -Math.floor(t) / 60 * Math.PI * 2; });
    // a tall potted plant in the corner by the partition, right of the aisle
    const pl = new THREE.Group(); pl.position.set(5.7, 0, -9.0); root.add(pl); pl.name = 'plant';
    const pot = mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.55, 20), std({ color: 0xe8e2d6, roughness: 0.6 })); pot.position.y = 0.28; pl.add(pot);
    const leafM = kit.sway(ctx, std({ color: 0x7ac05a, roughness: 0.6, side: THREE.DoubleSide }), { amp: 0.06, speed: 0.9, wave: 1.6, hang: 'bottom', dir: [1, 0, 0.4], seed: 9 });
    const lv = []; for (let k = 0; k < 13; k++) { const a = k * 2.4, h = 0.75 + (k % 5) * 0.22; lv.push(put(new THREE.SphereGeometry(0.2, 10, 6).scale(1.7, 0.18, 0.7).translate(0.3, 0, 0), 0, h, 0, { ry: -a, rz: 0.35 + (k % 3) * 0.15, tint: [0.75 + (k % 3) * 0.15, 1, 0.7 + (k % 2) * 0.2] })); }
    const leaves = mesh(merge(ctx, lv), leafM); pl.add(leaves);
    // two lab stools along the island, in the aisle
    for (const z of [-3.5, -5.0]) { const st = new THREE.Group(); st.position.set(1.85, 0, z); root.add(st);
      const seat = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 20), std({ color: 0x2a6a8a, roughness: 0.5 })); seat.position.y = 0.66; st.add(seat);
      const post = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 8), steel); post.position.y = 0.33; st.add(post);
      const base = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 20), steel); base.position.y = 0.02; st.add(base); if (z === -3.5) st.name = 'stool'; }
    // a red fire extinguisher on the right-hand wall bench's end, by the partition
    const fx = new THREE.Group(); fx.position.set(5.85, 0, -7.4); root.add(fx); fx.name = 'extinguisher';
    const can = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.55, 14), std({ color: 0xd81e28, roughness: 0.4 })); can.position.y = 0.6; fx.add(can);
    const top = mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.1, 10), dark); top.position.y = 0.92; fx.add(top);
    const sign = mesh(new THREE.PlaneGeometry(0.3, 0.3), basic({ color: 0xd81e28 }), { cast: false }); sign.position.set(0, 1.35, 0.01); fx.add(sign);
  }

  // v11 the near thing: a bench end by you, lower left, its flasks glowing (overlaps the mid-ground)
  {
    const g = new THREE.Group(); g.position.set(0.9, 0, 2.2); root.add(g); g.name = 'flask-bench';   // out of the frame's left edge (mentor p4: the black wedge)
    const body = mesh(boxM(ctx, 0.75, 0.86, 0.9, 1), std({ color: 0xe6e2da, roughness: 0.5 })); body.position.y = 0.45; g.add(body);
    const top = mesh(boxM(ctx, 0.8, 0.05, 0.95, 1), std({ color: 0xc4ccd0, roughness: 0.35, metalness: 0.1 })); top.position.y = 0.905; g.add(top);
    const kick = mesh(new THREE.BoxGeometry(0.7, 0.1, 0.85), std({ color: 0x3a3c3e, roughness: 0.9 })); kick.position.set(0, 0.05, 0.03); g.add(kick);
    const FC = [PINK, CYAN, GOLDC];
    FC.forEach((c, k) => {
      const f = new THREE.Group(); f.position.set(0.33 - k * 0.22, 0.93, 0.36); f.scale.setScalar(0.72); g.add(f);   /* in a row along the front edge, side by side in the frame */
      const liq = std({ color: col(c).multiplyScalar(0.35), emissive: col(c), emissiveIntensity: 0.32, roughness: 0.2 });
      const body = mesh(new THREE.SphereGeometry(0.12, 20, 14), liq, { cast: false }); body.position.y = 0.12; f.add(body);
      const neck = mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.24, 12), std({ color: 0xe4eef0, roughness: 0.2, emissive: col(c), emissiveIntensity: 0.12 }), { cast: false }); neck.position.y = 0.33; f.add(neck);
      const cork = mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.05, 12), std({ color: 0xb08a5a, roughness: 0.8 }), { cast: false }); cork.position.y = 0.47; f.add(cork);
      const fl = kit.flicker({ seed: 40 + k, rate: 0.7, depth: 0.35 }); M.ticks.push(t => { liq.emissiveIntensity = 0.32 * fl(t); });
    });
  }
  // darks with depth: a recessed toe-kick under each bench, so the room has small rich shadows (mentor: 8-15% dark)
  { const kickM = std({ color: 0x606264, roughness: 0.9 }), ks = [put(new THREE.BoxGeometry(0.08, 0.12, 5.5), 4.6, 0.06, -7.0), put(new THREE.BoxGeometry(0.08, 0.12, 3.2), 1.52, 0.06, -4.25)];
    root.add(mesh(merge(ctx, ks), kickM, { cast: false })); }

  // the penthouse window (owner 12-08): floor-to-ceiling glass behind the helix, mullions that lay a lattice on the floor,
  // the shared city beyond (kit.city: towers, the club, searchlights, beacons)
  {
    const fm = kit.surface(ctx, 'metal', { tone: [112, 120, 126], repeat: [1, 4], seed: 9 }), fr = [];
    for (let k = 0; k <= 6; k++) fr.push(put(new THREE.BoxGeometry(0.1, WTOP - WSILL, 0.16), XL + k * (WX1 - XL) / 6, (WTOP + WSILL) / 2, WZ));
    for (const y of [WSILL, 2.4, 4.7, WTOP]) fr.push(put(new THREE.BoxGeometry(WX1 - XL, 0.09, 0.16), (XL + WX1) / 2, y, WZ));
    const f = mesh(merge(ctx, fr), fm); f.name = 'window'; root.add(f);
    const gm = kit.glass(ctx, 0xd8e8ff); gm.opacity = 0.08;
    const pane = mesh(new THREE.PlaneGeometry(WX1 - XL, WTOP - WSILL), gm, { cast: false, receive: false }); pane.position.set((XL + WX1) / 2, (WTOP + WSILL) / 2, WZ - 0.03); root.add(pane);
    const C = kit.city(ctx, { facing: 0, height: 26, time: 0.15, mid: { count: 36, near: 90, far: 230 }, club: { at: [-14, -150], h: 78 } }); root.add(C.group); cityTick = C.update;
  }
  // v16 pendant lamps over the aisle: the top band gets nameable lights (judges: an empty dark top quarter); emissive only (light budget 8)
  {
    const g = new THREE.Group(); g.name = 'pendant-lamps'; root.add(g);
    const shadeM = std({ color: 0x5e686c, roughness: 0.4, metalness: 0.5 }), glowM = basic({ color: new THREE.Color(0xffd9a0).multiplyScalar(1.05), toneMapped: false });
    [[3.95, -5.6, RH - 3.3], [3.1, -8.5, RH - 3.7], [0.9, -7.6, RH - 3.5]].forEach(([x, z, drop]) => {   /* in the frame's top band (portrait view), right of the tube and behind it */
      const cord = mesh(new THREE.CylinderGeometry(0.008, 0.008, drop, 6), shadeM, { cast: false }); cord.position.set(x, RH - drop / 2, z); g.add(cord);
      const shade = mesh(new THREE.ConeGeometry(0.3, 0.26, 24, 1, true), shadeM, { cast: false }); shade.material.side = THREE.DoubleSide; shade.position.set(x, RH - drop - 0.1, z); g.add(shade);
      const bulb = mesh(new THREE.CircleGeometry(0.27, 24), glowM, { cast: false, receive: false }); bulb.rotation.x = Math.PI / 2; bulb.position.set(x, RH - drop - 0.22, z); g.add(bulb);
    });
  }

  function thing(tid, kind, m, o = {}) { things.push({ id: tid, kind, mesh: m, light: tid, ...o }); }

  // where you stand: the first view is a designed still (orchestrator 12-07): the helix's glass column, floor to ceiling,
  // a little right of centre, its teal streak on the gloss floor leading in (the bar's sun over the sea, standing up). The
  // hologram, the bench and the screens are off to the right, for walking in to find.
  spots.start = { pos: [3.0, 1.6, 0.6], look: [3.0, 2.1, -15], yaw: [-80, 80], pitch: [-30, 45], fov: 72, portrait: { vfov: 66, eye: 1.6, pitch: 0 } };   // the penthouse view (owner 12-08)   // the fixed view (owner 12-08): square to the back wall
  spots.middle = { pos: [3.8, 1.65, -5.6], look: [2.6, 2.2, -15], yaw: [-75, 75], pitch: [-25, 45] };
  for (const k of ['g1', 'list', 'lock', 'up', 'down']) Object.assign(spots[k], { yaw: [-40, 40], pitch: [-30, 30], ...spots[k] });
  const paths = {
    'start>l1': [[3.8, 1.65, -5.0], [3.6, 1.65, -9.0], [2.9, 1.65, -10.4], [1.0, 1.65, -10.7]],
    'start>list': [[3.8, 1.65, -5.0], [3.6, 1.65, -9.9]],
    'start>g1': [[3.9, 1.65, -3.0]],
  };

  // a tap walks you to the thing's own spot first (SCENE-API: `spot`), then leans in
  for (const t of things) if (!t.spot && spots[t.id]) t.spot = t.id;

  // ---------------------------------------------------------------- the frame
  let warm = 0;
  function update(dt, t) {
    if (cityTick) cityTick(dt, t);
    if (!reduced) for (const f of tickers) f(dt, t);
    for (const f of states) f(dt, t);
    for (const k in lights) lights[k].step(dt, t);
  }
  for (const f of tickers) f(0, 0);
  update(0, 0);
  // portrait phones: a tighter vertical view, the eye a touch higher and tipped up, so the floor is about a fifth of the frame (SCENE-API camera.portrait)
  return {
    root, background, fog, environment, grade: { exposure: 1.5 }, camera: { far: 900, portrait: { vfov: 66, eye: 1.7, pitch: 3 } }, spots, start: 'start', paths, things, lights, passages: {},
    labels: [{ id: 'lessons', text: 'lessons ›', at: [SX, 4.12, WZ + 0.15], covers: Array.from({ length: LESSONS }, (_, n) => `l${n + 1}`), enter: 'list' }],   // one chip for the sixteen screens (mentor 12-08)
    update,
    status: () => { let on = 0; for (let n = 1; n <= LESSONS; n++) if (lights[`l${n}`].on) on++; return `helix 4.8 rpm · bubbles ${counts.bubbles.live} · dust ${counts.dust.live} · screens ${on}/${LESSONS}`; },
    dispose() {
      root.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) for (const x of [].concat(m)) { for (const k in x) if (x[k] && x[k].isTexture) x[k].dispose(); x.dispose(); } });
      for (const d of disposables) d.dispose && d.dispose();
    },
  };
}
