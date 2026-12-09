// engine.js: the W world in real 3D (brief 2026-12-07-ww-3d; owner: "go into the curtained rooms ... 3d immersion is
// good"). A scene module (ww/3d/scenes/<id>.js, contract: ww/3d/SCENE-API.md) is lit and rendered by three.js with
// shadows, then shown through a fine grid of round dots: each dot takes the colour of its patch of the picture, bright
// light blooms over the gaps. You stand at a spot and look around by dragging; a tap on a door or curtain walks you there
// (the curtain parts as you pass); a tap on a thing tells the page (portal:hit), which opens its sheet.
// The page sees the same `portal` API the 2D renderer gave (setLight, setLock, enter, show, _state, room), so free.js,
// room.js and district.js are unchanged.
import * as THREE from './vendor/three.min.js';
import * as kit from './kit.js';
import { GLTFLoader } from './vendor/gltf.min.js';
import { doorURL } from '../portal/doors3d.js';
import { DOOR_S, doorEase, RISE, leaving, handOff } from '../portal/motion.js';
const V_ = new URL(import.meta.url).searchParams.get('v') || '';   // this build's version: the models are fetched with it, so a new build never meets an old model

const BG = [0.027, 0.024, 0.039];   // the dark between the dots

// ---- the dot pass: the scene's picture (HDR, one texel per half dot) -> round dots on the screen, with bloom
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DOTS = `
precision highp float;
uniform sampler2D tScene; uniform sampler2D tBloom; uniform vec2 uGrid; uniform float uPitch; uniform float uGlow; uniform vec3 uBg; uniform float uExpo;
uniform float uIn[7]; uniform float uOut[7]; uniform float uMatch; uniform vec3 uShadow; uniform vec3 uHigh; uniform float uSplit; uniform float uProbe; uniform vec2 uVig;
varying vec2 vUv;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
void main(){
  vec2 px = gl_FragCoord.xy / uPitch, cell = floor(px), f = fract(px) - 0.5;
  vec3 hdr = texture2D(tScene, (cell + 0.5) / uGrid).rgb * uExpo;
  vec3 bloom = texture2D(tBloom, vUv).rgb * uExpo;
  vec3 col = srgb(aces(hdr));
  if (uProbe > 0.5) { gl_FragColor = vec4(col, 1.0); return; }     // the probe: one texel a dot, before the grade
  float l0 = dot(col, vec3(0.2126, 0.7152, 0.0722)), l1 = l0;       // the grade: this frame's brightness percentiles mapped
  for (int i = 0; i < 6; i++) { if (l0 >= uIn[i] && l0 <= uIn[i + 1]) l1 = mix(uOut[i], uOut[i + 1], (l0 - uIn[i]) / max(1e-4, uIn[i + 1] - uIn[i])); }
  col = min(col * mix(1.0, l1 / max(l0, 1e-3), uMatch), vec3(1.0));  // toward the bar's (hue kept), then its split tone:
  vec3 tint = mix(uShadow, uHigh, smoothstep(0.12, 0.7, l1));       // cool darks, warm lights
  col = min(mix(col, col * tint / max(1e-3, dot(tint, vec3(0.2126, 0.7152, 0.0722))), uSplit), vec3(1.0));
  vec2 q = (cell + 0.5) / uGrid;                                    // the vignette: the edges and the bottom darker
  col *= clamp(1.0 - uVig.x * smoothstep(0.6, 1.45, length((q - 0.5) * 2.0)) - uVig.y * (1.0 - smoothstep(0.0, 0.3, q.y)), 0.0, 1.0);
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  float r = mix(0.34, 0.47, clamp(lum * 1.3, 0.0, 1.0));            // a brighter dot is a little bigger
  float m = 1.0 - smoothstep(r - 0.07, r + 0.02, length(f));
  vec3 glow = srgb(aces(bloom)) * uGlow;
  gl_FragColor = vec4(uBg + col * m * 1.06 + glow * (0.45 + 0.55 * m), 1.0);
}`;
const BRIGHT = `
precision highp float; uniform sampler2D tIn; uniform float uExpo; varying vec2 vUv;
// 12-08 (owner: "much less bloom"): only what is far past white once exposed glows: neon, bulbs, fire, the sun; a lit
// wall or floor never does
void main(){ vec3 c = texture2D(tIn, vUv).rgb; float l = max(c.r, max(c.g, c.b)) * uExpo; gl_FragColor = vec4(c * smoothstep(2.5, 5.0, l), 1.0); }`;
const BLUR = `
precision highp float; uniform sampler2D tIn; uniform vec2 uDir; varying vec2 vUv;
void main(){ vec3 s = texture2D(tIn, vUv).rgb * 0.227;
  s += (texture2D(tIn, vUv + uDir * 1.38).rgb + texture2D(tIn, vUv - uDir * 1.38).rgb) * 0.316;
  s += (texture2D(tIn, vUv + uDir * 3.23).rgb + texture2D(tIn, vUv - uDir * 3.23).rgb) * 0.070;
  gl_FragColor = vec4(s, 1.0); }`;

