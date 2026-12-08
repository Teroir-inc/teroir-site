// kit.js: what the W world's 3D scenes share (the contract: ww/3d/SCENE-API.md). Every helper takes the scene's ctx
// first ({ THREE, canvas, rand, tier, reduced }), so it runs the same in a page and in the node tests.

// ---- small sums
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const kit_tier = t => clamp(Math.round(t) || 0, 0, 2);
export const ease = (k, target, dt, speed = 6) => k + (target - k) * (1 - Math.exp(-speed * dt));   // a value easing toward its target, frame-rate free
export const rgb = c => Array.isArray(c) ? (c[0] << 16) | (c[1] << 8) | c[2] : c;   // [r, g, b] or 0xrrggbb

// ---- materials
export function mat(ctx, { color = 0x808080, rough = 0.7, metal = 0, emissive = 0, power = 1, map = null, side } = {}) {
  const { THREE } = ctx;
  const m = new THREE.MeshStandardMaterial({ color: rgb(color), roughness: rough, metalness: metal, map });
  if (emissive) { m.emissive = new THREE.Color(rgb(emissive)); m.emissiveIntensity = power; }
  if (side === 'double') m.side = THREE.DoubleSide; else if (side === 'back') m.side = THREE.BackSide;
  return m;
}
// velvet: soft sheen at grazing angles, deep in its folds
export function velvet(ctx, color = 0x7a0f1c) {
  const { THREE } = ctx, c = new THREE.Color(rgb(color));
  return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.92, sheen: 1, sheenRoughness: 0.42, sheenColor: c.clone().lerp(new THREE.Color(0xffc8c8), 0.35), side: THREE.DoubleSide });
}
export const gold = (ctx, rough = 0.28) => mat(ctx, { color: 0xd4a640, rough, metal: 1 });
export const chrome = ctx => mat(ctx, { color: 0xdfe4ea, rough: 0.12, metal: 1 });
export function glass(ctx, tint = 0xcfe8ff) {
  const { THREE } = ctx;
  return new THREE.MeshPhysicalMaterial({ color: rgb(tint), roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
}
export function wood(ctx, tone = [120, 70, 38], { w = 512, h = 512, rough = 0.6 } = {}) {
  return mat(ctx, { color: 0xffffff, rough, map: grain(ctx, tone, w, h) });
}

// ---- what metal and glass reflect: an equirect picture of the place's own light (return it as `environment`).
// sky: top colour; horizon; floor; spots: [[u, v, radius, [r, g, b]]] bright patches (lamps, windows, neon), u 0..1 around, v 0 top..1 bottom
export function envMap(ctx, { sky = [30, 24, 34], horizon = [120, 90, 70], floor = [24, 18, 16], spots = [] } = {}) {
  const t = tex(ctx, 512, 256, (c, W, H) => {
    const g = c.createLinearGradient ? c.createLinearGradient(0, 0, 0, H) : null;
    if (g) { g.addColorStop(0, `rgb(${sky})`); g.addColorStop(0.5, `rgb(${horizon})`); g.addColorStop(0.56, `rgb(${floor})`); g.addColorStop(1, `rgb(${floor})`); c.fillStyle = g; }
    c.fillRect(0, 0, W, H);
    for (const [u, v, r, col] of spots) { const rg = c.createRadialGradient ? c.createRadialGradient(u * W, v * H, 0, u * W, v * H, r * W) : null; if (rg) { rg.addColorStop(0, `rgba(${col},1)`); rg.addColorStop(1, `rgba(${col},0)`); c.fillStyle = rg; } c.fillRect(u * W - r * W, v * H - r * W, 2 * r * W, 2 * r * W); }
  });
  t.mapping = ctx.THREE.EquirectangularReflectionMapping;
  return t;
}

// ---- textures drawn in code
export function tex(ctx, w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const { THREE } = ctx, cv = ctx.canvas(w, h), g = cv.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat[0] !== 1 || repeat[1] !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4;
  return t;
}
export function grain(ctx, [r, g, b], w = 512, h = 512) {
  const rand = ctx.rand(7);
  return tex(ctx, w, h, (c, W, H) => {
    c.fillStyle = `rgb(${r},${g},${b})`; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) {   // the grain: long faint streaks, darker and lighter
      const y = rand() * H, k = rand() < 0.5 ? 0.82 : 1.12, a = 0.08 + rand() * 0.14;
      c.strokeStyle = `rgba(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)},${a})`; c.lineWidth = 1 + rand() * 3;
      c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= W; x += 32) c.lineTo(x, y + Math.sin(x / 90 + i) * 4); c.stroke();
    }
  });
}

// ---- neon: a sign of glowing letters on a dark board. The letters are emissive above 1.0, so the engine's bloom takes
// them; a dim point light of the same colour lights what is around. `buzz` (0..1) makes it drop out now and then.
export function neonText(ctx, text, { color = [255, 64, 112], height = 0.3, board = true, buzz = 0, font = '700 160px "Arial Narrow", Arial, sans-serif' } = {}) {
  const { THREE } = ctx, PAD = 40;
  const probe = ctx.canvas(8, 8).getContext('2d'); probe.font = font;
  const s = Math.min(1, (1024 - PAD * 2) / Math.max(1, probe.measureText(text).width || text.length * 90));   // a texture stays within 1024 px: a long sign gets smaller letters
  const tw = Math.min(1024, Math.ceil((probe.measureText(text).width || text.length * 90) * s) + PAD * 2), th = Math.round(220 * Math.max(s, 0.5));
  const t = tex(ctx, tw, th, (c, W, H) => {
    c.clearRect(0, 0, W, H); c.font = s < 1 ? font.replace(/(\d+)px/, (_, n) => `${Math.floor(n * s)}px`) : font; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.lineWidth = 14 * s; c.strokeText(text, W / 2, H / 2 + 6);   // the tube: an outline, like bent glass
  });
  const w = height * tw / th, col = new THREE.Color(rgb(color));
  const letters = new THREE.Mesh(new THREE.PlaneGeometry(w, height), new THREE.MeshBasicMaterial({ map: t, color: col.clone().multiplyScalar(3), transparent: true, alphaTest: 0.2, toneMapped: false }));
  const group = new THREE.Group(); group.add(letters); letters.position.z = 0.012;
  if (board) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, height * 1.15, 0.02), mat(ctx, { color: 0x3a3440, rough: 0.8 }));
    b.receiveShadow = true; group.add(b);
  }
  const light = new THREE.PointLight(col, 1.2, 3.5, 2); light.position.set(0, 0, 0.3); group.add(light);
  let on = 1, k = 1;
  const api = {
    group, light, width: w,
    set(v) { on = v ? 1 : 0; },
    update(dt, time) {
      k = ease(k, on, dt, 10);
      let e = k;
      if (buzz && !ctx.reduced && on) { const s = Math.floor(time * 16), q = hashf(s, text.length); if (q < buzz) e *= 0.15 + 2 * q; }
      letters.material.color.copy(col).multiplyScalar(0.25 + 2.75 * e); light.intensity = 1.2 * e;
    },
  };
  return api;
}
const hashf = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---- a curtain: two halves hanging from a rod, deep folds, that part to the sides. open(t): 0 shut, 1 drawn back.
export function curtain(ctx, { width = 2, height = 2.6, color = 0x7a0f1c, folds = 9, material } = {}) {
  const { THREE } = ctx, group = new THREE.Group(), m = material || velvet(ctx, color), SEG = folds * 6;
  const halves = [-1, 1].map(side => {
    const g = new THREE.PlaneGeometry(width / 2, height, SEG, 12), mesh = new THREE.Mesh(g, m);
    mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
    const base = g.attributes.position.array.slice();
    return { side, mesh, g, base };
  });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, width + 0.3, 12), gold(ctx));
  rod.rotation.z = Math.PI / 2; rod.position.y = height / 2 + 0.04; group.add(rod);
  let cur = -1;
  function open(t) {
    t = clamp(t, 0, 1); if (Math.abs(t - cur) < 1e-4) return; cur = t;
    for (const h of halves) {
      const p = h.g.attributes.position.array, W = width / 2;
      for (let i = 0; i < p.length; i += 3) {
        const u = (h.base[i] + W / 2) / W, v = (h.base[i + 1] + height / 2) / height;   // u across the half, left to right; v up
        const inner = h.side < 0 ? 1 - u : u;          // 0 at the gap in the middle, 1 at its outside edge
        const c = t * (0.86 - 0.22 * (1 - v));         // how far this bit is drawn back (the hem swings a little behind)
        p[i] = h.side * (inner * W * (1 - c) + W * c * (0.9 + 0.1 * inner));
        p[i + 2] = (0.05 + 0.08 * c) * Math.sin(inner * folds * Math.PI) + 0.015 * Math.sin(v * 7 + inner * 3) * (1 - v);   // folds deepen as it bunches
      }
      h.g.attributes.position.needsUpdate = true; h.g.computeVertexNormals(); h.g.computeBoundingSphere(); h.g.computeBoundingBox();   // (fresh bounds: taps and culling see where it is now)
    }
  }
  open(0);
  return { group, open, halves };
}

