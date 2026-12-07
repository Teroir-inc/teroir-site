// rooms-kit.js: the pieces the three 3D rooms share (rooftop, studio, lab; brief 2026-12-07-ww-3d; the contract is
// ww/3d/SCENE-API.md). It sits beside ww/3d/kit.js, not in scenes/ (every file there is a scene). Like the kit, every
// helper takes the scene's ctx first ({ THREE, canvas, rand, tier, reduced }), so it runs the same in a page and in the
// node tests. Everything is procedural: geometry built in code, textures painted on canvases in code. Units are metres.

// a canvas texture painted by `paint(g, w, h)`; `srgb` for colour maps (not for masks)
export function canvasTex(ctx, w, h, paint, { srgb = true, repeat = false, mip = true } = {}) {
  const THREE = ctx.THREE, cv = ctx.canvas(w, h);
  paint(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  t.anisotropy = 4;
  return t;
}

// a linear gradient on a 2D context, or a plain colour where there is none (the node tests' stand-in canvas draws nothing)
export function gradient(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient && g.createLinearGradient(x0, y0, x1, y1);
  if (!gr) return stops[0][1];
  for (const [at, c] of stops) gr.addColorStop(at, c);
  return gr;
}

// merge many non-indexed (or indexed) BufferGeometries with position/normal/uv (+ optional color) into one; each part may
// carry a vertex colour (`part.userData.tint = [r,g,b]`). Fewer draw calls is most of a phone's frame budget.
export function merge(ctx, parts) {
  const THREE = ctx.THREE;
  const geos = parts.map(g => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
  let o = 0;
  geos.forEach((g, k) => {
    const c = parts[k].userData.tint || [1, 1, 1], m = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    for (let i = 0; i < m; i++) col.set(c, (o + i) * 3);
    o += m;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  for (const g of geos) g.dispose();
  for (const g of parts) g.dispose();
  return out;
}
// a placed copy of a geometry (for merge): moved, turned, tinted
export function put(geo, x, y, z, { ry = 0, rx = 0, rz = 0, s = null, tint = null } = {}) {
  if (s) geo.scale(...(Array.isArray(s) ? s : [s, s, s]));
  if (rx) geo.rotateX(rx); if (rz) geo.rotateZ(rz); if (ry) geo.rotateY(ry);
  geo.translate(x, y, z);
  if (tint) geo.userData.tint = tint;
  return geo;
}

// a beam of light in haze (searchlights, light shafts, lasers): an open cone, brightest along its axis and near its
// source, fading out; drawn additively, so it never hides what is behind it
export function beamMaterial(ctx, color, { strength = 1, fall = 1.6 } = {}) {
  const THREE = ctx.THREE;
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uFall: { value: fall } },
    vertexShader: `varying float vAlong; varying vec3 vN; varying vec3 vV;
      void main(){ vAlong = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uStrength; uniform float uFall; varying float vAlong; varying vec3 vN; varying vec3 vV;
      void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); float a = pow(vAlong, uFall) * edge * uStrength;
        gl_FragColor = vec4(uColor * a, 1.0); }`,
  });
}
// the cone for beamMaterial: from its tip at the origin, `len` along +y, `r0` wide at the tip and `r1` at the far end.
// uv.y is 1 at the source and 0 at the far end
export function beamGeo(ctx, len, r0, r1, seg = 24) {
  const THREE = ctx.THREE, g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, true);
  g.translate(0, len / 2, 0);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  return g;
}

// a light the page can switch by id (district.js: setLight('l1', true) and the rest). `mats` glow while on; `objs` are
// shown only while on; `lamps` are real lights whose intensity follows. `level` is how bright "on" is.
// Under reduced motion it eases but never pulses.
export function switchable(ctx, id, { mats = [], objs = [], lamps = [], on = false, pulse = 0, glow = 1 } = {}) {
  const base = mats.map(m => m.emissiveIntensity ?? 1), lampBase = lamps.map(l => l.intensity);
  const L = { id, on: !!on, k: on ? 1 : 0, pulse: ctx.reduced ? 0 : pulse, glow,
    set(v) { L.on = !!v; for (const o of objs) o.visible = L.on; },
    step(dt, t) {
      L.k += ((L.on ? 1 : 0) - L.k) * (1 - Math.exp(-7 * dt));   // about 0.4 s
      const p = L.k * (1 + (L.pulse ? L.pulse * Math.sin(t * 2.4) : 0)) * L.glow;
      mats.forEach((m, i) => { m.emissiveIntensity = base[i] * p; });
      lamps.forEach((l, i) => { l.intensity = lampBase[i] * p; });
    } };
  L.set(on);
  return L;
}