const smooth = (a, b, x) => { const t = kit.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const DEG = Math.PI / 180;

// framing(S, id, aspect, fov): the camera's vertical fov, eye height and pitch offset at a spot. At least 50 degrees across;
// on a portrait screen a scene (camera.portrait) or a spot (portrait) may set { vfov, eye, pitch } instead, so a tall
// frame isn't a third floor. Landscape is unchanged.
// GRADE (12-08): the bar is now the owner's reference picture (briefs/img/ww-3d-dot-reference.jpg). `to` is its dot
// brightness (p05 .11, p25 .31, p50 .55, p75 .77, p95 .97, the brightest pixel of each dot; mean 140/255, 8% below .15).
// `match` is 0 until the lighting pass: lifting a dark room toward a daylit one flattens it (two blind A/Bs); the lights
// must carry the brightness, and the gate (scripts/ww3d_gate.py) measures it. The split tone and the vignette stay.
// Before 12-08 it was one grade for every scene, taken from the homepage's dusk hero (the bar) by measuring its dots: their brightness
// percentiles (p05 .12, p25 .31, p50 .39, p75 .49, p95 .74; 2% near-black) and its split of cool slate-violet darks under
// warm orange-cream lights. Each frame's own percentiles (a probe of the dot grid, every few frames) are mapped toward the
// bar's by `match` (half way: matched in full, flat surfaces lit up into flat fields, the judges said), a dot's gain capped at `gain`; `split` tints darks toward `shadow` and lights toward `high`. A scene
// may nudge the tint only (grade: { shadow, high }); ?grade=0 turns it off, for an A/B. `vignette`: the edges (toward
// the corners) and the bottom 30% darkened after the grade, in every scene (every judge asked for it); ?vignette=0 for an A/B. `keepDark`: the first knots
// (p05, p25) are never lifted, only lowered: two blind A/Bs (shop, rooftop, 12-07) found the lift turned dark masses and
// gaps into one flat mid-tone.
export const GRADE = { at: [0.05, 0.25, 0.5, 0.75, 0.95], to: [0.11, 0.31, 0.55, 0.77, 0.97], match: 0, gain: 3, keepDark: 2, vignette: { edge: 0.45, bottom: 0.35 }, shadow: [96, 104, 150], high: [255, 196, 150], split: 0.3 };
export function gradeKnots(lums, g = GRADE) {   // [in, out]: 7 knots each, from this frame's sorted brightnesses
  const n = lums.length, q = p => lums[Math.min(n - 1, Math.floor(p * n))];
  const kin = [0], kout = [0];
  g.at.forEach((p, i) => { const v = Math.max(q(p), kin[kin.length - 1] + 0.01), x = Math.min(v, 0.99 - (g.at.length - i) * 0.01); kin.push(x);
    kout.push(i < (g.keepDark || 0) ? Math.min(x, g.to[i]) : Math.min(g.to[i], Math.max(x, 0.004) * g.gain)); });   // the darkest share (p05, p25) is never lifted: silhouettes stay darker than what's behind them
  kin.push(1); kout.push(1);
  for (let i = 1; i < 7; i++) kout[i] = Math.max(kout[i], kout[i - 1]);   // never darker for a brighter dot
  return [kin, kout];
}

// PITCH: the dot pitch in CSS px, one setting for every scene, by device class (a slow device, a phone, a desktop). Only
// the governor coarsens it, in steps, when the frame rate drops. Any 3D view may try another pitch with ?pitch=<px> (1.5 to 8; ?dots= is the 2D portal's).
// 12-08, the owner chose the finer dots, then finer still ("even finer is good"): a phone at 1.5 px (~260 across, the
// reference's own size), a desktop to match, a slow device a step coarser.
export const PITCH = { slow: 1.9, phone: 1.5, desktop: 1.8 };
export function dotPitch(device, query = '') {
  const q = +new URLSearchParams(query).get('pitch');
  return q >= 1.5 && q <= 8 ? q : PITCH[device] ?? PITCH.desktop;
}

export function framing(S, id, aspect, fov = 60) {
  const wide = Math.max(fov, 2 * Math.atan(Math.tan(25 * DEG) / Math.max(0.2, aspect)) / DEG);
  // one framing a place for portrait and one for landscape (12-08 fixed views): its own fov, eye height, pitch offset,
  // and optionally its own pos and look (the camera's place differs with the screen's shape)
  const o = aspect < 1 ? 'portrait' : 'landscape', sp = (S.spots || {})[id] || {}, P = { ...((S.camera && S.camera[o]) || {}), ...(sp[o] || {}) };
  return { fov: P.vfov || wide, eye: P.eye ?? null, pitch: P.pitch || 0, pos: P.pos || sp.pos, look: P.look || sp.look };
}

export function supported() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2')); } catch { return false; }
}

// chipHere(thing, at): a thing's chip shows at place `at` unless the thing says it belongs to another place (thing.place).
// Opt-in on purpose: `spot` means "walk up to it first" (the lab sets it on every door), so it must never hide a chip
// (12-08: a rule on `spot` hid all four lab doors in production). The street's sea links set place: 'sea'.
export const chipHere = (t, at) => !t.place || t.place === at;

