// portal.js: a district's portal, the first room of the W world (12-06). It turns scene data (ww/portal/scenes/<id>.js:
// layers of plain shapes, lights, hotspots, a lit trail) into a dot-matrix scene you can move in:
//   depth    the layers slide past each other with the cursor, a finger drag and (after a tap) the phone's tilt
//   touch    the dots under the pointer swell and glow; a tap lands with a ripple and a burst; lights switch on and off
//   doors    a hotspot pulls you in (a zoom through the layers, then light) and the page takes the next step
// The page stays in charge: this file only says `portal:hit` (which hotspot was entered) and listens to what the page
// sets (`root.portal.setStep`, `.setRoom`, `.look`, `.enter`). Scene data is separate from this renderer on purpose, so
// the same data can move to WebGL or WebXR later.
// Reduced motion: one still frame, no loop, hotspots act at once. No script: the still image and the links in the page.
// Nothing runs while the portal is off screen or the tab is hidden. DPR is capped. Sound is off until its button is pressed.
const TAU = Math.PI * 2, BG = [11, 10, 18];
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace';
const CLOUD = [[0, 122, 86, 166], [0.45, 206, 96, 150], [0.8, 255, 138, 116], [1, 255, 190, 120]];
const DEPTH0 = 1;   // the layer depth hotspots and the trail live at