// a wood-plank floor
export function planks(ctx, { w = 512, h = 512, tone = [92, 62, 44], rows = 8, seed = 3 } = {}) {
  const r = ctx.rand(seed);
  return canvasTex(ctx, w, h, (g) => {
    const ph = h / rows;
    for (let i = 0; i < rows; i++) {
      let x = -r() * w;
      while (x < w) {
        const len = w * (0.35 + r() * 0.5), k = 0.78 + r() * 0.4;
        g.fillStyle = `rgb(${tone.map(c => Math.min(255, c * k | 0))})`; g.fillRect(x, i * ph, len, ph);
        for (let s = 0; s < 14; s++) { g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.05})`; g.fillRect(x, i * ph + r() * ph, len, 1 + r() * 2); }
        g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x, i * ph, 2, ph);
        x += len;
      }
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, i * ph, w, 2);
    }
  }, { repeat: true });
}

// string lights: bulbs hung on a sagging wire between points; returns { group, bulbs: mats } (bulbs are one instanced mesh)
export function stringLights(ctx, pts, { per = 10, sag = 0.35, colors = [0xffc070, 0xff5fb0], r = 0.045 } = {}) {
  const THREE = ctx.THREE, group = new THREE.Group(), spots = [];
  const wire = [];
  for (let s = 0; s < pts.length - 1; s++) {
    const a = new THREE.Vector3(...pts[s]), b = new THREE.Vector3(...pts[s + 1]);
    for (let i = 0; i <= per; i++) {
      const t = i / per, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t);
      wire.push(p); if (i < per || s === pts.length - 2) spots.push(p.clone());
    }
  }
  const wg = new THREE.BufferGeometry().setFromPoints(wire);
  group.add(new THREE.Line(wg, new THREE.LineBasicMaterial({ color: 0x15121c })));
  const bulb = new THREE.SphereGeometry(r, 8, 6), mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const im = new THREE.InstancedMesh(bulb, mat, spots.length), m = new THREE.Matrix4(), c = new THREE.Color();
  spots.forEach((p, i) => { m.makeTranslation(p.x, p.y - r * 1.2, p.z); im.setMatrixAt(i, m); im.setColorAt(i, c.set(colors[i % colors.length]).multiplyScalar(3)); });
  group.add(im);
  return { group, bulbs: im, spots };
}

// drifting points (dust, sparkles, confetti): `n` points in a box, twinkling; update(t) moves them
// (the drift is in the shader: under reduced motion the scene simply stops calling update)
export function motes(ctx, n, box, { color = 0xffffff, size = 0.05, seed = 9, drift = [0, 0.05, 0], twinkle = 3 } = {}) {
  const THREE = ctx.THREE, r = ctx.rand(seed), pos = new Float32Array(n * 3), ph = new Float32Array(n);
  const [x0, y0, z0, x1, y1, z1] = box;
  for (let i = 0; i < n; i++) { pos[i * 3] = x0 + r() * (x1 - x0); pos[i * 3 + 1] = y0 + r() * (y1 - y0); pos[i * 3 + 2] = z0 + r() * (z1 - z0); ph[i] = r() * 6.28; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(color) }, uSize: { value: size }, uDrift: { value: new THREE.Vector3(...drift) }, uBox: { value: new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0) }, uMin: { value: new THREE.Vector3(x0, y0, z0) }, uTw: { value: twinkle } },
    vertexShader: `uniform float uT; uniform float uSize; uniform vec3 uDrift; uniform vec3 uBox; uniform vec3 uMin; uniform float uTw; attribute float phase; varying float vA;
      void main(){ vec3 p = uMin + mod(position - uMin + uDrift * uT + vec3(sin(uT*0.7+phase)*0.2, 0.0, cos(uT*0.5+phase)*0.2), uBox);
        vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv;
        vA = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uT * uTw + phase * 7.0), 4.0);
        gl_PointSize = uSize * 600.0 / -mv.z; }`,
    fragmentShader: `uniform vec3 uC; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(d)); gl_FragColor = vec4(uC * a * vA, 1.0); }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false;
  return { points: pts, update: t => { mat.uniforms.uT.value = t; } };
}

// a sky dome: a vertical gradient (stops are [height 0..1, hex]) with stars above `starsFrom`
export function skyDome(ctx, stops, { stars = 0.0025, starsFrom = 0.25, radius = 900, seed = 4 } = {}) {
  const THREE = ctx.THREE, r = ctx.rand(seed);
  const tex = canvasTex(ctx, 8, 512, (g, w, h) => { g.fillStyle = gradient(g, 0, h, 0, 0, stops); g.fillRect(0, 0, w, h); }, { mip: false });
  const starTex = canvasTex(ctx, 1024, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const n = Math.floor(w * h * stars * 0.02);
    for (let i = 0; i < n; i++) { const y = r() * h * (1 - starsFrom), b = r(); g.fillStyle = `rgba(255,255,255,${0.25 + b * 0.75})`; g.fillRect(r() * w, y, b > 0.92 ? 2 : 1, b > 0.92 ? 2 : 1); }
  });
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uGrad: { value: tex }, uStars: { value: starTex }, uT: { value: 0 } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform sampler2D uGrad; uniform sampler2D uStars; uniform float uT; varying vec3 vP;
      void main(){ float h = clamp(vP.y, 0.0, 1.0); vec3 c = texture2D(uGrad, vec2(0.5, h)).rgb;
        float u = atan(vP.z, vP.x) / 6.2831853 + 0.5; vec3 s = texture2D(uStars, vec2(u * 6.0, 1.0 - h)).rgb;
        gl_FragColor = vec4(c + s * smoothstep(0.05, 0.3, h), 1.0); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), mat);
  m.renderOrder = -10; m.frustumCulled = false;
  return m;
}

// a box geometry whose uvs are in metres (so a repeating texture keeps its scale on any size of box)
export function boxM(ctx, w, h, d, tile = 1) {
  const g = new ctx.THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const sw = ax > 0.5 ? d : w, sh = ay > 0.5 ? d : h;
    uv.setXY(i, uv.getX(i) * sw / tile, uv.getY(i) * sh / tile);
  }
  return g;
}

// a tap target: an unseen box around a prop, bigger than the prop so a finger finds it (SCENE-API: about 44 CSS px from the
// spot you tap from). Not drawn (its material is invisible), but the engine's ray still hits it.
let hitMat = null;
export function hitBox(ctx, parent, w, h, d, x = 0, y = h / 2, z = 0) {
  const THREE = ctx.THREE;
  if (!hitMat) hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hitMat); m.position.set(x, y, z); m.name = 'hit'; parent.add(m);
  return m;
}