// ---- a glass display case on a lit base, with room for a thing inside. glow(on) lights its base and a little lamp.
// lamp: a real point light inside (counts against the place's 8 lights; off by default: the lit base and the glass glow without it)
export function caseBox(ctx, { w = 0.5, h = 0.6, d = 0.4, base = 0.9, color = [255, 214, 150], lamp: withLamp = false, model: mdl = null, wood = null } = {}) {
  const { THREE } = ctx;
  if (mdl) {   // a modelled case (models/src/shop-case.ts: parts stand, frame, glass, strip; the glass stands at 0.95 m)
    const stripM = new THREE.MeshBasicMaterial({ color: new THREE.Color(rgb(color)).multiplyScalar(0.2), toneMapped: false });
    model(ctx, mdl, { stand: wood || mat(ctx, { color: 0x2a1622, rough: 0.45 }), frame: mat(ctx, { color: 0xc8a050, rough: 0.3, metal: 1 }), glass: glass(ctx), strip: stripM });
    mdl.traverse(o => { if (o.name === 'glass' || o.name === 'strip') o.castShadow = false; });
    const inner = new THREE.Group(); inner.position.y = 0.95; mdl.add(inner);
    const felt = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.02, 0.38), velvet(ctx, 0x3a0c1c)); felt.position.y = 0.96; felt.receiveShadow = true; mdl.add(felt);
    const panelM = new THREE.MeshBasicMaterial({ color: new THREE.Color(rgb(color)).multiplyScalar(0.9), toneMapped: false });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.34), panelM); panel.rotation.x = Math.PI / 2; panel.position.y = 1.435; mdl.add(panel);   // the case's own light, in its lid
    let on = 0, k = 0;
    return { group: mdl, inner, top: 1.45, glow(v) { on = v ? 1 : 0; }, update(dt) { k = ease(k, on, dt, 5); stripM.color.set(rgb(color)).multiplyScalar(0.2 + 2.6 * k); panelM.color.set(rgb(color)).multiplyScalar(0.9 + 1.4 * k); } };
  }
  const group = new THREE.Group();
  const stand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, base, d + 0.06), mat(ctx, { color: 0x15121a, rough: 0.5 }));
  stand.position.y = base / 2; stand.castShadow = stand.receiveShadow = true; group.add(stand);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.07, 0.015, d + 0.07), new THREE.MeshBasicMaterial({ color: new THREE.Color(rgb(color)).multiplyScalar(0.2), toneMapped: false }));
  strip.position.y = base - 0.01; group.add(strip);
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glass(ctx)); box.position.y = base + h / 2; group.add(box);
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry), new THREE.LineBasicMaterial({ color: 0xc8a050 })); frame.position.copy(box.position); group.add(frame);
  const inner = new THREE.Group(); inner.position.y = base; group.add(inner);
  const lamp = withLamp ? new THREE.PointLight(new THREE.Color(rgb(color)), 0, 1.2, 2) : null; if (lamp) { lamp.position.set(0, base + h * 0.9, 0); group.add(lamp); }
  let on = 0, k = 0;
  return {
    group, inner, top: base + h,
    glow(v) { on = v ? 1 : 0; },
    update(dt) { k = ease(k, on, dt, 5); strip.material.color.set(rgb(color)).multiplyScalar(0.2 + 2.6 * k); if (lamp) lamp.intensity = 1.6 * k; },
  };
}

