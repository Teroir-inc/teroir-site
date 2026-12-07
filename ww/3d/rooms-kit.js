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
        const len = w * (0.35 + r() * 0.5), k = 0.62 + r() * 0.62;
        g.fillStyle = `rgb(${tone.map(c => Math.min(255, c * k | 0))})`; g.fillRect(x, i * ph, len, ph);
        for (let s = 0; s < 14; s++) { g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.05})`; g.fillRect(x, i * ph + r() * ph, len, 1 + r() * 2); }
        g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(x, i * ph, 4, ph);
        x += len;
      }
      g.fillStyle = 'rgba(0,0,0,0.75)'; g.fillRect(0, i * ph, w, 5);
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

// an environment for reflections (SCENE-API `environment`; the engine sets scene.environment). Without one, metal
// (gold, steel, chrome) reflects nothing and renders black. A small equirect picture of the place's own light: a
// vertical gradient (stops [v 0..1 from the top, css colour]) plus soft glows ([u 0..1 around, v, radius 0..1, colour]).
export function envGlow(ctx, stops, glows = []) {
  const THREE = ctx.THREE;
  const t = canvasTex(ctx, 512, 256, (g, w, h) => {
    g.fillStyle = gradient(g, 0, 0, 0, h, stops); g.fillRect(0, 0, w, h);
    for (const [u, v, rad, c] of glows) for (const du of [-1, 0, 1]) {
      const x = (u + du) * w, y = v * h, R = rad * w;
      const gr = g.createRadialGradient && g.createRadialGradient(x, y, 0, x, y, R);
      if (!gr) continue;
      gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - R, y - R, R * 2, R * 2);
    }
  }, { mip: false });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

// water for a pool, after raea's water guide (3d/water.md: GPU Gems 1 ch. 1; Tessendorf): a flat surface whose normals
// are a sum of Gerstner trains (deep-water speeds, wavelengths ~1.4x apart, scattered angles, each its own phase), each
// train faded as it nears six pixels so far water widens its glints instead of shimmering. Fresnel at water's 2%:
// see-through underfoot, a mirror at grazing angles. What shows through is traced: the view ray refracted into the
// water and run to the tiled floor `depth` below, absorbed on the way (Beer-Lambert, clear water's sigma), lit by the
// underwater lamps along the walls, with caustics from the surface's Hessian. What it reflects is `env` (an equirect
// picture of the place's sky and skyline). `box` is the basin in world x/z: [x0, z0, x1, z1].
export function waterMaterial(ctx, { env, box, depth = 1.4, lamp = [0.1, 0.9, 1.0], lampPower = 2.2, tile = 0.25, calm = 1 } = {}) {
  const THREE = ctx.THREE;
  const TRAINS = [[2.6, 0.012, 0.0, 0.3], [1.86, 0.010, 0.55, 1.7], [1.33, 0.008, -0.42, 4.1], [0.95, 0.006, 0.9, 2.3], [0.68, 0.0045, -0.8, 5.6], [0.49, 0.0032, 0.25, 0.9], [0.35, 0.0022, -0.15, 3.3]];
  const train = TRAINS.map(([len, a, ang, ph]) => `train(p, t, ${len.toFixed(3)}, ${(a * calm).toFixed(5)}, vec2(${Math.cos(ang).toFixed(4)}, ${Math.sin(ang).toFixed(4)}), ${ph.toFixed(2)}, fw, g, hxx, hzz, hxz, rough);`).join('\n      ');
  return new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uT: { value: 0 }, uEnv: { value: env }, uBox: { value: new THREE.Vector4(...box) }, uDepth: { value: depth }, uLamp: { value: new THREE.Vector3(...lamp) }, uLampPower: { value: lampPower }, uTile: { value: tile }, uCenter: { value: new THREE.Vector2((box[0] + box[2]) / 2, (box[1] + box[3]) / 2) } },
    // vP: where on the pool, in the coordinates `box` is given in (the surface's parent's): the surface is a PlaneGeometry
    // laid flat (rotation.x = -PI/2) at `center`, so its local (x, y) is (x, -z) about that centre. vW only aims the view.
    vertexShader: `uniform vec2 uCenter; varying vec3 vW; varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vP = uCenter + vec2(position.x, -position.y); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float uT; uniform sampler2D uEnv; uniform vec4 uBox; uniform float uDepth; uniform vec3 uLamp; uniform float uLampPower; uniform float uTile;
      varying vec3 vW; varying vec2 vP;
      const float TAU = 6.2831853;
      void train(vec2 p, float t, float len, float a, vec2 d, float ph, float fw, inout vec2 g, inout float hxx, inout float hzz, inout float hxz, inout float rough) {
        float k = TAU / len, w = sqrt(9.8 * k), th = k * dot(d, p) - w * t + ph;
        float keep = clamp(len / (6.0 * fw) - 1.0, 0.0, 1.0);
        float ka = k * a;
        g += keep * ka * cos(th) * d;                        // the slope (dh/dx, dh/dz)
        float s = -keep * a * k * k * sin(th);               // the curvature, for the caustics
        hxx += s * d.x * d.x; hzz += s * d.y * d.y; hxz += s * d.x * d.y;
        rough += (1.0 - keep) * ka * ka * 0.5;              // what a faded train no longer draws goes into the roughness
      }
      vec3 envAt(vec3 r) { float u = atan(r.z, r.x) / TAU + 0.5, v = acos(clamp(r.y, -1.0, 1.0)) / 3.1415927; return texture2D(uEnv, vec2(u, 1.0 - v)).rgb; }
      vec3 floorAt(vec2 q, float glow) {                    // the pool's floor: small blue tiles, dark grout, a lane line
        vec2 c = fract(q / uTile); float grout = smoothstep(0.0, 0.07, c.x) * smoothstep(0.0, 0.07, c.y) * smoothstep(1.0, 0.93, c.x) * smoothstep(1.0, 0.93, c.y);
        vec3 tileC = mix(vec3(0.05, 0.18, 0.32), vec3(0.08, 0.3, 0.42), fract(sin(dot(floor(q / uTile), vec2(12.9898, 78.233))) * 43758.55) * 0.6);
        float lane = smoothstep(0.12, 0.08, abs(fract((q.y - uBox.y) / 2.4) - 0.5) * 2.4);
        return mix(vec3(0.015, 0.04, 0.06), tileC, grout) * (1.0 - 0.6 * lane) * glow;
      }
      void main() {
        vec2 p = vP; float t = uT, fw = max(length(fwidth(p)), 1e-4);
        vec2 g = vec2(0.0); float hxx = 0.0, hzz = 0.0, hxz = 0.0, rough = 0.0;
        ${train}
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 V = normalize(cameraPosition - vW);
        float F = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
        // what it reflects: the sky and the skyline, blurred toward the horizon by the roughness the far trains left
        vec3 R = reflect(-V, n); R.y = abs(R.y);
        vec3 refl = envAt(normalize(R + vec3(0.0, 0.0, 0.0))) * (1.0 - min(rough * 40.0, 0.5));
        // what shows through: refracted to the floor, absorbed down and back, lit by the lamps on the walls
        vec3 T = refract(-V, n, 1.0 / 1.33);
        float down = uDepth / max(-T.y, 0.15);
        vec2 q = p + T.xz * down;
        q = clamp(q, uBox.xy, uBox.zw);
        float edge = min(min(q.x - uBox.x, uBox.z - q.x), min(q.y - uBox.y, uBox.w - q.y));
        float lampGlow = 0.35 + uLampPower * exp(-edge * 1.3);
        // caustics: 1 / |det(I + D H)| with the throw D going in
        float D = uDepth * (1.0 - 1.0 / 1.33) * 6.0;
        float det = (1.0 + D * hxx) * (1.0 + D * hzz) - D * D * hxz * hxz;
        float caus = clamp(1.0 / max(abs(det), 0.12), 0.0, 4.0);
        vec3 lit = floorAt(q, lampGlow) * (0.7 + 0.5 * caus) + uLamp * 0.09 * lampGlow;
        vec3 sigma = vec3(0.45, 0.065, 0.022);
        vec3 through = lit * exp(-sigma * (down + uDepth)) + uLamp * 0.05 * (1.0 - exp(-down * 0.6));
        vec3 col = mix(through, refl, F);
        // the infinity edge: a bright line where the water spills over the far side
        float spill = smoothstep(0.06, 0.0, abs(vP.y - uBox.y)) * 0.6;
        gl_FragColor = vec4(col + uLamp * spill, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// creased(ctx, geo, deg): normals for a model that comes with none (raea exports positions and indices only). Faces
// meeting at less than `deg` share a smooth normal; sharper edges stay sharp (a fin, a blade, a box's corners).
// Returns a new, unindexed geometry; the old one is disposed.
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
