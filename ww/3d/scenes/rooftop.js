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
import { canvasTex, gradient, merge, put, beamMaterial, beamGeo, switchable, planks, stringLights, motes, skyDome, boxM, hitBox, envGlow, waterMaterial, glitterPath } from '../rooms-kit.js';

export const meta = { id: 'rooftop', name: 'rooftop.hq' };

const FLOOR = [0xff2bd6, 0xffa040];
const NEON = [0xff2bd6, 0x2be8ff, 0x9d4bff, 0xffb02b, 0x3bff9e, 0xff4b6e];
const DROP = 180;   // how far below the deck the streets are

export const models = ['rooftop-heli', 'rooftop-decks', 'rooftop-speaker', 'room-stand'];   // raea models (ww/3d/models/src), preloaded by the engine into ctx.models
// inventory: the named objects the build must contain (cloudflare/test_3d.mjs fails if one is missing: a line of
// code hidden behind a trailing comment once dropped the studio's curtains without a sound)
export const inventory = ['helicopter', 'pool', 'pergola', 'bar', 'cabana', 'palm', 'bistro-table'];

export function build(ctx) {
  const heliModel = ctx.models['rooftop-heli'];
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
  // v12 (mentor 12-08): the band at the horizon stays luminous; above the ring the sky falls to a deep navy, so the top of
  // the frame goes dark (the stops are the sine of the height: the portrait frame's top is about 0.42)
  root.add(skyDome(ctx, [[0, '#c4f6e6'], [0.04, '#f6bed8'], [0.09, '#da92d2'], [0.15, '#8a64c8'], [0.22, '#4a40a0'], [0.3, '#242668'], [0.42, '#14163e'], [1, '#0c0e2c']], { stars: 0.004, starsFrom: 0.18 }));
  const fog = new THREE.FogExp2(0xb08ccc, 0.00045), background = new THREE.Color(0x14163e);
  // what metal reflects: the night sky above, the lit city all round the horizon, the moon, the club's pink and cyan
  const environment = envGlow(ctx, [[0, '#202860'], [0.42, '#3a3a78'], [0.5, '#9070b0'], [0.56, '#3a2a58'], [1, '#1a1426']],
    [[0.62, 0.2, 0.05, '#fff6e0'], [0.25, 0.5, 0.12, '#ff40c0'], [0.75, 0.48, 0.1, '#30e0ff'], [0.5, 0.5, 0.15, '#ffb060']]);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(16, 40), basic({ color: 0xfff3dc, fog: false, toneMapped: false }));
  moon.position.set(150, 290, -640); moon.lookAt(0, 0, 0); root.add(moon);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(70, 40), keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vU; void main(){ float d = length(vU-0.5)*2.0; gl_FragColor = vec4(vec3(0.55,0.5,0.7)*pow(max(0.0,1.0-d),3.0)*0.6,1.0); }' })));
  halo.position.copy(moon.position).multiplyScalar(1.001); halo.lookAt(0, 0, 0); root.add(halo);

  // light: the moon (the one shadow-casting light over the whole deck: the railing posts lay stripes across it), a
  // violet sky fill, and the city's glow from below
  // v2: the sky's cool light over everything (no shadows: the one shadow-casting light is the pergola's key, below)
  const sun = new THREE.DirectionalLight(0xb8c4ff, 0.5);
  sun.position.set(-12, 30, -20); sun.target.position.set(0, 0, 0);
  root.add(sun, sun.target);
  root.add(new THREE.HemisphereLight(0xb0a4d4, 0x806050, 1.15));   // v12: a softer, warmer fill: the slat shadows read as shade on warm boards, not mauve paint
  const M = kit.motion(ctx);

  // ---------------------------------------------------------------- v2 key: a slatted pergola over the stairs head, its warm
  // lamp high above the slats, laying diagonal stripes across the pale deck in front of you (the reference's grille shadow)
  const KEY = [0.4, 9.0, 10.0];
  const key = new THREE.SpotLight(0xffc88a, 340, 34, 0.62, 0.45, 1.6); key.position.set(...KEY); key.target.position.set(0, 0, -0.5);
  if (kit.shadowCaster(ctx, key)) { Object.assign(key.shadow.camera, { near: 2, far: 40 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; }
  root.add(key, key.target);
  {
    const PX0 = -3.2, PX1 = 3.2, PZ0 = 1.6, PZ1 = 6.6, PY = 3.15, wood3 = std({ color: 0xe8dcc8, roughness: 0.7 }), parts = [];
    for (const x of [PX0 + 0.2, PX1 - 0.2]) for (const z of [PZ0 + 0.2, PZ1 - 0.2]) parts.push(put(new THREE.BoxGeometry(0.16, PY, 0.16), x, PY / 2, z));
    for (const x of [PX0 + 0.2, PX1 - 0.2]) parts.push(put(new THREE.BoxGeometry(0.14, 0.24, PZ1 - PZ0 + 0.4), x, PY - 0.05, (PZ0 + PZ1) / 2));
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

  // ---------------------------------------------------------------- the city below
  const winTex = canvasTex(ctx, 256, 512, (g, w, h) => {   // 8 windows across, 32 floors: the lit ones warm or cool
    g.fillStyle = '#3a384c'; g.fillRect(0, 0, w, h);   // v2: the tower's own face (a dusk value, under the sky's), windows painted on it
    const cw = w / 8, ch = h / 32;   // (the lit ones come in runs along a floor: offices, not confetti)
    // whole floors lit in bands (offices on late), one colour to a floor: through the dots a lit floor reads as a stripe,
    // where scattered windows read as speckle (judges r3, r4)
    for (let y = 0; y < 32; y++) {
      if (r() > 0.14) continue;   // sparse: the towers stand as dark silhouettes round the club's sun
      const k = r(), c = k < 0.55 ? [255, 196, 120] : k < 0.8 ? [190, 220, 255] : k < 0.9 ? [255, 120, 210] : [130, 255, 240], br = 0.5 + r() * 0.3;
      g.fillStyle = `rgb(${c.map(v => v * br | 0)})`;
      for (let x = 0; x < 8; x++) g.fillRect(x * cw + 2, y * ch + 3, cw - 3, ch - 5);
    }
  }, { repeat: true });
  const towerMat = basic({ map: winTex, vertexColors: true });   // v2: unlit, so the towers hold their value under the sky's, whatever the fill
  const crowns = [], blinks = [], bigs = [], towers = [];
  const parts = [];
  const tower = (x, z, w, d, top, into = parts) => {
    const h = top + DROP, g = boxM(ctx, w, h, d, 1), uv = g.attributes.uv, ou = r(), ov = r();
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 50 + ou, uv.getY(i) / 100 + ov);   // a window every 6 m: big enough to survive the dots
    const t = 0.85 + r() * 0.2, tint = r() < 0.2 ? [t * 0.9, t * 0.7, t * 1.2] : [t, t, t * 1.05];
    into.push(put(g, x, top - h / 2, z, { tint })); towers.push([x, z, w, d, top]);
    if (r() < 0.32) crowns.push([x, z, w, d, top, NEON[(r() * NEON.length) | 0]]);
    if (top > 60 && r() < 0.6) blinks.push([x, top + 2, z]);
  };
  const N = Math.round(560 * q);
  for (let i = 0; i < N; i++) {
    const a = (r() - 0.5) * Math.PI * 1.35, dist = 110 + Math.pow(r(), 0.8) * 720;   // a wide fan in front, a little to the sides
    const x = Math.sin(a) * dist, z = -Math.cos(a) * dist - 20;
    if (Math.abs(x) < 26 && z > -48) continue;   // nothing standing on our own tower's shoulders
    const far = dist / 800, w = 14 + r() * 26, d = 14 + r() * 26;
    const top = -DROP + 30 + Math.pow(r(), 2.4) * (110 + 300 * far) + (dist > 260 && r() < 0.07 ? 170 : 0);
    tower(x, z, w, d, top);
  }
  // the supertalls: spires with red lights on top, taller than we are
  const talls = [[-150, -380, 300], [210, -520, 420], [-60, -700, 520], [90, -260, 210], [-330, -560, 360], [380, -340, 260]];
  for (const [x, z, top] of talls) {
    tower(x, z, 34, 34, top * 0.62);
    tower(x, z, 26, 26, top * 0.82);
    tower(x, z, 17, 17, top);
    crowns.push([x, z, 17, 17, top, NEON[(r() * 3) | 0]], [x, z, 26, 26, top * 0.82, NEON[1]]);
    const spire = put(new THREE.CylinderGeometry(0.4, 3.5, top * 0.22, 6), x, top + top * 0.11, z, { tint: [0.5, 0.5, 0.6] });
    parts.push(spire); blinks.push([x, top + top * 0.22, z]);
    bigs.push([x, z, top]);
  }
  const city = mesh(merge(ctx, parts), towerMat, { cast: false, receive: false }); city.matrixAutoUpdate = false; root.add(city);
  // v12 (mentor 12-08): the skyline the ring frames. A wall of towers straight ahead, taller than our roof, so they stand
  // up past the horizon inside the hoop and on both sides of it: dark faces against the luminous band, lit floors, and a
  // neon crown on every one. The tallest stand outside the ring, the middle ones step down so the band shows between them.
  {
    const skyTex = canvasTex(ctx, 256, 512, (g, w, h) => {
      g.fillStyle = '#3a384c'; g.fillRect(0, 0, w, h);
      const cw = w / 8, ch = h / 32;
      for (let y = 0; y < 32; y++) {
        if (r() > 0.3) continue;
        const k = r(), c = k < 0.5 ? [255, 200, 130] : k < 0.75 ? [190, 225, 255] : k < 0.88 ? [255, 110, 210] : [120, 255, 235], br = 0.6 + r() * 0.35;
        g.fillStyle = `rgb(${c.map(v => v * br | 0)})`;
        for (let x = 0; x < 8; x++) if (r() < 0.85) g.fillRect(x * cw + 2, y * ch + 3, cw - 3, ch - 5);
      }
    }, { repeat: true });
    const sp = [], T = Math.PI / 180;
    // [azimuth (deg, + is right), distance, height above the horizon (deg), width]
    const plan = [[-16, 300, 26, 30], [-12.5, 340, 20, 24], [14, 320, 25, 28], [17.5, 380, 20, 30],   // outside the ring, both sides: tall
      [-8, 380, 7, 22], [-4.5, 450, 4, 20], [-1, 360, 9.5, 20], [3, 470, 3, 24], [6.5, 400, 6, 20], [10, 350, 11, 22],   // through it, near: stepping, with gaps
      [-6, 800, 3, 34], [1.5, 860, 4.5, 40], [8, 760, 2.5, 30], [-2.5, 700, 2, 30]];   // through it, far: low, paler in the haze
    for (const [az, dist, up, w] of plan) {
      const a = (az - 1.5) * T, x = Math.sin(a) * dist, z = 3.2 - Math.cos(a) * dist, top = 1.6 + Math.tan(up * T) * dist;
      tower(x, z, w, w * (0.8 + r() * 0.4), top, sp);
      crowns.push([x, z, w, w, top, NEON[(r() * NEON.length) | 0]]);
      if (up > 8) crowns.push([x, z, w, w, top - Math.tan(up * T) * dist * 0.35, NEON[(r() * 3) | 0]]);
      if (top > 60) blinks.push([x, top + 2, z]);
    }
    const skyMat = basic({ map: skyTex, vertexColors: true, color: 0x6c6a7c });   // (unlit, like the rest of the city: a face at dusk, a little under the far blocks' value)
    const skyline = mesh(merge(ctx, sp), skyMat, { cast: false, receive: false }); skyline.matrixAutoUpdate = false; skyline.name = 'skyline'; root.add(skyline);
  }
  // neon crowns: a glowing band around the top of a tower
  {
    const cp = [];
    for (const [x, z, w, d, top, c] of crowns) {
      const col = new THREE.Color(c), tint = [col.r * 1.7, col.g * 1.7, col.b * 1.7], tk = 1.2;   // (v12: 3x bloomed into blobs inside the ring)
      cp.push(put(new THREE.BoxGeometry(w + 0.6, tk, 0.6), x, top - 1.5, z + d / 2, { tint }), put(new THREE.BoxGeometry(w + 0.6, tk, 0.6), x, top - 1.5, z - d / 2, { tint }));
      cp.push(put(new THREE.BoxGeometry(0.6, tk, d + 0.6), x + w / 2, top - 1.5, z, { tint }), put(new THREE.BoxGeometry(0.6, tk, d + 0.6), x - w / 2, top - 1.5, z, { tint }));
      if (r() < 0.4) cp.push(put(new THREE.BoxGeometry(0.8, Math.min(90, top + DROP - 10), 0.8), x + w / 2, top - Math.min(90, top + DROP - 10) / 2 - 3, z + d / 2, { tint }));   // a strip down one corner
    }
    root.add(mesh(merge(ctx, cp), basic({ vertexColors: true, toneMapped: false }), { cast: false, receive: false }));
  }
  // red aviation lights, blinking together, slowly
  const blinkMat = basic({ color: 0xff2020, toneMapped: false });
  const blinkIM = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(1.6, 8, 6)), blinkMat, blinks.length);
  blinks.forEach(([x, y, z], i) => blinkIM.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, z)));
  root.add(blinkIM);
  // each beacon on its own blink schedule (kit.blink: hashed, never in step)
  { const bl = blinks.map((_, i) => kit.blink({ seed: 100 + i, on: 0.5, off: 1.4 + (i % 5) * 0.3, jitter: 0.6 })), c = new THREE.Color();
    blinks.forEach((_, i) => blinkIM.setColorAt(i, c.setRGB(1.5, 0.1, 0.1)));
    tickers.push((dt, t) => { for (let i = 0; i < bl.length; i++) blinkIM.setColorAt(i, c.setRGB(0.08 + 1.5 * bl[i](t), 0.03, 0.03)); blinkIM.instanceColor.needsUpdate = true; }); }
  // windows switching: lit floor bands on the nearer towers' faces, each going on and off on its own schedule
  { const near = towers.filter(([x, z, w, d, top]) => z < -90 && z > -420 && top > -150 && Math.abs(x) < 260), n = Math.min(120, near.length * 2);
    const wim = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(1, 1)), basic({ color: 0xffffff, toneMapped: false }), Math.max(1, n));
    const m4 = new THREE.Matrix4(), c = new THREE.Color(), sched = [], cols = [[1.0, 0.75, 0.45], [0.75, 0.88, 1.0], [1.0, 0.45, 0.85]];
    for (let i = 0; i < n; i++) { const [x, z, w, d, top] = near[i % near.length], y = top - 6 - Math.floor(r() * Math.min(30, (top + DROP) / 6.5)) * 6;
      m4.compose(new THREE.Vector3(x, y, z + d / 2 + 0.4), new THREE.Quaternion(), new THREE.Vector3(w * 0.84, 3.4, 1)); wim.setMatrixAt(i, m4);
      sched.push([kit.blink({ seed: 300 + i, on: 6 + r() * 10, off: 2 + r() * 6, jitter: 0.7 }), cols[(r() * 3) | 0], 0.5 + r() * 0.4]); }
    wim.count = n; root.add(wim);
    tickers.push((dt, t) => { for (let i = 0; i < n; i++) { const [b, cc, br] = sched[i], k = b(t) * br; wim.setColorAt(i, c.setRGB(cc[0] * k, cc[1] * k, cc[2] * k)); } if (wim.instanceColor) wim.instanceColor.needsUpdate = true; }); }
  // the streets, far below: a grid of lit avenues
  const streetTex = canvasTex(ctx, 512, 512, (g, w, h) => {
    g.fillStyle = '#07050c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { const p = i * 64 + 30; g.fillStyle = i % 3 ? '#7a4a20' : '#e09040'; g.fillRect(p, 0, i % 3 ? 3 : 6, h); g.fillRect(0, p, w, i % 3 ? 3 : 6); }
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.7 ? '#ffd28a' : '#ff6060'; const a = (r() * 8 | 0) * 64 + 30, b = r() * w; if (r() < 0.5) g.fillRect(a, b, 3, 3); else g.fillRect(b, a, 3, 3); }
  }, { repeat: true });
  streetTex.repeat.set(14, 14);
  const ground = mesh(new THREE.PlaneGeometry(2400, 2400), std({ color: 0x606068, emissive: 0xffffff, emissiveMap: streetTex, emissiveIntensity: 1.2 }), { cast: false, receive: false });
  ground.rotation.x = -Math.PI / 2; ground.position.y = -DROP; root.add(ground);
  // big neon signs on the nearer towers
  const sign = (text, c, x, y, z, w, ry = 0) => {
    const tex = canvasTex(ctx, 512, 128, (g, W, H) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      g.font = 'bold 92px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = c; g.shadowBlur = 24; g.fillStyle = c; g.fillText(text, W / 2, H / 2 + 4); g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = 0.65; g.fillText(text, W / 2, H / 2 + 4);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), basic({ map: keep(tex), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m;
  };
  const signs = [sign('HOTEL', '#ff3bd0', -120, -20, -205, 60, 0.3), sign('W', '#2be8ff', 12, 14, -454, 18, 0), sign('NIGHT', '#ffb02b', -63, 30, -360, 20, 0.1), sign('OPEN', '#3bff9e', -210, -70, -150, 46, 0.7)];
  { const fl = signs.map((_, i) => kit.flicker({ seed: 50 + i, rate: 5 + i * 1.7, depth: 0.3, drop: i === 2 ? 0.5 : 0.05 })), base = signs.map(m => m.material.color.clone());
    tickers.push((dt, t) => signs.forEach((m, i) => m.material.color.copy(base[i]).multiplyScalar(fl[i](t)))); }   // neon buzzes on noise; NIGHT drops out
  // the searchlights: from the streets, sweeping the sky
  const beams = [];
  const beamAt = (x, z, color, phase, lean = 0.32, len = 1100) => {
    const b = new THREE.Mesh(keep(beamGeo(ctx, len, 1.4, 34)), beamMaterial(ctx, color, { strength: 0.2, fall: 0.9 }));
    const piv = new THREE.Group(); piv.position.set(x, -DROP, z); piv.add(b); root.add(piv);
    beams.push({ piv, phase, lean, speed: 0.17 + r() * 0.1 }); disposables.push(b.material);
  };
  // v12: behind the skyline, straight ahead: they sweep through the ring and up into the dark top of the sky
  beamAt(-110, -470, 0xbcd4ff, 0); beamAt(60, -600, 0xd8c8ff, 2.1); beamAt(-30, -820, 0xff9ad8, 4.0, 0.24); beamAt(170, -520, 0xbcd4ff, 1.2, 0.36); beamAt(-240, -640, 0xb8c4ff, 3.1, 0.3);
  tickers.push((dt, t) => { for (const b of beams) { b.piv.rotation.z = Math.sin(t * b.speed + b.phase) * b.lean; b.piv.rotation.x = -0.25 + Math.cos(t * b.speed * 0.7 + b.phase) * 0.18; } });
  // planes, far off, blinking as they cross
  const planes = motes(ctx, 6, [-700, 160, -900, 700, 320, -400], { color: 0xffffff, size: 4, drift: [22, 0, 0], twinkle: 9, seed: 31 });
  root.add(planes.points); tickers.push((dt, t) => planes.update(t));
  const stars = kit.particles(ctx, { count: 160, box: { x: [-500, 500], y: [170, 520], z: [-900, -600] }, drift: [0, 0, 0], wobble: 0, size: 7, color: [230, 236, 255], power: 1.1, twinkle: 0.9, seed: 61, name: 'stars' });
  root.add(stars.points);

  // ---------------------------------------------------------------- our roof: the deck and its edge
  const wood = planks(ctx, { tone: [232, 194, 148], seed: 7 });   // v12: warm teak wood.repeat.set(10, 10); keep(wood);
  const deck = mesh(new THREE.PlaneGeometry(30, 28), std({ map: wood, roughness: 0.75, metalness: 0.0, color: 0xb8b0a4 }), { cast: false });   // v2: pale teak, so the slat shadows read; v12 warmer
  deck.rotation.x = -Math.PI / 2; deck.position.set(0, 0, -0.5); root.add(deck);
  const concrete = std({ color: 0x6a6478, roughness: 0.9 }), steel = std({ color: 0x9a9aac, roughness: 0.3, metalness: 0.8 });
  // the edge: a low concrete wall, glass, and a steel rail on posts (front and both sides), with a neon line along the wall's foot
  {
    const wall = [], posts = [], rails = [], glass = [];
    const run = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      wall.push(put(new THREE.BoxGeometry(len + 0.4, 0.5, 0.4), cx, 0.25, cz, { ry }));
      rails.push(put(new THREE.BoxGeometry(len, 0.07, 0.12), cx, 1.15, cz, { ry }));
      glass.push(put(new THREE.PlaneGeometry(len, 0.6), cx, 0.82, cz, { ry }));
      const n = Math.round(len / 1.4);
      for (let i = 0; i <= n; i++) { const t = i / n; posts.push(put(new THREE.BoxGeometry(0.06, 0.68, 0.06), x0 + (x1 - x0) * t, 0.84, z0 + (z1 - z0) * t)); }
    };
    run(-4.4, -13, 14.5, -13); run(-14.5, -9.4, -14.5, 12.5);   // (no rail along the pool: its far edge is the infinity edge) run(14.5, -13, 14.5, 12.5);
    root.add(mesh(merge(ctx, wall), concrete), mesh(merge(ctx, posts), steel), mesh(merge(ctx, rails), steel));
    root.add(mesh(merge(ctx, glass), std({ color: 0x8fb6d8, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false }), { cast: false, receive: false }));
    const foot = mesh(new THREE.BoxGeometry(18.9, 0.04, 0.04), basic({ color: 0xff2bd6, toneMapped: false }), { cast: false, receive: false });
    foot.position.set(5.05, 0.52, -12.8); root.add(foot);
  }
  // the back of the roof: the stair tower and lift housing behind you, with the club's sign on top
  {
    const back = mesh(boxM(ctx, 12, 4.2, 3.4, 1), concrete); back.position.set(-3, 2.1, 12.4); root.add(back);
    const door = mesh(new THREE.PlaneGeometry(1.6, 2.4), basic({ color: 0xffb070 })); door.position.set(-1, 1.2, 10.69); door.rotation.y = Math.PI; root.add(door);
  }

  // ---------------------------------------------------------------- the club: a dance floor, the DJ booth, the lasers
  const floorIM = (() => {
    const n = 7, s = 0.9, tile = keep(new THREE.BoxGeometry(s - 0.14, 0.06, s - 0.14));   // wide dark grout: tiles, not a mat
    // lit tiles: unlit, each its own colour (instance colour), so no shader patch: the same in every renderer
    const mat = keep(new THREE.MeshBasicMaterial({ color: 0xffffff }));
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
    const desk = mesh(boxM(ctx, 3.2, 1.05, 1.0, 1), std({ color: 0x3c3848, roughness: 0.4, metalness: 0.6 })); desk.position.y = 0.53; booth.add(desk);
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
    const RY = 3.9, RR = 2.85;
    const ringMat = basic({ color: new THREE.Color(0xff2bd6).multiplyScalar(0.95), toneMapped: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RR, 0.1, 10, 96), ringMat); ring.position.set(0, RY, -0.4); booth.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(RR - 0.2, 0.03, 6, 96), basic({ color: new THREE.Color(0x2be8ff).multiplyScalar(0.9), toneMapped: false })); ring2.position.set(0, RY, -0.38); booth.add(ring2);
    // the ring breathes on the bass (its own noise, never in step with the floor)
    { const nb = kit.noise(83), base = ringMat.color.clone(); tickers.push((dt, t) => ringMat.color.copy(base).multiplyScalar(0.8 + 0.35 * nb(t * 1.3))); }
    for (const dx of [-RR, RR]) { const leg = mesh(new THREE.BoxGeometry(0.12, RY, 0.12), steel); leg.position.set(dx, RY / 2, -0.4); booth.add(leg); }
    // speakers either side: a raea model (ww/3d/models/src/rooftop-speaker.ts), cabinet, drivers in their recesses, steel trim
    const spMats = { cabinet: std({ color: 0x3a3844, roughness: 0.8 }), driver: std({ color: 0x4a4858, roughness: 0.6 }), trim: steel };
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

  // ---------------------------------------------------------------- the sky lounge (left): bar, sofas, fire table, string lights
  {
    // the bar along the left rail, with a lit shelf of bottles behind it
    const bar = mesh(boxM(ctx, 0.8, 1.1, 7, 1), std({ color: 0x5a4450, roughness: 0.35, metalness: 0.3 })); bar.position.set(-11.4, 0.55, -4.6); root.add(bar);
    const top = mesh(new THREE.BoxGeometry(1.0, 0.06, 7.2), std({ color: 0xd8d0c0, roughness: 0.15, metalness: 0.1 })); top.position.set(-11.4, 1.13, -4.6); root.add(top);
    const glow = mesh(new THREE.BoxGeometry(0.04, 0.04, 7.0), basic({ color: 0xffb02b, toneMapped: false }), { cast: false }); glow.position.set(-10.98, 1.05, -4.6); root.add(glow);
    const shelf = mesh(boxM(ctx, 0.4, 2.4, 7, 1), std({ color: 0x6a4e5a, emissive: 0xff9a40, emissiveIntensity: 0.25 })); shelf.position.set(-13.9, 1.2, -4.6); root.add(shelf);
    const bottles = [], bc = new THREE.Color();
    for (let k = 0; k < 3; k++) for (let i = 0; i < 22; i++) {
      bc.setHSL(r(), 0.7, 0.45); const h = 0.24 + r() * 0.12;
      bottles.push(put(new THREE.CylinderGeometry(0.035, 0.05, h, 7), -13.62, 0.55 + k * 0.7 + h / 2, -7.9 + i * 0.31 + r() * 0.05, { tint: [bc.r * 2, bc.g * 2, bc.b * 2] }));
    }
    root.add(mesh(merge(ctx, bottles), std({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.0, roughness: 0.1, transparent: true, opacity: 0.9 }), { cast: false }));
    for (let k = 0; k < 3; k++) { const s = mesh(new THREE.BoxGeometry(0.3, 0.03, 7), basic({ color: 0xffc070, toneMapped: false }), { cast: false }); s.position.set(-13.62, 0.53 + k * 0.7, -4.6); root.add(s); }
    // (no lamp of its own: the shelf glows, and the fire table lights the lounge; a place has 8 lights)
    // stools
    for (let i = 0; i < 5; i++) { const st = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 16), std({ color: 0xc0a080 })); st.position.set(-10.5, 0.78, -7.2 + i * 1.3); root.add(st); const leg = mesh(new THREE.CylinderGeometry(0.03, 0.12, 0.76, 8), steel); leg.position.set(-10.5, 0.38, -7.2 + i * 1.3); root.add(leg); }
    // sofas: two L-shapes around a fire table
    const fabric = std({ color: 0x5e4a86, roughness: 0.95 }), cushion = std({ color: 0x6a4a8a, roughness: 1 });
    const sofa = (x, z, len, ry) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
      const base = mesh(new THREE.BoxGeometry(len, 0.42, 0.9), fabric); base.position.set(0, 0.21, 0); g.add(base);
      const back = mesh(new THREE.BoxGeometry(len, 0.5, 0.22), fabric); back.position.set(0, 0.62, -0.36); g.add(back);
      const n = Math.max(1, Math.round(len / 0.9));
      for (let i = 0; i < n; i++) { const c = mesh(new THREE.BoxGeometry(len / n - 0.06, 0.14, 0.62), cushion); c.position.set(-len / 2 + (i + 0.5) * len / n, 0.49, 0.08); g.add(c); const p = mesh(new THREE.BoxGeometry(0.42, 0.34, 0.12), std({ color: [0xd86aa0, 0xe8c070, 0x50c0d0][i % 3], roughness: 1 })); p.position.set(-len / 2 + (i + 0.5) * len / n, 0.7, -0.2); p.rotation.z = (r() - 0.5) * 0.3; g.add(p); }
    };
    sofa(-6.8, -7.4, 3.6, 0); sofa(-8.9, -5.1, 2.6, Math.PI / 2); sofa(-4.7, -5.0, 2.2, -Math.PI / 2);
    const fireTable = mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.42, 28), std({ color: 0x5a5462, roughness: 0.8 })); fireTable.position.set(-6.8, 0.21, -5.2); root.add(fireTable);
    const flameMat = beamMaterial(ctx, 0xff8a2a, { strength: 1.6, fall: 0.8 }); disposables.push(flameMat);
    const flames = [];
    for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(keep(beamGeo(ctx, 0.5, 0.12, 0.01, 8)), flameMat); const a = i / 7 * 6.28; f.position.set(-6.8 + Math.cos(a) * 0.3, 0.42, -5.2 + Math.sin(a) * 0.3); root.add(f); flames.push(f); }
    const fire = new THREE.PointLight(0xff7a2a, 9, 7, 1.6); fire.position.set(-6.8, 0.9, -5.2); root.add(fire);
    tickers.push((dt, t) => { fire.intensity = 8 + 2.5 * Math.sin(t * 13) * Math.sin(t * 7.3); flames.forEach((f, i) => f.scale.set(1, 0.7 + 0.5 * Math.abs(Math.sin(t * (6 + i) + i)), 1)); });
    // planters with small trees by the rail
    const pot = std({ color: 0x5a5662, roughness: 0.7 }), leaf = std({ color: 0x3e7a5a, roughness: 0.9 });
    for (const [x, z] of [[-13.4, 0.6], [-3.7, -8.0], [5.0, -11.9]]) {   // (v12: the middle one off the ring's left side)
      const p = mesh(new THREE.BoxGeometry(1, 0.8, 1), pot); p.position.set(x, 0.4, z); root.add(p);
      const trunk = mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.4, 6), std({ color: 0x6a5040 })); trunk.position.set(x, 1.4, z); root.add(trunk);
      for (let k = 0; k < 4; k++) { const b = mesh(new THREE.IcosahedronGeometry(0.55 - k * 0.07, 1), leaf); b.position.set(x + (r() - 0.5) * 0.5, 2.0 + k * 0.3, z + (r() - 0.5) * 0.5); root.add(b); }
    }
    // string lights over the lounge, pole to pole
    const poles = [[-13.6, 3.4, -9.2], [-4.2, 3.0, -9.2], [-4.2, 3.0, -2.2], [-13.6, 3.4, -2.2]];
    for (const [x, h, z] of poles) { const p = mesh(new THREE.CylinderGeometry(0.05, 0.06, h, 8), steel); p.position.set(x, h / 2, z); root.add(p); }
    const sl = stringLights(ctx, [poles[0], poles[2], poles[1], poles[3], poles[0]], { per: 12, sag: 0.4, r: 0.08 });
    root.add(sl.group);
    disposables.push(sl.bulbs.material);
    // (v2: no lamp of its own for the string lights: the pergola's key took its place in the 8-light budget; the fire table lights the sofas)
  }

  // ---------------------------------------------------------------- the infinity pool (front left): its far edge is the roof's edge
  // The water is raea's recipe (rooms-kit waterMaterial; raea 3d/water.md): Gerstner normals, water's Fresnel, the floor
  // traced through it with absorption and caustics, lamps along its walls. What it mirrors is its own picture of this
  // sky: the dark top, the moon where the moon is, the magenta haze and the skyline's lit band at the horizon.
  {
    const X0 = -14.3, X1 = -4.6, Z0 = -12.95, Z1 = -9.7, LIP = 0.45;
    const poolSky = canvasTex(ctx, 1024, 512, (g, w, h) => {
      g.fillStyle = gradient(g, 0, 0, 0, h / 2, [[0, '#2c3494'], [0.5, '#6a62d0'], [0.85, '#d09ae0'], [1, '#a6f2ea']]); g.fillRect(0, 0, w, h / 2);   // v2: the blue-hour sky it mirrors
      g.fillStyle = '#3a3450'; g.fillRect(0, h / 2, w, h / 2);
      // the skyline all round: towers against the haze, their windows and neon crowns
      let x = 0; while (x < w) { const bw = 6 + r() * 18, bh = 6 + Math.pow(r(), 2.2) * 70; g.fillStyle = '#423e56'; g.fillRect(x, h / 2 - bh, bw, bh);
        for (let k = 0; k < bh / 5; k++) if (r() < 0.35) { g.fillStyle = r() < 0.6 ? '#ffc27a' : r() < 0.5 ? '#9ad8ff' : '#ff6ad0'; g.fillRect(x + 1 + r() * (bw - 3), h / 2 - bh + 2 + k * 5, 2, 2); }
        if (r() < 0.3) { g.fillStyle = ['#ff2bd6', '#2be8ff', '#9d4bff', '#ffb02b'][(r() * 4) | 0]; g.fillRect(x, h / 2 - bh, bw, 2); }
        x += bw + r() * 4; }
      // searchlight streaks, and the moon (u from its azimuth, v from its height)
      g.globalAlpha = 0.25; for (const u of [0.12, 0.22, 0.31, 0.4]) { g.fillStyle = '#c8d4ff'; g.fillRect(u * w, h * 0.08, 6, h * 0.42); } g.globalAlpha = 1;
      const mu = Math.atan2(-640, 150) / (Math.PI * 2) + 0.5, mv = Math.acos(290 / Math.hypot(150, 290, 640)) / Math.PI;
      g.fillStyle = '#fff6e0'; if (g.beginPath) { g.beginPath(); g.arc(mu * w, mv * h, 7, 0, 6.3); g.fill(); }
    });
    const water = waterMaterial(ctx, { env: poolSky, box: [X0, Z0, X1, Z1], depth: 1.4, lamp: [0.12, 0.85, 1.0], lampPower: 2.4 });
    disposables.push(water);
    const surf = mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), water, { cast: false, receive: false });
    surf.name = 'pool';
    surf.rotation.x = -Math.PI / 2; surf.position.set((X0 + X1) / 2, LIP - 0.03, (Z0 + Z1) / 2); root.add(surf);
    tickers.push((dt, t) => { water.uniforms.uT.value = t; });
    // the basin: pale stone coping on three sides, standing a knee high off the deck; a dark catch lip under the far edge
    const stone = std({ color: 0xd8d2c8, roughness: 0.6 });
    const cope = [put(new THREE.BoxGeometry(X1 - X0 + 0.7, LIP, 0.35), (X0 + X1) / 2, LIP / 2, Z1 + 0.175),
      put(new THREE.BoxGeometry(0.35, LIP, Z1 - Z0 + 0.35), X0 - 0.175, LIP / 2, (Z0 + Z1) / 2), put(new THREE.BoxGeometry(0.35, LIP, Z1 - Z0 + 0.35), X1 + 0.175, LIP / 2, (Z0 + Z1) / 2)];
    root.add(mesh(merge(ctx, cope), stone));
    const lip = mesh(new THREE.BoxGeometry(X1 - X0 + 0.7, 0.3, 0.25), std({ color: 0x4a4452, roughness: 0.4 })); lip.position.set((X0 + X1) / 2, LIP - 0.2, Z0 - 0.14); root.add(lip);
    // two loungers along its back, a towel on one
    for (const lx of [-12.2, -9.6]) {
      const g = new THREE.Group(); g.position.set(lx, 0, -8.7); g.rotation.y = Math.PI / 2; root.add(g);
      const frame = mesh(new THREE.BoxGeometry(1.9, 0.08, 0.66), std({ color: 0xece6dc, roughness: 0.5 })); frame.position.y = 0.34; g.add(frame);
      const back = mesh(new THREE.BoxGeometry(0.7, 0.06, 0.62), std({ color: 0xece6dc, roughness: 0.5 })); back.position.set(-0.75, 0.6, 0); back.rotation.z = -0.7; g.add(back);
      for (const fx of [-0.85, 0.85]) for (const fz of [-0.28, 0.28]) { const leg = mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), steel); leg.position.set(fx, 0.15, fz); g.add(leg); }
      if (lx < -10) { const towel = mesh(new THREE.BoxGeometry(0.9, 0.03, 0.55), std({ color: 0xff5aa8, roughness: 1 })); towel.position.set(0.3, 0.4, 0); g.add(towel); }
    }
  }

  // ---------------------------------------------------------------- the helipad (right): a raised deck, the H, edge lights, a helicopter
  {
    const pad = new THREE.Group(); pad.position.set(9.6, 0, -6.5); root.add(pad);
    const deckP = mesh(new THREE.CylinderGeometry(4.6, 4.8, 0.6, 48), std({ color: 0x5a5868, roughness: 0.7, metalness: 0.2 })); deckP.position.y = 0.3; pad.add(deckP);
    const markTex = canvasTex(ctx, 512, 512, (g, w, h) => {
      g.fillStyle = '#5a5866'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffd040'; g.lineWidth = 18; g.beginPath(); g.arc(w / 2, h / 2, w * 0.4, 0, 6.29); g.stroke();
      g.fillStyle = '#f4f0e8'; g.fillRect(w * 0.34, h * 0.3, 34, h * 0.4); g.fillRect(w * 0.66 - 34, h * 0.3, 34, h * 0.4); g.fillRect(w * 0.34, h * 0.47, w * 0.32, 32);
      for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.18})`; g.fillRect(r() * w, r() * h, 2, 2); }
    });
    const mark = mesh(new THREE.CircleGeometry(4.5, 48), std({ map: keep(markTex), roughness: 0.75 }), { cast: false }); mark.rotation.x = -Math.PI / 2; mark.position.y = 0.61; pad.add(mark);
    const edgeMat = basic({ color: 0x40ff90, toneMapped: false });
    const edge = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.07, 8, 6)), edgeMat, 24);
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; edge.setMatrixAt(i, new THREE.Matrix4().makeTranslation(Math.cos(a) * 4.55, 0.66, Math.sin(a) * 4.55)); }
    pad.add(edge);
    tickers.push((dt, t) => { edgeMat.color.setRGB(0.25, 1.6 * (0.6 + 0.4 * Math.sin(t * 3)), 0.6); });
    // steps up from the deck
    for (let i = 0; i < 3; i++) { const s = mesh(new THREE.BoxGeometry(1.6, 0.2, 0.4), concrete); s.position.set(-4.4 - i * 0.0, 0.1 + i * 0.2 - 0.0, 3.2 - i * 0.35); s.rotation.y = 0.6; pad.add(s); }
    // the helicopter
    const heli = new THREE.Group(); heli.position.set(0.3, 0.6, 0.2); heli.rotation.y = -0.7; pad.add(heli);
    heli.name = 'helicopter';
    const paint = std({ color: 0xe6e2ec, roughness: 0.28, metalness: 0.25 }), trim = std({ color: 0xd8b060, roughness: 0.3, metalness: 0.9 });
    // the airframe is a raea model (ww/3d/models/src/rooftop-heli.ts): body, canopy, skids and hub, rotor, tail rotor
    const glass = std({ color: 0x3a4a60, roughness: 0.05, metalness: 0.9, emissive: 0x2be8ff, emissiveIntensity: 0.06 });
    const hm = kit.model(ctx, heliModel, { body: paint, canopy: glass, skids: steel, rotor: paint, tail: steel });
    disposables.push(...hm.geos); heli.add(heliModel);
    const rotor = hm.parts.rotor; rotor.position.set(0, 2.74, 0);
    const tailRotor = hm.parts.tail; tailRotor.position.set(-5.2, 2.15, 0.14);
    const stripe = mesh(new THREE.TorusGeometry(0.97, 0.03, 6, 40), trim); stripe.scale.set(1.62, 0.9, 0.99); stripe.position.set(0.35, 1.3, 0); heli.add(stripe);
    const nav = [[0.5, 1.0, 0.92, 0x40ff60], [0.5, 1.0, -0.92, 0xff3030], [-5.33, 2.76, 0, 0xffffff]].map(([x, y, z, c]) => { const m = new THREE.Mesh(keep(new THREE.SphereGeometry(0.06, 8, 6)), basic({ color: c, toneMapped: false })); m.position.set(x, y, z); heli.add(m); return m; });
    tickers.push((dt, t) => { rotor.rotation.y += dt * 0.9; tailRotor.rotation.z += dt * 3; nav[2].visible = (t % 1.4) < 0.15; });
    // the floodlight on a pole: the second shadow-casting light, so the helicopter throws its shadow across the pad
    // (v12: the flood's own lamp gave its place in the 8-light budget to the bar's; its head and cone still glow)
    const fpole = mesh(new THREE.CylinderGeometry(0.08, 0.1, 7.5, 8), steel); fpole.position.set(14, 3.75, -1.5); root.add(fpole);
    const fhead = mesh(new THREE.BoxGeometry(0.6, 0.4, 0.3), steel); fhead.position.set(13.8, 7.5, -1.7); fhead.lookAt(9.6, 0, -6.5); root.add(fhead);
    const flens = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), basic({ color: 0xffffff, toneMapped: false })); flens.position.set(0, 0, 0.16); fhead.add(flens);
    const fcone = new THREE.Mesh(keep(beamGeo(ctx, 10, 0.2, 3.2, 20)), beamMaterial(ctx, 0xdfe8ff, { strength: 0.08, fall: 0.7 })); disposables.push(fcone.material);
    const fpiv = new THREE.Group(); fpiv.position.copy(fhead.position); fpiv.lookAt(9.6, 0, -6.5); fpiv.add(fcone); fcone.rotation.x = Math.PI / 2; root.add(fpiv);
  }

  // a bistro table just ahead of you, between the hatch and the terminal: two coupes and a candle
  {
    const g = new THREE.Group(); g.position.set(-0.48, 0, 0.95); root.add(g); g.name = 'bistro-table';   /* v12: in the lower left, its top and glasses in frame */   // v2: the near thing, lower left, over the deck and the bar
    const prof = [[0, 0], [0.26, 0], [0.26, 0.03], [0.05, 0.06], [0.035, 0.7], [0.05, 0.74], [0.36, 0.74], [0.36, 0.78], [0, 0.78]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(mesh(new THREE.LatheGeometry(prof, 32), std({ color: 0x4a4854, roughness: 0.25, metalness: 0.9 })));
    const top = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 32), std({ color: 0xd8cec0, roughness: 0.6, metalness: 0 }));   /* v2: mid stone: white blew out under the key (v12 a step lighter: it read as a dark blob) */ top.position.y = 0.785; g.add(top);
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
    const g = new THREE.Group(); g.position.set(-1.4, 0, -2.8); root.add(g); g.name = 'bar';
    const BL = 2.0;
    const fluteTex = canvasTex(ctx, 64, 128, (c, w, h) => { c.fillStyle = gradient(c, 0, 0, 0, h, [[0, '#b8b8b8'], [0.3, '#7a7a7a'], [1, '#262626']]); c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 8) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(x, 0, 2, h); } }, { repeat: true });
    const front = mesh(boxM(ctx, BL, 0.92, 0.6, 1), std({ color: 0x42322a, roughness: 0.6, map: fluteTex, emissive: 0xff8a3a, emissiveMap: fluteTex, emissiveIntensity: 0.14 })); front.position.y = 0.56; g.add(front);
    const plinth = mesh(new THREE.BoxGeometry(BL - 0.06, 0.1, 0.5), std({ color: 0x3c3434, roughness: 0.8 })); plinth.position.set(0, 0.05, -0.04); g.add(plinth);
    const top = mesh(new THREE.BoxGeometry(BL + 0.08, 0.06, 0.82), std({ color: 0xece2d2, roughness: 0.22, metalness: 0.05 })); top.position.set(0, 1.05, 0.06); g.add(top);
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
    const glassC = [0xff9a30, 0x4ad070, 0xbfe8ff, 0xff5a8a, 0xffd060, 0x5a9aff, 0xff9a30, 0x9ae8c0, 0xff5a8a];
    const bot = [], caps = [], bc = new THREE.Color();
    glassC.forEach((col, i) => { const x = -0.84 + i * 0.21, sc = 0.85 + r() * 0.3; bc.set(col).multiplyScalar(0.6);
      const bg = new THREE.LatheGeometry(bprof, 10); bg.scale(1, sc, 1); bot.push(put(bg, x, 1.08, -0.16, { tint: [bc.r, bc.g, bc.b] }));
      caps.push(put(new THREE.CylinderGeometry(0.017, 0.017, 0.02, 8), x, 1.08 + 0.32 * sc + 0.01, -0.16)); });
    g.add(mesh(merge(ctx, bot), basic({ vertexColors: true }), { cast: false }));   // backlit glass: each bottle glows in its own colour
    g.add(mesh(merge(ctx, caps), warm(2.2), { cast: false }));   // the bright rim on each neck
    // two stools in front, warm leather seats on dark chrome (bright steel blew out to white lines), a footrest ring
    const chrome = std({ color: 0x5a5a66, roughness: 0.4, metalness: 0.6 });
    for (const sx of [0.2, 0.85]) { const st = mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.08, 18), std({ color: 0xc8804a, roughness: 0.5 })); st.position.set(sx, 0.78, 0.72); g.add(st);
      const leg = mesh(new THREE.CylinderGeometry(0.03, 0.13, 0.74, 10), chrome); leg.position.set(sx, 0.37, 0.72); g.add(leg);
      const foot = mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 20), chrome); foot.rotation.x = Math.PI / 2; foot.position.set(sx, 0.3, 0.72); g.add(foot); }
  }
  {
    const g = new THREE.Group(); g.position.set(3.0, 0, -1.9); root.add(g); g.name = 'cabana';
    const white = std({ color: 0xf2ece2, roughness: 0.6 }), parts = [];
    for (const x of [-1.05, 1.05]) for (const z of [-1.15, 1.15]) parts.push(put(new THREE.BoxGeometry(0.1, 2.5, 0.1), x, 1.25, z));
    parts.push(put(new THREE.BoxGeometry(2.4, 0.14, 2.6), 0, 2.55, 0));
    g.add(mesh(merge(ctx, parts), white));
    const bed = mesh(new THREE.BoxGeometry(1.9, 0.36, 2.1), std({ color: 0xcfc4b4, roughness: 0.9 })); bed.position.y = 0.18; g.add(bed);
    const mat2 = mesh(new THREE.BoxGeometry(1.8, 0.16, 2.0), std({ color: 0xf8f2ea, roughness: 1 })); mat2.position.y = 0.44; g.add(mat2);
    [0xd86aa0, 0x50c0d0, 0xe8c070].forEach((c, i) => { const p = mesh(new THREE.BoxGeometry(0.5, 0.36, 0.14), std({ color: c, roughness: 1 })); p.position.set(-0.6 + i * 0.6, 0.66, -0.85); p.rotation.x = -0.2; g.add(p); });
    // its curtains, tied back at the front posts and breathing in the wind (kit.sway)
    for (const [x, sd] of [[-1.05, 1], [1.05, -1]]) { const m = kit.sway(ctx, std({ color: 0xfaf4ec, roughness: 0.9, side: THREE.DoubleSide }), { amp: 0.12, speed: 0.7 + (sd > 0 ? 0 : 0.23), wave: 2.0, hang: 'top', dir: [0, 0, 1], across: 0, seed: 11 + sd });
      const c = mesh(new THREE.PlaneGeometry(0.7, 2.35, 6, 12), m, { cast: false }); c.position.set(x + sd * 0.32, 1.25, 1.15); g.add(c); }
  }
  {
    const g = new THREE.Group(); g.position.set(1.5, 0, 1.6); g.scale.setScalar(0.75); root.add(g); g.name = 'palm';   // at the frame's right edge, its crown leaning out to the right, off the ring
    const pot = mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.75, 20), std({ color: 0xe6ded2, roughness: 0.7 })); pot.position.y = 0.375; g.add(pot);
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
    const g = new THREE.Group(); g.position.set(-6.2, 0, -1.9); g.rotation.y = 0.25; root.add(g);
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
    const glassMat = std({ color: 0x3a4a5a, map: keep(mapTex), emissive: 0xffffff, emissiveMap: mapTex, emissiveIntensity: 1.6, roughness: 0.1, metalness: 0.2 });
    const top = mesh(new THREE.BoxGeometry(1.66, 0.03, 0.96), glassMat); top.position.y = 0.77; g.add(top);
    // a brass compass and a glass on it, things on a map
    const comp = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 20), std({ color: 0xd8a84a, metalness: 0.9, roughness: 0.3 })); comp.position.set(-0.5, 0.8, 0.2); g.add(comp);
    const tumbler = mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 14), std({ color: 0xffd8a0, transparent: true, opacity: 0.5, roughness: 0.05 })); tumbler.position.set(0.55, 0.84, -0.25); g.add(tumbler);
    lights.l1 = switchable(ctx, 'l1', { mats: [glassMat], pulse: 0.08 });
    thing('l1', 'lesson', hitBox(ctx, g, 2.2, 1.3, 1.5), { flash: [90, 216, 255] });
    spots.l1 = { pos: [-4.9, 1.75, 0.4], look: [-6.2, 0.6, -1.9] };
  }
  // g1: the steamer trunk by the bar: gold light from under its lid
  {
    const g = new THREE.Group(); g.position.set(-10.0, 0, 0.9); g.rotation.y = 0.5; root.add(g);
    const leather = std({ color: 0x7a4434, roughness: 0.7 }), brass = std({ color: 0xc89a40, metalness: 0.9, roughness: 0.35 });
    const box = mesh(new THREE.BoxGeometry(1.2, 0.6, 0.7), leather); box.position.y = 0.32; g.add(box);
    for (const x of [-0.42, 0.42]) { const band = mesh(new THREE.BoxGeometry(0.07, 0.62, 0.72), brass); band.position.set(x, 0.32, 0); g.add(band); }
    const lidP = new THREE.Group(); lidP.position.set(0, 0.62, -0.35); g.add(lidP);
    const lid = mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.2, 20, 1, false, 0, Math.PI), leather); lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2; lid.scale.set(1, 1, 0.5); lid.position.set(0, 0, 0.35); lidP.add(lid);
    lidP.rotation.x = -0.32;
    const insideMat = std({ color: 0x604830, emissive: 0xffc860, emissiveIntensity: 2.5 });
    const inside = mesh(new THREE.PlaneGeometry(1.1, 0.6), insideMat, { cast: false }); inside.rotation.x = -Math.PI / 2; inside.position.set(0, 0.61, 0); g.add(inside);
    const lockp = mesh(new THREE.BoxGeometry(0.12, 0.14, 0.03), brass); lockp.position.set(0, 0.55, 0.36); g.add(lockp);
    const shaft = new THREE.Mesh(keep(beamGeo(ctx, 2.2, 0.55, 0.9, 16)), beamMaterial(ctx, 0xffc860, { strength: 0.5, fall: 1.2 })); shaft.position.set(0, 0.6, 0); g.add(shaft); disposables.push(shaft.material);
    const lamp = new THREE.PointLight(0xffc060, 6, 4, 1.8); lamp.position.set(0, 1.0, 0.1); g.add(lamp);
    lights.g1 = switchable(ctx, 'g1', { mats: [insideMat], lamps: [lamp], objs: [shaft], pulse: 0.1 });
    states.push(() => { lidP.rotation.x = -0.08 - 0.32 * lights.g1.k; });
    thing('g1', 'files', hitBox(ctx, g, 1.7, 1.4, 1.3), { flash: [255, 200, 96] });
    spots.g1 = { pos: [-7.9, 1.7, 3.0], look: [-10.0, 0.45, 0.9] };
  }
  // lock: the terminal by the hatch: lit gold with a padlock on its screen while the room is locked
  {
    const g = new THREE.Group(); g.position.set(3.4, 0, 6.4); g.rotation.y = -0.95; root.add(g);
    const body = std({ color: 0x4a4856, roughness: 0.35, metalness: 0.7 });
    // the stand: a raea model (ww/3d/models/src/room-stand.ts); its head is tipped back 16 degrees at 1.28 m, the screen
    // and the padlock sit in the recess in its face
    const st = kit.model(ctx, ctx.models['room-stand'].clone(), { body: body, band: std({ color: 0xd8b060, roughness: 0.3, metalness: 0.9 }) }); disposables.push(...st.geos); g.add(st.group);
    const head = new THREE.Group(); head.position.set(0, 1.28, 0); head.rotation.x = -16 * Math.PI / 180; g.add(head);
    const screenMat = std({ color: 0x383838, emissive: 0xffcd60, emissiveIntensity: 0.55, roughness: 0.2 });
    const screen = mesh(new THREE.PlaneGeometry(0.66, 0.44), screenMat, { cast: false }); screen.position.set(0, 0, 0.032); head.add(screen);
    const padMat = std({ color: 0x383430, emissive: 0x2a1a06, emissiveIntensity: 1, roughness: 0.3 });
    const pad = new THREE.Group(); pad.position.set(0, -0.02, 0.042); head.add(pad);
    const padBody = mesh(new THREE.BoxGeometry(0.16, 0.13, 0.015), padMat, { cast: false }); pad.add(padBody);
    const shackle = mesh(new THREE.TorusGeometry(0.052, 0.014, 8, 20, Math.PI), padMat, { cast: false }); shackle.position.y = 0.065; pad.add(shackle);
    const key = mesh(new THREE.CircleGeometry(0.018, 14), basic({ color: 0xffcd60 }), { cast: false }); key.position.set(0, 0.005, 0.009); pad.add(key);
    const lamp = new THREE.PointLight(0xffc060, 2, 3.5, 1.8); lamp.position.set(0, 1.4, 0.5); g.add(lamp);
    lights.lock = switchable(ctx, 'lock', { mats: [screenMat], lamps: [lamp], on: true, pulse: 0.12 });
    lights['lock-pad'] = switchable(ctx, 'lock-pad', { objs: [pad], on: true });
    lights['lock-key'] = switchable(ctx, 'lock-key', { objs: [key], on: true });
    thing('lock', 'buy', hitBox(ctx, g, 1.1, 1.9, 0.9), { label: '', at: [g.position.x, 1.95, g.position.z], flash: [255, 205, 96] });
    spots.lock = { pos: [1.6, 1.65, 7.6], look: [3.4, 1.15, 6.4] };
  }
  // up: the dish on its mast by the helipad, pointing at the sky, with a cyan beacon and a faint beam
  {
    const g = new THREE.Group(); g.position.set(12.6, 0, -11.2); root.add(g);
    const mastM = mesh(new THREE.CylinderGeometry(0.12, 0.18, 3.2, 10), steel); mastM.position.y = 1.6; g.add(mastM);
    const dish = mesh(new THREE.SphereGeometry(1.2, 32, 12, 0, Math.PI * 2, 0, 0.9), std({ color: 0xd8d8e8, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide })); dish.position.y = 3.2; dish.rotation.x = Math.PI + 0.35; dish.rotation.z = 0.3; g.add(dish);
    const feed = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6), steel); feed.position.set(0, 3.55, 0); feed.rotation.x = 0.35; feed.rotation.z = 0.3; g.add(feed);
    const beaconMat = basic({ color: 0x2be8ff, toneMapped: false });
    const beacon = new THREE.Mesh(keep(new THREE.SphereGeometry(0.1, 12, 8)), beaconMat); beacon.position.set(-0.17, 4.1, 0.2); g.add(beacon);
    const beam = new THREE.Mesh(keep(beamGeo(ctx, 400, 0.4, 8, 16)), beamMaterial(ctx, 0x2be8ff, { strength: 0.14, fall: 0.6 })); disposables.push(beam.material);
    const bp = new THREE.Group(); bp.position.set(-0.17, 4.1, 0.2); bp.rotation.set(-0.35, 0, 0.3); bp.add(beam); g.add(bp);
    lights.up = switchable(ctx, 'up', { objs: [bp], on: true });
    tickers.push((dt, t) => { const k = (t % 5) < 0.18 ? 2.4 : 0.9; beaconMat.color.setRGB(0.17 * k, 0.9 * k, 1.0 * k); });
    thing('up', 'up', hitBox(ctx, g, 3.0, 5.2, 3.0), { label: '↑ the sky', at: [g.position.x, 5.0, g.position.z], flash: [43, 232, 255] });
    spots.up = { pos: [9.2, 2.6, -5.2], look: [12.6, 5.5, -11.2] };
  }
  // down: the open hatch in the deck, the studio's pink light coming up through it, its ladder standing out of it
  {
    const g = new THREE.Group(); g.position.set(-2.6, 0, 5.6); root.add(g);
    const rim = mesh(new THREE.BoxGeometry(1.5, 0.08, 1.2), steel); rim.position.y = 0.0; g.add(rim);
    const holeMat = std({ color: 0x383038, emissive: 0xff4fb0, emissiveIntensity: 0.6 });
    const hole = mesh(new THREE.PlaneGeometry(1.3, 1.0), holeMat, { cast: false }); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.045; g.add(hole);
    const lid = mesh(new THREE.BoxGeometry(1.3, 0.05, 1.0), std({ color: 0x4a4a58, roughness: 0.5, metalness: 0.7 })); lid.position.set(0, 0.5, -0.55); lid.rotation.x = -1.35; g.add(lid);
    for (const x of [-0.3, 0.3]) { const rail = mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), steel); rail.position.set(x, 0.55, 0.3); rail.rotation.x = -0.25; g.add(rail); }
    const glow = new THREE.Mesh(keep(beamGeo(ctx, 2.2, 0.6, 0.85, 16)), beamMaterial(ctx, 0xff4fb0, { strength: 0.06, fall: 1.8 })); g.add(glow); disposables.push(glow.material);
    const lamp = new THREE.PointLight(0xff4fb0, 3, 5, 1.8); lamp.position.set(0, 0.6, 0); g.add(lamp);
    lights.down = switchable(ctx, 'down', { mats: [holeMat], lamps: [lamp], on: true, pulse: 0.1 });
    thing('down', 'down', hitBox(ctx, g, 2.0, 1.6, 1.8), { label: '↓ the studio', at: [g.position.x, 1.3, g.position.z], flash: [255, 79, 176] });
    spots.down = { pos: [-1.8, 1.7, 8.4], look: [-2.6, 0, 5.6] };
  }

  // where you stand. The stairs come up behind you at z = 0 (SCENE-API: a place starts at z = 0 and runs along -z), so
  // everything above, laid out round the club's middle, moves back by Z0. yaw and pitch: degrees each way from `look`.
  spots.start = { pos: [0, 1.6, 3.2], look: [-0.45, 2.2, -14], yaw: [-75, 75], pitch: [-30, 45], fov: 72, portrait: { vfov: 54, eye: 1.6, pitch: -3 } };   // the club on the right third, 40%+ of the height
  spots.club = { pos: [0, 1.65, -4.6], look: [0, 4, -30], yaw: [-60, 60], pitch: [-25, 45] };
  spots.edge = { pos: [3.2, 1.65, -11.4], look: [20, 30, -300], yaw: [-70, 70], pitch: [-50, 50] };
  spots.helipad = { pos: [3.0, 1.7, 1.2], look: [9.6, 1.6, -6.5], yaw: [-50, 50], pitch: [-25, 35] };
  spots.pool = { pos: [-3.9, 1.65, -8.0], look: [-12, 0.2, -13.5], yaw: [-60, 60], pitch: [-35, 40] };   // the water, and the city past its edge
  spots.up.pos = [6.4, 1.7, -0.6];   // on the deck, the helicopter between you and the dish
  for (const k of ['l1', 'g1', 'lock', 'up', 'down']) Object.assign(spots[k], { yaw: [-40, 40], pitch: [-30, 30], ...spots[k] });
  const Z0 = 9.9, back = v => [v[0], v[1], v[2] - Z0];
  for (const sp of Object.values(spots)) { sp.pos = back(sp.pos); sp.look = back(sp.look); }
  for (const t of things) if (t.at) t.at = back(t.at);
  const place = new THREE.Group(); place.name = 'rooftop'; root.name = 'rooftop-z0'; root.position.z = -Z0; place.add(root);
  // walks: round the dance floor, not across it, and up the helipad's side, not through the helicopter
  const paths = {
    'start>l1': [back([-1.0, 1.65, 2.9]), back([-3.6, 1.7, 2.4])],
    'start>g1': [back([-1.6, 1.65, 2.9]), back([-6.0, 1.7, 3.0])],
    'start>up': [back([2.6, 1.65, 4.6]), back([5.2, 1.7, 1.4])],
    'start>helipad': [back([2.6, 1.65, 4.6])],
    'start>pool': [back([-1.2, 1.65, 3.0]), back([-1.4, 1.65, 1.0]), back([-3.1, 1.65, 0.6]), back([-3.1, 1.65, -4.2])],
    'start>club': [back([0.55, 1.65, 1.0])],   // (v12: round the bistro table's right)
    'start>edge': [back([4.4, 1.65, 2.0]), back([4.6, 1.65, -3.0]), back([4.4, 1.65, -6.0])],
  };

  // a tap walks you to the thing's own spot first (SCENE-API: `spot`), then leans in
  for (const t of things) if (!t.spot && spots[t.id]) t.spot = t.id;

  // ---------------------------------------------------------------- the frame
  // `tickers` move things (searchlights, lasers, the rotor, the dance floor): never under reduced motion. `states` only
  // follow a light that was switched (the trunk's lid), so they run always.
  let wind = 0.42;
  function update(dt, t) {
    if (!reduced) { wind += (0.3 + 0.25 * Math.sin(t * 0.13) + 0.08 * Math.sin(t * 1.7) - wind) * Math.min(1, dt); for (const f of tickers) f(dt, t); }
    for (const f of states) f(dt, t);
    for (const k in lights) lights[k].step(dt, t);
  }
  for (const f of tickers) f(0, 0);   // the first picture, also under reduced motion
  update(0, 0);
  return {
    root: place, background, fog, environment, grade: { exposure: 1.75 }, camera: { near: 0.1, far: 2000, portrait: { vfov: 66, eye: 1.7, pitch: 12 } }, spots, start: 'start', paths, things, lights, passages: {},
    update,
    status: () => `searchlights ${beams.length} · 124 bpm · stars ${stars.live} · wind ${wind.toFixed(2)}`,
    dispose() {
      place.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) for (const x of [].concat(m)) { for (const k in x) if (x[k] && x[k].isTexture) x[k].dispose(); x.dispose(); } });
      for (const d of disposables) d.dispose && d.dispose();
    },
  };
}