export function hash(i, j, s) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const frac = x => x - Math.floor(x);
function vnoise(x, y, seed, px) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  let xa = x0, xb = x0 + 1;
  if (px) { xa = ((xa % px) + px) % px; xb = ((xb % px) + px) % px; }
  const a = hash(xa, y0, seed), b = hash(xb, y0, seed), c = hash(xa, y0 + 1, seed), d = hash(xb, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function ramp(stops, t, out) {
  let k = 0;
  while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
  const A = stops[k], B = stops[k + 1], u = clamp((t - A[0]) / (B[0] - A[0]), 0, 1);
  out[0] = lerp(A[1], B[1], u); out[1] = lerp(A[2], B[2], u); out[2] = lerp(A[3], B[3], u);
  return out;
}

// ---- scene data -> one grid of dots per layer. x0..x1 is the stretch of the world this layer can ever show.
export function raster(layer, rows, x0, x1, lightIndex) {
  const C = layer.clouds;
  const cols = C ? Math.round(C.period * rows) : Math.max(2, Math.ceil((x1 - x0) * rows)), n = cols * rows;
  const g = { id: layer.id, cols, rows, x0: C ? 0 : x0, depth: layer.depth, drift: layer.drift || 0, wrap: !!C,
    rgb: new Uint8ClampedArray(n * 3), a: new Uint8Array(n), fx: new Uint8Array(n), ph: new Uint8Array(n), tag: new Uint16Array(n),
    wr: new Uint8ClampedArray(n * 3), wa: new Uint8Array(n), ghosts: [], cells: new Map(), at: new Map(), sig: NaN, anim: false, sway: false };
  const { rgb, a: al, fx, ph, tag } = g;
  const X = i => g.x0 + (i + 0.5) / rows, Y = j => (j + 0.5) / rows;
  const ci = x => Math.round((x - g.x0) * rows), cj = y => Math.round(y * rows);
  const c3 = [0, 0, 0];
  if (C) {   // a band of cloud that repeats every `period` units, so it can drift for ever
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = (i + 0.5) / rows, y = Y(j), m = j * cols + i;
      const n1 = vnoise(x * 1.25 + 7.3, y * 7.5 + 3.1, C.seed, C.period * 1.25) * 0.65 + vnoise(x * 3 + 1.7, y * 17 + 0.4, C.seed + 1, C.period * 3) * 0.35;
      const E = sstep(0.45, 0.66, n1) * sstep(C.y0, C.y0 + 0.1, y) * (1 - sstep(C.y1 - 0.08, C.y1, y));
      if (E < 0.04) continue;
      ramp(CLOUD, y / C.y1, c3);
      rgb[m * 3] = c3[0]; rgb[m * 3 + 1] = c3[1]; rgb[m * 3 + 2] = c3[2]; al[m] = Math.min(235, E * 300);
    }
  }
  let ghost = null;
  const put = (i, j, c, it, w) => {
    if (i < 0 || i >= cols || j < 0 || j >= rows) return;
    const m = j * cols + i, o = m * 3;
    if (ghost) { ghost.cells.push(m); ghost.w.push((it.a === undefined ? 1 : it.a) * (w === undefined ? 1 : w)); return; }
    rgb[o] = c[0]; rgb[o + 1] = c[1]; rgb[o + 2] = c[2]; al[m] = 255;
    tag[m] = it.light ? lightIndex[it.light] + 1 : 0;
    if (it.sway) { fx[m] = 3; ph[m] = Math.round(255 * it.sway); g.sway = true; } else fx[m] = 0;
  };
  const inArch = (i, j, i0, j0, i1) => { const rw = (i1 - i0) / 2, dy = j + 0.5 - (j0 + rw); if (dy >= 0) return true; const dx = i + 0.5 - (i0 + rw); return dx * dx + dy * dy <= rw * rw; };
  const col = (it, i, j, i0, j0, j1) => {
    let c = it.c;
    if (it.c2) { const u = (j - j0) / Math.max(1, j1 - j0 - 1); c = c3; c[0] = lerp(it.c[0], it.c2[0], u); c[1] = lerp(it.c[1], it.c2[1], u); c[2] = lerp(it.c[2], it.c2[2], u); }
    if (it.stripe && Math.floor((i - i0) / it.stripe.n) % 2) c = it.stripe.c;
    if (it.stripeY && Math.floor((j - j0) / it.stripeY.n) % 2) c = it.stripeY.c;
    return c;
  };
  for (const it of layer.items) {
    ghost = it.ghost ? { li: lightIndex[it.light], cells: [], w: [] } : null;
    if (it.t === 'rect' || it.t === 'arch') {
      const i0 = ci(it.x), j0 = cj(it.y), i1 = Math.max(i0 + 1, ci(it.x + it.w)), j1 = Math.max(j0 + 1, cj(it.y + it.h));
      const A = it.clip ? [ci(it.ax), cj(it.ay), Math.max(ci(it.ax) + 1, ci(it.ax + it.aw))] : null;
      for (let j = Math.max(0, j0); j < Math.min(rows, j1); j++) for (let i = Math.max(0, i0); i < Math.min(cols, i1); i++) {
        if (it.t === 'arch' && !inArch(i, j, i0, j0, i1)) continue;
        if (A && !inArch(i, j, A[0], A[1], A[2])) continue;
        put(i, j, col(it, i, j, i0, j0, j1), it);
      }
    } else if (it.t === 'disc' || it.t === 'ring') {
      const cx = (it.x - g.x0) * rows, cy = it.y * rows, R = Math.max(0.7, it.r * rows), W = it.t === 'ring' ? Math.max(1.2, it.w * rows) / 2 : 0;
      for (let j = Math.floor(cy - R - W - 1); j <= cy + R + W + 1; j++) for (let i = Math.floor(cx - R - W - 1); i <= cx + R + W + 1; i++) {
        const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy);
        if (it.t === 'disc' ? d <= R : Math.abs(d - R) <= W && (!it.half || j + 0.5 <= cy)) put(i, j, it.c, it);
      }
    } else if (it.t === 'poly') {
      const P = it.pts; let xa = Infinity, xb = -Infinity, ya = Infinity, yb = -Infinity;
      for (const [x, y] of P) { xa = Math.min(xa, x); xb = Math.max(xb, x); ya = Math.min(ya, y); yb = Math.max(yb, y); }
      const i0 = ci(xa), j0 = cj(ya), j1 = cj(yb);
      for (let j = Math.max(0, j0); j < Math.min(rows, j1); j++) for (let i = Math.max(0, i0); i < Math.min(cols, ci(xb)); i++) {
        const x = X(i), y = Y(j); let ins = false;
        for (let k = 0, q = P.length - 1; k < P.length; q = k++) if ((P[k][1] > y) !== (P[q][1] > y) && x < ((P[q][0] - P[k][0]) * (y - P[k][1])) / (P[q][1] - P[k][1]) + P[k][0]) ins = !ins;
        if (ins) put(i, j, it.c ? col(it, i, j, i0, j0, j1) : BG, it, it.ghost ? 1 - 0.75 * (j - j0) / Math.max(1, j1 - j0) : 1);
      }
    } else if (it.t === 'line') {
      const ax = (it.x1 - g.x0) * rows, ay = it.y1 * rows, bx = (it.x2 - g.x0) * rows, by = it.y2 * rows;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 1.5)), w = it.w || 1, tall = Math.abs(by - ay) >= Math.abs(bx - ax);
      for (let s = 0; s <= steps; s++) {
        const i = Math.floor(ax + ((bx - ax) * s) / steps), j = Math.floor(ay + ((by - ay) * s) / steps);
        for (let q = 0; q < w; q++) put(tall ? i + q : i, tall ? j : j + q, it.c, it);
      }
    } else if (it.t === 'sky') {
      for (let j = 0; j < Math.min(rows, cj(it.y1)); j++) { ramp(it.stops, Y(j) / it.y1, c3); for (let i = 0; i < cols; i++) put(i, j, c3, it); }
    } else if (it.t === 'glow') {
      for (let m = 0; m < n; m++) {
        if (!al[m]) continue;
        const dx = (X(m % cols) - it.x) / it.rx, dy = (Y(Math.floor(m / cols)) - it.y) / it.ry, k = it.k * Math.exp(-dx * dx - dy * dy);
        if (k < 0.01) continue;
        const o = m * 3; rgb[o] = lerp(rgb[o], it.c[0], k); rgb[o + 1] = lerp(rgb[o + 1], it.c[1], k); rgb[o + 2] = lerp(rgb[o + 2], it.c[2], k);
      }
    } else if (it.t === 'stars') {
      for (let j = 0; j < cj(it.y1); j++) for (let i = 0; i < cols; i++) if (hash(i, j, it.seed) < it.n) { fx[j * cols + i] = 1; ph[j * cols + i] = 255 * hash(i, j, it.seed + 1); g.anim = true; }
    } else if (it.t === 'water') {   // the gulf: teal, warmer far away, a road of light under the sun
      for (let j = cj(it.y); j < Math.min(rows, cj(it.y + it.h)); j++) for (let i = 0; i < cols; i++) {
        const dn = (Y(j) - it.y) / it.h, k = Math.pow(dn, 0.7), warm = 0.34 * Math.exp(-dn * 9), m = j * cols + i;
        c3[0] = lerp(lerp(62, 22, k), 255, warm); c3[1] = lerp(lerp(150, 82, k), 172, warm); c3[2] = lerp(lerp(158, 122, k), 104, warm);
        const rx = (X(i) - it.sun) / (0.035 + 0.3 * dn), R = Math.exp(-rx * rx * 1.6) * (1 - 0.55 * dn);
        c3[0] = lerp(c3[0], 246, R * 0.45); c3[1] = lerp(c3[1], 150, R * 0.45); c3[2] = lerp(c3[2], 70, R * 0.45);
        put(i, j, c3, it); fx[m] = 2; ph[m] = Math.round(255 * R); g.anim = true;
      }
    } else if (it.t === 'noise') {
      for (let j = Math.max(0, cj(it.y)); j < Math.min(rows, cj(it.y + it.h)); j++) for (let i = 0; i < cols; i++) {
        const m = j * cols + i, o = m * 3; if (!al[m]) continue;
        const k = 1 + it.amt * (2 * vnoise(X(i) * it.sx, Y(j) * it.sy, it.seed) - 1);
        rgb[o] *= k; rgb[o + 1] *= k; rgb[o + 2] *= k;
      }
    }
    if (ghost && ghost.cells.length) g.ghosts.push({ li: ghost.li, cells: Int32Array.from(ghost.cells), w: Float32Array.from(ghost.w) });
  }
  ghost = null;
  // which dots each light owns (and where it sits, for its bloom)
  const by = new Map();
  for (let m = 0; m < n; m++) if (tag[m]) { let l = by.get(tag[m] - 1); if (!l) by.set(tag[m] - 1, l = []); l.push(m); }
  for (const [li, l] of by) {
    g.cells.set(li, Int32Array.from(l));
    let sx = 0, sy = 0; for (const m of l) { sx += m % cols; sy += Math.floor(m / cols); }
    g.at.set(li, [g.x0 + (sx / l.length + 0.5) / rows, (sy / l.length + 0.5) / rows]);
  }
  // wind: the empty dots beside a leaf must know the leaf can move into them
  if (g.sway) for (let j = 0; j < rows; j++) for (let pass = 0; pass < 2; pass++) for (const d of [1, -1]) {
    for (let i = d > 0 ? cols - 2 : 1; i >= 0 && i < cols; i -= d) { const m = j * cols + i; if (!al[m] && !fx[m] && fx[m + d] === 3 && al[m + d]) { fx[m] = 4; ph[m] = ph[m + d]; } }
    for (let i = 0; i < cols; i++) if (fx[j * cols + i] === 4) fx[j * cols + i] = 3;
  }
  return g;
}