export function plinth(ctx, { r = 0.35, h = 1, material } = {}) {
  const { THREE } = ctx, pts = [[0, 0], [r * 1.25, 0], [r * 1.25, 0.06], [r, 0.1], [r * 0.9, h - 0.1], [r * 1.15, h - 0.06], [r * 1.15, h], [0, h]].map(([x, y]) => new THREE.Vector2(x, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), material || mat(ctx, { color: 0x111015, rough: 0.35, metal: 0.2 }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

// ---- dust in the light: points drifting slowly in a box ({ x: [a, b], y: [a, b], z: [a, b] })
export function dust(ctx, { count = 300, box = { x: [-1, 1], y: [0, 2.5], z: [-1, 1] }, color = 0xfff1d6, size = 0.0035, opacity = 0.5 } = {}) {
  const { THREE } = ctx, rand = ctx.rand(11), n = Math.round(count * [0.3, 0.7, 1][kit_tier(ctx.tier)]), p = new Float32Array(n * 3), v = new Float32Array(n * 3);
  const span = k => box[k][1] - box[k][0];
  for (let i = 0; i < n; i++) { p[i * 3] = box.x[0] + rand() * span('x'); p[i * 3 + 1] = box.y[0] + rand() * span('y'); p[i * 3 + 2] = box.z[0] + rand() * span('z'); for (let j = 0; j < 3; j++) v[i * 3 + j] = (rand() - 0.5) * 0.04; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const points = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  return {
    points, count: n,
    update(dt) {
      if (ctx.reduced) return;
      for (let i = 0; i < n * 3; i++) { p[i] += v[i] * dt; const k = 'xyz'[i % 3]; if (p[i] < box[k][0]) p[i] += span(k); else if (p[i] > box[k][1]) p[i] -= span(k); }
      g.attributes.position.needsUpdate = true;
    },
  };
}

// a light that casts shadows only where the device can afford it: at most 2 at tier 2, 1 at tier 1, none at tier 0
// (the count lives on ctx, so every call in one build shares it)
export function shadowCaster(ctx, light) {
  const slots = ctx.shadowSlots || (ctx.shadowSlots = { n: 0 }), max = [0, 1, 2][ctx.tier] || 0;
  if (slots.n >= max) { light.castShadow = false; return false; }
  slots.n++; light.castShadow = true;
  const s = ctx.tier >= 2 ? 2048 : 1024; light.shadow.mapSize.set(s, s); light.shadow.bias = -0.0004; light.shadow.normalBias = 0.02;
  return true;
}

// a stand-in canvas for node (the tests): drawing does nothing, sizes are kept
export function stubCanvas(w, h) {
  const ctx2d = new Proxy({}, { get: (_, k) => k === 'measureText' ? s => ({ width: String(s).length * 90 }) : k === 'canvas' ? { width: w, height: h } : () => {}, set: () => true });
  return { width: w, height: h, getContext: () => ctx2d, style: {} };
}
export function seeded(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ---- modelled props (ww/3d/models/<name>.glb, raea solids; by site-qa-e7 in rooms-kit.js, moved here so every scene shares them)
export function creased(ctx, geo, deg = 35) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (g !== geo) geo.dispose();
  const p = g.attributes.position.array, n = p.length / 9, fn = new Float32Array(n * 3), cos = Math.cos(deg * Math.PI / 180);
  for (let f = 0; f < n; f++) {
    const o = f * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
    let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; fn[f * 3] = x / l; fn[f * 3 + 1] = y / l; fn[f * 3 + 2] = z / l;
  }
  const key = i => `${Math.round(p[i] * 1e4)},${Math.round(p[i + 1] * 1e4)},${Math.round(p[i + 2] * 1e4)}`, at = new Map();
  for (let v = 0; v < n * 3; v++) { const k = key(v * 3); let a = at.get(k); if (!a) at.set(k, a = []); a.push(v); }
  const out = new Float32Array(n * 9);
  for (const vs of at.values()) for (const v of vs) {
    const f = (v / 3) | 0; let x = 0, y = 0, z = 0;
    for (const u of vs) { const h = (u / 3) | 0; if (fn[f * 3] * fn[h * 3] + fn[f * 3 + 1] * fn[h * 3 + 1] + fn[f * 3 + 2] * fn[h * 3 + 2] >= cos) { x += fn[h * 3]; y += fn[h * 3 + 1]; z += fn[h * 3 + 2]; } }
    const l = Math.hypot(x, y, z) || 1; out[v * 3] = x / l; out[v * 3 + 1] = y / l; out[v * 3 + 2] = z / l;
  }
  g.setAttribute('normal', new ctx.THREE.BufferAttribute(out, 3));
  return g;
}

// model(ctx, group, mats, {deg}): a loaded model's meshes take the scene's materials by name (mats[name], or mats['*']),
// creased normals, shadows both ways. Returns { group, parts: {name: mesh}, geos: [geometries to dispose] }.
export function model(ctx, group, mats, { deg = 35, cast = true, receive = true } = {}) {
  const parts = {}, geos = [];
  group.traverse(o => { if (!o.isMesh) return; o.geometry = creased(ctx, o.geometry, deg); geos.push(o.geometry);
    o.material = mats[o.name] || mats['*']; o.castShadow = cast; o.receiveShadow = receive; parts[o.name] = o; });
  return { group, parts, geos };
}

// neonModel(ctx, group, { color, buzz, word }): a modelled neon sign (a raea solid with parts `tube` and `board`, see
// models/src/shop-neon-*.ts) lit as neon: the tube glows in its colour (the bloom carries it), the board stays dark, a
// small light spills the colour on the wall. Same api as neonText: { group, light, set(on), update(dt, t) }.
export function neonModel(ctx, group, { color = [255, 64, 112], buzz = 0, word = 'neon', power = 1.8, spill = 0 } = {}) {
  const { THREE } = ctx, col = new THREE.Color(rgb(color));
  const tube = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.35), emissive: col, emissiveIntensity: power, roughness: 0.35 });
  const board = mat(ctx, { color: 0x3a3440, rough: 0.7, metal: 0.3 });   // dark slate, not black: the albedo floor
  model(ctx, group, { tube, board }, { cast: false });
  const light = spill ? new THREE.PointLight(col, spill, 3.5, 2) : null; if (light) { light.position.set(0, 0, 0.3); group.add(light); }   // a spill on the wall only if asked (it washes the letters out in the dots)
  let on = 1, k = 1;
  return {
    group, light,
    set(v) { on = v ? 1 : 0; },
    update(dt, time) {
      k = ease(k, on, dt, 10);
      let e = k;
      if (buzz && !ctx.reduced && on) { const s = Math.floor(time * 16), q = hashf(s, word.length); if (q < buzz) e *= 0.15 + 2 * q; }
      tube.emissiveIntensity = power * (0.08 + 0.92 * e); if (light) light.intensity = spill * e;
    },
  };
}

// ---- motion: the rooms alive (owner 12-07: "alive with activity"). Every helper runs on the scene's motion time, which
// the engine freezes on one good frame under prefers-reduced-motion and in a still (?still=1; ?still=1&live=1 lets it run,
// for gate (f)'s 4-frame capture). Nothing is a plain sine: noise and hashed schedules, each element its own seed, so
// nothing visibly repeats inside ~20 s. Rule of thumb at ~115 dots across: a move under 2-3 dots or a light change under
// ~15% is invisible; move light rather than geometry.
// motion(ctx): the shared state. time: the shader uniform every helper reads; rtH: the scene target's height in pixels
// (points are sized in it); ticks: per-frame functions; shed: particle systems the governor may thin (never a hero).
export function motion(ctx) {
  if (!ctx.motion) ctx.motion = { time: { value: 0 }, rtH: { value: 512 }, ticks: [], shed: [], share: 1, t: 0,
    tick(t) { this.t = t; this.time.value = t; for (const f of this.ticks) f(t); },
    thin(share) { this.share = share; for (const s of this.shed) s.setShare(share); } };
  return ctx.motion;
}
const hash1 = (n, seed = 0) => { const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); };
// noise(seed): smooth value noise, t -> 0..1, three octaves at unrelated rates (never periodic in practice)
export function noise(seed = 1) {
  const v = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash1(i, seed) * (1 - u) + hash1(i + 1, seed) * u; };
  return t => v(t) * 0.55 + v(t * 2.37 + 17.1) * 0.3 + v(t * 5.13 + 41.7) * 0.15;
}
// flicker: a light's multiplier at time t. depth: how far the noise pulls it down (0.25 = up to 25%); rate: wobbles a
// second; drop: drop-outs a second on average (a neon letter dying for a moment), each dropLen long, down to `floor`
export function flicker({ seed = 1, rate = 6, depth = 0.25, drop = 0, dropLen = 0.14, floor = 0.08 } = {}) {
  const n = noise(seed);
  return t => { const m = 1 - depth * n(t * rate); return drop > 0 && hash1(Math.floor(t / dropLen), seed + 5) < drop * dropLen ? m * floor : m; };
}
// blink: an on/off schedule. Each cycle `on` s lit and `off` s dark, every length jittered by up to `jitter` of itself
// from a hash of the cycle, so two blinkers with different seeds drift apart and never lock
export function blink({ seed = 1, on = 0.4, off = 1.6, jitter = 0.5 } = {}) {
  const L = on + off, s0 = hash1(-1, seed) * L;
  return t => { const x = t + s0, k = Math.floor(x / L), y = x - k * L, a = off * jitter * hash1(k, seed), d = on * (1 + jitter * (hash1(k + 0.5, seed) - 0.5)); return y >= a && y < a + d ? 1 : 0; };
}
// sway(ctx, material, opts): bends a hanging thing in its vertex shader (no geometry rebuilt): every vertex moves along
// `dir` (local) by amp x weight x a sum of two waves travelling across `across` (local axis) at unrelated rates, the
// weight rising from 0 at the fixed edge: `hang: 'top'` (a curtain: uv.y 1 fixed), 'bottom' (a plant, a flag pole), or
// 'none' (all of it). The normals tilt with the bend, so the light on it moves too, which is what reads through the dots.
const SWAYED = new WeakSet(), GLINTED = new WeakMap();
export function sway(ctx, material, { amp = 0.05, speed = 0.6, wave = 2.2, hang = 'top', dir = [0, 0, 1], across = 0, seed = 1 } = {}) {
  if (SWAYED.has(material)) return material;   // once a material (a second would redefine its uniform); a WeakSet, as a clone copies userData but not the hook
  SWAYED.add(material);
  const M = motion(ctx), ph = (hash1(seed, 3) * 6.283).toFixed(3), D = `vec3(${dir.map(v => (+v).toFixed(3)).join(',')})`;
  const w = hang === 'top' ? '(1.0 - uv.y)' : hang === 'bottom' ? 'uv.y' : '1.0', X = ['position.x', 'position.y', 'position.z'][across];
  const f = `(sin(${X} * ${(+wave).toFixed(3)} + uSwayT * ${(+speed).toFixed(3)} + ${ph}) * 0.62 + sin(${X} * ${(wave * 0.61).toFixed(3)} - uSwayT * ${(speed * 1.618).toFixed(3)} + ${ph} * 1.7) * 0.38)`;
  const df = `(cos(${X} * ${(+wave).toFixed(3)} + uSwayT * ${(+speed).toFixed(3)} + ${ph}) * ${(wave * 0.62).toFixed(3)} + cos(${X} * ${(wave * 0.61).toFixed(3)} - uSwayT * ${(speed * 1.618).toFixed(3)} + ${ph} * 1.7) * ${(wave * 0.61 * 0.38).toFixed(3)})`;
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uSwayT = M.time;
    sh.vertexShader = 'uniform float uSwayT;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n  { float sw = ${(+amp).toFixed(4)} * ${w}; vec3 ax = vec3(0.0); ax[${across}] = 1.0; objectNormal = normalize(objectNormal - ax * sw * ${df} * dot(objectNormal, ${D})); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n  transformed += ${D} * ${(+amp).toFixed(4)} * ${w} * ${f};`);
  };
  material.customProgramCacheKey = () => `${prevKey()}|sway:${amp}:${speed}:${wave}:${hang}:${dir}:${across}:${seed}`;
  material.needsUpdate = true;
  return material;
}
// particles(ctx, opts): motes, bubbles, sparks, smoke, stars. Points whose whole motion is in the vertex shader (drift,
// wrap round the box, wobble, twinkle); count is cut by tier, and the governor may thin them (they are shed first).
// box: { x: [a, b], y: [a, b], z: [a, b] } in the parent's space; drift: units a second (wraps); wobble: amplitude;
// size: world units (never under ~1 dot); twinkle: 0..1 brightness wobble; fade: 'none' | 'top' (fade out toward the top,
// smoke, bubbles); power: brightness (additive, not tone-mapped, so a bright mote blooms)
export function particles(ctx, { count = 120, box = { x: [-1, 1], y: [0, 2], z: [-1, 1] }, drift = [0, 0.05, 0], wobble = 0.04,
  size = 0.03, color = [255, 236, 200], power = 1.2, twinkle = 0.6, fade = 'none', seed = 1, name = 'particles' } = {}) {
  const { THREE } = ctx, M = motion(ctx), rand = seeded(seed), n = Math.max(1, Math.round(count * [0.35, 0.7, 1][kit_tier(ctx.tier)]));
  const a = new Float32Array(n * 3), b = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) a[i * 3 + j] = rand(); b[i * 3] = rand() * 6.283; b[i * 3 + 1] = 0.6 + rand() * 0.8; b[i * 3 + 2] = 0.7 + rand() * 0.6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(b, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3((box.x[0] + box.x[1]) / 2, (box.y[0] + box.y[1]) / 2, (box.z[0] + box.z[1]) / 2), Math.hypot(box.x[1] - box.x[0], box.y[1] - box.y[0], box.z[1] - box.z[0]));
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: M.time, uH: M.rtH, uLo: { value: v3(box.x[0], box.y[0], box.z[0]) }, uSpan: { value: v3(box.x[1] - box.x[0], box.y[1] - box.y[0], box.z[1] - box.z[0]) },
      uDrift: { value: v3(...drift) }, uWob: { value: wobble }, uSize: { value: size }, uTw: { value: twinkle }, uCol: { value: new THREE.Color(rgb(color)).multiplyScalar(power) }, uFade: { value: fade === 'top' ? 1 : 0 } },
    vertexShader: `uniform float uT, uH, uWob, uSize, uTw, uFade; uniform vec3 uLo, uSpan, uDrift; attribute vec3 aSeed; varying float vA;
      void main(){ vec3 u = fract(position + uDrift * aSeed.y * uT / max(uSpan, vec3(1e-3)));
        vec3 p = uLo + u * uSpan + uWob * vec3(sin(uT * 0.7 * aSeed.z + aSeed.x), sin(uT * 0.53 * aSeed.y + aSeed.x * 1.3), cos(uT * 0.61 * aSeed.z + aSeed.x * 0.7));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = min(max(uSize * aSeed.z * projectionMatrix[1][1] * uH * 0.5 / max(0.05, -mv.z), 2.2), max(2.2, uH * 0.03));   // never under a dot, never a blot
        vA = (1.0 - uTw * (0.5 + 0.5 * sin(uT * 2.3 * aSeed.y + aSeed.x * 3.0))) * mix(1.0, 1.0 - u.y, uFade) * smoothstep(0.3, 0.9, -mv.z); }   // (fades out right at the lens)`,
    fragmentShader: `uniform vec3 uCol; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d); if (r > 0.25) discard; gl_FragColor = vec4(uCol * vA * (1.0 - r * 3.0), 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const points = new THREE.Points(g, m); points.name = name; points.frustumCulled = true;
  const sys = { points, count: n, live: n, setShare(s) { this.live = Math.max(0, Math.round(n * s)); g.setDrawRange(0, this.live); } };
  M.shed.push(sys);
  return sys;
}
// glint(ctx, material, opts): a band of light that sweeps across a surface now and then (glass, brass, lacquer, a wet
// floor). The band runs along world `dir`, `width` wide, crossing `from`..`to` (world units along dir) in `cross` s, every
// `every` s on average (hashed, irregular). Its colour is added to the surface's emission.
export function glint(ctx, material, { dir = [1, 0.4, 0], from = -2, to = 2, width = 0.25, cross = 0.9, every = 6, color = [255, 240, 210], power = 1.4, seed = 1 } = {}) {
  if (GLINTED.has(material)) return GLINTED.get(material);   // once a material
  const { THREE } = ctx, M = motion(ctx), D = new THREE.Vector3(...dir).normalize(), u = { pos: { value: -1e4 } };
  let k = -1, start = 0;
  M.ticks.push(t => {   // the schedule: cycle k starts at a hashed time inside its own slot of `every` s
    const kk = Math.floor(t / every); if (kk !== k) { k = kk; start = (kk + 0.15 + 0.6 * hash1(kk, seed)) * every; }
    const x = (t - start) / cross; u.pos.value = x >= 0 && x <= 1 ? from + (to - from) * x : -1e4;
  });
  const C = `vec3(${new THREE.Color(rgb(color)).multiplyScalar(power).toArray().map(v => v.toFixed(3)).join(',')})`, Dv = `vec3(${D.toArray().map(v => v.toFixed(3)).join(',')})`;
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uGlint = u.pos;
    sh.vertexShader = 'varying vec3 vGlintW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  #ifdef USE_INSTANCING\n  vGlintW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n  #else\n  vGlintW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  #endif');
    sh.fragmentShader = 'uniform float uGlint; varying vec3 vGlintW;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>\n  totalEmissiveRadiance += ${C} * (1.0 - smoothstep(0.0, ${(width / 2).toFixed(3)}, abs(dot(vGlintW, ${Dv}) - uGlint)));`);
  };
  material.customProgramCacheKey = () => `${prevKey()}|glint:${dir}:${width}:${C}`;   // (the colour is baked into the source)
  material.needsUpdate = true; GLINTED.set(material, u);
  return u;
}

