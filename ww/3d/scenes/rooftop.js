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
import { rng, canvasTex, merge, put, beamMaterial, beamGeo, switchable, planks, stringLights, motes, skyDome, boxM, anchor } from './rooms-kit.js';

export const id = 'rooftop';
export const name = 'rooftop.hq';

const NEON = [0xff2bd6, 0x2be8ff, 0x9d4bff, 0xffb02b, 0x3bff9e, 0xff4b6e];
const DROP = 180;   // how far below the deck the streets are

export function build(ctx) {
  const THREE = ctx.THREE, q = ctx.quality ?? 1, r = rng(23);
  const root = new THREE.Group(); root.name = 'rooftop';
  const lights = {}, things = [], spots = {}, tickers = [], disposables = [];
  const keep = x => (disposables.push(x), x);
  const std = o => keep(new THREE.MeshStandardMaterial(o));
  const basic = o => keep(new THREE.MeshBasicMaterial(o));
  const mesh = (geo, mat, { cast = true, receive = true } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m; };

  // ---------------------------------------------------------------- the air: sky, fog, moon
  root.add(skyDome(THREE, [[0, '#ff4f8a'], [0.05, '#b2307a'], [0.14, '#4a1a5e'], [0.32, '#180c34'], [0.6, '#08061a'], [1, '#03030b']], { stars: 0.004, starsFrom: 0.12 }));
  ctx.fog = new THREE.FogExp2(0x2a1238, 0.0016);   // the engine sets scene.fog from this (a scene's root cannot hold fog)
  ctx.background = new THREE.Color(0x05040e);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(16, 40), basic({ color: 0xfff3dc, fog: false, toneMapped: false }));
  moon.position.set(-260, 330, -620); moon.lookAt(0, 0, 0); root.add(moon);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(70, 40), keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vU; void main(){ float d = length(vU-0.5)*2.0; gl_FragColor = vec4(vec3(0.55,0.5,0.7)*pow(max(0.0,1.0-d),3.0)*0.6,1.0); }' })));
  halo.position.copy(moon.position).multiplyScalar(1.001); halo.lookAt(0, 0, 0); root.add(halo);

  // light: the moon (the one shadow-casting light over the whole deck: the railing posts lay stripes across it), a
  // violet sky fill, and the city's glow from below
  const sun = new THREE.DirectionalLight(0xb8c4ff, 1.35);
  sun.position.set(-14, 22, -18); sun.target.position.set(0, 0, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(q >= 1 ? 2048 : 1024, q >= 1 ? 2048 : 1024);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 70 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  root.add(sun, sun.target);
  root.add(new THREE.HemisphereLight(0x5a3c9a, 0x2a1020, 0.9));

  // ---------------------------------------------------------------- the city below
  const winTex = canvasTex(THREE, 256, 512, (g, w, h) => {   // 8 windows across, 32 floors: the lit ones warm or cool
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const cw = w / 8, ch = h / 32;
    for (let y = 0; y < 32; y++) {
      const floorOn = r() < 0.75;
      for (let x = 0; x < 8; x++) {
        if (!floorOn || r() > 0.5) continue;
        const k = r(), c = k < 0.55 ? [255, 196, 120] : k < 0.8 ? [190, 220, 255] : k < 0.9 ? [255, 120, 210] : [130, 255, 240], b = 0.5 + r() * 0.5;
        g.fillStyle = `rgb(${c.map(v => v * b | 0)})`; g.fillRect(x * cw + 3, y * ch + 3, cw - 6, ch - 5);
      }
    }
  }, { repeat: true });
  const faceTex = canvasTex(THREE, 64, 64, (g, w, h) => { g.fillStyle = '#2a2638'; g.fillRect(0, 0, w, h); g.fillStyle = '#161420'; for (let x = 0; x < 8; x++) g.fillRect(x * 8 + 2, 0, 4, h); }, { repeat: true });
  const towerMat = std({ map: faceTex, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 1.4, vertexColors: true, roughness: 0.6, metalness: 0.3 });
  const crowns = [], blinks = [], bigs = [];
  const parts = [];
  const tower = (x, z, w, d, top) => {
    const h = top + DROP, g = boxM(THREE, w, h, d, 1), uv = g.attributes.uv, ou = r(), ov = r();
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 28 + ou, uv.getY(i) / 56 + ov);   // a window every 3.5 m
    const t = 0.55 + r() * 0.5, tint = r() < 0.2 ? [t * 0.9, t * 0.7, t * 1.2] : [t, t, t * 1.05];
    parts.push(put(g, x, top - h / 2, z, { tint }));
    if (r() < 0.32) crowns.push([x, z, w, d, top, NEON[(r() * NEON.length) | 0]]);
    if (top > 60 && r() < 0.6) blinks.push([x, top + 2, z]);
  };
  const N = Math.round(560 * q);
  for (let i = 0; i < N; i++) {
    const a = (r() - 0.5) * Math.PI * 1.35, dist = 60 + Math.pow(r(), 0.8) * 760;   // a wide fan in front, a little to the sides
    const x = Math.sin(a) * dist, z = -Math.cos(a) * dist - 20;
    if (Math.abs(x) < 26 && z > -48) continue;   // nothing standing on our own tower's shoulders
    const far = dist / 800, w = 14 + r() * 26, d = 14 + r() * 26;
    const top = -DROP + 30 + Math.pow(r(), 2.2) * (140 + 260 * far) + (r() < 0.06 ? 160 : 0);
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
  const city = mesh(merge(THREE, parts), towerMat, { cast: false, receive: false }); city.matrixAutoUpdate = false; root.add(city);
  // neon crowns: a glowing band around the top of a tower
  {
    const cp = [];
    for (const [x, z, w, d, top, c] of crowns) {
      const col = new THREE.Color(c), tint = [col.r * 3, col.g * 3, col.b * 3], tk = 1.2;
      cp.push(put(new THREE.BoxGeometry(w + 0.6, tk, 0.6), x, top - 1.5, z + d / 2, { tint }), put(new THREE.BoxGeometry(w + 0.6, tk, 0.6), x, top - 1.5, z - d / 2, { tint }));
      cp.push(put(new THREE.BoxGeometry(0.6, tk, d + 0.6), x + w / 2, top - 1.5, z, { tint }), put(new THREE.BoxGeometry(0.6, tk, d + 0.6), x - w / 2, top - 1.5, z, { tint }));
      if (r() < 0.4) cp.push(put(new THREE.BoxGeometry(0.8, Math.min(90, top + DROP - 10), 0.8), x + w / 2, top - Math.min(90, top + DROP - 10) / 2 - 3, z + d / 2, { tint }));   // a strip down one corner
    }
    root.add(mesh(merge(THREE, cp), basic({ vertexColors: true, toneMapped: false }), { cast: false, receive: false }));
  }
  // red aviation lights, blinking together, slowly
  const blinkMat = basic({ color: 0xff2020, toneMapped: false });
  const blinkIM = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(1.6, 8, 6)), blinkMat, blinks.length);
  blinks.forEach(([x, y, z], i) => blinkIM.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, z)));
  root.add(blinkIM);
  tickers.push((dt, t) => { const k = 0.5 + 0.5 * Math.sin(t * 2.2); blinkMat.color.setRGB(1.5 * k + 0.05, 0.1 * k, 0.1 * k); });
  // the streets, far below: a grid of lit avenues
  const streetTex = canvasTex(THREE, 512, 512, (g, w, h) => {
    g.fillStyle = '#07050c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { const p = i * 64 + 30; g.fillStyle = i % 3 ? '#7a4a20' : '#e09040'; g.fillRect(p, 0, i % 3 ? 3 : 6, h); g.fillRect(0, p, w, i % 3 ? 3 : 6); }
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.7 ? '#ffd28a' : '#ff6060'; const a = (r() * 8 | 0) * 64 + 30, b = r() * w; if (r() < 0.5) g.fillRect(a, b, 3, 3); else g.fillRect(b, a, 3, 3); }
  }, { repeat: true });
  streetTex.repeat.set(14, 14);
  const ground = mesh(new THREE.PlaneGeometry(2400, 2400), std({ color: 0x000000, emissive: 0xffffff, emissiveMap: streetTex, emissiveIntensity: 1.2 }), { cast: false, receive: false });
  ground.rotation.x = -Math.PI / 2; ground.position.y = -DROP; root.add(ground);
  // big neon signs on the nearer towers
  const sign = (text, c, x, y, z, w, ry = 0) => {
    const tex = canvasTex(THREE, 512, 128, (g, W, H) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      g.font = 'bold 92px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = c; g.shadowBlur = 24; g.fillStyle = c; g.fillText(text, W / 2, H / 2 + 4); g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = 0.65; g.fillText(text, W / 2, H / 2 + 4);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), basic({ map: keep(tex), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m;
  };
  const signs = [sign('HOTEL', '#ff3bd0', -120, -20, -205, 60, 0.3), sign('W', '#2be8ff', 95, 40, -265, 70, -0.2), sign('NIGHT', '#ffb02b', 160, -60, -150, 50, -0.6), sign('OPEN', '#3bff9e', -210, -70, -150, 46, 0.7)];
  tickers.push((dt, t) => { signs[2].visible = Math.sin(t * 9) > -0.85 || Math.sin(t * 1.3) > 0; });   // one buzzes
  // the searchlights: from the streets, sweeping the sky
  const beams = [];
  const beamAt = (x, z, color, phase, lean = 0.32, len = 1100) => {
    const b = new THREE.Mesh(keep(beamGeo(THREE, len, 1.4, 34)), beamMaterial(THREE, color, { strength: 0.32, fall: 0.9 }));
    const piv = new THREE.Group(); piv.position.set(x, -DROP, z); piv.add(b); root.add(piv);
    beams.push({ piv, phase, lean, speed: 0.17 + r() * 0.1 }); disposables.push(b.material);
  };
  beamAt(-260, -330, 0xbcd4ff, 0); beamAt(140, -440, 0xd8c8ff, 2.1); beamAt(-40, -620, 0xff9ad8, 4.0, 0.22); beamAt(330, -260, 0xbcd4ff, 1.2, 0.4); beamAt(-420, -470, 0x9ae6ff, 3.1, 0.3);
  tickers.push((dt, t) => { for (const b of beams) { b.piv.rotation.z = Math.sin(t * b.speed + b.phase) * b.lean; b.piv.rotation.x = -0.25 + Math.cos(t * b.speed * 0.7 + b.phase) * 0.18; } });
  // planes, far off, blinking as they cross
  const planes = motes(THREE, 6, [-700, 160, -900, 700, 320, -400], { color: 0xffffff, size: 4, drift: [22, 0, 0], twinkle: 9, seed: 31 });
  root.add(planes.points); tickers.push((dt, t) => planes.update(t));

  // ---------------------------------------------------------------- our roof: the deck and its edge
  const wood = planks(THREE, { tone: [96, 66, 52], seed: 7 }); wood.repeat.set(10, 10); keep(wood);
  const deck = mesh(new THREE.PlaneGeometry(30, 28), std({ map: wood, roughness: 0.55, metalness: 0.05, color: 0xb8a8c8 }), { cast: false });
  deck.rotation.x = -Math.PI / 2; deck.position.set(0, 0, -0.5); root.add(deck);
  const concrete = std({ color: 0x4a4458, roughness: 0.9 }), steel = std({ color: 0x9a9aac, roughness: 0.3, metalness: 0.8 });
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
    run(-14.5, -13, 14.5, -13); run(-14.5, -13, -14.5, 12.5); run(14.5, -13, 14.5, 12.5);
    root.add(mesh(merge(THREE, wall), concrete), mesh(merge(THREE, posts), steel), mesh(merge(THREE, rails), steel));
    root.add(mesh(merge(THREE, glass), std({ color: 0x8fb6d8, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false }), { cast: false, receive: false }));
    const foot = mesh(new THREE.BoxGeometry(29, 0.04, 0.04), basic({ color: 0xff2bd6, toneMapped: false }), { cast: false, receive: false });
    foot.position.set(0, 0.52, -12.8); root.add(foot);
  }
  // the back of the roof: the stair tower and lift housing behind you, with the club's sign on top
  {
    const back = mesh(boxM(THREE, 12, 4.2, 3.4, 1), concrete); back.position.set(-3, 2.1, 12.4); root.add(back);
    const door = mesh(new THREE.PlaneGeometry(1.6, 2.4), basic({ color: 0xffb070 })); door.position.set(-1, 1.2, 10.69); door.rotation.y = Math.PI; root.add(door);
  }

  // ---------------------------------------------------------------- the club: a dance floor, the DJ booth, the lasers
  const floorIM = (() => {
    const n = 7, s = 0.9, tile = keep(new THREE.BoxGeometry(s - 0.06, 0.06, s - 0.06));
    const mat = std({ color: 0x111018, emissive: 0xffffff, roughness: 0.25, metalness: 0.4 });
    const im = new THREE.InstancedMesh(tile, mat, n * n); im.receiveShadow = true;
    const m = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < n * n; i++) { m.makeTranslation(-((n - 1) * s) / 2 + (i % n) * s, 0.03, -8.2 + Math.floor(i / n) * s - ((n - 1) * s) / 2); im.setMatrixAt(i, m); im.setColorAt(i, c.set(0)); }
    // the emissive colour of each tile comes from its instance colour: patch the shader so instanceColor drives emissive, not albedo
    mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n totalEmissiveRadiance *= vColor; diffuseColor.rgb = vec3(0.04);\n#endif'); };
    root.add(im);
    tickers.push((dt, t) => {
      const beat = Math.floor(t * 124 / 60);
      for (let i = 0; i < n * n; i++) {
        const x = i % n, y = Math.floor(i / n), w = Math.sin(x * 0.9 + y * 0.6 - t * 3) + Math.sin(beat * 1.7 + x * y);
        c.set(NEON[(beat + x + y) % 4]).multiplyScalar(w > 0.6 ? 1.6 : w > -0.2 ? 0.35 : 0.04);
        im.setColorAt(i, c);
      }
      im.instanceColor.needsUpdate = true;
    });
    return im;
  })();
  // the DJ booth, against the front rail, under a ring of light
  {
    const booth = new THREE.Group(); booth.position.set(0, 0, -11.6); root.add(booth);
    const desk = mesh(boxM(THREE, 3.2, 1.05, 1.0, 1), std({ color: 0x15131c, roughness: 0.4, metalness: 0.6 })); desk.position.y = 0.53; booth.add(desk);
    const eqTex = canvasTex(THREE, 256, 64, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) { const bh = 8 + r() * 50; const gr = g.createLinearGradient(0, h, 0, h - bh); gr.addColorStop(0, '#2be8ff'); gr.addColorStop(1, '#ff2bd6'); g.fillStyle = gr; g.fillRect(i * 8 + 1, h - bh, 6, bh); } });
    const eq = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.75), basic({ map: keep(eqTex), toneMapped: false })); eq.position.set(0, 0.55, 0.51); booth.add(eq);
    tickers.push((dt, t) => { eqTex.offset.x = Math.floor(t * 8) * 0.137; });
    eqTex.wrapS = THREE.RepeatWrapping;
    for (const dx of [-0.8, 0.8]) { const deck2 = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 28), std({ color: 0x222228, metalness: 0.7, roughness: 0.3 })); deck2.position.set(dx, 1.08, 0); booth.add(deck2); }
    const mixer = mesh(new THREE.BoxGeometry(0.6, 0.06, 0.5), std({ color: 0x2a2a34, emissive: 0x2be8ff, emissiveIntensity: 0.3 })); mixer.position.set(0, 1.08, 0); booth.add(mixer);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.09, 8, 72), basic({ color: 0xff2bd6, toneMapped: false })); ring.position.set(0, 3.3, -0.4); booth.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.05, 8, 72), basic({ color: 0x2be8ff, toneMapped: false })); ring2.position.set(0, 3.3, -0.4); booth.add(ring2);
    for (const dx of [-3.4, 3.4]) { const leg = mesh(new THREE.BoxGeometry(0.18, 3.4, 0.18), steel); leg.position.set(dx, 1.7, -0.4); booth.add(leg); }
    // speakers either side
    for (const dx of [-2.6, 2.6]) {
      const sp = mesh(boxM(THREE, 0.9, 1.6, 0.8, 1), std({ color: 0x0c0b10, roughness: 0.8 })); sp.position.set(dx, 0.8, 0.2); booth.add(sp);
      for (const [dy, rr] of [[0.45, 0.3], [-0.2, 0.18]]) { const cone = new THREE.Mesh(new THREE.CircleGeometry(rr, 24), std({ color: 0x24222c, roughness: 0.5 })); cone.position.set(dx, 0.8 + dy, 0.61); booth.add(cone); }
    }
    const djLamp = new THREE.PointLight(0xff3bd6, 26, 14, 1.6); djLamp.position.set(0, 3.0, -10.2); root.add(djLamp);
    tickers.push((dt, t) => { djLamp.color.setHSL((0.85 + 0.15 * Math.sin(t * 0.8)) % 1, 1, 0.55); djLamp.intensity = 20 + 8 * Math.max(0, Math.sin(t * 124 / 60 * Math.PI * 2)); });
  }
  // the lasers: a fan of thin green and pink beams from the booth, out over the city
  {
    const lz = new THREE.Group(); lz.position.set(0, 3.3, -11.9); root.add(lz);
    const L = [];
    for (let i = 0; i < 10; i++) {
      const b = new THREE.Mesh(keep(beamGeo(THREE, 260, 0.02, 0.6, 6)), beamMaterial(THREE, i % 2 ? 0x3bff9e : 0xff2bd6, { strength: 1.6, fall: 0.5 }));
      disposables.push(b.material); const p = new THREE.Group(); p.add(b); lz.add(p); L.push(p);
    }
    tickers.push((dt, t) => L.forEach((p, i) => { const s = (i - 4.5) / 4.5; p.rotation.set(-1.32 + 0.12 * Math.sin(t * 1.1 + i), 0, s * 0.9 + 0.25 * Math.sin(t * 0.6)); }));
  }
  // haze over the club: dust and confetti in the light
  const dust = motes(THREE, Math.round(700 * q), [-6, 0.2, -13, 6, 5, -3], { color: 0xffc8f0, size: 0.03, drift: [0.05, 0.1, 0.02], seed: 12 });
  root.add(dust.points); tickers.push((dt, t) => dust.update(t));

  // ---------------------------------------------------------------- the sky lounge (left): bar, sofas, fire table, string lights
  {
    // the bar along the left rail, with a lit shelf of bottles behind it
    const bar = mesh(boxM(THREE, 0.8, 1.1, 7, 1), std({ color: 0x2a1c24, roughness: 0.35, metalness: 0.3 })); bar.position.set(-11.4, 0.55, -6); root.add(bar);
    const top = mesh(new THREE.BoxGeometry(1.0, 0.06, 7.2), std({ color: 0xd8d0c0, roughness: 0.15, metalness: 0.1 })); top.position.set(-11.4, 1.13, -6); root.add(top);
    const glow = mesh(new THREE.BoxGeometry(0.04, 0.04, 7.0), basic({ color: 0xffb02b, toneMapped: false }), { cast: false }); glow.position.set(-10.98, 1.05, -6); root.add(glow);
    const shelf = mesh(boxM(THREE, 0.4, 2.4, 7, 1), std({ color: 0x1a1218, emissive: 0xff9a40, emissiveIntensity: 0.25 })); shelf.position.set(-13.9, 1.2, -6); root.add(shelf);
    const bottles = [], bc = new THREE.Color();
    for (let k = 0; k < 3; k++) for (let i = 0; i < 22; i++) {
      bc.setHSL(r(), 0.7, 0.45); const h = 0.24 + r() * 0.12;
      bottles.push(put(new THREE.CylinderGeometry(0.035, 0.05, h, 7), -13.62, 0.55 + k * 0.7 + h / 2, -9.3 + i * 0.31 + r() * 0.05, { tint: [bc.r * 2, bc.g * 2, bc.b * 2] }));
    }
    root.add(mesh(merge(THREE, bottles), std({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.0, roughness: 0.1, transparent: true, opacity: 0.9 }), { cast: false }));
    for (let k = 0; k < 3; k++) { const s = mesh(new THREE.BoxGeometry(0.3, 0.03, 7), basic({ color: 0xffc070, toneMapped: false }), { cast: false }); s.position.set(-13.62, 0.53 + k * 0.7, -6); root.add(s); }
    const barLamp = new THREE.PointLight(0xffa050, 10, 9, 1.8); barLamp.position.set(-12.4, 2.2, -6); root.add(barLamp);
    // stools
    for (let i = 0; i < 5; i++) { const st = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 16), std({ color: 0xc0a080 })); st.position.set(-10.5, 0.78, -8.6 + i * 1.3); root.add(st); const leg = mesh(new THREE.CylinderGeometry(0.03, 0.12, 0.76, 8), steel); leg.position.set(-10.5, 0.38, -8.6 + i * 1.3); root.add(leg); }
    // sofas: two L-shapes around a fire table
    const fabric = std({ color: 0x3a2a5a, roughness: 0.95 }), cushion = std({ color: 0x6a4a8a, roughness: 1 });
    const sofa = (x, z, len, ry) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
      const base = mesh(new THREE.BoxGeometry(len, 0.42, 0.9), fabric); base.position.set(0, 0.21, 0); g.add(base);
      const back = mesh(new THREE.BoxGeometry(len, 0.5, 0.22), fabric); back.position.set(0, 0.62, -0.36); g.add(back);
      const n = Math.max(1, Math.round(len / 0.9));
      for (let i = 0; i < n; i++) { const c = mesh(new THREE.BoxGeometry(len / n - 0.06, 0.14, 0.62), cushion); c.position.set(-len / 2 + (i + 0.5) * len / n, 0.49, 0.08); g.add(c); const p = mesh(new THREE.BoxGeometry(0.42, 0.34, 0.12), std({ color: [0xd86aa0, 0xe8c070, 0x50c0d0][i % 3], roughness: 1 })); p.position.set(-len / 2 + (i + 0.5) * len / n, 0.7, -0.2); p.rotation.z = (r() - 0.5) * 0.3; g.add(p); }
    };
    sofa(-6.8, -7.4, 3.6, 0); sofa(-8.9, -5.1, 2.6, Math.PI / 2); sofa(-4.7, -5.0, 2.2, -Math.PI / 2);
    const fireTable = mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.42, 28), std({ color: 0x3a3440, roughness: 0.8 })); fireTable.position.set(-6.8, 0.21, -5.2); root.add(fireTable);
    const flameMat = beamMaterial(THREE, 0xff8a2a, { strength: 1.6, fall: 0.8 }); disposables.push(flameMat);
    const flames = [];
    for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(keep(beamGeo(THREE, 0.5, 0.12, 0.01, 8)), flameMat); const a = i / 7 * 6.28; f.position.set(-6.8 + Math.cos(a) * 0.3, 0.42, -5.2 + Math.sin(a) * 0.3); root.add(f); flames.push(f); }
    const fire = new THREE.PointLight(0xff7a2a, 9, 7, 1.6); fire.position.set(-6.8, 0.9, -5.2); root.add(fire);
    tickers.push((dt, t) => { fire.intensity = 8 + 2.5 * Math.sin(t * 13) * Math.sin(t * 7.3); flames.forEach((f, i) => f.scale.set(1, 0.7 + 0.5 * Math.abs(Math.sin(t * (6 + i) + i)), 1)); });
    // planters with small trees by the rail
    const pot = std({ color: 0x2a2830, roughness: 0.7 }), leaf = std({ color: 0x1f4a3a, roughness: 0.9 });
    for (const [x, z] of [[-13.4, -11.6], [-13.4, -1.6], [-3.4, -11.9], [5.0, -11.9]]) {
      const p = mesh(new THREE.BoxGeometry(1, 0.8, 1), pot); p.position.set(x, 0.4, z); root.add(p);
      const trunk = mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.4, 6), std({ color: 0x4a3426 })); trunk.position.set(x, 1.4, z); root.add(trunk);
      for (let k = 0; k < 4; k++) { const b = mesh(new THREE.IcosahedronGeometry(0.55 - k * 0.07, 1), leaf); b.position.set(x + (r() - 0.5) * 0.5, 2.0 + k * 0.3, z + (r() - 0.5) * 0.5); root.add(b); }
    }
    // string lights over the lounge, pole to pole
    const poles = [[-13.6, 3.4, -12.4], [-4.2, 3.0, -12.4], [-4.2, 3.0, -2.2], [-13.6, 3.4, -2.2]];
    for (const [x, h, z] of poles) { const p = mesh(new THREE.CylinderGeometry(0.05, 0.06, h, 8), steel); p.position.set(x, h / 2, z); root.add(p); }
    const sl = stringLights(THREE, [poles[0], poles[2], poles[1], poles[3], poles[0]], { per: 14, sag: 0.4 });
    root.add(sl.group);
    sl.bulbs.material.color.setScalar(1); disposables.push(sl.bulbs.material);
  }

  // ---------------------------------------------------------------- the helipad (right): a raised deck, the H, edge lights, a helicopter
  {
    const pad = new THREE.Group(); pad.position.set(9.6, 0, -6.5); root.add(pad);
    const deckP = mesh(new THREE.CylinderGeometry(4.6, 4.8, 0.6, 48), std({ color: 0x2e2c38, roughness: 0.7, metalness: 0.2 })); deckP.position.y = 0.3; pad.add(deckP);
    const markTex = canvasTex(THREE, 512, 512, (g, w, h) => {
      g.fillStyle = '#2b2934'; g.fillRect(0, 0, w, h);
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
    const paint = std({ color: 0x14131a, roughness: 0.35, metalness: 0.6 }), trim = std({ color: 0xd8b060, roughness: 0.3, metalness: 0.9 });
    const body = mesh(new THREE.SphereGeometry(1, 28, 18), paint); body.scale.set(1.9, 0.95, 0.95); body.position.set(0, 1.4, 0); heli.add(body);
    const canopy = mesh(new THREE.SphereGeometry(0.78, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0x1a2a40, roughness: 0.05, metalness: 0.9, emissive: 0x2be8ff, emissiveIntensity: 0.06 })); canopy.scale.set(1.25, 0.95, 1.05); canopy.rotation.z = -1.25; canopy.position.set(1.05, 1.45, 0); heli.add(canopy);
    const stripe = mesh(new THREE.TorusGeometry(0.97, 0.03, 6, 40), trim); stripe.scale.set(1.9, 0.95, 1); stripe.position.set(0, 1.35, 0); heli.add(stripe);
    const boom = mesh(new THREE.CylinderGeometry(0.1, 0.32, 3.6, 12), paint); boom.rotation.z = Math.PI / 2; boom.position.set(-3.3, 1.65, 0); heli.add(boom);
    const fin = mesh(new THREE.BoxGeometry(0.55, 1.0, 0.06), paint); fin.position.set(-5.0, 2.1, 0); fin.rotation.z = -0.35; heli.add(fin);
    const tailRotor = new THREE.Group(); tailRotor.position.set(-5.05, 2.15, 0.12); heli.add(tailRotor);
    for (let i = 0; i < 2; i++) { const b = mesh(new THREE.BoxGeometry(0.08, 1.0, 0.02), steel); b.rotation.z = i * Math.PI / 2; tailRotor.add(b); }
    for (const dz of [-0.75, 0.75]) {
      const skid = mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 8), steel); skid.rotation.z = Math.PI / 2; skid.position.set(0.1, 0.06, dz); heli.add(skid);
      for (const dx of [-0.8, 0.9]) { const st = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 6), steel); st.position.set(dx, 0.45, dz * 0.85); st.rotation.x = dz > 0 ? -0.3 : 0.3; heli.add(st); }
    }
    const mast = mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.5, 10), steel); mast.position.set(0, 2.55, 0); heli.add(mast);
    const rotor = new THREE.Group(); rotor.position.set(0, 2.8, 0); heli.add(rotor);
    for (let i = 0; i < 4; i++) { const b = mesh(new THREE.BoxGeometry(5.6, 0.04, 0.28), paint); b.position.x = 2.8; const arm = new THREE.Group(); arm.rotation.y = i * Math.PI / 2; arm.add(b); rotor.add(arm); }
    const nav = [[1.9, 1.3, 0.5, 0x40ff60], [1.9, 1.3, -0.5, 0xff3030], [-5.1, 2.6, 0, 0xffffff]].map(([x, y, z, c]) => { const m = new THREE.Mesh(keep(new THREE.SphereGeometry(0.06, 8, 6)), basic({ color: c, toneMapped: false })); m.position.set(x, y, z); heli.add(m); return m; });
    tickers.push((dt, t) => { rotor.rotation.y += dt * 0.9; tailRotor.rotation.z += dt * 3; nav[2].visible = (t % 1.4) < 0.15; });
    // the floodlight on a pole: the second shadow-casting light, so the helicopter throws its shadow across the pad
    const flood = new THREE.SpotLight(0xdfe8ff, 140, 26, 0.55, 0.5, 1.5);
    flood.position.set(14, 7.5, -1.5); flood.target.position.set(9.6, 0, -6.5);
    flood.castShadow = q >= 1; flood.shadow.mapSize.set(1024, 1024); flood.shadow.bias = -0.0005;
    root.add(flood, flood.target);
    const fpole = mesh(new THREE.CylinderGeometry(0.08, 0.1, 7.5, 8), steel); fpole.position.set(14, 3.75, -1.5); root.add(fpole);
    const fhead = mesh(new THREE.BoxGeometry(0.6, 0.4, 0.3), steel); fhead.position.set(13.8, 7.5, -1.7); fhead.lookAt(9.6, 0, -6.5); root.add(fhead);
    const flens = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), basic({ color: 0xffffff, toneMapped: false })); flens.position.set(0, 0, 0.16); fhead.add(flens);
    const fcone = new THREE.Mesh(keep(beamGeo(THREE, 10, 0.2, 3.2, 20)), beamMaterial(THREE, 0xdfe8ff, { strength: 0.08, fall: 0.7 })); disposables.push(fcone.material);
    const fpiv = new THREE.Group(); fpiv.position.copy(fhead.position); fpiv.lookAt(9.6, 0, -6.5); fpiv.add(fcone); fcone.rotation.x = Math.PI / 2; root.add(fpiv);
  }

  // ---------------------------------------------------------------- the things you tap
  const thing = (obj, tid, kind, spot, label) => { obj.traverse(o => { if (o.isMesh) o.userData.hit = { id: tid, kind, go: spot }; }); obj.userData.hit = { id: tid, kind, go: spot }; things.push({ id: tid, kind, object: obj, spot, label }); return obj; };

  // l1: the map table in the lounge: a low table whose glass top is a lit map of the city
  {
    const g = new THREE.Group(); g.position.set(-6.2, 0, -1.9); g.rotation.y = 0.25; root.add(g);
    const wood2 = std({ color: 0x3a2618, roughness: 0.5 });
    for (const [x, z] of [[-0.75, -0.42], [0.75, -0.42], [-0.75, 0.42], [0.75, 0.42]]) { const l = mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), wood2); l.position.set(x, 0.35, z); g.add(l); }
    const frame = mesh(new THREE.BoxGeometry(1.8, 0.08, 1.1), wood2); frame.position.y = 0.72; g.add(frame);
    const mapTex = canvasTex(THREE, 512, 320, (c, w, h) => {
      c.fillStyle = '#071526'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#1d6a8a'; c.lineWidth = 1; for (let i = 0; i < 40; i++) { c.beginPath(); const y = r() * h; c.moveTo(0, y); c.lineTo(w, y + (r() - 0.5) * 60); c.stroke(); const x = r() * w; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (r() - 0.5) * 60, h); c.stroke(); }
      c.strokeStyle = '#2be8ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(20, h * 0.7); c.bezierCurveTo(w * 0.3, h * 0.2, w * 0.6, h * 0.9, w - 20, h * 0.3); c.stroke();
      c.fillStyle = '#103a5a'; c.beginPath(); c.ellipse(w * 0.72, h * 0.72, 70, 40, 0.3, 0, 6.3); c.fill();
      for (const [x, y] of [[0.2, 0.35], [0.45, 0.55], [0.62, 0.28], [0.82, 0.6]]) { c.fillStyle = '#ffb02b'; c.beginPath(); c.arc(x * w, y * h, 9, 0, 6.3); c.fill(); c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(x * w, y * h, 4, 0, 6.3); c.fill(); }
    });
    const glassMat = std({ color: 0x0a1a2a, map: keep(mapTex), emissive: 0xffffff, emissiveMap: mapTex, emissiveIntensity: 1.6, roughness: 0.1, metalness: 0.2 });
    const top = mesh(new THREE.BoxGeometry(1.66, 0.03, 0.96), glassMat); top.position.y = 0.77; g.add(top);
    const lamp = new THREE.PointLight(0x5ad8ff, 5, 4, 1.8); lamp.position.set(0, 1.3, 0); g.add(lamp);
    // a brass compass and a glass on it, things on a map
    const comp = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 20), std({ color: 0xd8a84a, metalness: 0.9, roughness: 0.3 })); comp.position.set(-0.5, 0.8, 0.2); g.add(comp);
    const tumbler = mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 14), std({ color: 0xffd8a0, transparent: true, opacity: 0.5, roughness: 0.05 })); tumbler.position.set(0.55, 0.84, -0.25); g.add(tumbler);
    lights.l1 = switchable('l1', { mats: [glassMat], lamps: [lamp], pulse: 0.08 });
    anchor(THREE, g, 0, 1.3, 0);
    thing(g, 'l1', 'lesson', 'l1', 'the map table');
    spots.l1 = { pos: [-4.9, 1.75, 0.4], look: [-6.2, 0.6, -1.9] };
  }
  // g1: the steamer trunk by the bar: gold light from under its lid
  {
    const g = new THREE.Group(); g.position.set(-11.0, 0, -0.9); g.rotation.y = 0.5; root.add(g);
    const leather = std({ color: 0x5a2e22, roughness: 0.7 }), brass = std({ color: 0xc89a40, metalness: 0.9, roughness: 0.35 });
    const box = mesh(new THREE.BoxGeometry(1.2, 0.6, 0.7), leather); box.position.y = 0.32; g.add(box);
    for (const x of [-0.42, 0.42]) { const band = mesh(new THREE.BoxGeometry(0.07, 0.62, 0.72), brass); band.position.set(x, 0.32, 0); g.add(band); }
    const lidP = new THREE.Group(); lidP.position.set(0, 0.62, -0.35); g.add(lidP);
    const lid = mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.2, 20, 1, false, 0, Math.PI), leather); lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2; lid.scale.set(1, 1, 0.5); lid.position.set(0, 0, 0.35); lidP.add(lid);
    lidP.rotation.x = -0.32;
    const insideMat = std({ color: 0x302010, emissive: 0xffc860, emissiveIntensity: 2.5 });
    const inside = mesh(new THREE.PlaneGeometry(1.1, 0.6), insideMat, { cast: false }); inside.rotation.x = -Math.PI / 2; inside.position.set(0, 0.61, 0); g.add(inside);
    const lockp = mesh(new THREE.BoxGeometry(0.12, 0.14, 0.03), brass); lockp.position.set(0, 0.55, 0.36); g.add(lockp);
    const shaft = new THREE.Mesh(keep(beamGeo(THREE, 2.2, 0.55, 0.9, 16)), beamMaterial(THREE, 0xffc860, { strength: 0.5, fall: 1.2 })); shaft.position.set(0, 0.6, 0); g.add(shaft); disposables.push(shaft.material);
    const lamp = new THREE.PointLight(0xffc060, 6, 4, 1.8); lamp.position.set(0, 1.0, 0.1); g.add(lamp);
    lights.g1 = switchable('g1', { mats: [insideMat], lamps: [lamp], objs: [shaft], pulse: 0.1 });
    tickers.push(() => { lidP.rotation.x = -0.08 - 0.32 * lights.g1.k; });
    anchor(THREE, g, 0, 1.2, 0);
    thing(g, 'g1', 'files', 'g1', 'the trunk');
    spots.g1 = { pos: [-8.9, 1.7, 1.4], look: [-11.0, 0.45, -0.9] };
  }
  // lock: the terminal by the hatch: lit gold with a padlock on its screen while the room is locked
  {
    const g = new THREE.Group(); g.position.set(1.7, 0, 2.6); g.rotation.y = -0.35; root.add(g);
    const body = std({ color: 0x1c1a26, roughness: 0.35, metalness: 0.7 });
    const ped = mesh(new THREE.BoxGeometry(0.5, 1.0, 0.36), body); ped.position.y = 0.5; g.add(ped);
    const head = mesh(new THREE.BoxGeometry(0.78, 0.56, 0.1), body); head.position.set(0, 1.28, 0); head.rotation.x = -0.28; g.add(head);
    const screenMat = std({ color: 0x050403, emissive: 0xffcd60, emissiveIntensity: 0.9, roughness: 0.2 });
    const screen = mesh(new THREE.PlaneGeometry(0.66, 0.44), screenMat, { cast: false }); screen.position.set(0, 0, 0.052); head.add(screen);
    const padMat = std({ color: 0x050403, emissive: 0x2a1a06, emissiveIntensity: 1, roughness: 0.3 });
    const pad = new THREE.Group(); pad.position.set(0, -0.02, 0.06); head.add(pad);
    const padBody = mesh(new THREE.BoxGeometry(0.16, 0.13, 0.015), padMat, { cast: false }); pad.add(padBody);
    const shackle = mesh(new THREE.TorusGeometry(0.052, 0.014, 8, 20, Math.PI), padMat, { cast: false }); shackle.position.y = 0.065; pad.add(shackle);
    const key = mesh(new THREE.CircleGeometry(0.018, 14), basic({ color: 0xffcd60 }), { cast: false }); key.position.set(0, 0.005, 0.009); pad.add(key);
    const trim = mesh(new THREE.BoxGeometry(0.8, 0.02, 0.12), basic({ color: 0xffb02b, toneMapped: false }), { cast: false }); trim.position.set(0, 1.0, 0); g.add(trim);
    const lamp = new THREE.PointLight(0xffc060, 4, 3.5, 1.8); lamp.position.set(0, 1.4, 0.5); g.add(lamp);
    lights.lock = switchable('lock', { mats: [screenMat], lamps: [lamp], on: true, pulse: 0.12 });
    lights['lock-pad'] = switchable('lock-pad', { objs: [pad], on: true });
    lights['lock-key'] = switchable('lock-key', { objs: [key], on: true });
    anchor(THREE, g, 0, 1.75, 0);
    thing(g, 'lock', 'buy', 'lock', 'the terminal');
    spots.lock = { pos: [1.15, 1.65, 4.3], look: [1.7, 1.15, 2.6] };
  }
  // up: the dish on its mast by the helipad, pointing at the sky, with a cyan beacon and a faint beam
  {
    const g = new THREE.Group(); g.position.set(12.6, 0, -11.2); root.add(g);
    const mastM = mesh(new THREE.CylinderGeometry(0.12, 0.18, 3.2, 10), steel); mastM.position.y = 1.6; g.add(mastM);
    const dish = mesh(new THREE.SphereGeometry(1.2, 32, 12, 0, Math.PI * 2, 0, 0.9), std({ color: 0xd8d8e8, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide })); dish.position.y = 3.2; dish.rotation.x = Math.PI + 0.35; dish.rotation.z = 0.3; g.add(dish);
    const feed = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6), steel); feed.position.set(0, 3.55, 0); feed.rotation.x = 0.35; feed.rotation.z = 0.3; g.add(feed);
    const beaconMat = basic({ color: 0x2be8ff, toneMapped: false });
    const beacon = new THREE.Mesh(keep(new THREE.SphereGeometry(0.1, 12, 8)), beaconMat); beacon.position.set(-0.17, 4.1, 0.2); g.add(beacon);
    const beam = new THREE.Mesh(keep(beamGeo(THREE, 400, 0.4, 8, 16)), beamMaterial(THREE, 0x2be8ff, { strength: 0.35, fall: 0.6 })); disposables.push(beam.material);
    const bp = new THREE.Group(); bp.position.set(-0.17, 4.1, 0.2); bp.rotation.set(-0.35, 0, 0.3); bp.add(beam); g.add(bp);
    const lamp = new THREE.PointLight(0x2be8ff, 4, 6, 1.8); lamp.position.set(0, 4.2, 0.4); g.add(lamp);
    lights.up = switchable('up', { mats: [], lamps: [lamp], objs: [], on: true });
    tickers.push((dt, t) => { const k = (t % 5) < 0.18 ? 2.4 : 0.9; beaconMat.color.setRGB(0.17 * k, 0.9 * k, 1.0 * k); });
    anchor(THREE, g, 0, 4.6, 0);
    thing(g, 'up', 'up', 'up', 'the sky');
    spots.up = { pos: [9.2, 2.6, -5.2], look: [12.6, 5.5, -11.2] };
  }
  // down: the open hatch in the deck, the studio's pink light coming up through it, its ladder standing out of it
  {
    const g = new THREE.Group(); g.position.set(-2.4, 0, 4.4); root.add(g);
    const rim = mesh(new THREE.BoxGeometry(1.5, 0.08, 1.2), steel); rim.position.y = 0.0; g.add(rim);
    const holeMat = std({ color: 0x100610, emissive: 0xff4fb0, emissiveIntensity: 1.8 });
    const hole = mesh(new THREE.PlaneGeometry(1.3, 1.0), holeMat, { cast: false }); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.045; g.add(hole);
    const lid = mesh(new THREE.BoxGeometry(1.3, 0.05, 1.0), std({ color: 0x4a4a58, roughness: 0.5, metalness: 0.7 })); lid.position.set(0, 0.5, -0.55); lid.rotation.x = -1.35; g.add(lid);
    for (const x of [-0.3, 0.3]) { const rail = mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), steel); rail.position.set(x, 0.55, 0.3); rail.rotation.x = -0.25; g.add(rail); }
    const glow = new THREE.Mesh(keep(beamGeo(THREE, 3.2, 0.6, 1.0, 16)), beamMaterial(THREE, 0xff4fb0, { strength: 0.45, fall: 1.4 })); g.add(glow); disposables.push(glow.material);
    const lamp = new THREE.PointLight(0xff4fb0, 6, 5, 1.8); lamp.position.set(0, 0.6, 0); g.add(lamp);
    lights.down = switchable('down', { mats: [holeMat], lamps: [lamp], on: true, pulse: 0.1 });
    anchor(THREE, g, 0, 1.0, 0);
    thing(g, 'down', 'down', 'down', 'the studio');
    spots.down = { pos: [-2.4, 1.7, 7.0], look: [-2.4, 0, 4.4] };
  }

  // where you stand when you arrive: at the head of the stairs, the club ahead, the skyline above it
  spots.start = { pos: [0, 1.65, 8.2], look: [0, 3.2, -14], yaw: [-1.25, 1.25], pitch: [-0.55, 0.75], fov: 62 };
  spots.club = { pos: [0, 1.65, -5.2], look: [0, 4, -30], yaw: [-1.0, 1.0], pitch: [-0.4, 0.8] };
  spots.edge = { pos: [3.2, 1.65, -11.6], look: [20, 30, -300], yaw: [-1.2, 1.2], pitch: [-0.9, 0.9] };
  spots.helipad = { pos: [5.6, 1.7, -2.0], look: [9.6, 1.6, -6.5] };

  // ---------------------------------------------------------------- the frame
  let wind = 0.4, T = 0;
  function update(dt, t) {
    T = t; wind += (0.3 + 0.25 * Math.sin(t * 0.13) + 0.08 * Math.sin(t * 1.7) - wind) * Math.min(1, dt);
    for (const f of tickers) f(dt, t);
    for (const k in lights) lights[k].step(dt, t);
  }
  update(0, 0);
  return {
    root, spots, things, lights,
    start: 'start',
    setLight: (lid, on) => { if (lights[lid]) lights[lid].set(on); },
    update,
    status: () => `searchlights ${beams.length} · 124 bpm · wind ${wind.toFixed(2)}`,
    dispose() {
      root.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) for (const x of [].concat(m)) { for (const k in x) if (x[k] && x[k].isTexture) x[k].dispose(); x.dispose(); } });
      for (const d of disposables) d.dispose && d.dispose();
    },
  };
}
