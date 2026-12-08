// rooftop.js: Rooftop HQ in 3D (brief 2026-12-07-ww-3d, scene c): a club, a sky lounge and a helipad on top of a tower,
// 180 m over an extreme neon city, with searchlights sweeping the sky. The things you tap keep the 2D room's ids and kinds
// (ww/portal/scenes/rooms.js), so ww/district.js lights them the same way:
//   l1    kind 'lesson'  the map table in the lounge (its city map lights up with a pass)
//   g1    kind 'files'   the steamer trunk by the bar (gold light inside, with a pass)
//   lock  kind 'buy'     the terminal by the stairs head: lit, with a padlock (lock-pad) and its keyhole (lock-key), while locked
//   up    kind 'up'      the dish on the helipad mast: up, to the night sky
//   down  kind 'down'    the open hatch in the deck: down, to the studio (pink light comes up through it)
// Units are metres. The deck is y = 0; the city's streets are 180 m below. The camera starts at the hatch, looking out
// over the club to the skyline. No three.js import: the engine passes it in (ctx.THREE).
import { canvasTex, gradient, merge, put, beamMaterial, beamGeo, switchable, planks, skyDome, stringLights, motes, boxM, hitBox, envGlow, waterMaterial, glitterPath } from '../rooms-kit.js';

export const meta = { id: 'rooftop', name: 'rooftop.hq' };

const FLOOR = [0xff2bd6, 0xffa040];
const NEON = [0xff2bd6, 0x2be8ff, 0x9d4bff, 0xffb02b, 0x3bff9e, 0xff4b6e];
const DROP = 30;   // how far below the deck the streets are (v13: the shared city's penthouse height)

export const models = ['rooftop-decks', 'rooftop-speaker', 'room-stand'];   // raea models (ww/3d/models/src), preloaded by the engine into ctx.models
// inventory: the named objects the build must contain (cloudflare/test_3d.mjs fails if one is missing: a line of
// code hidden behind a trailing comment once dropped the studio's curtains without a sound)
export const inventory = ['hoop', 'city-mid', 'pergola', 'bar', 'cabana', 'palm', 'bistro-table'];