// base colours + the lights at their levels -> the colours to show (only redone when a level in this layer changed)
function relight(g, L) {
  let sig = 0;
  for (const li of g.cells.keys()) sig += Math.round(L[li].e * 64) * (li + 1);
  for (const gh of g.ghosts) sig += Math.round(L[gh.li].e * 64) * (gh.li + 7);
  if (sig === g.sig) return;
  g.sig = sig;
  const { wr, wa, rgb } = g;
  wr.set(rgb); wa.set(g.a);
  for (const [li, cells] of g.cells) {
    const v = Math.min(1, L[li].e), c = L[li].c; if (v <= 0) continue;
    for (let q = 0; q < cells.length; q++) { const o = cells[q] * 3; wr[o] = lerp(rgb[o], c[0], v); wr[o + 1] = lerp(rgb[o + 1], c[1], v); wr[o + 2] = lerp(rgb[o + 2], c[2], v); }
  }
  for (const gh of g.ghosts) {
    const v = Math.min(1.2, L[gh.li].e), c = L[gh.li].c; if (v <= 0) continue;
    for (let q = 0; q < gh.cells.length; q++) {
      const m = gh.cells[q], o = m * 3, k = Math.min(1, gh.w[q] * v);
      if (wa[m] < 250) { const base = wa[m] / 255, out = base + (1 - base) * k; wr[o] = (wr[o] * base * (1 - k) + c[0] * k) / (out || 1); wr[o + 1] = (wr[o + 1] * base * (1 - k) + c[1] * k) / (out || 1); wr[o + 2] = (wr[o + 2] * base * (1 - k) + c[2] * k) / (out || 1); wa[m] = Math.round(out * 255); }
      else { wr[o] = lerp(wr[o], c[0], k); wr[o + 1] = lerp(wr[o + 1], c[1], k); wr[o + 2] = lerp(wr[o + 2], c[2], k); }
    }
  }
}

export function layout(W, H, targetCols, strip5 = true) {
  const p = Math.max(4, Math.round(W / targetCols)), strip = strip5 ? 5 * p : 0;
  const cols = Math.floor(W / p), rows = Math.max(8, Math.floor((H - strip) / p));
  return { W, H, p, cols, rows, ox: Math.floor((W - cols * p) / 2), strip: H - rows * p, fs: 2.5 * p };
}

