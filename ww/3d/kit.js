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
  if (side === 'double') m.side = THREE.DoubleSide;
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
    const b = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, height * 1.15, 0.02), mat(ctx, { color: 0x0c0a10, rough: 0.8 }));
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
export function caseBox(ctx, { w = 0.5, h = 0.6, d = 0.4, base = 0.9, color = [255, 214, 150], lamp: withLamp = false } = {}) {
  const { THREE } = ctx, group = new THREE.Group();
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
export function dust(ctx, { count = 300, box = { x: [-1, 1], y: [0, 2.5], z: [-1, 1] }, color = 0xfff1d6, size = 0.012 } = {}) {
  const { THREE } = ctx, rand = ctx.rand(11), n = Math.round(count * [0.3, 0.7, 1][kit_tier(ctx.tier)]), p = new Float32Array(n * 3), v = new Float32Array(n * 3);
  const span = k => box[k][1] - box[k][0];
  for (let i = 0; i < n; i++) { p[i * 3] = box.x[0] + rand() * span('x'); p[i * 3 + 1] = box.y[0] + rand() * span('y'); p[i * 3 + 2] = box.z[0] + rand() * span('z'); for (let j = 0; j < 3; j++) v[i * 3 + j] = (rand() - 0.5) * 0.04; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const points = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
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
