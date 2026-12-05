// scene.js: "gulf at dusk", an original dot-matrix scene for the wyattworldwide.com hero (12-05).
// One pure function of time. makeScene(cols, rows).frame(t) fills a cols x rows grid of colours; paint() draws the grid
// as round dots plus a mono status line. The same file is drawn by raea (scripts/raea/dusk.tsx -> the video) and by the
// browser (hero.js -> the canvas, where the video cannot play). Every motion repeats exactly every LOOP seconds, so the loop has no seam.
export const LOOP = 10;
const TAU = Math.PI * 2;
const BG = [11, 10, 18];

function hash(i, j, s) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const frac = x => x - Math.floor(x);
// value noise; px > 0 makes it repeat every px lattice cells along x
function vnoise(x, y, seed, px) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  let xa = x0, xb = x0 + 1;
  if (px) { xa = ((xa % px) + px) % px; xb = ((xb % px) + px) % px; }
  const a = hash(xa, y0, seed), b = hash(xb, y0, seed), c = hash(xa, y0 + 1, seed), d = hash(xb, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
// a colour ramp: stops = [[pos, r, g, b], ...]
function ramp(stops, t, out) {
  let k = 0;
  while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
  const A = stops[k], B = stops[k + 1], u = clamp01((t - A[0]) / (B[0] - A[0]));
  out[0] = lerp(A[1], B[1], u); out[1] = lerp(A[2], B[2], u); out[2] = lerp(A[3], B[3], u);
  return out;
}
const SKY = [[0, 34, 24, 74], [0.3, 78, 46, 128], [0.55, 164, 62, 128], [0.75, 232, 98, 80], [0.9, 250, 150, 62], [1, 255, 196, 96]];
const CLOUD = [[0, 122, 86, 166], [0.45, 206, 96, 150], [0.8, 255, 138, 116], [1, 255, 190, 120]];
const quant = v => { const q = Math.round(v / 6) * 6; return q < 0 ? 0 : q > 255 ? 255 : q; };

export function makeScene(cols, rows) {
  const a = cols / rows, N = cols * rows, left = -a / 2;
  const X = i => (i + 0.5) / rows + left, Y = j => (j + 0.5) / rows;
  const YH = 0.58, xs = 0.11 * a, SR = 0.078, AMP = 0.05;
  const kind = new Uint8Array(N);          // 0 sky, 1 water, 2 swash (sand the surf reaches), 3 fixed, 4 star
  const base = new Float32Array(N * 3), jit = new Float32Array(N), buf = new Uint8ClampedArray(N * 3);
  const cE = new Float32Array(N), cC = new Float32Array(N * 3);
  const wPh = new Float32Array(N), wR = new Float32Array(N), wH = new Float32Array(N), wK = new Uint8Array(N);
  const shore = new Float32Array(cols), swc = new Float32Array(cols);
  const c = [0, 0, 0], c2 = [0, 0, 0];

  // the right-hand headland and what stands on it
  const hStart = Math.max(a / 2 - 0.62, xs + 0.15);
  const hl = x => x < hStart ? 0 : 0.045 * sstep(hStart, hStart + 0.07, x) + 0.014 * vnoise(x * 11, 0.5, 5) * sstep(hStart, hStart + 0.05, x);
  const im = Math.floor((a / 2 - 0.12 - left) * rows);           // the mast's column
  const jt = Math.floor((YH - hl(X(im))) * rows);                 // the ground row under it
  const mh = Math.round(0.17 * rows);
  const fixed = new Map();                                        // cell index -> [r, g, b] drawn over the sky
  const fix = (i, j, r, g, b) => { if (i >= 0 && i < cols && j >= 0 && j < rows) fixed.set(j * cols + i, [r, g, b]); };
  for (let q = 1; q <= mh; q++) {
    fix(im, jt - q, 30, 22, 50);
    if (q % 3 === 0 && q < mh - 2) { fix(im - 1, jt - q, 30, 22, 50); fix(im + 1, jt - q, 30, 22, 50); }
  }
  for (let i = im + 2; i <= im + 6; i++) for (let q = 1; q <= 3; q++) fix(i, jt - q, 34, 24, 52);
  for (let i = im + 1; i <= im + 7; i++) fix(i, jt - 4, 24, 18, 42);
  fix(im + 3, jt - 2, 255, 206, 110); fix(im + 5, jt - 2, 255, 190, 96);
  const beacon = [im, jt - mh - 1];

  for (let i = 0; i < cols; i++) { const u = i / cols; shore[i] = 0.80 + 0.14 * Math.pow(u, 1.2) + 0.012 * Math.sin(u * 9); }

  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const n = j * cols + i, o = n * 3, x = X(i), y = Y(j);
    const vx = (i + 0.5) / cols - 0.5, vy = (j + 0.5) / rows - 0.5;
    jit[n] = (0.9 + 0.14 * hash(i, j, 99)) * (1 - 0.34 * (vx * vx + vy * vy));
    if (y < YH) {
      // sky: the dusk ramp, the sun's glow, the sun, and where the clouds can be
      const yn = y / YH;
      ramp(SKY, yn, c);
      const dx = x - xs, dy = (y - YH) * 1.25, r = Math.sqrt(dx * dx + dy * dy);
      let g = Math.exp(-(r / 0.22) * (r / 0.22)) * 0.5 + Math.exp(-(dx / 0.7) * (dx / 0.7)) * Math.exp(-((YH - y) / 0.06) * ((YH - y) / 0.06)) * 0.3;
      g = clamp01(g);
      c[0] = lerp(c[0], 255, g); c[1] = lerp(c[1], 186, g); c[2] = lerp(c[2], 92, g);
      const r0 = Math.sqrt(dx * dx + (y - YH) * (y - YH));
      let E = 0;
      if (r0 < SR) { const u = Math.pow(r0 / SR, 3); c[0] = 255; c[1] = lerp(252, 236, u); c[2] = lerp(232, 170, u); }
      const n1 = vnoise(x * 1.15 + 7.3, y * 7.5 + 3.1, 11) * 0.65 + vnoise(x * 2.9 + 1.7, y * 17 + 0.4, 12) * 0.35;
      E = sstep(0.43, 0.63, n1) * sstep(0.03, 0.12, y) * (1 - sstep(YH - 0.09, YH - 0.025, y));
      if (r0 < SR * 1.1) E = 0;
      cE[n] = E;
      if (yn < 0.3 && E < 0.05 && hash(i, j, 77) < 0.012) { kind[n] = 4; wH[n] = hash(i, j, 78); }
      ramp(CLOUD, yn, c2);
      const near = Math.exp(-(r / 0.45) * (r / 0.45)) * 0.5;
      cC[o] = lerp(c2[0], 255, near); cC[o + 1] = lerp(c2[1], 200, near); cC[o + 2] = lerp(c2[2], 130, near);
      const h = hl(x);
      if (h > 0 && y > YH - h) { const top = y - (YH - h) < 1.2 / rows; c[0] = top ? 62 : 28; c[1] = top ? 42 : 21; c[2] = top ? 72 : 48; kind[n] = 3; }
      const f = fixed.get(n);
      if (f) { c[0] = f[0]; c[1] = f[1]; c[2] = f[2]; kind[n] = 3; }
    } else if (y < shore[i]) {
      // water: teal, warmer far away, an orange road under the sun
      kind[n] = 1;
      const dn = (y - YH) / (1 - YH), k = Math.pow(dn, 0.7);
      c[0] = lerp(62, 22, k); c[1] = lerp(150, 82, k); c[2] = lerp(158, 122, k);
      const warm = 0.3 * Math.exp(-dn * 9);
      c[0] = lerp(c[0], 255, warm); c[1] = lerp(c[1], 172, warm); c[2] = lerp(c[2], 104, warm);
      if (x > hStart && dn < 0.035) { c[0] *= 0.55; c[1] *= 0.6; c[2] *= 0.7; }   // the headland's shadow on the water
      const w = 0.035 + 0.3 * dn, rx = (x - xs) / w;
      wR[n] = Math.exp(-rx * rx * 1.6) * (1 - 0.55 * dn);
      wPh[n] = 55 * Math.pow(dn, 0.55) + 2.4 * vnoise(x * 2.2 + 1, dn * 5 + 9, 21);
      wH[n] = hash(i, j, 31);
      wK[n] = 1 + Math.floor(hash(i, j, 32) * 3) + Math.round(10 * wR[n]);
    } else {
      // sand: mustard where the light lands, olive scrub, a wet band where the surf reaches
      const d = y - shore[i];
      kind[n] = d < AMP + 1.5 / rows ? 2 : 3;
      const sh = sstep(0.42, 0.72, vnoise(x * 3.1 + 20, y * 9 + 5, 41));
      c[0] = lerp(204, 124, sh); c[1] = lerp(158, 88, sh); c[2] = lerp(66, 50, sh);
      const scrub = sstep(0.58, 0.78, vnoise(x * 4.3 + 40, y * 6.5 + 11, 42)) * sstep(AMP + 0.03, AMP + 0.09, d);
      c[0] = lerp(c[0], 38, scrub); c[1] = lerp(c[1], 58, scrub); c[2] = lerp(c[2], 40, scrub);
      const wet = 1 - sstep(AMP * 0.7, AMP * 1.25, d);
      c[0] = lerp(c[0], 104, wet * 0.8); c[1] = lerp(c[1], 80, wet * 0.8); c[2] = lerp(c[2], 104, wet * 0.8);
    }
    base[o] = c[0]; base[o + 1] = c[1]; base[o + 2] = c[2];
  }

  const put = (i, j, r, g, b, raw) => {
    if (i < 0 || i >= cols || j < 0 || j >= rows) return;
    const n = j * cols + i, o = n * 3, q = raw ? 1 : jit[n];
    buf[o] = quant(r * q); buf[o + 1] = quant(g * q); buf[o + 2] = quant(b * q);
  };
  const SC = rows / 86;   // leaflet lengths were tuned on an 86-row grid
  const palms = [
    { bx: left + 0.15, by: 0.94, h: 0.5, lean: 0.06, len: 0.16, K: 9, seed: 3 },
    { bx: left + 0.36 + 0.06 * Math.max(0, a - 1), by: 0.995, h: a > 1.3 ? 0.4 : 0.32, lean: -0.025, len: 0.12, K: 8, seed: 8 },
  ];
  function palm(P, ph) {
    const tip = 0.006 * Math.sin(TAU * 2 * ph + P.seed);
    const cx = P.bx + P.lean + tip, cy = P.by - P.h, mx = P.bx + P.lean * 0.15, my = P.by - P.h * 0.55;
    const steps = Math.ceil(P.h * rows * 2);
    for (let s = 0; s <= steps; s++) {
      const u = s / steps, x = (1 - u) * (1 - u) * P.bx + 2 * u * (1 - u) * mx + u * u * cx, y = (1 - u) * (1 - u) * P.by + 2 * u * (1 - u) * my + u * u * cy;
      const w = u < 0.45 ? 3 : 2, j = Math.floor(y * rows), i0 = Math.floor((x - left) * rows) - 1;
      for (let q = 0; q < w; q++) {
        const ring = j % 3 === 0 ? 0.72 : 1;
        if (q === w - 1) put(i0 + q, j, 186 * ring, 102 * ring, 52 * ring); else put(i0 + q, j, 44 * ring, 28 * ring, 44 * ring);
      }
    }
    for (let k = 0; k < P.K; k++) {
      const th = lerp(3.55, -0.42, k / (P.K - 1)) + (hash(k, P.seed, 1) - 0.5) * 0.25
        + 0.1 * Math.sin(TAU * 2 * ph + 0.7 * k + P.seed) + 0.035 * Math.sin(TAU * 5 * ph + 1.3 * k);
      const L = P.len * (0.8 + 0.4 * hash(k, P.seed, 2)), dx = Math.cos(th), dy = -Math.sin(th);
      const droop = (0.1 + 0.07 * Math.abs(dx)) * 1.6, n = Math.ceil(L * rows * 2.2), sun = Math.max(0, dx);
      for (let m = 0; m <= n; m++) {
        const s = m / n, x = cx + L * s * dx, y = cy + L * (s * dy + droop * s * s);
        const i = Math.floor((x - left) * rows), j = Math.floor(y * rows);
        const leaf = Math.round((0.5 + 3.4 * Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.08)), 0.8)) * (0.55 + 0.9 * hash(m >> 1, k, P.seed)) * SC);
        for (let q = 1; q <= leaf; q++) { const u = q / leaf; put(i, j + q, lerp(24, 30, u), lerp(48, 22, u), lerp(40, 52, u)); }
        const lit = 0.18 + 0.72 * sun * (0.4 + 0.6 * s);
        put(i, j, lerp(40, 228, lit), lerp(72, 150, lit), lerp(48, 58, lit));
      }
    }
    put(Math.floor((cx - left) * rows), Math.floor(cy * rows), 30, 22, 44); put(Math.floor((cx - left) * rows) - 1, Math.floor(cy * rows) + 1, 30, 22, 44);
  }
  const BIRDS = [[0.17, 0], [0.235, 0.06], [0.125, 0.115]];
  const WING = [[[-2, -1], [-1, -1], [0, 0], [1, -1], [2, -1]], [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0]], [[-2, 1], [-1, 0], [0, 0], [1, 0], [2, 1]]];

  function frame(t) {
    const ph = frac(t / LOOP), wave = TAU * 3 * ph;
    let sparkles = 0;
    for (let i = 0; i < cols; i++) swc[i] = shore[i] + AMP * Math.pow(0.5 - 0.5 * Math.cos(TAU * 2 * ph - 1.8 * X(i)), 1.4);
    const lace = Math.floor(ph * 20);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const n = j * cols + i, o = n * 3, k = kind[n];
      let r = base[o], g = base[o + 1], b = base[o + 2], q = jit[n];
      if (k === 0) {
        const E = cE[n];
        if (E > 0.01) {
          const x = X(i), y = Y(j);
          const d = E * (0.5 + 0.5 * (0.6 * vnoise(x * 5 - 2 * ph, y * 13, 51, 2) + 0.4 * vnoise(x * 9 - 3 * ph + 0.5, y * 21, 52, 3))) * 1.5;
          const m = d > 0.9 ? 0.9 : d;
          r = lerp(r, cC[o], m); g = lerp(g, cC[o + 1], m); b = lerp(b, cC[o + 2], m);
        }
      } else if (k === 1) {
        const band = Math.sin(wPh[n] - wave), R = wR[n], m = 1 + 0.1 * band;
        r *= m; g *= m; b *= m;
        if (R > 0.02) { const u = R * 0.45 * (0.65 + 0.35 * band); r = lerp(r, 246, u); g = lerp(g, 150, u); b = lerp(b, 70, u); }
        const p = (0.008 + 0.62 * Math.pow(R, 1.5)) * (0.7 + 0.5 * band);
        if (frac(wK[n] * ph + wH[n]) < p) { r = 255; g = lerp(252, 236, R); b = lerp(238, 190, R); q = 1; sparkles++; }
      } else if (k === 4) {
        const tw = 0.5 + 0.5 * Math.sin(TAU * (ph * (1 + Math.floor(wH[n] * 3)) + wH[n]));
        r = lerp(r, 236, tw * 0.8); g = lerp(g, 226, tw * 0.8); b = lerp(b, 255, tw * 0.8); q = 1;
      } else if (k === 2) {
        const over = (swc[i] - Y(j)) * rows;   // how many dots of water lie over this bit of sand
        if (over > 0) {
          if (over < 1.25) { r = 240; g = 244; b = 234; q = 1; }
          else if (over < 4.2 && over > 2 && hash(i, j, 60 + lace) < 0.22) { r = 172; g = 214; b = 206; }
          else { r = lerp(r, 84, 0.62); g = lerp(g, 158, 0.62); b = lerp(b, 160, 0.62); }
        }
      }
      buf[o] = quant(r * q); buf[o + 1] = quant(g * q); buf[o + 2] = quant(b * q);
    }
    palm(palms[1], ph); palm(palms[0], ph);
    for (let bI = 0; bI < BIRDS.length; bI++) {
      const f = frac(ph + BIRDS[bI][1]), x = a / 2 + 0.1 - (a + 0.2) * f, y = BIRDS[bI][0] + 0.012 * Math.sin(TAU * 3 * ph + bI * 2);
      const fl = Math.sin(TAU * 8 * ph + bI * 1.9), W = WING[fl > 0.33 ? 0 : fl < -0.33 ? 2 : 1];
      const i = Math.floor((x - left) * rows), j = Math.floor(y * rows);
      for (const [di, dj] of W) put(i + di, j + dj, 30, 20, 52, true);
    }
    const signal = frac(5 * ph) < 0.22;
    if (signal) {
      put(beacon[0], beacon[1], 200, 252, 255, true);
      for (const [di, dj] of [[-1, 0], [1, 0], [0, -1]]) put(beacon[0] + di, beacon[1] + dj, 0, 190, 226, true);
    } else put(beacon[0], beacon[1], 36, 72, 96, true);
    const tide = Math.sin(TAU * 2 * ph - 1.8 * xs) > 0 ? 'in' : 'out';
    return { sparkles, sway: 0.1 * Math.sin(TAU * 2 * ph + 3) * 180 / Math.PI, signal, tide };
  }
  return { cols, rows, buf, frame };
}