// ---- the portal on a page
export function mount(root, rooms, opts = {}) {
  const screen = root.querySelector('.portal-screen'), canvas = screen.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const calmQ = matchMedia('(prefers-reduced-motion: reduce)');
  const lo = document.createElement('canvas'), lctx = lo.getContext('2d'), mask = document.createElement('canvas');
  let V = null, img = null, jit = null;            // the view: layout, its pixels, each dot's own brightness
  let room = null, S = null, grids = [], L = [], hot = [], step = 0;
  let cam = 0, camTo = 0, look = 0, lookTo = 0, tilt = 0;
  let Z = 1, white = 0, flash = [255, 255, 255], focus = [0, 0.5], anim = null;
  let raf = 0, onScreen = true, lastT = 0, t = 0, busyUntil = 0, lastDraw = 0, cost = 0, frames = 0;
  const ptr = { x: -1, y: -1, on: false, down: false, drag: false, sx: 0, sy: 0, cam0: 0, t0: 0, vx: 0 };
  const ripples = [], bursts = [], pending = [], stars = [];
  let swell = [], lightsOn = 0, lightsAll = 0, emph = null, bare = false;   // bare: no labels (the still image is made this way)
  const calm = () => calmQ.matches;
  const now = () => performance.now() / 1000;
  const busy = (s = 2.5) => { busyUntil = Math.max(busyUntil, now() + s); };

  // ---- sound: off until the speaker button is pressed. A few soft plucks, made here (no files).
  let ac = null, out = null, sound = false;
  const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19];
  function pluck(k, vol = 0.5, type = 'triangle', dur = 0.32) {
    if (!sound || !ac) return;
    const o = ac.createOscillator(), g = ac.createGain(), T = ac.currentTime;
    o.type = type; o.frequency.value = 392 * Math.pow(2, NOTES[clamp(Math.round(k), 0, 8)] / 12);
    g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(vol, T + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, T + dur);
    o.connect(g); g.connect(out); o.start(T); o.stop(T + dur + 0.02);
  }
  function whoosh() {
    if (!sound || !ac) return;
    const T = ac.currentTime, len = Math.floor(ac.sampleRate * 0.9), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(240, T); f.frequency.exponentialRampToValueAtTime(2400, T + 0.8);
    g.gain.setValueAtTime(0.0008, T); g.gain.exponentialRampToValueAtTime(0.5, T + 0.5); g.gain.exponentialRampToValueAtTime(0.0008, T + 0.9);
    s.connect(f); f.connect(g); g.connect(out); s.start(T);
    setTimeout(() => { pluck(4, 0.4, 'sine', 0.9); pluck(7, 0.3, 'sine', 1.1); }, 620);
  }
  const sndBtn = root.querySelector('.portal-snd');
  if (sndBtn && (window.AudioContext || window.webkitAudioContext)) {
    sndBtn.hidden = false;
    sndBtn.addEventListener('click', () => {
      sound = !sound;
      if (sound && !ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0.16; out.connect(ac.destination); } catch { sound = false; } }
      if (ac) (sound ? ac.resume() : ac.suspend()).catch(() => {});
      sndBtn.setAttribute('aria-pressed', String(sound));
      if (sound) { pluck(2); setTimeout(() => pluck(5), 110); }
    });
  }

  // ---- tilt: only after a tap. iOS asks its own question first (the tilt button); elsewhere the first tap turns it on.
  let tiltOn = false, tilt0 = null;
  const onTilt = e => { if (e.gamma == null) return; const gm = screenAngle() ? e.beta : e.gamma; if (tilt0 === null) tilt0 = gm; tilt = clamp((gm - tilt0) / 22, -1, 1); busy(1); kick(); };
  const screenAngle = () => { const a = (window.screen && screen.orientation && screen.orientation.angle) || 0; return a === 90 || a === 270; };
  const startTilt = () => { if (tiltOn || calm()) return; tiltOn = true; tilt0 = null; addEventListener('deviceorientation', onTilt); };
  const DOE = window.DeviceOrientationEvent, tiltBtn = root.querySelector('.portal-tilt');
  const coarse = matchMedia('(pointer: coarse)').matches, asksTilt = DOE && typeof DOE.requestPermission === 'function';
  if (tiltBtn && asksTilt && coarse) {
    tiltBtn.hidden = false;
    tiltBtn.addEventListener('click', () => {
      if (tiltOn) { tiltOn = false; tilt = 0; removeEventListener('deviceorientation', onTilt); tiltBtn.setAttribute('aria-pressed', 'false'); return; }
      DOE.requestPermission().then(r => { if (r === 'granted') { startTilt(); tiltBtn.setAttribute('aria-pressed', 'true'); } }).catch(() => {});   // a no leaves the scene as it is
    });
  }

  // ---- build a room for this screen
  function fit() {
    const r = screen.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return false;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    while (dpr > 1 && r.width * r.height * dpr * dpr > 2.4e6) dpr -= 0.25;
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    const wide = r.width >= 760;
    V = layout(W, H, wide ? Math.min(192, Math.round(r.width / 6.6)) : 90, S.status !== false);
    canvas.width = W; canvas.height = H;
    const { cols, rows, p } = V, a = cols / rows;
    lo.width = cols; lo.height = rows; img = lctx.createImageData(cols, rows);
    jit = new Float32Array(cols * rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const vx = (i + 0.5) / cols - 0.5, vy = (j + 0.5) / rows - 0.5; jit[j * cols + i] = (0.9 + 0.14 * hash(i, j, 99)) * (1 - 0.3 * (vx * vx + vy * vy)); }
    // the mask: the gaps between the dots
    mask.width = cols * p; mask.height = rows * p;
    const tile = document.createElement('canvas'); tile.width = tile.height = p;
    const tc = tile.getContext('2d'); tc.fillStyle = `rgb(${BG})`; tc.fillRect(0, 0, p, p); tc.globalCompositeOperation = 'destination-out'; tc.beginPath(); tc.arc(p / 2, p / 2, p * 0.44, 0, TAU); tc.fill();
    const mc = mask.getContext('2d'); mc.clearRect(0, 0, mask.width, mask.height); mc.fillStyle = mc.createPattern(tile, 'repeat'); mc.fillRect(0, 0, mask.width, mask.height);
    const index = Object.fromEntries(L.map((l, i) => [l.id, i]));
    const reach = a / 2 + 0.16;
    grids = S.layers.map(l => raster(l, rows, (S.cam.min - 0.08) * l.depth - reach, (S.cam.max + 0.08) * l.depth + reach, index));
    cam = clamp(cam, S.cam.min, S.cam.max); camTo = clamp(camTo, S.cam.min, S.cam.max);
    L.forEach((l, i) => { l.seen = grids.some(g => g.cells.has(i)); });   // only the lights this screen can ever show are counted
    lightsAll = L.filter(l => !l.fixed && l.seen).length;
    return true;
  }
  function setScene(name) {
    room = name; S = rooms[name]();
    L = Object.entries(S.lights).map(([id, l]) => ({ id, ...l, max: l.level === undefined ? 1 : l.level, v: l.on ? (l.level === undefined ? 1 : l.level) : 0, e: 0, kickT: -9 }));
    hot = S.hotspots; ripples.length = bursts.length = pending.length = stars.length = 0;
    cam = camTo = S.cam.start; Z = 1; root.dataset.room = name;
  }
  const lightOf = id => L.find(l => l.id === id);

  // ---- one frame
  const s0 = [], fr = [];
  function levels(dt) {
    lightsOn = 0;
    const target = hot[step] && hot[step].light, em = emph && emph.until > t ? emph.light : null;
    for (let i = 0; i < L.length; i++) {
      const l = L[i], to = l.on ? l.max : 0;
      l.v += (to - l.v) * Math.min(1, dt * 7);
      let e = l.v;
      if (t - l.kickT < 0.22 && hash(i, Math.floor(t * 40), 5) < 0.4) e *= 0.3;                       // a new light flickers once
      if (l.pulse) e *= 1 + (l.id === target || l.id === em ? 0.34 : l.pulse) * Math.sin(t * (l.id === target ? 3.4 : 2.1) + i);
      if (l.blink) e *= frac(t * l.blink / 10) < 0.22 ? 1 : 0.1;
      if (l.id !== target && l.fixed && l.pulse && hot.length > 1 && l.id !== em) e *= 0.62;          // the next step is the bright one
      l.e = calm() ? to * (l.id !== target && l.fixed && l.pulse && hot.length > 1 ? 0.62 : 1) : e;
      if (!l.fixed && l.on && l.seen) lightsOn++;
    }
    for (let q = pending.length - 1; q >= 0; q--) if (pending[q].when <= t) { const l = L[pending[q].li]; if (l.on !== pending[q].on) { l.on = pending[q].on; l.kickT = t; if (l.on) pluck(pending[q].note, 0.25); } pending.splice(q, 1); }
  }
  function compose() {
    const { cols, rows } = V, a = cols / rows, K = grids.length, data = img.data, zoom = Z > 1.001;
    const cx = cam + look;
    for (let k = 0; k < K; k++) { const g = grids[k], off = (cx * g.depth + g.drift * t - g.x0 - a / 2) * rows; s0[k] = Math.floor(off); fr[k] = off - s0[k]; relight(g, L); }
    swell = [];
    const px = ptr.on ? ptr.x : -99, py = ptr.y, RG = 7.5, gl = ptr.down ? 0.75 : 0.5;
    const rip = ripples.filter(r => t - r.t0 < 1.1);
    for (let j = 0; j < rows; j++) {
      const sw = Math.sin(t * 1.5 + j * 0.2);
      for (let i = 0; i < cols; i++) {
        let R = 0, G = 0, B = 0, T = 1;
        for (let k = K - 1; k >= 0 && T > 0.02; k--) {
          const g = grids[k], gc = g.cols;
          let r, gg, b, al;
          if (zoom) {
            const zk = 1 + (Z - 1) * (0.25 + 0.75 * g.depth), vx = (i + 0.5) / rows - a / 2, vy = (j + 0.5) / rows;
            let c = Math.floor((focus[0] + (vx - focus[0]) / zk + cx * g.depth + g.drift * t - g.x0) * rows); const rr = Math.floor((focus[1] + (vy - focus[1]) / zk) * rows);
            if (g.wrap) c = ((c % gc) + gc) % gc;
            if (c < 0 || c >= gc || rr < 0 || rr >= rows) continue;
            const m = rr * gc + c; al = g.wa[m] / 255; if (!al) continue;
            r = g.wr[m * 3]; gg = g.wr[m * 3 + 1]; b = g.wr[m * 3 + 2];
          } else {
            let c = i + s0[k], f = fr[k];
            if (g.wrap) c = ((c % gc) + gc) % gc; else if (c < 0 || c >= gc - 1) continue;
            let m0 = j * gc + c;
            if (g.sway && g.fx[m0] === 3) {   // wind: these dots lean with the row's sway
              const d = sw * 1.5 * g.ph[m0] / 255 + f, dc = Math.floor(d); c += dc; f = d - dc;
              if (c < 0 || c >= gc - 1) continue; m0 = j * gc + c;
            }
            const m1 = g.wrap && c === gc - 1 ? j * gc : m0 + 1, w0 = g.wa[m0] * (1 - f), w1 = g.wa[m1] * f, ws = w0 + w1;
            if (ws < 1) continue;
            al = ws / 255; const o0 = m0 * 3, o1 = m1 * 3;
            r = (g.wr[o0] * w0 + g.wr[o1] * w1) / ws; gg = (g.wr[o0 + 1] * w0 + g.wr[o1 + 1] * w1) / ws; b = (g.wr[o0 + 2] * w0 + g.wr[o1 + 2] * w1) / ws;
            if (g.anim) {
              const e = g.fx[m0];
              if (e === 1) { const tw = (0.5 + 0.5 * Math.sin(TAU * (t * 0.1 * (1 + (g.ph[m0] & 3)) + g.ph[m0] / 255))) * 0.8; r = lerp(r, 236, tw); gg = lerp(gg, 226, tw); b = lerp(b, 255, tw); }
              else if (e === 2) { const Rr = g.ph[m0] / 255, h = ((m0 * 2654435761) >>> 0) / 4294967296; if (frac((1 + (m0 % 3) + 10 * Rr) * t * 0.1 + h) < 0.008 + 0.5 * Math.pow(Rr, 1.5)) { r = 255; gg = lerp(252, 236, Rr); b = lerp(238, 190, Rr); } }
            }
          }
          R += T * al * r; G += T * al * gg; B += T * al * b; T *= 1 - al;
        }
        if (T > 0.02) { R += T * BG[0]; G += T * BG[1]; B += T * BG[2]; }
        const n = j * cols + i, q = jit[n]; R *= q; G *= q; B *= q;
        // the pointer: the dots near it glow and swell; a tap sends a ring out
        let up = 0;
        const dx = i + 0.5 - px, dy = j + 0.5 - py;
        if (dx > -RG && dx < RG && dy > -RG && dy < RG) { const d = Math.sqrt(dx * dx + dy * dy); if (d < RG) { const u = 1 - d / RG; up = gl * u * u; } }
        for (let q2 = 0; q2 < rip.length; q2++) {
          const rp = rip[q2], age = t - rp.t0, d = Math.abs(Math.hypot(i + 0.5 - rp.x, j + 0.5 - rp.y) - age * 42);
          if (d < 2.4) up += (1 - d / 2.4) * (1 - age / 1.1) * 0.7;
        }
        if (up > 0.02) { if (up > 1) up = 1; R += (255 - R) * up * 0.55; G += (250 - G) * up * 0.5; B += (236 - B) * up * 0.42; if (up > 0.16) swell.push(n, up); }
        if (white > 0) { R = lerp(R, flash[0], white); G = lerp(G, flash[1], white); B = lerp(B, flash[2], white); }
        const o = n * 4; data[o] = R; data[o + 1] = G; data[o + 2] = B; data[o + 3] = 255;
      }
    }
    // marks on top of the layers (in dots): stars the visitor put up, and the lit trail to the next step
    const set = (i, j, c, k) => { if (i < 0 || i >= cols || j < 0 || j >= rows) return; const o = (j * cols + i) * 4; data[o] = lerp(data[o], c[0], k); data[o + 1] = lerp(data[o + 1], c[1], k); data[o + 2] = lerp(data[o + 2], c[2], k); };
    if (!zoom) {
      for (const st of stars) { const tw = calm() ? 1 : 0.6 + 0.4 * Math.sin(t * 3 + st.x * 9); set(Math.round((st.x - cx * st.depth + a / 2) * rows - 0.5), st.j, [240, 232, 255], tw * (1 - white)); }
      const tr = S.trail[step], h = hot[step];
      if (tr && h) {
        let m = 0; const head = Math.floor(t * 11);
        for (let s = 0; s < tr.length - 1; s++) {
          const [x1, y1] = tr[s], [x2, y2] = tr[s + 1], len = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) * rows));
          for (let q = 0; q < len; q++, m++) {
            if (m % 2) continue;
            const u = q / len, lit = calm() ? 0.75 : ((m / 2 - head) % 7 + 7) % 7 === 0 ? 1 : ((m / 2 - head) % 7 + 7) % 7 === 6 ? 0.6 : 0.28;
            set(Math.round((lerp(x1, x2, u) - cx * DEPTH0 + a / 2) * rows - 0.5), Math.round(lerp(y1, y2, u) * rows - 0.5), h.flash, lit * (1 - white));
          }
        }
      }
    }
  }
  const toPx = (wx, wy, depth = DEPTH0) => { const { rows, p, ox } = V, a = V.cols / rows; let vx = wx - (cam + look) * depth, vy = wy; if (Z > 1.001) { const zk = 1 + (Z - 1) * (0.25 + 0.75 * depth); vx = focus[0] + (vx - focus[0]) * zk; vy = focus[1] + (vy - focus[1]) * zk; } return [ox + (vx + a / 2) * rows * p, vy * rows * p]; };
  function draw() {
    if (!V) return;
    compose();
    const { W, H, p, cols, rows, ox } = V, half = p / 2;
    lctx.putImageData(img, 0, 0);
    ctx.fillStyle = `rgb(${BG})`; ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(lo, 0, 0, cols, rows, ox, 0, cols * p, rows * p);
    ctx.drawImage(mask, ox, 0);
    const d = img.data;
    // dots that swell under the pointer and on a ring
    for (let q = 0; q < swell.length; q += 2) {
      const n = swell[q], o = n * 4, x = ox + (n % cols) * p + half, y = Math.floor(n / cols) * p + half;
      ctx.fillStyle = `rgb(${d[o]},${d[o + 1]},${d[o + 2]})`; ctx.beginPath(); ctx.arc(x, y, p * (0.44 + 0.3 * swell[q + 1]), 0, TAU); ctx.fill();
    }
    // light spills past its dots
    ctx.globalCompositeOperation = 'lighter';
    for (const g of grids) for (const [li, at] of g.at) {
      const l = L[li]; if (!l.bloom || l.e < 0.05) continue;
      const [x, y] = toPx(at[0], at[1], g.depth); if (x < -W * 0.3 || x > W * 1.3) continue;
      const rad = l.bloom * rows * p * (Z > 1 ? 1 + (Z - 1) * 0.6 : 1) * (1 + 0.1 * l.e), gr = ctx.createRadialGradient(x, y, 0, x, y, rad), k = Math.min(0.5, 0.34 * l.e) * (1 - white);
      gr.addColorStop(0, `rgba(${l.c[0]},${l.c[1]},${l.c[2]},${k})`); gr.addColorStop(1, `rgba(${l.c[0]},${l.c[1]},${l.c[2]},0)`);
      ctx.fillStyle = gr; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // a tap's burst: dots thrown out along the grid
    for (const b of bursts) {
      const age = t - b.t0; if (age > b.life) continue;
      const u = age / b.life, x = ox + (Math.round(b.x + b.vx * age * (1 - 0.4 * u)) + 0.5) * p, y = (Math.round(b.y + b.vy * age * (1 - 0.4 * u) + 14 * u * u) + 0.5) * p;
      if (y > rows * p) continue;
      ctx.fillStyle = `rgba(${b.c[0]},${b.c[1]},${b.c[2]},${1 - u * u})`; ctx.beginPath(); ctx.arc(x, y, p * 0.5 * (1 - 0.5 * u), 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    // short labels at the places you can go; the next one is the bright one
    if (!bare && Z < 1.02 && white < 0.3) {
      const fs = Math.max(11 * (W / screen.clientWidth), Math.min(V.fs, 15 * (W / screen.clientWidth)));
      ctx.font = `700 ${fs}px ${MONO}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      hot.forEach((h, k) => {
        const [x, y] = toPx(h.at[0], h.at[1]), nextUp = k === step, off = x < 0 ? -1 : x > W ? 1 : 0;
        if (off && !nextUp) return;   // only the next step is named while it is off screen: its label waits at the edge it lies beyond
        const text = !nextUp ? h.label : off < 0 ? `‹ ${h.label}` : `${h.label} ›`, w = ctx.measureText(text).width + fs * 1.1, hh = fs * 1.8;
        const xx = clamp(x, w / 2 + 4, W - w / 2 - 4); if (!nextUp && Math.abs(xx - x) > w * 0.3) return;
        ctx.globalAlpha = (nextUp ? 1 : 0.62) * (1 - white / 0.3);
        ctx.fillStyle = 'rgba(11,10,18,.86)'; ctx.beginPath(); (ctx.roundRect ? ctx.roundRect(xx - w / 2, y - hh / 2, w, hh, hh / 2) : ctx.rect(xx - w / 2, y - hh / 2, w, hh)); ctx.fill();
        if (nextUp) { ctx.strokeStyle = `rgb(${h.flash})`; ctx.lineWidth = Math.max(1, fs / 9); ctx.stroke(); }
        ctx.fillStyle = nextUp ? `rgb(${h.flash})` : '#d8cfe6'; ctx.fillText(text, xx, y + fs * 0.04);
      });
      ctx.globalAlpha = 1;
    }
    // the status line: fixed character columns, like the hub's
    if (V.strip > p) {
      const y = rows * p + V.strip / 2, x0 = ox + p;
      ctx.font = `${V.fs}px ${MONO}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      const adv = ctx.measureText('0').width || V.fs * 0.6, seg = (c, s, color) => { ctx.fillStyle = color; ctx.fillText(s, x0 + c * adv, y); };
      const name = S.name, two = x => String(x).padStart(2, '0');
      seg(0, name, '#f0a850');
      seg(name.length + 2, 'lights', '#8f879c'); seg(name.length + 9, `${two(lightsOn)}/${two(lightsAll)}`, '#e6dfd0');
      const h = hot[step];
      if (h && (name.length + 17 + h.label.length + 2) * adv < W - 2 * x0) { seg(name.length + 16, '›', `rgb(${h.flash})`); seg(name.length + 18, h.label, '#e6dfd0'); }
    }
  }
  function tick(ms) {
    raf = 0;
    const tn = ms / 1000, dt = Math.min(0.05, lastT ? tn - lastT : 0.016); lastT = tn;
    const idle = now() > busyUntil && !anim;
    if ((idle || cost > 15) && tn - lastDraw < 1 / 31) { raf = requestAnimationFrame(tick); return; }   // nothing touched, or a slow phone: 30 a second is plenty
    lastDraw = tn; t += dt; frames++;
    if (anim) stepAnim();
    if (!ptr.drag) { cam += (camTo - cam) * Math.min(1, dt * 4.5); if (Math.abs(ptr.vx) > 0.002) { camTo = clamp(camTo + ptr.vx * dt, S.cam.min, S.cam.max); ptr.vx *= Math.pow(0.02, dt); } }
    lookTo = (ptr.on && !ptr.drag && ptr.mouse ? (ptr.x / V.cols - 0.5) * 0.09 : 0) + tilt * 0.13;
    look += (lookTo - look) * Math.min(1, dt * 6);
    const c0 = performance.now(); levels(dt); draw(); cost += (performance.now() - c0 - cost) * 0.08;   // what a frame costs, smoothed (ms)
    while (ripples.length && t - ripples[0].t0 > 1.2) ripples.shift();
    while (bursts.length && t - bursts[0].t0 > bursts[0].life) bursts.shift();
    raf = requestAnimationFrame(tick);
  }
  const moving = () => !calm() && onScreen && !document.hidden;
  function still() { if (!V && !fit()) return; cam = camTo; look = 0; white = anim ? white : 0; levels(1); draw(); }
  function kick() {
    if (!V && !fit()) return;
    canvas.hidden = false; root.classList.add('is-live');
    if (moving()) { if (!raf) { lastT = 0; raf = requestAnimationFrame(tick); } }
    else { cancelAnimationFrame(raf); raf = 0; if (calm() && onScreen) still(); }
  }

  // ---- going through a hotspot: the layers rush past, the light takes the screen, the page takes the next step
  function stepAnim() {
    const u = clamp((now() - anim.t0) / anim.dur, 0, 1);
    if (anim.kind === 'in') {
      const e = u * u * u; Z = 1 + 13 * e; white = sstep(0.45, 0.96, u);
      if (u >= 1) { const id = anim.id, done = anim.done; anim = { kind: 'hold', t0: now(), dur: 1.4 }; done(id); }
    } else if (anim.kind === 'hold') { white = 1; if (u >= 1) anim = { kind: 'out', t0: now(), dur: 0.5 }; }   // the page went nowhere: come back
    else { white = 1 - sstep(0, 1, u); Z = 1 + 0.5 * (1 - u) * (1 - u); if (u >= 1) { anim = null; Z = 1; white = 0; } }
  }
  const hit = id => root.dispatchEvent(new CustomEvent('portal:hit', { detail: { id, room }, bubbles: true }));
  function enter(id) {
    const h = hot.find(x => x.id === id);
    if (!h || !V || calm() || !onScreen || document.hidden) { hit(id); return; }
    if (anim) return;
    const a = V.cols / V.rows, cxw = h.x + h.w / 2, cyw = h.y + h.h * 0.55;
    camTo = cam = clamp(cam, cxw - a / 2 + 0.06, cxw + a / 2 - 0.06);   // on screen before the zoom
    focus = [cxw - (cam + look) * DEPTH0, cyw]; flash = h.flash;
    const c = V.rows * (focus[0] + a / 2), r = V.rows * cyw;
    ripples.push({ x: c, y: r, t0: t }); burst(c, r, h.flash, 22);
    whoosh(); busy(3);
    anim = { kind: 'in', t0: now(), dur: 0.95, id, done: hit };
    kick();
  }
  function setRoom(name, o = {}) {
    if (!rooms[name]) return;
    const was = room;
    if (name !== room) { setScene(name); V = null; if (!fit()) { canvas.hidden = true; return; } }
    if (o.step !== undefined) step = o.step; else if (was !== name) step = 0;
    if (was && was !== name && !calm() && anim) { anim = { kind: 'out', t0: now(), dur: 0.6 }; white = 1; flash = o.flash || flash; busy(2); }
    else if (anim && anim.kind === 'hold') anim = { kind: 'out', t0: now(), dur: 0.45 };
    kick(); if (calm()) still();
  }
  function setStep(k) { step = clamp(k, 0, Math.max(0, hot.length - 1)); lookAt(hot[step] && hot[step].id, false); busy(1.5); kick(); if (calm()) still(); }
  function lookAt(id, mark = true) {
    const h = hot.find(x => x.id === id); if (!h || !V) return;
    const a = V.cols / V.rows, x = h.x + h.w / 2, m = 0.24 * a;
    if (x - camTo > m) camTo = x - m; else if (x - camTo < -m) camTo = x + m;
    camTo = clamp(camTo, S.cam.min, S.cam.max);
    if (mark) emph = { light: h.light, until: t + 2.5 };
    busy(2); kick(); if (calm()) still();
  }

  // ---- the pointer: move = glow and parallax, drag = walk along the street, tap = a hit
  function burst(c, r, col, n = 14) {
    for (let k = 0; k < n; k++) { const th = TAU * (k + Math.random()) / n, sp = 9 + 22 * Math.random(); bursts.push({ x: c, y: r, vx: Math.cos(th) * sp, vy: Math.sin(th) * sp - 6, c: col, t0: t, life: 0.45 + 0.35 * Math.random() }); }
    if (bursts.length > 120) bursts.splice(0, bursts.length - 120);
  }
  const cell = e => { const r = canvas.getBoundingClientRect(), k = canvas.width / r.width; return [((e.clientX - r.left) * k - V.ox) / V.p, ((e.clientY - r.top) * k) / V.p]; };
  const hotAt = (c, r) => { const a = V.cols / V.rows, wx = c / V.rows - a / 2 + (cam + look) * DEPTH0, wy = r / V.rows, pad = 0.035; return hot.find(h => wx > h.x - pad && wx < h.x + h.w + pad && wy > h.y - pad && wy < h.y + h.h + pad); };
  function lightAt(c, r) {   // the nearest light under a tap, front layer first
    const a = V.cols / V.rows;
    for (let k = grids.length - 1; k >= 0; k--) {
      const g = grids[k], gc = Math.round(c - 0.5 + ((cam + look) * g.depth + g.drift * t - g.x0 - a / 2) * V.rows), gr = Math.floor(r);
      let best = -1, bd = 9;
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
        const i = gc + di, j = gr + dj; if (i < 0 || i >= g.cols || j < 0 || j >= g.rows) continue;
        const tg = g.tag[j * g.cols + i]; if (tg && !L[tg - 1].fixed && di * di + dj * dj < bd) { bd = di * di + dj * dj; best = tg - 1; }
      }
      if (best >= 0) return best;
      const m = Math.floor(r) * g.cols + clamp(gc, 0, g.cols - 1); if (g.a[m] > 200 && g.depth >= DEPTH0) return -1;   // something solid is in the way
    }
    return -1;
  }
  function tap(c, r) {
    busy(3);
    const h = hotAt(c, r);
    if (h) { enter(h.id); return; }
    if (calm()) return;
    const o = (clamp(Math.floor(r), 0, V.rows - 1) * V.cols + clamp(Math.floor(c), 0, V.cols - 1)) * 4, d = img.data;
    const col = [Math.min(255, d[o] * 1.5 + 50), Math.min(255, d[o + 1] * 1.5 + 44), Math.min(255, d[o + 2] * 1.5 + 40)];
    ripples.push({ x: c, y: r, t0: t }); if (ripples.length > 5) ripples.shift();
    const note = (c / V.cols) * 8, li = r < V.rows ? lightAt(c, r) : -1;
    if (li >= 0) {
      const l = L[li]; l.on = !l.on; l.kickT = t; burst(c, r, l.c, 16); pluck(note, 0.5);
      if (l.chain) L.forEach((x, k) => { if (x.chain === l.chain && k !== li) pending.push({ li: k, on: l.on, when: t + Math.abs(x.at - l.at) * 0.07, note: (note + Math.abs(x.at - l.at)) % 9 }); });
    } else {
      burst(c, r, col); pluck(note, 0.35);
      const sky = grids[0], a = V.cols / V.rows;   // a tap on open sky leaves a star there
      if (room === 'street' && r / V.rows < 0.42 && !grids.slice(2).some(g => { const gc = Math.round(c - 0.5 + ((cam + look) * g.depth - g.x0 - a / 2) * V.rows); return gc >= 0 && gc < g.cols && g.a[Math.floor(r) * g.cols + gc] > 100; })) {
        stars.push({ x: c / V.rows - a / 2 + (cam + look) * sky.depth, j: Math.floor(r), depth: sky.depth }); if (stars.length > 40) stars.shift();
      }
    }
    kick();
  }
  canvas.addEventListener('pointerdown', e => {
    if (!V || anim) return;
    const [c, r] = cell(e);
    Object.assign(ptr, { x: c, y: r, on: true, down: true, drag: false, sx: e.clientX, sy: e.clientY, cam0: camTo, t0: now(), vx: 0, mouse: e.pointerType === 'mouse', lx: e.clientX, lt: now() });
    if (!asksTilt && coarse && e.pointerType !== 'mouse' && DOE) startTilt();
    busy(); kick();
  });
  canvas.addEventListener('pointermove', e => {
    if (!V) return;
    const [c, r] = cell(e); ptr.x = c; ptr.y = r; ptr.on = true; ptr.mouse = e.pointerType === 'mouse';
    if (ptr.down && !anim) {
      const dx = e.clientX - ptr.sx;
      if (!ptr.drag && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - ptr.sy)) { ptr.drag = true; try { canvas.setPointerCapture(e.pointerId); } catch {} }
      if (ptr.drag) {
        const unit = canvas.getBoundingClientRect().width / (V.cols / V.rows);   // css px per world unit
        camTo = cam = clamp(ptr.cam0 - dx / unit, S.cam.min, S.cam.max);
        const tn = now(); if (tn > ptr.lt) ptr.vx = lerp(ptr.vx, -(e.clientX - ptr.lx) / unit / (tn - ptr.lt), 0.5); ptr.lx = e.clientX; ptr.lt = tn;
      }
    }
    canvas.style.cursor = ptr.drag ? 'grabbing' : hotAt(c, r) ? 'pointer' : '';
    busy(); kick();
  });
  const up = e => {
    if (!ptr.down) return;
    ptr.down = false;
    if (!ptr.drag && now() - ptr.t0 < 0.7 && e.type === 'pointerup') tap(ptr.x, ptr.y);
    if (ptr.drag && now() - ptr.lt > 0.08) ptr.vx = 0;
    ptr.drag = false; if (!ptr.mouse) ptr.on = false;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { if (!ptr.down) ptr.on = false; });

  // ---- when to run
  calmQ.addEventListener('change', () => { tilt = 0; kick(); });
  document.addEventListener('visibilitychange', kick);
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { onScreen = es[0].isIntersecting; kick(); }).observe(screen);
  let rz = 0, lastW = 0, lastH = 0;
  const refit = () => { const r = screen.getBoundingClientRect(); if (Math.abs(r.width - lastW) < 1 && Math.abs(r.height - lastH) < 1) return; lastW = r.width; lastH = r.height; clearTimeout(rz); rz = setTimeout(() => { V = null; kick(); if (calm()) still(); }, 140); };
  if ('ResizeObserver' in window) new ResizeObserver(refit).observe(screen); else addEventListener('resize', refit);
  addEventListener('pageshow', e => { if (e.persisted) { anim = null; Z = 1; white = 0; kick(); if (calm()) still(); } });   // back from the next page: the street again, not the light

  setScene(opts.room && rooms[opts.room] ? opts.room : Object.keys(rooms)[0]);
  if (opts.step) step = opts.step;
  { const r = screen.getBoundingClientRect(); lastW = r.width; lastH = r.height; }
  kick(); if (calm()) still();
  const api = { enter, setRoom, setStep, look: lookAt, get room() { return room; }, get step() { return step; }, hotspots: () => hot.map(h => h.id), _bare: v => { bare = !!v; still(); }, _state: () => ({ cam, Z, white, lightsOn, lightsAll, cols: V && V.cols, rows: V && V.rows, running: !!raf, sound, stars: stars.length, ms: cost, frames }) };
  root.portal = api;
  root.dispatchEvent(new CustomEvent('portal:ready', { bubbles: true }));
  return api;
}
