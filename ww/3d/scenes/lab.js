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

const W = 15, L = 15.5, H = 4.2;   // the room: x -7.5..7.5, z 0..-15.5, ceiling 4.2 m
const LABC = [120, 255, 214], CYAN = [43, 232, 255], PINK = [255, 79, 176], WARM = [255, 180, 100], GOLDC = [255, 205, 96];
const LESSONS = 16;

export const models = ['lab-bioreactor', 'room-stand'];   // raea models (ww/3d/models/src), preloaded by the engine into ctx.models
// inventory: the named objects the build must contain (cloudflare/test_3d.mjs fails if one is missing: a line of
// code hidden behind a trailing comment once dropped the studio's curtains without a sound)
export const inventory = ['helix-column', 'hologram', 'hologram-pedestal'];

export function build(ctx) {
  const reactorModel = ctx.models['lab-bioreactor'];
  const { THREE, kit, tier = 1, reduced = false } = ctx, q = [0.45, 0.7, 1][tier] ?? 1, r = ctx.rand(57);
  const root = new THREE.Group(); root.name = 'lab';
  const lights = {}, things = [], spots = {}, tickers = [], states = [], disposables = [];
  const keep = x => (disposables.push(x), x);
  const std = o => keep(new THREE.MeshStandardMaterial(o));
  const basic = o => keep(new THREE.MeshBasicMaterial(o));
  const mesh = (geo, mat, { cast = true, receive = true } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m; };
  const white = std({ color: 0xe8eef2, roughness: 0.45, metalness: 0.05 }), steel = std({ color: 0xb8c4cc, roughness: 0.25, metalness: 0.85 });
  const dark = std({ color: 0x1a2630, roughness: 0.4, metalness: 0.5 }), rubber = std({ color: 0x2a3238, roughness: 0.9 });
  const col = c => new THREE.Color(`rgb(${c.join(',')})`);

  // ---------------------------------------------------------------- the room: hex floor, white panelled walls, light strips
  const fog = new THREE.Fog(0x0c1a22, 16, 46), background = new THREE.Color(0x08141a);
  // what steel and glass reflect: a white room, bright strips overhead, teal from the helix and the screens
  const environment = envGlow(ctx, [[0, '#5a666c'], [0.2, '#38444a'], [0.5, '#1e2a30'], [0.55, '#141c20'], [1, '#0c1214']],
    [[0.25, 0.02, 0.08, '#e8f8ff'], [0.75, 0.02, 0.08, '#e8f8ff'], [0.5, 0.45, 0.07, '#40c8a8'], [0.1, 0.45, 0.04, '#c04898']]);
  const hexTex = canvasTex(ctx, 256, 222, (g, w, h) => {
    g.fillStyle = '#4e5a62'; g.fillRect(0, 0, w, h);
    const s = 32, hh = Math.sqrt(3) * s / 2;
    g.strokeStyle = '#56646c'; g.lineWidth = 4;
    for (let row = -1; row < 5; row++) for (let k = -1; k < 6; k++) {
      const cx = k * s * 1.5, cy = row * hh * 2 + (k % 2 ? hh : 0);
      if (g.beginPath) { g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI * 2; const x = cx + Math.cos(a) * s, y = cy + Math.sin(a) * s; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    }
  }, { repeat: true });
  hexTex.repeat.set(W / 2.4, L / 2.1);
  const floor = mesh(new THREE.PlaneGeometry(W, L), std({ map: hexTex, roughness: 0.55, metalness: 0.1, color: 0x8a9298 }), { cast: false });
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -L / 2); root.add(floor);
  const panelTex = canvasTex(ctx, 256, 256, (g, w, h) => {
    g.fillStyle = '#b4c0c6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7a8a92'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
    g.fillStyle = '#c4ced2'; g.fillRect(3, 3, w - 6, 40);
  }, { repeat: true });
  panelTex.repeat.set(L / 1.6, H / 1.6);
  const wallMat = std({ map: panelTex, roughness: 0.55, color: 0x4a5258 });   // grey, not white: through the dots a white room went flat teal
  for (const sx of [-1, 1]) { const wl = mesh(new THREE.PlaneGeometry(L, H), wallMat); wl.position.set(sx * W / 2, H / 2, -L / 2); wl.rotation.y = -sx * Math.PI / 2; root.add(wl); }
  const back = mesh(new THREE.PlaneGeometry(W, H), wallMat); back.position.set(0, H / 2, 0.2); back.rotation.y = Math.PI; root.add(back);
  const end = mesh(new THREE.PlaneGeometry(W, H), std({ color: 0x14222a, roughness: 0.6 })); end.position.set(0, H / 2, -L); root.add(end);
  const ceil = mesh(new THREE.PlaneGeometry(W, L), std({ color: 0x2a3036, roughness: 0.7 }), { cast: false }); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, -L / 2); root.add(ceil);
  // a teal line along the foot of each wall
  {
    // (no ceiling fixtures: strips read as floating sticks and panels as floating bricks through the dots, judges r5, r6;
    // the light comes from the hemisphere and the key spot)
    const foot = [put(new THREE.BoxGeometry(0.03, 0.03, L), -W / 2 + 0.02, 0.06, -L / 2), put(new THREE.BoxGeometry(0.03, 0.03, L), W / 2 - 0.02, 0.06, -L / 2)];
    root.add(mesh(merge(ctx, foot), basic({ color: col(LABC).multiplyScalar(1.8), toneMapped: false }), { cast: false, receive: false }));
  }
  // light: a cool sky through the strips (hemisphere), and the key: a ceiling spot on the helix (the one that throws shadows)
  root.add(new THREE.HemisphereLight(0xd0e8f4, 0x1a262c, 0.55));
  const key = new THREE.SpotLight(0xf0fbff, 30, 18, 0.85, 0.6, 1.3); key.position.set(1.2, H - 0.1, -5.2); key.target.position.set(-2.0, 0, -8.6);
  kit.shadowCaster(ctx, key); root.add(key, key.target);
  const benchKey = new THREE.SpotLight(0xffffff, 35, 12, 0.7, 0.6, 1.4); benchKey.position.set(4.0, H - 0.1, -5.6); benchKey.target.position.set(5.0, 0.9, -7);
  kit.shadowCaster(ctx, benchKey); root.add(benchKey, benchKey.target);

  // ---------------------------------------------------------------- the helix: DNA turning in a tall glass column
  const HX = -2.6, HZ = -8.4;
  {
    const g = new THREE.Group(); g.position.set(HX, 0, HZ); root.add(g);
    g.name = 'helix-column';
    // the base: brushed steel that takes the helix's light, a lit band round it and a pale top edge (judges u2: a black
    // base read as a hole in the floor); it casts no shadow of its own (that one fell off to the side, unexplained)
    const base = mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.5, 40), std({ color: 0x6a7a80, roughness: 0.3, metalness: 0.7 }), { cast: false }); base.position.y = 0.25; g.add(base);
    { const band = mesh(new THREE.TorusGeometry(1.01, 0.035, 6, 64), basic({ color: col(LABC).multiplyScalar(0.8), toneMapped: false }), { cast: false, receive: false }); band.rotation.x = Math.PI / 2; band.position.y = 0.26; g.add(band);
      const bevel = mesh(new THREE.TorusGeometry(0.955, 0.025, 6, 64), basic({ color: new THREE.Color(0xd8f0ec).multiplyScalar(0.6), toneMapped: false }), { cast: false, receive: false }); bevel.rotation.x = Math.PI / 2; bevel.position.y = 0.5; g.add(bevel); }
    const ring = mesh(new THREE.TorusGeometry(0.82, 0.03, 8, 48), basic({ color: col(LABC).multiplyScalar(1.1), toneMapped: false }), { cast: false }); ring.rotation.x = Math.PI / 2; ring.position.y = 0.5; g.add(ring);
    const cap = mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.3, 40), std({ color: 0x6a7a80, roughness: 0.3, metalness: 0.7 })); cap.position.y = H - 0.15; g.add(cap);
    // its underside a dim lit disc: from below, a dark one read as an open hole (judges u3)
    { const under = mesh(new THREE.CircleGeometry(0.8, 40), basic({ color: col(LABC).multiplyScalar(0.3), toneMapped: false }), { cast: false, receive: false }); under.rotation.x = Math.PI / 2; under.position.y = H - 0.31; g.add(under); }
    const capRing = mesh(new THREE.TorusGeometry(0.96, 0.03, 8, 48), basic({ color: col(LABC).multiplyScalar(1.1), toneMapped: false }), { cast: false }); capRing.rotation.x = Math.PI / 2; capRing.position.y = H - 0.31; g.add(capRing);   // a lit rim, so the cap reads against the dark ceiling
    const glassCol = mesh(new THREE.CylinderGeometry(0.8, 0.8, H - 0.8, 40, 1, true), (() => { const m = kit.glass(ctx, 0xbff8ec); m.opacity = 0.07; return m; })(), { cast: false, receive: false }); glassCol.position.y = H / 2 + 0.1; g.add(glassCol);
    const helix = new THREE.Group(); helix.position.y = 0.7; g.add(helix);
    // its teal on the gloss floor: a streak toward you, like the sun's path on the sea (the homepage's hero)
    { const gp = glitterPath(ctx, { at: [HX, HZ], low: 0.5, top: 3.6, width: 0.45, color: col(LABC), strength: 0.14, reach: 4.5, grain: 14 }); disposables.push(...gp.geos, ...gp.mats); root.add(gp.mesh); }
    { const gp = glitterPath(ctx, { at: [1.2, -9.2], low: 1.5, top: 2.8, width: 0.7, color: col(CYAN), strength: 0.18, reach: 12, grain: 14 }); disposables.push(...gp.geos, ...gp.mats); root.add(gp.mesh); }   // and the hologram's cyan
    // the helix as two smooth strands (cyan and magenta: the bar's second hue) and a few thick rungs with dark gaps, so
    // the twist reads through the dots (judges u1: sixty-four beads each a dot wide blew out to a white smear)
    const TURNS = 3.2, RR = 0.42, HH = 3.6;
    const strand = ph => keep(new THREE.TubeGeometry(new (class extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * TURNS * Math.PI * 2 + ph; return o.set(Math.cos(a) * RR, t * HH, Math.sin(a) * RR); } })(), 160, 0.04, 8, false));
    const strandA = new THREE.Mesh(strand(0), std({ color: 0x0a2a30, emissive: col(CYAN), emissiveIntensity: 0.55, roughness: 0.3 }));
    const strandB = new THREE.Mesh(strand(Math.PI), std({ color: 0x2a0a20, emissive: col(PINK), emissiveIntensity: 0.5, roughness: 0.3 }));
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
    // the glass's two edges as seen from the start (its rim, judges u1), and an LED ring where the base meets the floor
    { const edge = basic({ color: col(LABC).multiplyScalar(0.9), toneMapped: false }), dx = 0.968 * 0.8, dz = 0.249 * 0.8;
      for (const k of [-1, 1]) { const e = mesh(new THREE.CylinderGeometry(0.035, 0.035, H - 0.8, 6), edge, { cast: false, receive: false }); e.position.set(k * dx, 0.5 + (H - 0.8) / 2, k * dz); g.add(e); }
      const foot = mesh(new THREE.TorusGeometry(1.07, 0.03, 6, 64), edge, { cast: false, receive: false }); foot.rotation.x = Math.PI / 2; foot.position.y = 0.04; g.add(foot); }
    const glow = new THREE.PointLight(col(LABC), 1.5, 7, 1.6); glow.position.set(0, 2.4, 0); g.add(glow);
    const shaft = new THREE.Mesh(keep(beamGeo(ctx, H - 1, 0.75, 0.75, 32)), beamMaterial(ctx, col(LABC), { strength: 0.004, fall: 0.3 })); shaft.position.y = 0.5; g.add(shaft); disposables.push(shaft.material);
    tickers.push((dt, t) => { helix.rotation.y = t * 0.25; });
    // the particles rising in the column
    const bub = motes(ctx, Math.round(60 * q), [HX - 0.6, 0.6, HZ - 0.6, HX + 0.6, H - 0.4, HZ + 0.6], { color: 0xb0ffe8, size: 0.02, drift: [0, 0.35, 0], seed: 21, twinkle: 4 });
    root.add(bub.points); tickers.push((dt, t) => bub.update(t));
  }

  // ---------------------------------------------------------------- the hologram table: a cell floating over its projector
  {
    const g = new THREE.Group(); g.position.set(1.2, 0, -9.2); root.add(g);   /* right of the helix, out of the first view (it split the focus) */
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
    const nucleus = new THREE.Mesh(keep(new THREE.SphereGeometry(0.15, 24, 16)), std({ color: 0x000000, emissive: col(PINK), emissiveIntensity: 1.4, transparent: true, opacity: 0.85 })); nucleus.position.y = 1.75; g.add(nucleus);
    const cone = new THREE.Mesh(keep(beamGeo(ctx, 0.8, 0.4, 0.5, 24)), beamMaterial(ctx, col(CYAN), { strength: 0.12, fall: 1.2 })); cone.position.y = 0.94; g.add(cone); disposables.push(cone.material);
    tickers.push((dt, t) => { cell.rotation.set(t * 0.2, t * 0.31, 0); nucleus.rotation.y = -t * 0.5; cell.position.y = nucleus.position.y = 1.75 + 0.05 * Math.sin(t * 1.3); });
  }

  // ---------------------------------------------------------------- the bench (right): bioreactors (g1..g3), a robot arm, petri dishes
  {
    const BX = 5.2, BZ = -7.0, BL = 5.6;
    const top = mesh(boxM(ctx, 1.3, 0.06, BL, 1), std({ color: 0x1c2a32, roughness: 0.2, metalness: 0.3 })); top.position.set(BX, 0.93, BZ); root.add(top);
    const body = mesh(boxM(ctx, 1.2, 0.9, BL - 0.1, 1), white); body.position.set(BX + 0.02, 0.45, BZ); root.add(body);
    const handles = []; for (let k = 0; k < 5; k++) handles.push(put(new THREE.BoxGeometry(0.03, 0.03, 0.5), BX - 0.62, 0.72, BZ - BL / 2 + 0.7 + k * 1.25));
    root.add(mesh(merge(ctx, handles), steel));
    const strip = mesh(new THREE.BoxGeometry(0.02, 0.02, BL), basic({ color: col(LABC).multiplyScalar(1.6), toneMapped: false }), { cast: false }); strip.position.set(BX - 0.66, 0.9, BZ); root.add(strip);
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
    const inner = mesh(new THREE.PlaneGeometry(2.2, 2.1), std({ color: 0x18221e, emissive: 0xffd0f0, emissiveIntensity: 0.25 }), { cast: false }); inner.position.set(0, 1.2, 0.455); g.add(inner);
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
    const top = mesh(boxM(ctx, D + 0.05, 0.05, len, 1), std({ color: 0x24323a, roughness: 0.18, metalness: 0.2 })); top.position.set(X + 0.02, 0.92, zc); root.add(top);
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
    const R = 7, CZ = -7.9, PW = 1.2, PH = 0.7;
    const frames = [];
    for (let n = 0; n < LESSONS; n++) {
      const cx = (n % 4) - 1.5, cy = Math.floor(n / 4), a = cx * (PW + 0.12) / R;
      const x = Math.sin(a) * R, z = CZ - Math.cos(a) * R, y = 3.55 - cy * (PH + 0.1);
      const geo = new THREE.PlaneGeometry(PW, PH), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, ((n % 4) + uv.getX(i)) / 4, 1 - (Math.floor(n / 4) + 1 - uv.getY(i)) / 4);
      const m = std({ color: 0x050a0e, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 1.4, roughness: 0.2 });
      const p = mesh(geo, m, { cast: false }); p.position.set(x, y, z); p.lookAt(0, y, CZ); root.add(p);
      frames.push(put(new THREE.BoxGeometry(PW + 0.08, PH + 0.08, 0.05), x, y, z, { ry: -a }));
      const id = `l${n + 1}`;
      lights[id] = switchable(ctx, id, { mats: [m], pulse: 0.04, floor: 0.5 });   // off: on standby, dim, not black
      const hb = hitBox(ctx, root, PW + 0.1, PH + 0.1, 0.2, x, y, z + 0.1); hb.rotation.y = -a;
      thing(id, 'lesson', hb, { flash: n % 2 ? CYAN : LABC });
    }
    const fr = mesh(merge(ctx, frames), dark); fr.position.z = -0.03; root.add(fr);
    // the wall's own light: one cool fill that brightens as screens wake
    const wallLamp = new THREE.PointLight(0x7affe0, 0, 9, 1.6); wallLamp.position.set(0, 3, CZ - R + 1.8); root.add(wallLamp);
    states.push(() => { let k = 0; for (let n = 1; n <= LESSONS; n++) k += lights[`l${n}`].k; wallLamp.intensity = 0.8 + 1.2 * k; });
    spots.l1 = { pos: [0, 1.65, -10.6], look: [0, 2.4, CZ - R], yaw: [-55, 55], pitch: [-20, 40] };
    for (let n = 2; n <= LESSONS; n++) spots[`l${n}`] = spots.l1;
  }
  // list: the tablet on its stand, beside the screens
  {
    const g = new THREE.Group(); g.position.set(3.0, 0, -12.2); g.rotation.y = -0.5; root.add(g);
    const pole = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 10), steel); pole.position.y = 0.58; g.add(pole);
    const foot = mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.04, 24), dark); foot.position.y = 0.02; g.add(foot);
    const tab = mesh(new THREE.BoxGeometry(0.5, 0.34, 0.025), dark); tab.position.set(0, 1.22, 0); tab.rotation.x = -0.6; g.add(tab);
    const listTex = canvasTex(ctx, 128, 96, (c, w, h) => { c.fillStyle = '#03100c'; c.fillRect(0, 0, w, h); c.fillStyle = '#9affe0'; for (let k = 0; k < 7; k++) c.fillRect(10, 10 + k * 12, k % 2 ? 70 : 100, 5); });
    const scrMat = std({ color: 0x000000, emissive: 0xffffff, emissiveMap: listTex, emissiveIntensity: 1.8 });
    const scr = mesh(new THREE.PlaneGeometry(0.44, 0.28), scrMat, { cast: false }); scr.position.z = 0.014; tab.add(scr);
    lights.list = switchable(ctx, 'list', { mats: [scrMat], pulse: 0.06 });
    thing('list', 'list', hitBox(ctx, g, 0.9, 1.6, 0.9), { flash: LABC });
    spots.list = { pos: [2.0, 1.65, -10.2], look: [3.0, 1.2, -12.2] };
  }
  // lock: the terminal by the door, right
  {
    const g = new THREE.Group(); g.position.set(2.9, 0, -1.4); g.rotation.y = -1.25; root.add(g);   // beside the door, out of the first view
    // the stand: a raea model (ww/3d/models/src/room-stand.ts); its head is tipped back 16 degrees at 1.28 m, the screen
    // and the padlock sit in the recess in its face
    const st = kit.model(ctx, ctx.models['room-stand'].clone(), { body: white, band: basic({ color: col(LABC).multiplyScalar(1.2), toneMapped: false }) }); disposables.push(...st.geos); g.add(st.group);
    const head = new THREE.Group(); head.position.set(0, 1.28, 0); head.rotation.x = -16 * Math.PI / 180; g.add(head);
    const screenMat = std({ color: 0x050403, emissive: 0xffcd60, emissiveIntensity: 0.45, roughness: 0.2 });
    const screen = mesh(new THREE.PlaneGeometry(0.64, 0.42), screenMat, { cast: false }); screen.position.z = 0.032; head.add(screen);
    const padMat = std({ color: 0x050403, emissive: 0x2a1a06, emissiveIntensity: 1, roughness: 0.3 });
    const pad = new THREE.Group(); pad.position.set(0, -0.02, 0.042); head.add(pad);
    pad.add(mesh(new THREE.BoxGeometry(0.16, 0.13, 0.015), padMat, { cast: false }));
    const shackle = mesh(new THREE.TorusGeometry(0.052, 0.014, 8, 20, Math.PI), padMat, { cast: false }); shackle.position.y = 0.065; pad.add(shackle);
    const keyhole = mesh(new THREE.CircleGeometry(0.018, 14), basic({ color: 0xffcd60 }), { cast: false }); keyhole.position.set(0, 0.005, 0.009); pad.add(keyhole);
    const lamp = new THREE.PointLight(0xffc060, 1.5, 2.5, 1.8); lamp.position.set(0, 1.4, 0.5); g.add(lamp);
    lights.lock = switchable(ctx, 'lock', { mats: [screenMat], lamps: [lamp], on: true, pulse: 0.12 });
    lights['lock-pad'] = switchable(ctx, 'lock-pad', { objs: [pad], on: true });
    lights['lock-key'] = switchable(ctx, 'lock-key', { objs: [keyhole], on: true });
    thing('lock', 'buy', hitBox(ctx, g, 1.1, 1.9, 0.9), { label: '', at: [g.position.x, 1.95, g.position.z], flash: GOLDC });
    spots.lock = { pos: [0.9, 1.65, -1.0], look: [2.9, 1.15, -1.4] };
  }
  // up: the glass lift on the left wall, the studio's pink light in its shaft
  {
    const g = new THREE.Group(); g.position.set(-W / 2 + 1.1, 0, -4.8); root.add(g);
    const tube = mesh(new THREE.CylinderGeometry(0.95, 0.95, H, 40, 1, true), kit.glass(ctx, 0xffd8f0), { cast: false, receive: false }); tube.position.y = H / 2; g.add(tube);
    const ringsG = []; for (const y of [0.04, 2.5, H - 0.05]) ringsG.push(put(new THREE.TorusGeometry(0.96, 0.04, 8, 48), 0, y, 0, { rx: Math.PI / 2 }));
    g.add(mesh(merge(ctx, ringsG), steel));
    const car = mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 40), dark); car.position.y = 0.05; g.add(car);
    const shaftLight = new THREE.Mesh(keep(beamGeo(ctx, H, 0.85, 0.85, 32)), beamMaterial(ctx, col(PINK), { strength: 0.3, fall: 0.25 })); shaftLight.rotation.x = Math.PI; shaftLight.position.y = H; g.add(shaftLight); disposables.push(shaftLight.material);
    const lamp = new THREE.PointLight(col(PINK), 6, 6, 1.6); lamp.position.set(0, 2.8, 0); g.add(lamp);
    const arrow = mesh(new THREE.ConeGeometry(0.12, 0.2, 3), basic({ color: col(PINK).multiplyScalar(2), toneMapped: false }), { cast: false }); arrow.position.set(0.4, 2.6, 0.92); g.add(arrow);
    lights.up = switchable(ctx, 'up', { lamps: [lamp], on: true, pulse: 0.12 });
    thing('up', 'up', hitBox(ctx, g, 2.2, 3.0, 2.2, 0, 1.5, 0), { label: '↑ the studio', at: [g.position.x, 3.2, g.position.z], flash: PINK });
    spots.up = { pos: [-3.8, 1.65, -3.6], look: [-W / 2 + 1.1, 1.6, -4.8] };
  }
  // down: the hatch in the floor, the guide shop's warm light coming up
  {
    const g = new THREE.Group(); g.position.set(-3.6, 0, -1.4); root.add(g);   // by the door, behind the first view
    const rim = mesh(new THREE.BoxGeometry(1.5, 0.06, 1.2), steel); g.add(rim);
    const holeMat = std({ color: 0x100a06, emissive: col(WARM), emissiveIntensity: 1.1 });
    const hole = mesh(new THREE.PlaneGeometry(1.3, 1.0), holeMat, { cast: false }); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.035; g.add(hole);
    const lid = mesh(new THREE.BoxGeometry(1.3, 0.05, 1.0), white); lid.position.set(0, 0.5, -0.55); lid.rotation.x = -1.35; g.add(lid);
    for (const x of [-0.3, 0.3]) { const rail = mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), steel); rail.position.set(x, 0.55, 0.3); rail.rotation.x = -0.25; g.add(rail); }
    const glow = new THREE.Mesh(keep(beamGeo(ctx, 2.0, 0.6, 0.8, 16)), beamMaterial(ctx, col(WARM), { strength: 0.16, fall: 1.8 })); g.add(glow); disposables.push(glow.material);
    lights.down = switchable(ctx, 'down', { mats: [holeMat], on: true, pulse: 0.1 });
    thing('down', 'down', hitBox(ctx, g, 2.0, 1.6, 1.8), { label: '↓ guides', at: [g.position.x, 1.3, g.position.z], flash: WARM });
    spots.down = { pos: [-2.6, 1.65, -3.6], look: [-3.6, 0, -1.4] };
  }

  function thing(tid, kind, m, o = {}) { things.push({ id: tid, kind, mesh: m, light: tid, ...o }); }

  // behind the helix from the start: a backlit panel on the back wall, teal above and a magenta glow low down (the bar's
  // sky behind its sun; judges u1: the room round the column was dead. A ceiling strip read as a blade, so none)
  {
    const tex = canvasTex(ctx, 128, 256, (g, w, h) => {
      g.fillStyle = gradient(g, 0, 0, 0, h, [[0, '#061418'], [0.45, '#0f3036'], [0.8, '#4a2450'], [1, '#160a18']]); g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(120,255,214,0.10)'; for (let x = 16; x < w; x += 32) g.fillRect(x, 0, 2, h); for (let y = 16; y < h; y += 32) g.fillRect(0, y, w, 2);
    });
    const wall = mesh(new THREE.PlaneGeometry(3.2, 3.4), basic({ map: tex, color: new THREE.Color(0.6, 0.6, 0.6), toneMapped: false }), { cast: false, receive: false });
    wall.position.set(-4.2, 1.85, -L + 0.04); root.add(wall); disposables.push(wall.material);
    { const bz = [put(new THREE.BoxGeometry(3.3, 0.06, 0.05), -4.2, 1.85 + 1.73, -L + 0.06), put(new THREE.BoxGeometry(3.3, 0.06, 0.05), -4.2, 1.85 - 1.73, -L + 0.06),
        put(new THREE.BoxGeometry(0.06, 3.5, 0.05), -4.2 - 1.63, 1.85, -L + 0.06), put(new THREE.BoxGeometry(0.06, 3.5, 0.05), -4.2 + 1.63, 1.85, -L + 0.06)];
      const bezel = mesh(merge(ctx, bz), basic({ color: col(LABC).multiplyScalar(0.45), toneMapped: false }), { cast: false, receive: false }); root.add(bezel); disposables.push(bezel.material); }
  }
  // where you stand: the first view is a designed still (orchestrator 12-07): the helix's glass column, floor to ceiling,
  // a little right of centre, its teal streak on the gloss floor leading in (the bar's sun over the sea, standing up). The
  // hologram, the bench and the screens are off to the right, for walking in to find.
  spots.start = { pos: [-4.9, 1.65, -1.4], look: [-3.1, 1.55, -8.17], yaw: [-80, 80], pitch: [-30, 45], fov: 72, portrait: { vfov: 47, eye: 1.7, pitch: 0 } };
  spots.middle = { pos: [0.2, 1.65, -6.0], look: [0, 2.2, -15], yaw: [-75, 75], pitch: [-25, 45] };
  for (const k of ['g1', 'list', 'lock', 'up', 'down']) Object.assign(spots[k], { yaw: [-40, 40], pitch: [-30, 30], ...spots[k] });
  const paths = {
    'start>l1': [[-1.0, 1.65, -4.0], [0.1, 1.65, -8.6]],
    'start>list': [[0.2, 1.65, -5.4], [2.6, 1.65, -8.0]],
    'start>g1': [[1.6, 1.65, -4.6]],
  };

  // a tap walks you to the thing's own spot first (SCENE-API: `spot`), then leans in
  for (const t of things) if (!t.spot && spots[t.id]) t.spot = t.id;

  // ---------------------------------------------------------------- the frame
  let warm = 0;
  function update(dt, t) {
    if (!reduced) for (const f of tickers) f(dt, t);
    for (const f of states) f(dt, t);
    for (const k in lights) lights[k].step(dt, t);
  }
  for (const f of tickers) f(0, 0);
  update(0, 0);
  // portrait phones: a tighter vertical view, the eye a touch higher and tipped up, so the floor is about a fifth of the frame (SCENE-API camera.portrait)
  return {
    root, background, fog, environment, camera: { portrait: { vfov: 66, eye: 1.7, pitch: 3 } }, spots, start: 'start', paths, things, lights, passages: {},
    update,
    status: () => { let on = 0; for (let n = 1; n <= LESSONS; n++) if (lights[`l${n}`].on) on++; return `helix 2.4 rpm · screens ${on}/${LESSONS}`; },
    dispose() {
      root.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) for (const x of [].concat(m)) { for (const k in x) if (x[k] && x[k].isTexture) x[k].dispose(); x.dispose(); } });
      for (const d of disposables) d.dispose && d.dispose();
    },
  };
}