// ---- the city (owner 12-08: "each room ... a penthouse suite with panoramic views of the city"; site-street, from the
// street's dusk): one shared city every place can look out at. kit.city(ctx, opts) returns { group, sunDir, club,
// update(dt, t), status(), dispose() }; add `group` to the scene's root and call `update` from the scene's update.
// Dusk into blue hour (time 0..1): the sky is a light source, never black. Depth in layers, nearest first:
//   near  the rooftop-club tower (the landmark every room can see): a lit tower, the club's glass box on top, three
//         searchlights sweeping the sky, a red beacon; and windows that switch on and off
//   mid   towers modelled as instanced boxes with a window texture, red beacons blinking on their roofs
//   far   two rings of flat cards, skylines with lit windows, hazier with distance
//   sky   a gradient dome with the sun's glow at the horizon, stars, an aircraft crossing with its strobe; the sea (optional)
//         with the sun's road on it
// It casts no light and adds no lights (rooms keep their light budget); it is all emission and is fogged by nothing.
// opts: facing (radians: the bearing the city lies toward, 0 = -z), height (the viewer's height above the city's ground,
//   metres: 0 in the street, 60 in a penthouse), time (0 dusk .. 1 blue hour), sea (true: water from `shore` metres out),
//   shore, arc (degrees each side of `facing` the city spans), mid { count, near, far }, far ([d1, d2] card distances),
//   club ({ at: [x, z] local, h, w, d } or false), sunAz (radians from `facing`, + right), stars (count), seed, sky ('gulf', the default: the home page's gulf.dusk stops; 'time': the older blend)
// Its parts are named (city-sky, city-sun, city-sea, city-sun-road, city-far, city-mid, city-club, city-searchlights,
// city-beacons, city-aircraft, city-stars) so a scene can list them in its inventory. 5 textures, ~3.6k triangles; the
// tower windows are one emissive texture (lit and dark panes), the beacons and the aircraft blink, the searchlights sweep.
export function city(ctx, { facing = 0, height = 0, time = 0, sea = true, shore = 60, arc = 75, mid = {}, far = [360, 560], club = {}, sunAz = -0.19, stars = 260, seed = 7, sky: skyKind = 'gulf' } = {}) {
  const { THREE } = ctx, M = motion(ctx), rand = seeded(seed), group = new THREE.Group(), ups = [], G = -height;   // G: the city's ground in the group's space
  group.name = 'city'; group.rotation.y = facing;
  const lin = (c, k = 1) => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace).multiplyScalar(k);
  const named = (o, n) => { o.name = n; return o; };
  const T = clamp(time, 0, 1), mix3 = (a, b) => a.map((v, i) => v + (b[i] - v) * T);
  const sunDirL = new THREE.Vector3(Math.sin(sunAz) * Math.cos(0.035), Math.sin(0.035), -Math.cos(sunAz) * Math.cos(0.035));
  // ---- the sky
  const C = { hor: mix3([1.0, 0.5, 0.2], [0.55, 0.34, 0.42]), rose: mix3([0.66, 0.26, 0.4], [0.34, 0.2, 0.42]), vio: mix3([0.26, 0.15, 0.46], [0.14, 0.12, 0.38]), top: mix3([0.08, 0.09, 0.26], [0.05, 0.07, 0.2]) };
  const v3 = a => `vec3(${a.map(x => x.toFixed(3)).join(',')})`;
  // sky 'gulf' (the default; owner 12-08: "whole site must be cohesive"): the home page's gulf.dusk stops (ww/portal/scenes/kit.js
  // SKY, top 0 .. horizon 1) laid from straight up (h .55+) down to the horizon, so stepping from home into the building's
  // windows is one sky; `time` dims it a little toward blue hour. sky 'time' keeps the older blend
  const GULF = [[0, 34, 24, 74], [0.3, 78, 46, 128], [0.55, 164, 62, 128], [0.75, 232, 98, 80], [0.9, 250, 150, 62], [1, 255, 196, 96]];
  const L = (c, k) => c.map(v => Math.pow(v / 255, 2.2) * k), GK = 0.75 * (1 - 0.35 * T), GLOW = L([255, 186, 92], 1);
  const gulf = `float u = 1.0 - clamp(h / 0.55, 0.0, 1.0); vec3 c = ${v3(L(GULF[0].slice(1), GK))};` + GULF.slice(1).map((g, i) => ` c = mix(c, ${v3(L(g.slice(1), GK))}, smoothstep(${GULF[i][0].toFixed(2)}, ${g[0].toFixed(2)}, u));`).join('');
  const skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSun: { value: sunDirL.clone() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uSun; varying vec3 vD;
      void main(){ float h = clamp(vD.y, -0.2, 1.0), s = max(dot(vD, uSun), 0.0);
        ${skyKind === 'gulf' ? gulf : `vec3 c = mix(${v3(C.hor)}, ${v3(C.rose)}, smoothstep(0.0, 0.09, h)); c = mix(c, ${v3(C.vio)}, smoothstep(0.07, 0.32, h)); c = mix(c, ${v3(C.top)}, smoothstep(0.3, 0.9, h));`}
        c += ${skyKind === 'gulf' ? v3(GLOW) : 'vec3(1.0, 0.6, 0.26)'} * (pow(s, 6.0) * 0.22 + pow(s, 60.0) * 0.3) * (1.0 - smoothstep(0.0, 0.4, h)) * ${(1 - 0.7 * T).toFixed(3)};
        if (vD.y < 0.0) c = mix(c, vec3(0.2, 0.15, 0.3), smoothstep(0.0, 0.05, -vD.y));
        gl_FragColor = vec4(c * 0.95, 1.0); }` });
  const sky = named(new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), skyM), 'city-sky'); sky.renderOrder = -10; sky.frustumCulled = false; group.add(sky);
  const sun = named(new THREE.Mesh(new THREE.CircleGeometry(15, 32), new THREE.MeshBasicMaterial({ color: lin([255, 218, 160], 0.95 * (1 - T)), toneMapped: false, fog: false })), 'city-sun');
  sun.position.copy(sunDirL).multiplyScalar(650); sun.lookAt(0, 0, 0); sun.visible = T < 0.9; group.add(sun);
  // ---- the sea and the sun's road on it
  const texs = [];
  if (sea) {
    const seaM = mat(ctx, { color: 0x4c5c90, rough: 0.85 });
    const w = named(new THREE.Mesh(new THREE.PlaneGeometry(1600, 900), seaM), 'city-sea'); w.rotation.x = -Math.PI / 2; w.position.set(0, G - 0.35, -shore - 450); w.receiveShadow = true; group.add(w);
    const rt = tex(ctx, 128, 512, (c, W, H) => { const r = seeded(seed + 1); c.clearRect(0, 0, W, H); for (let i = 0; i < 2600; i++) { const y = Math.pow(r(), 0.7) * H, sp = 0.08 + 0.42 * (y / H), x = W / 2 + (r() + r() + r() - 1.5) * sp * W * 0.6; c.fillStyle = `rgba(255,255,255,${(0.25 + 0.75 * r()).toFixed(2)})`; c.fillRect(x, y, 2 + 4 * (y / H), 1 + (y / H) * 2); } }); texs.push(rt);
    const rm = new THREE.MeshBasicMaterial({ map: rt, color: lin([255, 196, 120], 0.9 * (1 - 0.6 * T)), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const road = named(new THREE.Mesh(new THREE.PlaneGeometry(70, 600), rm), 'city-sun-road'); road.rotation.x = -Math.PI / 2; road.rotation.z = -sunAz; road.position.set(Math.sin(sunAz) * (shore + 300), G - 0.33, -Math.cos(sunAz) * (shore + 300)); group.add(road);
    ups.push(t => { rt.offset.y = (t * 0.013) % 1; rm.opacity = 0.75 + 0.25 * Math.sin(t * 1.9) * Math.sin(t * 0.71 + 1); });   // the road glitters
  }
  // ---- windows: one texture of lit and dark panes, used by every tower (emission), lit warm or cool
  const winTex = tex(ctx, 256, 512, (c, W, H) => { const r = seeded(seed + 2); c.fillStyle = '#585070'; c.fillRect(0, 0, W, H);
    for (let y = 6; y < H; y += 16) for (let x = 5; x < W; x += 12) { const on = r() < 0.42, warm = r() < 0.7; c.fillStyle = on ? (warm ? `rgb(255,${180 + r() * 40 | 0},${110 + r() * 40 | 0})` : 'rgb(160,205,255)') : '#2a2840'; c.fillRect(x, y, 7, 10); } }); texs.push(winTex);
  winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
  const towerM = new THREE.MeshStandardMaterial({ color: 0x7c76a4, roughness: 0.6, map: winTex, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.55 });
  // ---- far: two rings of flat skyline cards, hazier with distance
  const cardTex = k => tex(ctx, 1024, 256, (c, W, H) => { const r = seeded(seed + 10 + k); c.clearRect(0, 0, W, H); let x = 0;
    while (x < W) { const w = 18 + r() * 46, h = H * (0.18 + 0.75 * Math.pow(r(), 1.6)); c.fillStyle = k ? '#7a6890' : '#5c5078'; c.fillRect(x, H - h, w, h);
      if (r() < 0.25) c.fillRect(x + w * 0.45, H - h - 14, 3, 14);
      for (let y = H - h + 5; y < H - 3; y += 7) for (let q = x + 3; q < x + w - 3; q += 6) if (r() < 0.35) { c.fillStyle = r() < 0.7 ? 'rgba(255,200,130,0.95)' : 'rgba(170,210,255,0.9)'; c.fillRect(q, y, 3, 3); }
      x += w + r() * 6; } });
  const farG = named(new THREE.Group(), 'city-far'); group.add(farG);
  far.forEach((D, k) => { const t_ = cardTex(k); texs.push(t_); const m = new THREE.MeshBasicMaterial({ map: t_, color: lin(k ? [210, 170, 200] : [255, 230, 240], k ? 0.55 : 0.75), transparent: true, alphaTest: 0.05, depthWrite: false, fog: false, toneMapped: false });
    const span = arc * Math.PI / 180, n = Math.max(1, Math.ceil(span * 2 / 0.9)), step = span * 2 / n;
    for (let i = 0; i < n; i++) { const a = -span + step * (i + 0.5), w = 2 * D * Math.tan(step / 2) * 1.06, h = w / 4 * 1.1;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(Math.sin(a) * D, G + h / 2 - 2, -Math.cos(a) * D); p.rotation.y = -a; p.renderOrder = -9 + k; farG.add(p); } });
  // ---- mid: instanced towers in an arc, beacons on the tallest
  const MID = { count: 26, near: 110, far: 240, ...mid }, n = Math.max(4, Math.round(MID.count * [0.5, 0.8, 1][clamp(Math.round(ctx.tier) || 0, 0, 2)]));
  const tb = new THREE.BoxGeometry(1, 1, 1); tb.translate(0, 0.5, 0);
  const midI = named(new THREE.InstancedMesh(tb, towerM, n), 'city-mid'), q = new THREE.Object3D(), tops = [];
  for (let i = 0; i < n; i++) { const a = (rand() * 2 - 1) * arc * Math.PI / 180, D = MID.near + rand() * (MID.far - MID.near), h = 30 + 90 * Math.pow(rand(), 1.4), w = 14 + rand() * 18;
    q.position.set(Math.sin(a) * D, G, -Math.cos(a) * D); q.rotation.set(0, -a + (rand() - 0.5) * 0.5, 0); q.scale.set(w, h, w * (0.7 + rand() * 0.6)); q.updateMatrix(); midI.setMatrixAt(i, q.matrix);
    if (h > 70) tops.push(new THREE.Vector3(q.position.x, G + h + 1.5, q.position.z)); }
  midI.castShadow = false; midI.receiveShadow = false; group.add(midI);
  // ---- near: the rooftop-club tower, the landmark
  const out = { group, club: null, searchlights: null };
  const beams = [];
  if (club) {
    const CL = { at: [40, -150], h: 60, w: 18, d: 18, ...club }, [cx, cz] = CL.at, top = G + CL.h;
    const cg = named(new THREE.Group(), 'city-club'); group.add(cg);
    const body = new THREE.Mesh(new THREE.BoxGeometry(CL.w, CL.h, CL.d), towerM); body.position.set(cx, G + CL.h / 2, cz); cg.add(body);
    // (the body's UVs repeat its windows by its size: a pane about 1.5 m wide, 3 m tall)
    { const uv = body.geometry.attributes.uv, P = body.geometry.parameters, S = [[P.depth, P.height], [P.depth, P.height], [P.width, P.depth], [P.width, P.depth], [P.width, P.height], [P.width, P.height]];
      for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * S[f][0] / 30, uv.getY(i) * S[f][1] / 96); } }
    body.castShadow = true; body.receiveShadow = true;
    const glassBox = new THREE.Mesh(new THREE.BoxGeometry(CL.w * 0.6, 2.8, CL.d * 0.6), new THREE.MeshBasicMaterial({ color: lin([200, 80, 255], 1.1), toneMapped: false })); glassBox.position.set(cx, top + 1.9, cz); cg.add(glassBox);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(CL.w * 0.66, 0.2, CL.d * 0.66), mat(ctx, { color: 0xdccab6, rough: 0.7 })); lid.position.set(cx, top + 3.4, cz); cg.add(lid);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(CL.w + 0.6, 0.5, CL.d + 0.6), mat(ctx, { color: 0xdccab6, rough: 0.7 })); cornice.position.set(cx, top + 0.25, cz); cg.add(cornice);
    tops.push(new THREE.Vector3(cx, top + 3.8, cz));
    // searchlights: three long beams from the roof, sweeping the sky (a hero motion: never thinned)
    const bt = tex(ctx, 32, 256, (c, W, H) => { for (let y = 0; y < H; y++) { const a = Math.pow(y / H, 1.4); for (let x = 0; x < W; x++) { const e = 1 - Math.pow(Math.abs(x / (W - 1) - 0.5) * 2, 2); c.fillStyle = `rgba(255,255,255,${(a * e).toFixed(3)})`; c.fillRect(x, y, 1, 1); } } }); texs.push(bt);
    const bm = new THREE.MeshBasicMaterial({ map: bt, color: lin([210, 220, 255], 0.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
    const sl = named(new THREE.Group(), 'city-searchlights'); group.add(sl);
    const lampM = new THREE.MeshBasicMaterial({ color: lin([230, 236, 255], 3), toneMapped: false });
    [[-0.25, 0.25, 0.0, 0.29], [0.25, 0.25, 2.1, 0.21], [0, -0.25, 4.0, 0.25]].forEach(([dx, dz, ph, sp]) => {
      const pivot = new THREE.Group(); pivot.position.set(cx + dx * CL.w, top + 3.6, cz + dz * CL.d); sl.add(pivot);
      const g = new THREE.ConeGeometry(4, 90, 18, 1, true); g.translate(0, -45, 0); g.rotateX(Math.PI); pivot.add(new THREE.Mesh(g, bm));
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.6, 12), lampM); lamp.position.copy(pivot.position).y -= 0.2; sl.add(lamp);
      beams.push({ pivot, ph, sp });
    });
    out.club = { top: new THREE.Vector3(cx, top, cz), body };
    out.searchlights = sl;
  }
  const sweep = t => { for (const b of beams) { b.pivot.rotation.set(-0.35 + 0.22 * Math.sin(t * b.sp * 0.7 + b.ph), t * b.sp + b.ph, 0.32 * Math.sin(t * b.sp + b.ph), 'YXZ'); } };
  sweep(7.3);
  // ---- beacons: red lamps on the tall roofs, each on its own slow blink
  const bG = named(new THREE.Group(), 'city-beacons'); group.add(bG);
  const beacons = tops.slice(0, 8).map((p, i) => { const m = new THREE.MeshBasicMaterial({ color: lin([255, 60, 50], 3), toneMapped: false, fog: false }), s = new THREE.Mesh(new THREE.SphereGeometry(0.6 + p.distanceTo(new THREE.Vector3()) * 0.004, 8, 6), m); s.position.copy(p); bG.add(s); return { m, b: blink({ seed: seed * 13 + i, on: 0.5, off: 1.3, jitter: 0.4 }) }; });
  // ---- the aircraft: a white strobe and a red lamp crossing high over the city, now and then
  const air = named(new THREE.Group(), 'city-aircraft'); group.add(air);
  const strobeM = new THREE.MeshBasicMaterial({ color: lin([255, 255, 255], 4), toneMapped: false, fog: false }), navM = new THREE.MeshBasicMaterial({ color: lin([255, 70, 60], 3), toneMapped: false, fog: false });
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 6), strobeM), nav = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), navM); nav.position.x = 4; air.add(strobe, nav);
  const flyAt = t => { const k = (t / 46) % 1; air.position.set(-420 + 840 * k, G + 150 + height * 0.3 + 30 * Math.sin(k * 3), -420); strobe.visible = (t % 1.3) < 0.09; };
  flyAt(7.3);
  // ---- stars
  const st = particles(ctx, { count: stars, box: { x: [-500, 500], y: [140, 520], z: [-650, 100] }, drift: [0, 0, 0], wobble: 0, size: 2.4, color: [235, 230, 255], power: 1.4 * (0.6 + 0.4 * T), twinkle: 0.85, seed: seed + 41, name: 'city-stars' });
  group.add(st.points);
  let lit = 0;
  ups.push(t => { sweep(t); flyAt(t); lit = 0; for (const b of beacons) { const v = b.b(t); b.m.color.setRGB(1, 0.05, 0.04).multiplyScalar(0.25 + 2.8 * v); lit += v; } });
  return Object.assign(out, {
    sunDir: sunDirL.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), facing), stars: st, sky, textures: texs,
    update(dt, t) { if (ctx.reduced) return; for (const u of ups) u(t); },
    status: () => `stars ${st.live} · searchlights ${beams.length}`,
    dispose() { group.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); }); for (const t of texs) t.dispose(); },
  });
}

// ---- surfaces with texture (owner 12-08: "give everything more texture at that finer size"; brief ww-3d-fixed-view,
// Update). kit.surface(ctx, kind, opts) returns a MeshStandardMaterial whose colour, relief (a bump map, so the key light
// rakes across it) and roughness all come from one drawing: the features are laid out once (seeded) and drawn twice, as
// colour and as height. Sized for the 260-dot view: a 512 px tile spans `tile` metres (1 by default: 2 mm a texel), so
// joints, grain and weave land at 2-6 dots on a phone at room distances. kinds:
//   wood     planks `plank` m wide, dark joints, a tone per plank, long grain, the odd knot          (floors, panelling)
//   plaster  a soft mottle and a few hairline cracks                                                  (walls, ceilings)
//   panel    plaster with recessed panels `panel` [w, h] m, a lit upper lip and a shaded lower edge   (feature walls)
//   fabric   a fine weave and a nap that catches the light in streaks                                (rugs, curtains, seats)
//   metal    brushed streaks and faint scratches; metal 0.85                                          (brass, steel)
// opts: tone [r,g,b] (sRGB base colour; it is the albedo, so keep the floor), repeat [u, v] (tiles across the surface),
// tile, rough, bump (relief strength), seed. Two textures a material; one material per distinct (kind, opts), shared.
// Contact shading and worn edges stay the scene's (they depend on what touches what in its one view).
export function surface(ctx, kind, { tone = [150, 120, 96], repeat = [1, 1], tile = 1, rough, bump, seed = 1, plank = 0.16, panel = [0.6, 0.9] } = {}) {
  const { THREE } = ctx, cache = ctx._surfaces || (ctx._surfaces = new Map());
  const key = JSON.stringify([kind, tone, repeat, tile, rough, bump, seed, plank, panel]);
  if (cache.has(key)) return cache.get(key);
  const N = 512, px = N / tile, R = seeded(seed * 977 + 13), F = [];   // F: the features, drawn twice
  const shade = (k, a = 1) => [tone[0] * k, tone[1] * k, tone[2] * k, a];
  const rect = (x, y, w, h, k, hv, a = 1) => F.push({ x, y, w, h, k, hv, a });
  if (kind === 'wood') {
    const pw = Math.max(6, plank * px);
    for (let x = 0, i = 0; x < N; x += pw, i++) {
      const pk = 0.78 + R() * 0.44; rect(x, 0, pw, N, pk, 0.62);
      for (let g = 0; g < pw * 0.5; g++) { const gx = x + R() * pw; rect(gx, 0, 2 + R() * 3, N, pk * (R() < 0.5 ? 0.8 : 1.16), 0.5 + R() * 0.2, 0.5); }   // grain
      if (R() < 0.4) { const ky = R() * N, kx = x + pw * (0.25 + R() * 0.5); rect(kx - 8, ky - 11, 16, 22, 0.55, 0.35); }   // a knot
      rect(x, 0, 7, N, 0.38, 0.05);   // the joint along the plank (a dot wide at room distance)
      for (let y = R() * N * 0.5; y < N; y += N * (0.45 + R() * 0.5)) rect(x, y, pw, 6, 0.42, 0.06);   // the butt joints
    }
  } else if (kind === 'plaster' || kind === 'panel') {
    rect(0, 0, N, N, 1, 0.6);
    for (let i = 0; i < 700; i++) { const s = 10 + R() * 30; rect(R() * N, R() * N, s, s * (0.6 + R() * 0.8), 0.82 + R() * 0.36, 0.4 + R() * 0.4, 0.3); }   // mottle
    for (let i = 0; i < 4; i++) { let x = R() * N, y = R() * N; for (let k = 0; k < 50; k++) { rect(x, y, 4, 4, 0.72, 0.25, 0.7); x += (R() - 0.5) * 8; y += 3 + R() * 3; } }   // cracks
    if (kind === 'panel') {
      const pw = panel[0] * px, ph = panel[1] * px, m = Math.max(4, 0.04 * px);
      for (let x = 0; x < N; x += pw) for (let y = 0; y < N; y += ph) {
        rect(x + m, y + m, pw - 2 * m, 7, 1.25, 0.95); rect(x + m, y + m, 7, ph - 2 * m, 1.15, 0.9);   // the lit lip (top, left)
        rect(x + m, y + ph - m - 7, pw - 2 * m, 7, 0.6, 0.15); rect(x + pw - m - 7, y + m, 7, ph - 2 * m, 0.7, 0.2);   // the shaded edge
        rect(x + m + 7, y + m + 7, pw - 2 * m - 14, ph - 2 * m - 14, 0.95, 0.45, 0.6);   // the recess
      }
    }
  } else if (kind === 'fabric') {
    rect(0, 0, N, N, 1, 0.5);
    for (let y = 0; y < N; y += 6) rect(0, y, N, 3, R() < 0.5 ? 0.84 : 1.12, 0.3 + R() * 0.4, 0.6);   // weft
    for (let x = 0; x < N; x += 6) rect(x, 0, 3, N, R() < 0.5 ? 0.86 : 1.1, 0.35 + R() * 0.4, 0.5);   // warp
    for (let i = 0; i < 50; i++) rect(R() * N, 0, 8 + R() * 24, N, R() < 0.5 ? 0.8 : 1.2, 0.5, 0.3);   // the nap's streaks
  } else if (kind === 'metal') {
    rect(0, 0, N, N, 1, 0.55);
    for (let i = 0; i < 300; i++) rect(0, R() * N, N, 2 + R() * 3, 0.8 + R() * 0.4, 0.4 + R() * 0.3, 0.35);   // brushing
    for (let i = 0; i < 30; i++) { const x = R() * N, y = R() * N, l = 30 + R() * 80; rect(x, y, l, 3, 1.3, 0.25, 0.6); }   // scratches
  } else throw new Error(`kit.surface: no kind ${kind}`);
  const draw = asHeight => (c, W, H) => { for (const f of F) {
    const col = asHeight ? [f.hv * 255, f.hv * 255, f.hv * 255] : shade(f.k);
    c.fillStyle = `rgba(${col.slice(0, 3).map(v => Math.max(0, Math.min(255, Math.round(v)))).join(',')},${f.a})`; c.fillRect(f.x, f.y, f.w, f.h); } };
  const map = tex(ctx, N, N, draw(false), { repeat }), hmap = tex(ctx, N, N, draw(true), { repeat, srgb: false });
  if (repeat[0] === 1 && repeat[1] === 1) for (const t of [map, hmap]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const metal = kind === 'metal' ? 0.85 : 0;
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map, bumpMap: hmap, bumpScale: bump ?? { wood: 1.2, plaster: 0.6, panel: 1.6, fabric: 0.8, metal: 0.4 }[kind], roughnessMap: hmap, roughness: rough ?? { wood: 0.7, plaster: 0.95, panel: 0.9, fabric: 1, metal: 0.45 }[kind], metalness: metal });
  m.name = `surface-${kind}`; cache.set(key, m); return m;
}