export async function mount(root, id, opts = {}) {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`ww 3d: bad scene id ${id}`);
  const sceneId = id;
  const screen = root.querySelector('.portal-screen'), mod = await import(`./scenes/${id}.js`);
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), reduced = calm.matches;
  const coarse = matchMedia('(pointer: coarse)').matches, slow = (navigator.hardwareConcurrency || 8) <= 4 && (navigator.deviceMemory || 8) <= 3;
  const device = slow ? 'slow' : coarse || innerWidth < 900 ? 'phone' : 'desktop';   // (the pitch follows the device; a still forces full detail, not a desktop's pitch)
  let tier = opts.tier ?? { slow: 0, phone: 1, desktop: 2 }[device];


  // ---- the place
  const gltf = new GLTFLoader(), load = name => { if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`ww 3d: bad model name ${name}`); return gltf.loadAsync(new URL(`./models/${name}.glb${V_ ? `?v=${V_}` : ''}`, import.meta.url).href).then(g => g.scene); };
  const ctx = { THREE, kit, tier, reduced, rand: kit.seeded, load, shadowSlots: { n: 0 }, canvas: (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; } };
  if (Array.isArray(mod.models)) { ctx.models = {}; await Promise.all(mod.models.map(n => load(n).then(g => { ctx.models[n] = g; }))); }   // a scene's listed models, loaded before it builds (so build can stay synchronous)
  // the motion clock (kit.motion): frozen on one good frame under reduced motion and in a still (?still=1&live=1 runs it on
  // the wall clock, for gate (f)'s 4-frame capture); a scene may pick its frozen moment with S.freezeAt (seconds)
  const MO = kit.motion(ctx), live = new URLSearchParams(location.search).get('live') === '1';
  const S = await mod.build(ctx), scene = new THREE.Scene();
  // a place the scene keeps in 2D for now (S.flat): a door arriving there (#spot) opens the page's 2D world at it instead
  const flat = Array.isArray(S.flat) ? S.flat : [], arrive = /^#[a-z0-9-]+$/.test(location.hash) ? location.hash.slice(1) : '';
  if (flat.includes(arrive) && !opts.still) { location.replace(doorURL(location.href, id, arrive, true)); return; }
  const frozen = reduced || (!!opts.still && !live), FREEZE = S.freezeAt ?? 7.3, t0 = performance.now();
  let pinned = null, drawnAt = 0;   // a capture may pin the clock (api._motionAt(t)): headless frames are seconds apart
  const motionTime = (t, now) => pinned !== null ? pinned : frozen ? FREEZE : opts.still ? (now - t0) / 1000 : t;

  // ---- the canvas (in place of the 2D one, which stays hidden), made only once the place is built: a failed model or
  // build leaves the page as it was, and boot falls back to the 2D world
  const canvas = document.createElement('canvas'); canvas.className = 'w3-canvas'; canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
  screen.append(canvas);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.still }); } catch (e) { canvas.remove(); throw e; }
  renderer.shadowMap.enabled = tier > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;   // the dot pass does both, after the bloom
  scene.add(S.root); scene.background = S.background || new THREE.Color(0x05040a); if (S.fog) scene.fog = S.fog;
  if (S.environment) { scene.environment = S.environment; scene.environmentIntensity = S.environmentIntensity ?? 1; }   // what metal and glass reflect (without one, gold renders black)
  const camera = new THREE.PerspectiveCamera(60, 1, (S.camera && S.camera.near) || 0.05, (S.camera && S.camera.far) || 200);   // a scene may reach further (the rooftop's skyline)
  const things = S.things || [], byId = Object.fromEntries(things.map(t => [t.id, t])), spots = S.spots;
  const hitMeshes = []; for (const t of things) t.mesh.traverse(o => { if (o.isMesh) { o.userData.thing = t.id; hitMeshes.push(o); } });

  // ---- render targets and the full-screen passes
  const FS = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), fsScene = new THREE.Scene(), fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  fsScene.add(FS); FS.frustumCulled = false;
  const rtOpts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  const rtScene = new THREE.WebGLRenderTarget(4, 4, { ...rtOpts, depthBuffer: true, samples: 0 }), rtA = new THREE.WebGLRenderTarget(4, 4, rtOpts), rtB = new THREE.WebGLRenderTarget(4, 4, rtOpts);
  const dotsMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: DOTS, uniforms: { tScene: { value: rtScene.texture }, tBloom: { value: rtA.texture }, uGrid: { value: new THREE.Vector2() }, uPitch: { value: 4 }, uGlow: { value: 0.9 }, uBg: { value: new THREE.Vector3(...BG) }, uExpo: { value: 1 }, uIn: { value: [0, 0.2, 0.4, 0.6, 0.8, 0.9, 1] }, uOut: { value: [0, 0.2, 0.4, 0.6, 0.8, 0.9, 1] }, uMatch: { value: 0 }, uShadow: { value: new THREE.Vector3(1, 1, 1) }, uHigh: { value: new THREE.Vector3(1, 1, 1) }, uSplit: { value: 0 }, uProbe: { value: 0 }, uVig: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false });
  const brightMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: BRIGHT, uniforms: { tIn: { value: null }, uExpo: { value: 1 } }, depthTest: false, depthWrite: false });
  const blurMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: BLUR, uniforms: { tIn: { value: null }, uDir: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false });
  const pass = (m, target) => { FS.material = m; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); };
  // the grade (GRADE): the scene's tint, if it nudges one; this frame's knots come from the probe below
  const gradeOn = new URLSearchParams(location.search).get('grade') !== '0', SG = S.grade || {}, U = dotsMat.uniforms;
  const tint = c => new THREE.Vector3(...c.map(v => v / 255));
  U.uShadow.value = tint(SG.shadow || GRADE.shadow); U.uHigh.value = tint(SG.high || GRADE.high); U.uSplit.value = gradeOn ? GRADE.split : 0;
  // exposure: one fixed number a scene (grade: { exposure }), never remapped per frame; ?expo= overrides it for an A/B
  { const q = parseFloat(new URLSearchParams(location.search).get('expo')); U.uExpo.value = q >= 0.25 && q <= 4 ? q : kit.clamp(+(SG.exposure ?? 1) || 1, 0.25, 4); }
  brightMat.uniforms.uExpo.value = U.uExpo.value;
  // the glow's strength: a quarter of what it was (owner 12-08); ?glow= for an A/B (0 to 2)
  { const g = parseFloat(new URLSearchParams(location.search).get('glow')); U.uGlow.value = g >= 0 && g <= 2 ? g : 0.25; }
  U.uVig.value = new URLSearchParams(location.search).get('vignette') === '0' ? new THREE.Vector2() : new THREE.Vector2(GRADE.vignette.edge, GRADE.vignette.bottom);
  const rtProbe = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  let probeBuf = new Uint8Array(4), probeN = 0, graded = false, probing = false;
  function probe() {   // the dot grid's own brightnesses (one texel a dot, before the grade) -> the knots, eased in
    if (rtProbe.width !== cols || rtProbe.height !== rows) { rtProbe.setSize(cols, rows); probeBuf = new Uint8Array(cols * rows * 4); }
    U.uProbe.value = 1; const pitch = U.uPitch.value; U.uPitch.value = 1; pass(dotsMat, rtProbe); U.uPitch.value = pitch; U.uProbe.value = 0;
    const buf = probeBuf; probing = true;   // read back without stalling the GPU (the knots arrive a frame or two later)
    renderer.readRenderTargetPixelsAsync(rtProbe, 0, 0, cols, rows, buf).then(() => {
      const L = []; for (let i = 0; i < buf.length; i += 8) L.push((0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2]) / 255);
      L.sort((a, b) => a - b); const [kin, kout] = gradeKnots(L), k = graded && !opts.still ? 0.35 : 1;
      for (let i = 0; i < 7; i++) { U.uIn.value[i] += (kin[i] - U.uIn.value[i]) * k; U.uOut.value[i] += (kout[i] - U.uOut.value[i]) * k; }
      U.uMatch.value = GRADE.match; graded = true;
    }).catch(() => {}).finally(() => { probing = false; });
  }

  // ---- size: the dot pitch (CSS px) sets the grid; the scene is drawn at 2 texels a dot (1 when the phone struggles)
  const DOT = dotPitch(device, location.search), LEVELS = [DOT, DOT * 1.25, DOT * 1.55, DOT * 1.9];
  let seated = false, level = 0, ss = tier === 0 ? 1 : 2, W = 1, H = 1, dpr = 1, cols = 1, rows = 1;
  // the bloom is sized by the screen, not the dots (a texel every 6.8 CSS px), so the glow's halo is the same width at any pitch
  const BW = () => Math.max(8, Math.round(W / 3)), BH = () => Math.max(8, Math.round(H / 3));   // (a texel every 3 CSS px, one blur: a halo a few dots wide)
  function fit() {
    const r = screen.getBoundingClientRect(); W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    dpr = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    const pitch = LEVELS[level] * dpr; cols = Math.ceil(W * dpr / pitch); rows = Math.ceil(H * dpr / pitch);
    rtScene.setSize(cols * ss, rows * ss); MO.rtH.value = rows * ss; rtA.setSize(BW(), BH()); rtB.setSize(BW(), BH());
    dotsMat.uniforms.uGrid.value.set(cols, rows); dotsMat.uniforms.uPitch.value = pitch;
    const turned = (camera.aspect < 1) !== (cols / rows < 1); camera.aspect = cols / rows; camera.updateProjectionMatrix(); dirty = true;
    if (turned && seated) reseat();
  }

  // ---- where you stand and where you look: a spot, plus a drag's turn within its limits
  const V = new THREE.Vector3(), V2 = new THREE.Vector3();
  // a door from another scene names where you arrive (#spot): an own spot of this scene, or the start
  const hashSpot = /^#[a-z0-9-]+$/.test(location.hash) ? location.hash.slice(1) : '';
  // 12-08 (brief ww-3d-fixed-view): one fixed view a place: no look-around and no walking inside a room; a door's walk
  // between places stays. ?look=1 (or a scene's look: 'free') brings back the drag to look, for building only.
  const fixed = S.look !== 'free' && new URLSearchParams(location.search).get('look') !== '1';
  const view = id => framing(S, id, camera.aspect, spots[id].fov || 60);
  let at = Object.hasOwn(spots, hashSpot) ? hashSpot : S.start, pos = new THREE.Vector3(...spots[at].pos), look = new THREE.Vector3(...spots[at].look), fov = spots[at].fov || 60;
  // a near wall cut away like a stage set (owner 12-08, "the wider view"): a mesh with userData.cutaway is not drawn in a fixed view
  if (fixed) S.root.traverse(o => { if (o.userData && o.userData.cutaway) o.visible = false; });
  const drift = kit.noise(29), driftOn = fixed && !reduced && !opts.still;   // a slow 1-2 degree drift, so the picture breathes (never in a still)
  let driftYaw = 0, driftPitch = 0;
  function reseat() { if (walk || lean) return; const v = view(at); pos.set(...v.pos); look.set(...v.look); dirty = true; }   // the screen turned: this place's other framing
  let yaw = 0, pitch = 0, yawTo = 0, pitchTo = 0, walk = null, lean = null, dirty = true, held = null, then = null;
  const limits = id => { const s = spots[id]; return { yaw: s.yaw || [-35, 35], pitch: s.pitch || [-15, 15] }; };
  function aim() {
    const dir = V.copy(look).sub(pos), base = Math.atan2(dir.x, -dir.z), up = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
    const F = framing(S, at, camera.aspect, fov), L = limits(at);   // (portrait: its own fov, eye and a pitch offset, still within the spot's limits)
    const a = base + (yaw + driftYaw) * DEG, b = kit.clamp(up + kit.clamp(pitch + driftPitch + F.pitch, L.pitch[0], L.pitch[1]) * DEG, -1.3, 1.3);
    camera.position.copy(pos); if (F.eye != null) camera.position.y = F.eye;
    camera.lookAt(V2.set(camera.position.x + Math.sin(a) * Math.cos(b), camera.position.y + Math.sin(b), camera.position.z - Math.cos(a) * Math.cos(b)));
    if (Math.abs(camera.fov - F.fov) > 1e-3) { camera.fov = F.fov; camera.updateProjectionMatrix(); }
  }

  // ---- walking: along the path's points (or straight), the look turning to the new spot's, a passage opening on the way
  function walkTo(to, { push = true } = {}) {
    if (!spots[to] || to === at && !walk) return false;
    const from = at, key = `${from}>${to}`, back = `${to}>${from}`, P = S.paths || {};
    let pts = [], via = null, stay = 0;
    const raw = P[key] || P[back];
    if (raw) { const list = Array.isArray(raw) ? raw : raw.pts || []; pts = (P[key] ? list : [...list].reverse()).map(p => new THREE.Vector3(...p)); via = Array.isArray(raw) ? null : raw.via || null; stay = !Array.isArray(raw) && raw.stay && P[key] ? 1 : 0; }
    if (held && held !== via && S.passages && S.passages[held]) { const h = held; S.passages[h].open(0); }   // walking off elsewhere: a curtain held open falls shut
    const from0 = via && held === via ? 1 : 0; held = stay ? via : null;
    const a = pos.clone(), b = new THREE.Vector3(...view(to).pos), curve = new THREE.CatmullRomCurve3([a, ...pts, b], false, 'centripetal');
    const dur = reduced ? 0 : DOOR_S;   // (12-09: every way between places at the one door speed, ww/portal/motion.js)
    walk = { to, curve, dur, t: 0, look0: look.clone(), look1: new THREE.Vector3(...view(to).look), fov0: fov, fov1: spots[to].fov || 60, yaw0: yaw, pitch0: pitch, via, stay, from0 };
    at = to; yawTo = 0; pitchTo = 0;
    if (push) { try { history.pushState({ ...(history.state || {}), at: to, sheet: 0 }, ''); } catch {} }
    root.dispatchEvent(new CustomEvent('portal:pan', { detail: { id: to, to } }));
    if (!dur) step(0);
    return true;
  }
  function step(dt) {
    if (!walk) return;
    walk.t = walk.dur ? Math.min(1, walk.t + dt / walk.dur) : 1;
    const k = doorEase(walk.t), turn = smooth(0.15, 0.85, walk.t);
    pos.copy(walk.curve.getPointAt(k)); look.lerpVectors(walk.look0, walk.look1, turn);
    yaw = walk.yaw0 * (1 - turn); pitch = walk.pitch0 * (1 - turn); fov = walk.fov0 + (walk.fov1 - walk.fov0) * turn;
    if (walk.via && S.passages && S.passages[walk.via]) {   // it parts as you reach it and falls shut behind you (or stays open while you stand in it)
      const o = walk.from0 + (1 - walk.from0) * smooth(0.05, 0.42, walk.t), e = smooth(0.72, 1, walk.t);
      S.passages[walk.via].open(o * (1 - e) + walk.stay * e);
    }
    if (walk.t >= 1) { const to = walk.to; walk = null; yaw = yawTo = 0; pitch = pitchTo = 0; root.dispatchEvent(new CustomEvent('portal:arrive', { detail: { spot: to } })); if (then) { const t = then; then = null; enter(t); } }
    dirty = true;
  }
  // a door's light handed over by the last page (opts.arrive, its way in opts.arriveVia): the camera comes onto the spot
  // over DOOR_S from just off it while the canvas fades in out of that light (boot.js)
  if (Array.isArray(opts.arrive) && !reduced && !opts.still) {
    const v = opts.arriveVia, off = v === 'down' ? new THREE.Vector3(0, -RISE, 0) : v === 'up' ? new THREE.Vector3(0, RISE, 0) : new THREE.Vector3().subVectors(pos, look).setY(0).normalize().multiplyScalar(0.8);
    lean = { t: 0, dur: DOOR_S, arrive: true, off, way: true };
  }
  if (at !== S.start) try { history.replaceState({ ...(history.state || {}), at }, ''); } catch {}   // so back returns here, not to the start
  addEventListener('popstate', e => { const to = (e.state && e.state.at) || S.start; if (to !== at && !(e.state && e.state.sheet)) walkTo(to, { push: false }); });

  // ---- a tap on a thing: a way walks you; anything else leans in a little and tells the page
  function enter(id) {
    const t = byId[id]; if (!t || walk || lean) return;
    // a door into another scene: through boot.js, which opens that room in 3D when it runs in 3D here (opts.rooms3d) and
    // otherwise the page's 2D world at the place of the spot's name (12-08: a site where only some rooms are 3D)
    if (t.to) { const href = doorURL(location.href, t.to.scene, t.to.spot); if (href) { if (reduced) location.assign(href); else leanIn(t, true, href); return; } }
    if (t.go && flat.includes(t.go)) { location.assign(doorURL(location.href, sceneId, t.go, true)); return; }   // a way into a place still in 2D
    if (t.go) { walkTo(t.go); return; }
    if (t.spot && t.spot !== at && spots[t.spot]) { then = id; walkTo(t.spot); return; }   // walk up to it first
    const way = t.kind === 'up' || t.kind === 'down' || t.kind === 'door' || t.kind === 'link';   // the ways out of this page
    if (reduced) return hit(t);
    leanIn(t, way);
  }
  // 12-09 (owner: one speed, no jump cuts): a way out leans toward its door for DOOR_S (an up door rises, a down door
  // sinks) while the screen dissolves into the door's light; the next page opens out of that same light (arrive, below)
  const vertOf = t => t.kind === 'up' || t.go === 'up' ? 1 : t.kind === 'down' || t.go === 'down' ? -1 : 0;
  const pitchPx = () => W / Math.max(1, cols);
  function leanIn(t, way, href) {
    const c = new THREE.Box3().setFromObject(t.mesh).getCenter(new THREE.Vector3()), vert = way ? vertOf(t) : 0;
    const d = V2.subVectors(c, pos), to = pos.clone().addScaledVector(d, way ? Math.min(0.55, 2.5 / Math.max(0.01, d.length())) : 0.18);
    to.y += vert * RISE; const look1 = c.clone(); look1.y += vert * RISE * 1.5;
    lean = { t: 0, dur: way ? DOOR_S : 0.35, from: pos.clone(), to, look0: look.clone(), look1, thing: t, way, href };
    if (way) leaving(t.flash || [255, 220, 160], pitchPx());
  }
  let unleave = 0;
  function settle() { document.documentElement.classList.remove('leaving'); lean = null; const v = view(at); pos.set(...v.pos); look.set(...v.look); dirty = true; }
  addEventListener('pageshow', e => { if (e.persisted) { clearTimeout(unleave); settle(); } });   // back to a page kept in memory: as it was, not mid-door
  function hit(t) { root.dispatchEvent(new CustomEvent('portal:hit', { detail: { id: t.id, kind: t.kind, flash: t.flash || [255, 220, 160] } })); }
  function stepLean(dt) {
    if (!lean) return;
    lean.t = Math.min(1, lean.t + dt / lean.dur); const k = doorEase(lean.t), back = lean.way ? 1 : Math.sin(Math.PI * k);
    if (lean.arrive) {   // coming in: from just off the spot (below it up a ladder, above it down a hatch, a step back through a door) onto it
      const v = view(at); pos.set(...v.pos).addScaledVector(lean.off, 1 - k); look.set(...v.look).addScaledVector(lean.off, 1 - k);
      if (lean.t >= 1) lean = null; dirty = true; return;
    }
    pos.lerpVectors(lean.from, lean.to, lean.way ? k : back * 1); look.lerpVectors(lean.look0, lean.look1, lean.way ? k : back * 0.4);
    if (lean.t >= 1) {
      const t = lean.thing, href = lean.href, way = lean.way; if (!way) { pos.copy(lean.from); look.copy(lean.look0); } lean = null;
      if (href) { handOff(t.flash || [255, 220, 160], pitchPx(), vertOf(t) > 0 ? 'down' : vertOf(t) < 0 ? 'up' : ''); location.assign(href); } else hit(t);
      if (way) { clearTimeout(unleave); unleave = setTimeout(() => { if (!document.hidden) settle(); }, 4000); }   // the page did not go (no link for it): come back
    }
    dirty = true;
  }
  // bring the spot that sees a thing into view (a pick from the page's list)
  function show(id) { const t = byId[id]; if (t && t.spot && t.spot !== at && spots[t.spot]) walkTo(t.spot); }

  // ---- the finger: drag to look around (within the spot's limits), tap to pick
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const shown = o => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: yawTo, pitch: pitchTo, t: performance.now(), moved: 0, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId || walk) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, L = limits(at), per = camera.fov / Math.max(1, H);   // a finger's width turns the view by what it covers
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    if (fixed) return;   // a fixed view: a finger only taps
    yawTo = kit.clamp(drag.yaw - dx * per * camera.aspect * 0.9, L.yaw[0], L.yaw[1]); const off = framing(S, at, camera.aspect, fov).pitch; pitchTo = kit.clamp(drag.pitch + dy * per * 0.9, L.pitch[0] - off, L.pitch[1] - off);   // (with a portrait pitch offset, the drag's range shifts with it)
  });
  const up = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const quick = performance.now() - drag.t < 600 && drag.moved < 10; drag = null;
    if (!quick || walk || lean) return;
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const h of ray.intersectObject(S.root, true)) {   // the first thing in the way: a thing (its group, or its invisible box), or a wall that hides what is behind
      const o = h.object, th = o.userData.thing;
      if (th) { enter(th); break; }
      if (!o.isMesh || !shown(o) || [].concat(o.material).every(m => m.transparent && m.opacity < 0.3)) continue;
      break;
    }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = null; });

  // ---- words over the picture: chips at the ways, and the status line (the same elements the 2D renderer made)
  const mk = (tag, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; return x; };
  const labels = mk('div', 'portal-labels'), status = mk('div', 'portal-status'), stName = mk('b'), stVal = mk('span'), stRun = mk('i');
  labels.setAttribute('aria-hidden', 'true'); status.setAttribute('aria-hidden', 'true'); status.append(stName, stVal, stRun); screen.append(labels, status);
  stName.textContent = (mod.meta && mod.meta.name) || id;
  // labels (12-08 fixed views): every tappable thing carries a visible chip at its anchor, a real button (44 px) whose tap
  // is the thing's own tap (enter -> portal:hit -> the page's link, the same one its screen-reader list holds). A cluster
  // shares one: a scene's labels: [{ id, text, at, covers: [thing ids], enter: thing id }] (its members stay tappable).
  // The chips are aria-hidden: the page's list is the screen-reader path, so nothing is announced twice.
  const chip = (t, text, enterId) => {
    const el = mk('button', 'portal-label is-tap'); el.type = 'button'; el.tabIndex = -1; el.setAttribute('aria-hidden', 'true'); el.textContent = text; el.style.visibility = 'hidden';
    el.style.setProperty('--c', `rgb(${(t.flash || [255, 220, 160]).join(',')})`);
    el.addEventListener('click', e => { e.stopPropagation(); if (byId[enterId]) enter(enterId); });
    labels.append(el); return el; };
  const chips = [
    ...things.filter(t => t.label !== undefined).map(t => ({ t, id: t.id, el: chip(t, t.label, t.id), p: t.at ? new THREE.Vector3(...t.at) : null })),
    ...(S.labels || []).filter(g => byId[g.enter]).map(g => { const t = { ...byId[g.enter], id: g.id, label: g.text, mesh: byId[g.enter].mesh }; return { t, id: g.id, covers: g.covers || [], el: chip(t, g.text, g.enter), p: g.at ? new THREE.Vector3(...g.at) : null }; }),
  ];
  const hint = mk('span', 'portal-hint'); hint.textContent = 'tap the labels'; hint.setAttribute('aria-hidden', 'true'); if (!opts.still) { labels.append(hint); setTimeout(() => hint.classList.add('is-gone'), 6000); }
  const blocker = (from, to, own) => {   // is a solid surface between here and there (not the thing itself, not glass, light or dust)?
    const d = to.clone().sub(from), len = d.length(); ray.set(from, d.normalize()); ray.far = len - 0.12;
    for (const h of ray.intersectObject(S.root, true)) { const o = h.object; if (!o.isMesh || !shown(o) || o.userData.thing === own) continue; let x = o; while (x && x !== own.mesh) x = x.parent; if (x) continue; if ([].concat(o.material).every(m => m.transparent && m.opacity < 0.3 || m.blending === THREE.AdditiveBlending)) continue; ray.far = Infinity; return true; }
    ray.far = Infinity; return false;
  };
  function placeChips() {
    for (const c of chips) {
      if (!c.p) { const b = new THREE.Box3().setFromObject(c.t.mesh); c.p = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y + 0.08, (b.min.z + b.max.z) / 2); }
      const seen = c.seen || (c.seen = {}); if (!walk && seen[at] === undefined) seen[at] = !blocker(new THREE.Vector3(...spots[at].pos), c.p, c.t);   // a chip shows only from where its thing can be seen
      V.copy(c.p).project(camera);
      // and only at its own place: a thing with a spot is that place's, even when it is in plain view from another (12-08, the street's tower view)
      c.on = chipHere(c.t, at) && V.z < 1 && Math.abs(V.x) < 0.94 && Math.abs(V.y) < 0.94 && !walk && seen[at] && !!c.el.textContent;
      if (c.on) { if (!c.w) { c.w = c.el.offsetWidth; c.h = c.el.offsetHeight; } c.x = kit.clamp((V.x + 1) / 2 * W - c.w / 2, 2, W - c.w - 2); c.y = (1 - V.y) / 2 * H - c.h; }
    }
    // no two overlap: top to bottom, a chip that would cover one already placed moves just below it
    const placed = [];
    for (const c of chips.filter(c => c.on).sort((a, b) => a.y - b.y)) {
      for (let k = 0; k < 6; k++) { const o = placed.find(p => c.x < p.x + p.w && p.x < c.x + c.w && c.y < p.y + p.h && p.y < c.y + c.h); if (!o) break; c.y = o.y + o.h; }
      c.y = kit.clamp(c.y, 0, H - c.h); placed.push(c);
    }
    for (const c of chips) { c.el.style.visibility = c.on ? 'visible' : 'hidden'; if (c.on) c.el.style.transform = `translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px)`; }
  }
  const setLock = (tid, text, label) => { const c = chips.find(x => x.id === tid); if (!c) return; if (label !== undefined) c.t.label = label; c.el.textContent = c.t.label; if (text) { const i = mk('i'); i.textContent = text; c.el.append(' ', i); } c.w = 0; };
  const lit = new Set(Object.entries(S.lights || {}).filter(([, l]) => l.on).map(([k]) => k));
  const setLight = (lid, on) => { const l = S.lights && S.lights[lid]; if (!l) return; l.on = !!on; l.set(!!on); if (on) lit.add(lid); else lit.delete(lid); dirty = true; };

  // ---- the frame loop, with a governor: late frames make the dots coarser, then the picture cheaper
  let last = performance.now(), time = 0, fps = 60, acc = 0, frames = 0, worst = 0, onScreen = true, raf = 0, firstDrawn = false;
  const io = new IntersectionObserver(es => { onScreen = es[0].isIntersecting; if (onScreen) loop(); }); io.observe(screen);
  new ResizeObserver(() => { fit(); }).observe(screen);
  function render() {
    aim();
    renderer.setRenderTarget(rtScene); renderer.render(scene, camera);
    brightMat.uniforms.tIn.value = rtScene.texture; pass(brightMat, rtA);
    for (let k = 0; k < 1; k++) {
      blurMat.uniforms.tIn.value = rtA.texture; blurMat.uniforms.uDir.value.set(1 / rtA.width, 0); pass(blurMat, rtB);
      blurMat.uniforms.tIn.value = rtB.texture; blurMat.uniforms.uDir.value.set(0, 1 / rtA.height); pass(blurMat, rtA);
    }
    if (gradeOn && GRADE.match > 0 && !probing && probeN++ % (walk ? 4 : 12) === 0) probe();   // (a read-back every few frames; oftener on a walk, where the picture changes)
    pass(dotsMat, null);
    placeChips();
    if (!firstDrawn) { firstDrawn = true; root.dispatchEvent(new CustomEvent('dots:drawn')); }
  }
  function loop() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(now => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now; time += dt;
      if (!onScreen || document.hidden) return;
      yaw += (yawTo - yaw) * (1 - Math.exp(-10 * dt)); pitch += (pitchTo - pitch) * (1 - Math.exp(-10 * dt));
      step(dt); stepLean(dt);
      const mt = motionTime(time, now); MO.tick(mt); drawnAt = mt;
      if (driftOn && !walk && !lean) { driftYaw = (drift(mt * 0.045) - 0.5) * 3; driftPitch = (drift(mt * 0.037 + 50) - 0.5) * 1.6; }
      if (S.update) S.update(dt, mt);
      render();
      frames++; acc += dt; worst = Math.max(worst, dt);
      if (acc >= 2) {
        fps = Math.round(frames / acc);
        if (!opts.still && fps < 24 && MO.shed.length && MO.share > 0.25) MO.thin(MO.share / 2);   // particles go first; a hero motion is never on this list
        else if (!opts.still && fps < 24 && level < LEVELS.length - 1) { level++; fit(); }
        else if (!opts.still && fps < 24 && ss > 1) { ss = 1; fit(); }
        else if (!opts.still && fps < 18 && renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); }
        frames = 0; acc = 0; worst = 0;
        stVal.textContent = (S.status && S.status()) || ''; stRun.textContent = `● running · ${fps} fps`;
      }
      loop();
    });
  }

  // ---- start
  fit(); seated = true; reseat(); aim();
  MO.tick(motionTime(0, performance.now()));
  if (S.update) S.update(0, motionTime(0, performance.now()));
  render(); loop();
  stVal.textContent = (S.status && S.status()) || ''; stRun.textContent = '● running';
  const api = {
    enter, setLight, setLock, show, go: walkTo,
    setStep() {}, look() {}, move() {}, stepBy() {}, setRoom() {},
    _motionAt(t) { if (live && typeof t === 'number' && Number.isFinite(t)) pinned = t; },   // gate (f): frames at exact motion times (only with ?live=1)
    get room() { return id; },
    _state: () => {
      const r = canvas.getBoundingClientRect();
      return {
        backend: '3d', room: id, spot: at, motion: { t: +drawnAt.toFixed(3), frozen, particles: MO.shed.reduce((n, p) => n + p.live, 0) }, walking: !!walk || !!lean, idle: !walk && !lean && Math.abs(yaw - yawTo) < 0.05, fps, cols, rows, level, tier, lit: [...lit],
        cam: { pos: camera.position.toArray().map(x => +x.toFixed(3)), yaw: +yaw.toFixed(2), pitch: +pitch.toFixed(2) }, fixed,
        // the chips as the screen shows them (CSS px in the page): gate (g)
        labels: chips.map(c => { const b = c.el.getBoundingClientRect(); return { id: c.id, text: c.el.textContent, covers: c.covers || [c.id], on: !!c.on, x: +b.left.toFixed(1), y: +b.top.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; }),
        frame: { x: r.left, y: r.top, w: r.width, h: r.height },
        // hot: each thing's screen box, and whether it is seen here (a thing of another place, glimpsed through a gap, is that place's)
        hot: things.map(t => { const b = new THREE.Box3().setFromObject(t.mesh), xs = [], ys = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { V.set(x, y, z).project(camera); xs.push((V.x + 1) / 2 * r.width + r.left); ys.push((1 - V.y) / 2 * r.height + r.top); } const c = b.getCenter(new THREE.Vector3()), P = c.clone().project(camera), seen = chipHere(t, at) && P.z < 1 && Math.abs(P.x) <= 1 && Math.abs(P.y) <= 1 && !blocker(camera.position.clone(), c, t); return { id: t.id, kind: t.kind, x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), go: t.go || '', seen }; }),   // seen: in front, in frame, nothing solid between (gate g)
      };
    },
    _render: render,
    dispose() { cancelAnimationFrame(raf); io.disconnect(); S.dispose && S.dispose(); renderer.dispose(); },
  };
  root.portal = api;
  root.classList.add('is-3d');
  root.dispatchEvent(new CustomEvent('portal:ready'));
  return api;
}