// where the dots and the status line sit in a W x H canvas (device pixels)
export function layout(W, H, targetCols) {
  const p = Math.max(4, Math.round(W / targetCols)), strip = 5 * p;
  const cols = Math.floor(W / p), rows = Math.max(8, Math.floor((H - strip) / p));
  return { W, H, p, cols, rows, ox: Math.floor((W - cols * p) / 2), strip: H - rows * p, fs: 2.5 * p };
}

const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace';
const pad = (s, n) => (s + '        ').slice(0, n);
// Draw time t. prev = the grid colours on the canvas now (a Uint8ClampedArray the caller keeps), or null to draw everything.
export function paint(ctx, S, L, t, prev) {
  const st = S.frame(t), { p, cols, rows, ox } = L, buf = S.buf, rad = p * 0.44, half = p / 2;
  if (!prev) {
    ctx.fillStyle = `rgb(${BG})`; ctx.fillRect(0, 0, L.W, L.H);
    const groups = new Map();
    for (let n = 0, o = 0; n < cols * rows; n++, o += 3) {
      const key = (buf[o] << 16) | (buf[o + 1] << 8) | buf[o + 2];
      let g = groups.get(key); if (!g) groups.set(key, g = []);
      g.push(n);
    }
    for (const [key, g] of groups) {
      ctx.fillStyle = `rgb(${key >> 16},${(key >> 8) & 255},${key & 255})`; ctx.beginPath();
      for (const n of g) { const x = ox + (n % cols) * p + half, y = Math.floor(n / cols) * p + half; ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, TAU); }
      ctx.fill();
    }
  } else {
    for (let n = 0, o = 0; n < cols * rows; n++, o += 3) {
      if (buf[o] === prev[o] && buf[o + 1] === prev[o + 1] && buf[o + 2] === prev[o + 2]) continue;
      const x = ox + (n % cols) * p, y = Math.floor(n / cols) * p;
      ctx.fillStyle = `rgb(${BG})`; ctx.fillRect(x, y, p, p);
      ctx.fillStyle = `rgb(${buf[o]},${buf[o + 1]},${buf[o + 2]})`; ctx.beginPath(); ctx.arc(x + half, y + half, rad, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = `rgb(${BG})`; ctx.fillRect(0, rows * p, L.W, L.strip);
  }
  if (prev) prev.set(buf);
  // the status line: fixed character columns, so the numbers tick without the words moving
  const y = rows * p + L.strip / 2, x0 = ox + p;
  ctx.font = `${L.fs}px ${MONO}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const adv = ctx.measureText('0').width || L.fs * 0.6;
  const seg = (col, text, color) => { ctx.fillStyle = color; ctx.fillText(text, x0 + col * adv, y); };
  seg(0, 'gulf.dusk', '#f0a850');
  seg(11, 'sparkles', '#8f879c'); seg(20, pad(String(st.sparkles), 4), '#e6dfd0');
  seg(25, 'sway', '#8f879c'); seg(30, pad((st.sway >= 0 ? '+' : '-') + Math.abs(st.sway).toFixed(1) + '°', 6), '#e6dfd0');
  seg(37, 'tide', '#8f879c'); seg(42, st.tide, '#e6dfd0');
  const right = L.W - x0 - 8 * adv;
  if (right > x0 + 46 * adv) {
    ctx.fillStyle = st.signal ? '#3fe6ff' : '#3a4a5c'; ctx.beginPath(); ctx.arc(right + adv / 2, y, L.fs * 0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8f879c'; ctx.fillText('signal', right + 2 * adv, y);
  }
  return st;
}