export function build(ctx) {
  const { THREE, kit, tier = 1, reduced = false } = ctx, q = [0.45, 0.7, 1][tier] ?? 1, r = ctx.rand(23);
  const root = new THREE.Group(); root.name = 'rooftop';
  const lights = {}, things = [], spots = {}, tickers = [], states = [], disposables = [];
  const keep = x => (disposables.push(x), x);
  const std = o => keep(new THREE.MeshStandardMaterial(o));
  const basic = o => keep(new THREE.MeshBasicMaterial(o));
  const mesh = (geo, mat, { cast = true, receive = true } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m; };

  // ---------------------------------------------------------------- the air: sky, fog, moon
  // the sky: the city's glow climbs high (magenta to violet), then deep blue-violet overhead: a gradient that holds through the dots
  // v2 (the new bar, 12-08): BLUE HOUR, not night. The sky is the light source: a luminous teal band on the horizon, then
  // magenta, rising through violet to a deep but never black blue; the towers stand as darker shapes against it
  const fog = new THREE.FogExp2(0xb08ccc, 0.00045), background = new THREE.Color(0x14163e);
  // what metal reflects: the night sky above, the lit city all round the horizon, the moon, the club's pink and cyan
  const environment = envGlow(ctx, [[0, '#202860'], [0.42, '#3a3a78'], [0.5, '#9070b0'], [0.56, '#3a2a58'], [1, '#1a1426']],
    [[0.62, 0.2, 0.05, '#fff6e0'], [0.25, 0.5, 0.12, '#ff40c0'], [0.75, 0.48, 0.1, '#30e0ff'], [0.5, 0.5, 0.15, '#ffb060']]);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(7, 40), basic({ color: 0xfff6e4, fog: false, toneMapped: false }));
  moon.material.color.multiplyScalar(1.5);   // v14 (judges): 40% smaller and crisp, not a big flat grey disc
  // (v12: in the fixed view, top left, clear of the hoop; v13: a mid-line comment had swallowed the add)
  moon.position.set(-90, 140, -457); moon.lookAt(0, 0, 0); root.add(moon);   // (v13: inside the sky domes, so its chip is not hidden behind them)
  const halo = new THREE.Mesh(new THREE.CircleGeometry(18, 40), keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vU; void main(){ float d = length(vU-0.5)*2.0; gl_FragColor = vec4(vec3(0.55,0.5,0.7)*pow(max(0.0,1.0-d),5.0)*0.9,1.0); }' })));
  halo.position.copy(moon.position).multiplyScalar(1.001); halo.lookAt(0, 0, 0); root.add(halo);

  // light: the moon (the one shadow-casting light over the whole deck: the railing posts lay stripes across it), a
  // violet sky fill, and the city's glow from below
  // v2: the sky's cool light over everything (no shadows: the one shadow-casting light is the pergola's key, below)
  const sun = new THREE.DirectionalLight(0xb8c4ff, 0.5);
  sun.position.set(-12, 30, -20); sun.target.position.set(0, 0, 0);
  root.add(sun, sun.target);
  root.add(new THREE.HemisphereLight(0xb0a4d4, 0x806050, 1.15));   // v12: a softer, warmer fill: the slat shadows read as shade on warm boards, not mauve paint
  const M = kit.motion(ctx);
  // v13 (owner 12-08, texture on everything): surf() paints one layout twice, as colour and as height, from the same seed,
  // so the bump map matches what you see. paint(g, W, H, rnd, hgt): hgt is false for colour, true for height (greys).
  const surf = (W, H, seed, paint, repeat = [1, 1]) => {
    const one = hgt => { const t = canvasTex(ctx, W, H, (g, w, h) => paint(g, w, h, ctx.rand(seed), hgt), { repeat: true, srgb: !hgt }); t.repeat.set(...repeat); return keep(t); };
    return { map: one(false), bump: one(true) };
  };

  // ---------------------------------------------------------------- v2 key: a slatted pergola over the stairs head, its warm
  // lamp high above the slats, laying diagonal stripes across the pale deck in front of you (the reference's grille shadow)
  const KEY = [0.4, 9.0, 10.0];
  const key = new THREE.SpotLight(0xffc88a, 820, 34, 0.45, 0.65, 1.6); key.position.set(...KEY); key.target.position.set(0, 0, -3.5);   // (v12 fixed view: aimed past the near boards, so they sit in the soft edge and don't clip)
  if (kit.shadowCaster(ctx, key)) { Object.assign(key.shadow.camera, { near: 2, far: 40 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; }
  root.add(key, key.target);
  {
    const PX0 = -3.2, PX1 = 3.2, PZ0 = 3.9, PZ1 = 7.6, PY = 3.1, wood3 = (() => { const S2 = surf(128, 32, 31, (g, W, H, rnd, hgt) => {
      g.fillStyle = hgt ? '#909090' : '#7a5e48'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 40; i++) { g.fillStyle = hgt ? `rgba(0,0,0,${0.1 + rnd() * 0.2})` : `rgba(${rnd() < 0.6 ? '50,32,22' : '160,128,96'},${0.15 + rnd() * 0.25})`; g.fillRect(0, rnd() * H, W, 1); }
      if (!hgt) { g.fillStyle = 'rgba(210,180,140,0.35)'; g.fillRect(0, 0, W, 2); g.fillRect(0, H - 2, W, 2); } });
      return std({ color: 0x806450, roughness: 0.8, map: S2.map, bumpMap: S2.bump, bumpScale: 0.8 }); })(), parts = [];   // (v12: darker wood: from below, in the fixed view, the slats are a dark band across the top)
    for (const x of [PX0 + 0.2, PX1 - 0.2]) for (const z of [PZ0 + 0.2, PZ1 - 0.2]) parts.push(put(new THREE.BoxGeometry(0.16, PY, 0.16), x, PY / 2, z));
    for (const x of [PX0 + 0.2, PX1 - 0.2]) parts.push(put(new THREE.BoxGeometry(0.14, 0.24, PZ1 - PZ0 + 0.4), x, PY - 0.05, (PZ0 + PZ1) / 2));
    parts.push(put(new THREE.BoxGeometry(PX1 - PX0, 0.22, 0.14), 0, PY - 0.04, PZ0 + 0.1));   // (v12: the front beam, across the top of the fixed view)
    // the slats: diagonal (35 degrees), each clipped to the frame, 0.1 wide every 0.52 (wider gaps: the lit stripes carry the deck)
    const A = 0.62, dx = Math.cos(A), dz = -Math.sin(A), nx = Math.sin(A), nz = Math.cos(A);
    for (let c = -8; c <= 12; c += 0.52) {
      let t0 = -1e3, t1 = 1e3; const ox = nx * c, oz = nz * c;
      for (const [o, d, lo, hi] of [[ox, dx, PX0, PX1], [oz, dz, PZ0, PZ1]]) { const a = (lo - o) / d, b = (hi - o) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
      if (t1 - t0 < 0.3) continue;
      const tm = (t0 + t1) / 2; parts.push(put(new THREE.BoxGeometry(t1 - t0, 0.1, 0.1), ox + dx * tm, PY + 0.12, oz + dz * tm, { ry: A }));
    }
    const pg = mesh(merge(ctx, parts), wood3); pg.name = 'pergola'; root.add(pg);
    // the lamp sways a little on its wire (noise), so the stripes drift across the deck
    const nx1 = kit.noise(71), nz1 = kit.noise(72);
    tickers.push((dt, t) => { key.position.set(KEY[0] + (nx1(t * 0.35) - 0.5) * 0.9, KEY[1], KEY[2] + (nz1(t * 0.3) - 0.5) * 0.6); });
  }

  // ---------------------------------------------------------------- the city (v13: the shared city, kit.city; owner 12-08)
  // Its sky (a light source), the far skyline cards, the mid towers with switching windows, beacons, an aircraft and the
  // stars. The rooftop is the club itself, so the city's club tower is left out; our own searchlights sweep behind it.
  const C = kit.city(ctx, { facing: 0, height: DROP, time: 1, sea: false, club: false, arc: 85, mid: { count: 46, near: 230, far: 430 }, seed: 11 });   // (blue hour: the top of the sky goes deep; 30 m up, so the towers stand through the hoop)
  root.add(C.group); disposables.push(C);
  // our own sky inside the city's (mentor 12-08: the top dark, the band at the horizon luminous, the hoop separated from it);
  // the city's dome stays built but hidden, its stars, cards, towers and beacons all show
  C.sky.visible = false;
  root.add(skyDome(ctx, [[0, '#c4f6e6'], [0.04, '#f6bed8'], [0.09, '#da92d2'], [0.15, '#8a64c8'], [0.22, '#4a40a0'], [0.3, '#242668'], [0.42, '#14163e'], [1, '#0c0e2c']], { stars: 0.004, starsFrom: 0.18, radius: 680 }));
  // the streets, far below: a grid of lit avenues (behind the parapet; seen only past the edge)
  const streetTex = canvasTex(ctx, 256, 256, (g, w, h) => {
    g.fillStyle = '#07050c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { const p = i * 64 + 30; g.fillStyle = i % 3 ? '#7a4a20' : '#e09040'; g.fillRect(p, 0, i % 3 ? 2 : 4, h); g.fillRect(0, p, w, i % 3 ? 2 : 4); }
  }, { repeat: true });
  streetTex.repeat.set(30, 30);
  const ground = mesh(new THREE.PlaneGeometry(2400, 2400), std({ color: 0x606068, emissive: 0xffffff, emissiveMap: streetTex, emissiveIntensity: 1.0 }), { cast: false, receive: false });
  ground.rotation.x = -Math.PI / 2; ground.position.y = -DROP; root.add(ground);
  // the searchlights: from the streets, sweeping the sky
  const beams = [];
  const beamAt = (x, z, color, phase, bias, lean = 0.08, len = 600) => {
    // v14 (judges): they read as opaque grey bars through the hoop: a third as wide at the source, fading out by mid-sky
    const b = new THREE.Mesh(keep(beamGeo(ctx, len, 0.5, 8)), beamMaterial(ctx, color, { strength: 0.5, fall: 2.0 }));   // (v12 narrower: a wide one filled the ring)
    const piv = new THREE.Group(); piv.position.set(x, -DROP, z); piv.add(b); root.add(piv);
    beams.push({ piv, phase, bias, lean, speed: 0.17 + r() * 0.1 }); disposables.push(b.material);
  };
  // v12: behind the skyline, straight ahead: they sweep through the ring and up into the dark top of the sky
  // v14: each leans outward (bias), so the sweep stays off the hoop's centre
  beamAt(-60, -400, 0x8ab0ff, 0, 0.14); beamAt(70, -420, 0xb49cff, 2.1, -0.14); beamAt(-115, -460, 0xff6ad0, 4.0, 0.06); beamAt(120, -440, 0x8ab0ff, 1.2, -0.08); beamAt(-100, -520, 0xc0a8ff, 3.1, 0.2);
  tickers.push((dt, t) => { for (const b of beams) { b.piv.rotation.z = b.bias + Math.sin(t * b.speed + b.phase) * b.lean; b.piv.rotation.x = -0.25 + Math.cos(t * b.speed * 0.7 + b.phase) * 0.18; } });

  // ---------------------------------------------------------------- our roof: the deck and its edge
  // v12: warm teak
  const deckS = surf(512, 512, 7, (g, W, H, rnd, hgt) => {
    const cols = 12, cw = W / cols;
    g.fillStyle = hgt ? '#1e1e1e' : '#2a1c14'; g.fillRect(0, 0, W, H);   // the gaps between boards
    for (let i = 0; i < cols; i++) { let y = -rnd() * H;
      while (y < H) { const len = H * (0.3 + rnd() * 0.5), k = 0.78 + rnd() * 0.36, x = i * cw + 1.5, w = cw - 3;
        g.fillStyle = hgt ? `rgb(${170 + rnd() * 20 | 0},${170},${170})` : `rgb(${232 * k | 0},${194 * k | 0},${148 * k | 0})`; g.fillRect(x, y + 1.5, w, len - 3);
        for (let q = 0; q < 9; q++) { const gx = x + rnd() * w, a = 0.08 + rnd() * 0.16; g.fillStyle = hgt ? `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${a * 0.6})` : `rgba(${rnd() < 0.6 ? '60,36,20' : '255,236,200'},${a})`; g.fillRect(gx, y + 2, 1 + rnd() * 1.5, len - 4); }
        if (!hgt) { g.fillStyle = 'rgba(255,240,215,0.22)'; g.fillRect(x, y + 1.5, 1.5, len - 3); g.fillStyle = 'rgba(40,24,14,0.25)'; g.fillRect(x + w - 1.5, y + 1.5, 1.5, len - 3); }   // worn light edge, a shaded one
        g.fillStyle = hgt ? '#6a6a6a' : 'rgba(30,20,14,0.7)'; for (const ny of [y + 6, y + len - 8]) { g.fillRect(x + w * 0.25, ny, 2, 2); g.fillRect(x + w * 0.7, ny, 2, 2); }   // screws at the joints
        y += len; } }
  }, [18, 9]);
  const deckG = new THREE.PlaneGeometry(30, 28, 1, 28);
  // v14 (judges): the near boards washed out pink and beige: darker toward you (world z = -0.5 - local y), warmer wood
  { const pa = deckG.attributes.position, col = []; for (let i = 0; i < pa.count; i++) { const zw = -0.5 - pa.getY(i), f = 1 - 0.5 * Math.min(1, Math.max(0, zw) / 4); col.push(f, f, f); } deckG.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
  const deck = mesh(deckG, std({ map: deckS.map, bumpMap: deckS.bump, bumpScale: 1.2, roughnessMap: deckS.bump, roughness: 0.9, metalness: 0.0, color: 0xc8a684, vertexColors: true }), { cast: false });   // v13: boards toward the hoop, grain, joints, worn edges, raked by the lamp   // v2: pale teak, so the slat shadows read; v12 warmer
  deck.rotation.x = -Math.PI / 2; deck.position.set(0, 0, -0.5); root.add(deck);
  const conS = surf(256, 128, 21, (g, W, H, rnd, hgt) => {
    g.fillStyle = hgt ? '#9a9a9a' : '#8a8494'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 700; i++) { const v = rnd(); g.fillStyle = hgt ? `rgba(${v < 0.5 ? '0,0,0' : '255,255,255'},${0.05 + rnd() * 0.1})` : `rgba(${v < 0.5 ? '50,44,60' : '200,196,210'},${0.06 + rnd() * 0.12})`; g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 6, 2 + rnd() * 6); }
    g.fillStyle = hgt ? '#303030' : 'rgba(30,26,40,0.55)'; g.fillRect(0, 0, 3, H);   // the panel joint, one a metre
    for (let i = 0; i < 6; i++) { g.fillStyle = hgt ? '#505050' : 'rgba(40,36,50,0.4)'; g.beginPath && g.beginPath(); g.fillRect(rnd() * W, rnd() * H, 3, 3); }   // tie holes
    if (!hgt) { g.fillStyle = 'rgba(230,226,236,0.3)'; g.fillRect(0, 0, W, 4); }   // the worn top edge
  });
  const concrete = std({ color: 0x8a8494, roughness: 0.9, map: conS.map, bumpMap: conS.bump, bumpScale: 1.0 }), steel = std({ color: 0x9a9aac, roughness: 0.3, metalness: 0.8 });
  // the edge: a low concrete wall, glass, and a steel rail on posts (front and both sides), with a neon line along the wall's foot
  {
    const wall = [], posts = [], rails = [], glass = [];
    const run = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      wall.push(put(boxM(ctx, len + 0.4, 0.5, 0.4, 1), cx, 0.25, cz, { ry }));   // (metre UVs: a panel joint every metre)
      rails.push(put(new THREE.BoxGeometry(len, 0.07, 0.12), cx, 1.15, cz, { ry }));
      glass.push(put(new THREE.PlaneGeometry(len, 0.6), cx, 0.82, cz, { ry }));
      const n = Math.round(len / 1.4);
      for (let i = 0; i <= n; i++) { const t = i / n; posts.push(put(new THREE.BoxGeometry(0.06, 0.68, 0.06), x0 + (x1 - x0) * t, 0.84, z0 + (z1 - z0) * t)); }
    };
    run(-8, -13, 8, -13);   // (v12 fixed view: only the front rail is ever seen)
    root.add(mesh(merge(ctx, wall), concrete), mesh(merge(ctx, posts), steel), mesh(merge(ctx, rails), steel));
    root.add(mesh(merge(ctx, glass), std({ color: 0x8fb6d8, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false }), { cast: false, receive: false }));
    const foot = mesh(new THREE.BoxGeometry(16, 0.04, 0.04), basic({ color: 0xff2bd6, toneMapped: false }), { cast: false, receive: false });
    foot.position.set(0, 0.52, -12.8); root.add(foot);
  }
  // ---------------------------------------------------------------- the club: a dance floor, the DJ booth, the lasers
  const floorIM = (() => {
    const n = 7, s = 0.9, tile = keep(new THREE.BoxGeometry(s - 0.14, 0.06, s - 0.14));   // wide dark grout: tiles, not a mat
    // lit tiles: unlit, each its own colour (instance colour), so no shader patch: the same in every renderer
    const tileTex = keep(canvasTex(ctx, 64, 64, (g, w, h) => { g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#f4f4f4' : '#dcdcdc'; g.fillRect(4 + i * 14, 4 + j * 14, 12, 12); }
      g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); }));   // v13: frosted cells, a darker rim
    const mat = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, map: tileTex }));
    const im = new THREE.InstancedMesh(tile, mat, n * n); im.receiveShadow = true;
    const m = new THREE.Matrix4(), c = new THREE.Color();
    const paint = t => {   // the pattern at time t: a wave across the floor, stepping colour on the beat
      const beat = Math.floor(t * 124 / 60 / 4);   // v2: the colours step every bar, not every beat (gate f: the whole floor flipping each second was 17% of the dots)
      for (let i = 0; i < n * n; i++) {
        const x = i % n, y = Math.floor(i / n), w = Math.sin(x * 0.9 + y * 0.6 - t * 0.9) + Math.sin(beat * 1.7 + x * y);
        c.set(FLOOR[(beat + x + y) % 2]).multiplyScalar(w > 0.6 ? 0.42 : w > -0.2 ? 0.1 : 0.03);   // two hues in a checker (four read as confetti); v12 magenta and amber: the cyan read as painted teal stripes
        im.setColorAt(i, c);
      }
      im.instanceColor.needsUpdate = true;
    };
    for (let i = 0; i < n * n; i++) { m.makeTranslation(-((n - 1) * s) / 2 + (i % n) * s, 0.03, -6.4 + Math.floor(i / n) * s - ((n - 1) * s) / 2); im.setMatrixAt(i, m); }
    paint(0.4);   // still (reduced motion, the stills): one lit frame of it, never black
    root.add(im);
    tickers.push((dt, t) => paint(t));
    return im;
  })();
  // the DJ booth, against the front rail, under a ring of light
  {
    const booth = new THREE.Group(); booth.position.set(0, 0, -11.6); root.add(booth);
    const desk = mesh(boxM(ctx, 3.2, 1.05, 1.0, 1), std({ color: 0x605a73, roughness: 0.4, metalness: 0.6 })); desk.position.y = 0.53; booth.add(desk);
    const eqTex = canvasTex(ctx, 256, 64, (g, w, h) => { g.fillStyle = '#2a2838'; g.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) { const bh = 14 + r() * 16; g.fillStyle = gradient(g, 0, h, 0, h - bh, [[0, '#2be8ff'], [1, '#ff2bd6']]); g.fillRect(i * 8 + 1, h - bh, 6, bh); } });
    const eq = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.75), basic({ map: keep(eqTex), toneMapped: false })); eq.position.set(0, 0.55, 0.51); booth.add(eq);
    tickers.push((dt, t) => { eqTex.offset.x = Math.floor(t * 8) * 0.137; });
    eqTex.wrapS = THREE.RepeatWrapping;
    // the DJ's set: two players and a mixer, a raea model (ww/3d/models/src/rooftop-decks.ts)
    const dm = kit.model(ctx, ctx.models['rooftop-decks'], { gear: std({ color: 0x3c3c46, roughness: 0.55, metalness: 0.3 }), metal: std({ color: 0xb8bcc8, roughness: 0.25, metalness: 0.9 }),
      lit: std({ color: 0x383838, emissive: 0x2be8ff, emissiveIntensity: 1.2 }) });
    disposables.push(...dm.geos); dm.group.position.set(0, 1.05, 0); booth.add(dm.group);
    // v12 (mentor 12-08): an open hoop, a thin bright tube with nothing in it, so the skyline is seen through it and the
    // ring frames it (the LED sun, its bars and its glow are gone). 38% of the frame's height; its foot dips behind the desk.
    const RY = 4.6, RR = 3.3;
    const ringMat = basic({ color: new THREE.Color(0xff2bd6).multiplyScalar(1.4), toneMapped: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RR, 0.1, 10, 96), ringMat); ring.position.set(0, RY, -0.4); ring.name = 'hoop'; booth.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(RR - 0.2, 0.03, 6, 96), basic({ color: new THREE.Color(0x2be8ff).multiplyScalar(1.2), toneMapped: false })); ring2.position.set(0, RY, -0.38); booth.add(ring2);
    // the ring breathes on the bass (its own noise, never in step with the floor)
    { const nb = kit.noise(83), base = ringMat.color.clone(); tickers.push((dt, t) => ringMat.color.copy(base).multiplyScalar(0.8 + 0.35 * nb(t * 1.3))); }
    for (const dx of [-RR, RR]) { const leg = mesh(new THREE.BoxGeometry(0.12, RY, 0.12), steel); leg.position.set(dx, RY / 2, -0.4); booth.add(leg); }
    // speakers either side: a raea model (ww/3d/models/src/rooftop-speaker.ts), cabinet, drivers in their recesses, steel trim
    const spMats = { cabinet: std({ color: 0x605c70, roughness: 0.8 }), driver: std({ color: 0x4a4858, roughness: 0.6 }), trim: steel };
    [-5.6, 5.6].forEach(dx => {   // outside the ring
      const sm = kit.model(ctx, ctx.models['rooftop-speaker'].clone(), spMats); /* (always a clone: model() replaces the geometry it is given) */ disposables.push(...sm.geos); sm.group.position.set(dx, 0, 0.2); booth.add(sm.group); });
    // the club's backlight: high behind the booth, shining out across the floor toward you, so the booth, the speakers and
    // the ring's legs throw long shadows over the dance floor (the second shadow-casting light; the moon is the first)
    const djLamp = new THREE.SpotLight(0xff5ad8, 40, 22, 0.38, 0.7, 1.4); djLamp.position.set(0, 6.2, -13.6); djLamp.target.position.set(0, 0, -6.4);   // on the dance floor, not across the deck at you
    kit.shadowCaster(ctx, djLamp); root.add(djLamp, djLamp.target);
    tickers.push((dt, t) => { djLamp.color.setHSL((0.86 + 0.08 * Math.sin(t * 0.8)) % 1, 1, 0.62); djLamp.intensity = 34 + 16 * Math.max(0, Math.sin(t * 124 / 60 * Math.PI * 2)); });
  }
  // the lasers: thin green and pink beams fanning up and out from the speaker stacks (v12: outside the ring, so the hoop
  // stays open; each fan sweeps on its own clock)
  {
    const L = [];
    for (const side of [-1, 1]) {
      const lz = new THREE.Group(); lz.position.set(side * 5.6, 2.7, -11.4); root.add(lz);
      for (let i = 0; i < 3; i++) {
        const b = new THREE.Mesh(keep(beamGeo(ctx, 260, 0.02, 0.6, 6)), beamMaterial(ctx, (i + (side > 0)) % 2 ? 0x3bff9e : 0xff2bd6, { strength: 0.4, fall: 0.5 }));
        disposables.push(b.material); const p = new THREE.Group(); p.add(b); lz.add(p); L.push([p, side, i]);
      }
    }
    tickers.push((dt, t) => L.forEach(([p, side, i]) => { const w = t * (side > 0 ? 0.53 : 0.71) + i * 0.9; p.rotation.set(-0.7 + 0.15 * Math.sin(w * 1.3), 0, -side * (0.35 + i * 0.3 + 0.18 * Math.sin(w))); }));
  }
  // haze over the club: dust and confetti in the light
  const dust = motes(ctx, Math.round(220 * q), [-6, 0.2, -13, 6, 5, -3], { color: 0xffe0c8, size: 0.03, drift: [0.05, 0.1, 0.02], seed: 12 });
  root.add(dust.points); tickers.push((dt, t) => dust.update(t));

  // (v12 fixed view, owner 12-08: the sky lounge, the infinity pool and the helipad were out of frame and are gone)

  // a bistro table on the deck, right of the middle (v12 fixed view): two coupes and a candle
  {
    const g = new THREE.Group(); g.position.set(0.25, 0, -1.3); root.add(g); g.name = 'bistro-table';
    const prof = [[0, 0], [0.26, 0], [0.26, 0.03], [0.05, 0.06], [0.035, 0.7], [0.05, 0.74], [0.36, 0.74], [0.36, 0.78], [0, 0.78]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(mesh(new THREE.LatheGeometry(prof, 32), std({ color: 0x4a4854, roughness: 0.25, metalness: 0.9 })));
    const top = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 32), std({ color: 0x9a8c80, roughness: 0.6, metalness: 0 }));   /* v2: mid stone: white blew out under the key (v12 a step lighter: it read as a dark blob) */ top.position.y = 0.785; g.add(top);
    const coupe = [[0, 0], [0.04, 0], [0.04, 0.008], [0.006, 0.02], [0.006, 0.11], [0.05, 0.13], [0.065, 0.16], [0.06, 0.162], [0.045, 0.135], [0, 0.13]].map(([x, y]) => new THREE.Vector2(x, y));
    const glassM = kit.glass(ctx, 0xffe8f4);
    for (const [x, z] of [[0.12, 0.08], [-0.1, -0.12]]) { const c = mesh(new THREE.LatheGeometry(coupe, 20), glassM, { cast: false }); c.position.set(x, 0.795, z); g.add(c); const drink = mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.02, 16), std({ color: 0x400818, emissive: 0xff3b8a, emissiveIntensity: 0.6, roughness: 0.1 }), { cast: false }); drink.position.set(x, 0.795 + 0.145, z); g.add(drink); }
    const holder = mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.06, 16), kit.glass(ctx, 0xffd8a0), { cast: false }); holder.position.set(-0.08, 0.825, 0.12); g.add(holder);
    const flameMat = std({ color: 0x605040, emissive: 0xffb050, emissiveIntensity: 4 });
    const flame = mesh(new THREE.ConeGeometry(0.012, 0.04, 8), flameMat, { cast: false }); flame.position.set(-0.08, 0.875, 0.12); g.add(flame);
    tickers.push((dt, t) => { flame.scale.y = 0.85 + 0.25 * Math.abs(Math.sin(t * 11) * Math.sin(t * 5.3)); });
  }

  // ---------------------------------------------------------------- v2: the bar (left of the walk), the cabana (right), the palm (near)
  {
    // v12 (mentor 12-08): the bar turned to face you across the deck, so its front edge reads: a pale counter with a lip,
    // a warm strip under the lip washing down a fluted front, a dark plinth, and a warm pool on the boards at its foot (its
    // own lamp). Bottles stand on the counter against a lit riser, each glass glowing in its colour with a bright cap.
    const g = new THREE.Group(); g.position.set(-1.1, 0, -1.6); root.add(g); g.name = 'bar';
    const BL = 1.6;   // (v13: whole inside the frame)
    const fluteTex = canvasTex(ctx, 64, 128, (c, w, h) => { c.fillStyle = gradient(c, 0, 0, 0, h, [[0, '#b8b8b8'], [0.3, '#7a7a7a'], [1, '#262626']]); c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 8) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(x, 0, 2, h); } }, { repeat: true });
    const fluteBump = keep(canvasTex(ctx, 64, 16, (c, w, h) => { for (let x = 0; x < w; x++) { const v = 128 + 110 * Math.cos((x % 8) / 8 * Math.PI * 2); c.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`; c.fillRect(x, 0, 1, h); } }, { repeat: true, srgb: false }));
    const front = mesh(boxM(ctx, BL, 0.92, 0.6, 1), std({ color: 0x6a5044, roughness: 0.6, map: fluteTex, bumpMap: fluteBump, bumpScale: 1.5, emissive: 0xff8a3a, emissiveMap: fluteTex, emissiveIntensity: 0.14 })); front.position.y = 0.56; g.add(front);
    const plinth = mesh(new THREE.BoxGeometry(BL - 0.06, 0.1, 0.5), std({ color: 0x3c3434, roughness: 0.8 })); plinth.position.set(0, 0.05, -0.04); g.add(plinth);
    const stoneS = surf(256, 128, 41, (c, W, H, rnd, hgt) => { c.fillStyle = hgt ? '#a0a0a0' : '#ece2d2'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 7; i++) { c.strokeStyle = hgt ? 'rgba(0,0,0,0.35)' : `rgba(${120 + rnd() * 40 | 0},${110 + rnd() * 30 | 0},${100},${0.35 + rnd() * 0.3})`; c.lineWidth = 0.6 + rnd() * 1.6;
        if (c.beginPath) { c.beginPath(); let x = rnd() * W, y = 0; c.moveTo(x, y); while (y < H) { x += (rnd() - 0.5) * 30; y += 8 + rnd() * 14; c.lineTo(x, y); } c.stroke(); } } });
    const top = mesh(new THREE.BoxGeometry(BL + 0.08, 0.06, 0.82), std({ color: 0xece2d2, roughness: 0.25, roughnessMap: stoneS.bump, map: stoneS.map, bumpMap: stoneS.bump, bumpScale: 0.4, metalness: 0.05 })); top.position.set(0, 1.05, 0.06); g.add(top);
    const warm = c => basic({ color: new THREE.Color(0xffa850).multiplyScalar(c), toneMapped: false });
    const strip = mesh(new THREE.BoxGeometry(BL, 0.025, 0.025), warm(1.4), { cast: false }); strip.position.set(0, 1.0, 0.33); g.add(strip);
    const toe = mesh(new THREE.BoxGeometry(BL - 0.06, 0.02, 0.02), warm(1.2), { cast: false }); toe.position.set(0, 0.1, 0.22); g.add(toe);
    // the pool of warm light on the boards in front (a soft additive wash) and the lamp that makes it real on the stools
    const poolTex = canvasTex(ctx, 16, 64, (c, w, h) => { c.fillStyle = gradient(c, 0, 0, 0, h, [[0, 'rgba(255,150,70,0.35)'], [0.5, 'rgba(255,130,60,0.1)'], [1, 'rgba(255,120,60,0)']]); c.fillRect(0, 0, w, h); }, { mip: false });
    const wash = mesh(new THREE.PlaneGeometry(BL + 0.4, 1.3), new THREE.MeshBasicMaterial({ map: keep(poolTex), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), { cast: false, receive: false });
    keep(wash.material); wash.rotation.x = -Math.PI / 2; wash.position.set(0, 0.006, 0.95); g.add(wash);
    const barLamp = new THREE.PointLight(0xff9a50, 1.4, 3.0, 1.8); barLamp.position.set(0.3, 0.22, 0.5); g.add(barLamp);
    const riser = mesh(new THREE.BoxGeometry(BL - 0.1, 0.34, 0.04), basic({ color: new THREE.Color(0xffb878).multiplyScalar(0.1) }), { cast: false }); riser.position.set(0, 1.25, -0.3); g.add(riser);
    const bprof = [[0, 0], [0.042, 0], [0.042, 0.19], [0.03, 0.23], [0.014, 0.25], [0.014, 0.32], [0, 0.32]].map(([x, y]) => new THREE.Vector2(x, y));
    const glassC = [0xff9a30, 0x4ad070, 0xbfe8ff, 0xff5a8a, 0xffd060, 0x5a9aff, 0x9ae8c0];
    const bot = [], caps = [], bc = new THREE.Color();
    glassC.forEach((col, i) => { const x = -0.63 + i * 0.21, sc = 0.85 + r() * 0.3; bc.set(col).multiplyScalar(0.6);
      const bg = new THREE.LatheGeometry(bprof, 10); bg.scale(1, sc, 1); bot.push(put(bg, x, 1.08, -0.16, { tint: [bc.r, bc.g, bc.b] }));
      caps.push(put(new THREE.CylinderGeometry(0.017, 0.017, 0.02, 8), x, 1.08 + 0.32 * sc + 0.01, -0.16)); });
    g.add(mesh(merge(ctx, bot), basic({ vertexColors: true }), { cast: false }));   // backlit glass: each bottle glows in its own colour
    g.add(mesh(merge(ctx, caps), warm(2.2), { cast: false }));   // the bright rim on each neck
    // two stools in front, warm leather seats on dark chrome (bright steel blew out to white lines), a footrest ring
    const chrome = std({ color: 0x5a5a66, roughness: 0.4, metalness: 0.6 });
    for (const sx of [-0.35, 0.45]) { const st = mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.08, 18), std({ color: 0xc8804a, roughness: 0.5 })); st.position.set(sx, 0.78, 0.72); g.add(st);
      const leg = mesh(new THREE.CylinderGeometry(0.03, 0.13, 0.74, 10), chrome); leg.position.set(sx, 0.37, 0.72); g.add(leg);
      const foot = mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 20), chrome); foot.rotation.x = Math.PI / 2; foot.position.set(sx, 0.3, 0.72); g.add(foot); }
  }
  {
    const g = new THREE.Group(); g.position.set(2.7, 0, 0.0); root.add(g); g.name = 'cabana';   // (v12: its left post and curtain at the frame's right edge)
    const white = std({ color: 0xb8a68e, roughness: 0.6 }), parts = [];   // (v12: warm sand, not white: under the key the white clipped)
    for (const x of [-1.05, 1.05]) for (const z of [-1.15, 1.15]) parts.push(put(new THREE.BoxGeometry(0.1, 2.5, 0.1), x, 1.25, z));
    parts.push(put(new THREE.BoxGeometry(2.4, 0.14, 2.6), 0, 2.55, 0));
    g.add(mesh(merge(ctx, parts), white));
    const bed = mesh(new THREE.BoxGeometry(1.9, 0.36, 2.1), std({ color: 0xcfc4b4, roughness: 0.9 })); bed.position.y = 0.18; g.add(bed);
    const mat2 = mesh(new THREE.BoxGeometry(1.8, 0.16, 2.0), std({ color: 0xf8f2ea, roughness: 1 })); mat2.position.y = 0.44; g.add(mat2);
    [0xd86aa0, 0x50c0d0, 0xe8c070].forEach((c, i) => { const p = mesh(new THREE.BoxGeometry(0.5, 0.36, 0.14), std({ color: c, roughness: 1 })); p.position.set(-0.6 + i * 0.6, 0.66, -0.85); p.rotation.x = -0.2; g.add(p); });
    // its curtains, tied back at the front posts and breathing in the wind (kit.sway)
    for (const [x, sd] of [[-1.05, 1], [1.05, -1]]) { const m = kit.sway(ctx, std({ color: 0xc8b49a, roughness: 0.9, side: THREE.DoubleSide }), { amp: 0.12, speed: 0.7 + (sd > 0 ? 0 : 0.23), wave: 2.0, hang: 'top', dir: [0, 0, 1], across: 0, seed: 11 + sd });
      const c = mesh(new THREE.PlaneGeometry(0.7, 2.35, 6, 12), m, { cast: false }); c.position.set(x + sd * 0.32, 1.25, 1.15); g.add(c); }
  }
  {
    const g = new THREE.Group(); g.position.set(1.12, 0, 4.1); g.scale.set(-0.38, 0.38, 0.38); root.add(g); g.name = 'palm';   // v12: just off the right edge, near, its fronds mirrored to hang into the top right corner
    const pot = mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.75, 20), std({ color: 0x9a8e80, roughness: 0.7 })); pot.position.y = 0.375; g.add(pot);
    const tr = []; for (let k = 0; k < 6; k++) tr.push(put(new THREE.CylinderGeometry(0.075 - k * 0.004, 0.085 - k * 0.004, 0.42, 8), -k * 0.05, 0.9 + k * 0.4, 0, { rz: 0.1 }));
    g.add(mesh(merge(ctx, tr), std({ color: 0x6a5240, roughness: 0.9 })));
    const fr = [];
    for (let k = 0; k < 9; k++) { const a = -1.9 + k / 8 * 3.8, len = 1.5 + r() * 0.4, droop = 0.8 + r() * 0.4;   /* fronds fan right, back and forward only */
      const at = u => [-0.3 + Math.cos(a) * len * u, 3.25 + 0.4 * u - droop * u * u, Math.sin(a) * len * u];
      for (let s2 = 0; s2 < 9; s2++) { const u = (s2 + 0.5) / 9, [x, y, z] = at(u), lf = 0.55 * (1 - u * 0.55), slope = -Math.atan(0.4 - 2 * droop * u) ;
        fr.push(put(new THREE.BoxGeometry(len / 9 + 0.02, 0.02, 0.022), x, y, z, { ry: -a, rz: slope }));
        for (const sd of [-1, 1]) { const b = a + sd * 1.15; fr.push(put(new THREE.BoxGeometry(lf, 0.015, 0.05), x + Math.cos(b) * lf * 0.45, y - lf * 0.28, z + Math.sin(b) * lf * 0.45, { ry: -b, rz: -0.55 })); } } }
    g.add(mesh(merge(ctx, fr), kit.sway(ctx, std({ color: 0x3e7a4c, roughness: 0.7 }), { amp: 0.06, speed: 0.9, wave: 1.4, hang: 'none', dir: [1, 0.3, 0.6], across: 1, seed: 31 })));
  }

  // ---------------------------------------------------------------- the things you tap
  // a thing: its tap box (bigger than the prop), its light, and the colour its light carries to the next page
  const thing = (tid, kind, mesh, o = {}) => { things.push({ id: tid, kind, mesh, light: tid, ...o }); };

  // l1: the map table in the lounge: a low table whose glass top is a lit map of the city
  {
    const g = new THREE.Group(); g.position.set(-1.0, 0, 0.3); g.scale.setScalar(0.55); root.add(g);   // (v12: a low side table left of the walk, in front of the bar)
    const wood2 = std({ color: 0x6a4a34, roughness: 0.5 });
    for (const [x, z] of [[-0.75, -0.42], [0.75, -0.42], [-0.75, 0.42], [0.75, 0.42]]) { const l = mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), wood2); l.position.set(x, 0.35, z); g.add(l); }
    const frame = mesh(new THREE.BoxGeometry(1.8, 0.08, 1.1), wood2); frame.position.y = 0.72; g.add(frame);
    const mapTex = canvasTex(ctx, 512, 320, (c, w, h) => {
      c.fillStyle = '#071526'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#1d6a8a'; c.lineWidth = 1; for (let i = 0; i < 40; i++) { c.beginPath(); const y = r() * h; c.moveTo(0, y); c.lineTo(w, y + (r() - 0.5) * 60); c.stroke(); const x = r() * w; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (r() - 0.5) * 60, h); c.stroke(); }
      c.strokeStyle = '#2be8ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(20, h * 0.7); c.bezierCurveTo(w * 0.3, h * 0.2, w * 0.6, h * 0.9, w - 20, h * 0.3); c.stroke();
      c.fillStyle = '#103a5a'; c.beginPath(); c.ellipse(w * 0.72, h * 0.72, 70, 40, 0.3, 0, 6.3); c.fill();
      for (const [x, y] of [[0.2, 0.35], [0.45, 0.55], [0.62, 0.28], [0.82, 0.6]]) { c.fillStyle = '#ffb02b'; c.beginPath(); c.arc(x * w, y * h, 9, 0, 6.3); c.fill(); c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(x * w, y * h, 4, 0, 6.3); c.fill(); }
    });
    const glassMat = std({ color: 0x4c6076, map: keep(mapTex), emissive: 0xffffff, emissiveMap: mapTex, emissiveIntensity: 1.6, roughness: 0.1, metalness: 0.2 });
    const top = mesh(new THREE.BoxGeometry(1.66, 0.03, 0.96), glassMat); top.position.y = 0.77; g.add(top);
    // a brass compass and a glass on it, things on a map
    const comp = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 20), std({ color: 0xd8a84a, metalness: 0.9, roughness: 0.3 })); comp.position.set(-0.5, 0.8, 0.2); g.add(comp);
    const tumbler = mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 14), std({ color: 0xffd8a0, transparent: true, opacity: 0.5, roughness: 0.05 })); tumbler.position.set(0.55, 0.84, -0.25); g.add(tumbler);
    lights.l1 = switchable(ctx, 'l1', { mats: [glassMat], pulse: 0.08 });
    thing('l1', 'lesson', hitBox(ctx, g, 2.0, 1.1, 1.2), { label: 'the lesson ›', at: [-1.0, 0.45, 0.3], flash: [90, 216, 255] });
    spots.l1 = { pos: [-0.6, 1.5, 2.6], look: [-1.0, 0.4, 0.3] };
  }
  // g1: the steamer trunk by the bar: gold light from under its lid
  {
    const g = new THREE.Group(); g.position.set(0.72, 0, 1.6); g.rotation.y = -0.3; g.scale.setScalar(0.6); root.add(g);   // (v13: the near thing, lower right, whole in frame)
    // v14 (judges): the v13 trunk read as a red-brown lump on the warm deck: a deep teal steamer trunk with two oak
    // slats, a flat lid with a pale edge that catches the key, and big brass corners
    const lS = surf(128, 64, 51, (c, W, H, rnd, hgt) => { c.fillStyle = hgt ? '#a0a0a0' : '#2a5866'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 50; i++) { c.fillStyle = hgt ? `rgba(0,0,0,${0.1 + rnd() * 0.2})` : `rgba(${rnd() < 0.6 ? '14,40,48' : '90,140,150'},${0.15 + rnd() * 0.2})`; c.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 12, 1); } });
    const leather = std({ color: 0x5c6264, roughness: 0.7, map: lS.map, bumpMap: lS.bump, bumpScale: 0.8 });   // (dark: whole in the key, a brighter one washed into the deck)
    const brass = std({ color: 0xf0c468, metalness: 0.5, roughness: 0.35, emissive: 0x3a2606 });
    const strapM = std({ color: 0x9a6a40, roughness: 0.75 }), edgeM = std({ color: 0xf4e2bc, roughness: 0.5, emissive: 0x3a2c18 });
    const box = mesh(new THREE.BoxGeometry(1.2, 0.6, 0.7), leather); box.position.y = 0.32; g.add(box);
    for (const y of [0.2, 0.46]) { const slat = mesh(new THREE.BoxGeometry(1.22, 0.07, 0.72), strapM); slat.position.set(0, y, 0); g.add(slat); }
    for (const x of [-0.55, 0.55]) for (const y of [0.07, 0.57]) for (const z of [-0.31, 0.31]) { const cn = mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), brass); cn.position.set(x, y, z); g.add(cn); }
    const lidP = new THREE.Group(); lidP.position.set(0, 0.62, -0.35); g.add(lidP);
    const lid = mesh(new THREE.BoxGeometry(1.2, 0.16, 0.7), leather); lid.position.set(0, 0.08, 0.35); lidP.add(lid);
    const edge = mesh(new THREE.BoxGeometry(1.24, 0.035, 0.035), edgeM, { cast: false }); edge.position.set(0, 0.0, 0.71); lidP.add(edge);
    for (const x of [-0.55, 0.55]) { const lc = mesh(new THREE.BoxGeometry(0.15, 0.17, 0.15), brass); lc.position.set(x, 0.08, 0.63); lidP.add(lc); }
    lidP.rotation.x = -0.32;
    const insideMat = std({ color: 0x604830, emissive: 0xffc860, emissiveIntensity: 2.5 });
    const inside = mesh(new THREE.PlaneGeometry(1.1, 0.6), insideMat, { cast: false }); inside.rotation.x = -Math.PI / 2; inside.position.set(0, 0.61, 0); g.add(inside);
    const lockp = mesh(new THREE.BoxGeometry(0.14, 0.16, 0.03), brass); lockp.position.set(0, 0.55, 0.36); g.add(lockp);
    const shaft = new THREE.Mesh(keep(beamGeo(ctx, 2.2, 0.55, 0.9, 16)), beamMaterial(ctx, 0xffc860, { strength: 0.5, fall: 1.2 })); shaft.position.set(0, 0.6, 0); g.add(shaft); disposables.push(shaft.material);
    const lamp = new THREE.PointLight(0xffc060, 6, 4, 1.8); lamp.position.set(0, 1.0, 0.1); g.add(lamp);
    lights.g1 = switchable(ctx, 'g1', { mats: [insideMat], lamps: [lamp], objs: [shaft], pulse: 0.1 });
    states.push(() => { lidP.rotation.x = -0.36 * lights.g1.k; });   // v14: shut while off, so it reads as one trunk
    // v14: the slat shadows striped it into an unreadable lump: it takes the key whole
    g.traverse(o => { if (o.isMesh) o.receiveShadow = false; });
    thing('g1', 'files', hitBox(ctx, g, 1.3, 1.0, 0.9), { label: 'downloads ›', at: [0.72, 0.6, 1.6], flash: [255, 200, 96] });
    spots.g1 = { pos: [0.4, 1.5, 4.6], look: [0.72, 0.4, 1.6] };
  }
  // lock: the terminal by the hatch: lit gold with a padlock on its screen while the room is locked
  {
    const g = new THREE.Group(); g.position.set(0.95, 0, 0.1); g.rotation.y = -0.18; g.scale.setScalar(0.85); root.add(g);   // (v12: right of the walk, facing you)
    const body = std({ color: 0x3c3a44, roughness: 0.9, metalness: 0 });   // (v13 darker: under the key the bezel read as a pale panel)
    // the stand: a raea model (ww/3d/models/src/room-stand.ts); its head is tipped back 16 degrees at 1.28 m, the screen
    // and the padlock sit in the recess in its face
    const st = kit.model(ctx, ctx.models['room-stand'].clone(), { body: body, band: std({ color: 0xd8b060, roughness: 0.3, metalness: 0.9 }) }); disposables.push(...st.geos); g.add(st.group);
    const head = new THREE.Group(); head.position.set(0, 1.28, 0); head.rotation.x = -16 * Math.PI / 180; g.add(head);
    const scrTex = keep(canvasTex(ctx, 128, 96, (c, w, h) => { c.fillStyle = '#140e06'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#7a5a22'; c.fillRect(6, 6, w - 12, 10);   // a header bar
      for (let i = 0; i < 5; i++) { c.fillStyle = i === 1 ? '#c89a40' : '#5a4220'; c.fillRect(8, 24 + i * 12, 30 + (i * 37 % 50), 5); }
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { c.fillStyle = '#3a2c14'; c.fillRect(80 + i * 10, 26 + j * 12, 7, 8); }
      c.strokeStyle = '#8a6a2a'; c.lineWidth = 2; c.strokeRect(2, 2, w - 4, h - 4); }));   // v13: a dim screen with content, not a pale panel
    const screenMat = basic({ map: scrTex });   // (unlit: any lit screen took the key behind you and read as a pale panel)
    const screen = mesh(new THREE.PlaneGeometry(0.66, 0.44), screenMat, { cast: false }); screen.position.set(0, 0, 0.032); head.add(screen);
    const padMat = std({ color: 0x383430, emissive: 0x2a1a06, emissiveIntensity: 1, roughness: 0.3 });
    const pad = new THREE.Group(); pad.position.set(0, -0.02, 0.042); head.add(pad);
    const padBody = mesh(new THREE.BoxGeometry(0.16, 0.13, 0.015), padMat, { cast: false }); pad.add(padBody);
    const shackle = mesh(new THREE.TorusGeometry(0.052, 0.014, 8, 20, Math.PI), padMat, { cast: false }); shackle.position.y = 0.065; pad.add(shackle);
    const key = mesh(new THREE.CircleGeometry(0.018, 14), basic({ color: 0xffcd60 }), { cast: false }); key.position.set(0, 0.005, 0.009); pad.add(key);
    const lamp = new THREE.PointLight(0xffc060, 0.4, 3.0, 1.8); lamp.position.set(0, 1.4, 0.5); g.add(lamp);
    lights.lock = switchable(ctx, 'lock', { mats: [screenMat], lamps: [lamp], on: true, pulse: 0.12 });
    lights['lock-pad'] = switchable(ctx, 'lock-pad', { objs: [pad], on: true });
    lights['lock-key'] = switchable(ctx, 'lock-key', { objs: [key], on: true });
    thing('lock', 'buy', hitBox(ctx, g, 1.1, 1.9, 0.9), { label: 'unlock ›', at: [g.position.x, 1.75, g.position.z], flash: [255, 205, 96] });
    spots.lock = { pos: [0.6, 1.6, 2.6], look: [0.95, 1.0, 0.1] };
  }
  // up: the moon, top left of the fixed view (v12: the dish stood by the helipad, out of frame): up, to the night sky
  {
    const g = new THREE.Group(); g.position.copy(moon.position); root.add(g);
    lights.up = switchable(ctx, 'up', { objs: [halo], on: true });
    thing('up', 'up', hitBox(ctx, g, 30, 30, 8), { label: '↑ the sky', at: [moon.position.x, moon.position.y + 26, moon.position.z], flash: [43, 232, 255] });   // (v13: the chip sits above the moon, not on it)
    spots.up = { pos: [0, 1.6, 6.0], look: [moon.position.x, moon.position.y, moon.position.z] };
  }
  // down: the open hatch in the deck, the studio's pink light coming up through it (v14: its ladder rails out; they read as stray posts)
  {
    const g = new THREE.Group(); g.position.set(-0.3, 0, 2.9); g.scale.setScalar(0.5); root.add(g);   // (v12: near, right of the middle)
    const rim = mesh(new THREE.BoxGeometry(1.5, 0.08, 1.2), steel); rim.position.y = 0.0; g.add(rim);
    const holeMat = std({ color: 0x383038, emissive: 0xff4fb0, emissiveIntensity: 0.6 });
    const hole = mesh(new THREE.PlaneGeometry(1.3, 1.0), holeMat, { cast: false }); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.045; g.add(hole);
    const glow = new THREE.Mesh(keep(beamGeo(ctx, 2.2, 0.6, 0.85, 16)), beamMaterial(ctx, 0xff4fb0, { strength: 0.022, fall: 1.8 })); g.add(glow); disposables.push(glow.material);
    const lamp = new THREE.PointLight(0xff4fb0, 1.0, 2.5, 1.8); lamp.position.set(0, 0.6, 0); g.add(lamp);   // v14: less pink over the near deck
    lights.down = switchable(ctx, 'down', { mats: [holeMat], lamps: [lamp], on: true, pulse: 0.1 });
    thing('down', 'down', hitBox(ctx, g, 1.3, 1.0, 1.3), { label: '↓ the studio', at: [g.position.x, 0.3, g.position.z], flash: [255, 79, 176] });
    spots.down = { pos: [-0.3, 1.7, 5.2], look: [-0.3, 0, 2.9] };
  }

  // where you stand. The stairs come up behind you at z = 0 (SCENE-API: a place starts at z = 0 and runs along -z), so
  // everything above, laid out round the club's middle, moves back by Z0. yaw and pitch: degrees each way from `look`.
  // v12 (owner 12-08, the fixed view): one camera, square to the skyline through the hoop, in one-point perspective; the
  // deck runs toward you under the pergola's front slats, the bar on the left, the cabana and the palm at the right edge
  spots.start = { pos: [0, 1.6, 4.9], look: [0, 1.6, -14], yaw: [-4, 4], pitch: [-4, 4], fov: 60, portrait: { vfov: 74, eye: 1.6, pitch: -1 } };   // (v13: a little wider, owner 12-08)
  for (const k of ['l1', 'g1', 'lock', 'up', 'down']) Object.assign(spots[k], { yaw: [-20, 20], pitch: [-20, 20], ...spots[k] });
  const Z0 = 6.0, back = v => [v[0], v[1], v[2] - Z0];
  for (const sp of Object.values(spots)) { sp.pos = back(sp.pos); sp.look = back(sp.look); }
  for (const t of things) if (t.at) t.at = back(t.at);
  const place = new THREE.Group(); place.name = 'rooftop'; root.name = 'rooftop-z0'; root.position.z = -Z0; place.add(root);
  const paths = {};   // (v12 fixed view: no walks inside the place)

  // a tap walks you to the thing's own spot first (SCENE-API: `spot`), then leans in
  // one fixed view (12-08): every thing belongs to the start view, so the engine draws its chip there and a tap leans in
  // (the engine hides the chip of a thing whose spot is another place's)
  for (const t of things) if (!t.spot) t.spot = 'start';

  // ---------------------------------------------------------------- the frame
  // `tickers` move things (searchlights, lasers, the rotor, the dance floor): never under reduced motion. `states` only
  // follow a light that was switched (the trunk's lid), so they run always.
  let wind = 0.42;
  function update(dt, t) {
    if (!reduced) { wind += (0.3 + 0.25 * Math.sin(t * 0.13) + 0.08 * Math.sin(t * 1.7) - wind) * Math.min(1, dt); for (const f of tickers) f(dt, t); C.update(dt, t); }
    for (const f of states) f(dt, t);
    for (const k in lights) lights[k].step(dt, t);
  }
  for (const f of tickers) f(0, 0);   // the first picture, also under reduced motion
  update(0, 0);
  return {
    root: place, background, fog, environment, grade: { exposure: 2.45 }, camera: { near: 0.1, far: 900, portrait: { vfov: 74, eye: 1.6, pitch: -1 } }, spots, start: 'start', paths, things, lights, passages: {},
    update,
    status: () => `searchlights ${beams.length} · 124 bpm · ${C.status()} · wind ${wind.toFixed(2)}`,
    dispose() {
      place.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) for (const x of [].concat(m)) { for (const k in x) if (x[k] && x[k].isTexture) x[k].dispose(); x.dispose(); } });
      for (const d of disposables) d.dispose && d.dispose();
    },
  };
}
