// cards.js: the dot-matrix screen on each guide card (/free). Same look as the hub's dusk hero: round LED dots on a dark
// screen, the dusk palette. Every guide gets its own small dusk scene, made from its number (no image files).
// A locked card shows that scene scrambled into slowly sliding tiles behind a padlock. When a card is unlocked (ww/free.js
// sets data-open on its slide: "now" for a fresh unlock, empty for a card opened before) the padlock's shackle lifts
// and swings free, then the dots settle into the clear cover.
// DECORATION ONLY. This file never decides what opens: the lock is the server (api/g.js). A locked guide's text is
// not in the page at all, so there is nothing here to unscramble.
const TAU = Math.PI * 2, BG = [11, 10, 18], COLS = 44, ROWS = 33, TILE_W = 4, TILE_H = 3, FPS = 10, RESOLVE = 1.4;
const LIFT_AT = [0.1, 0.3], UNLOCK = 0.7;   // seconds: the shackle rises one row, then two; the open lock holds, then the dots settle

function hash(i, j, s) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function vnoise(x, seed) { const x0 = Math.floor(x), f = x - x0, s = f * f * (3 - 2 * f); return lerp(hash(x0, 0, seed), hash(x0 + 1, 0, seed), s); }
function ramp(stops, t, out) {
  let k = 0;
  while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
  const A = stops[k], B = stops[k + 1], u = clamp01((t - A[0]) / (B[0] - A[0]));
  out[0] = lerp(A[1], B[1], u); out[1] = lerp(A[2], B[2], u); out[2] = lerp(A[3], B[3], u);
  return out;
}
// skies: dusk (the hero's own ramp), ember, and night
const SKIES = [
  [[0, 34, 24, 74], [0.3, 78, 46, 128], [0.55, 164, 62, 128], [0.75, 232, 98, 80], [0.9, 250, 150, 62], [1, 255, 196, 96]],
  [[0, 52, 22, 58], [0.35, 122, 40, 82], [0.6, 204, 72, 66], [0.82, 244, 132, 56], [1, 255, 206, 110]],
  [[0, 14, 12, 40], [0.45, 40, 30, 92], [0.8, 110, 58, 132], [1, 226, 116, 118]],
];
// autumn ground: rust, mustard, olive, plum
const LAND = [[150, 84, 60], [204, 158, 66], [88, 96, 52], [62, 42, 72], [28, 21, 48]];
const FONT = { // each glyph: five dots wide, seven tall
  0: '01110 10001 10001 10001 10001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00110 01000 10000 11111',
  3: '11110 00001 00001 01110 00001 00001 11110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00010 01100', A: '01110 10001 10001 11111 10001 10001 10001', L: '10000 10000 10000 10000 10000 10000 11111',
};
const LOCK = ['...#####...', '..##...##..', '..#.....#..', '..#.....#..', '###########', '###########', '#####.#####', '#####.#####', '###########', '###########'];
const SHACKLE = 4, LEG = 2;   // the shackle is the first four rows; its left leg (column 2) stays in the body when it lifts
// is the padlock's dot (i, j) lit when the shackle is lifted by `lift` rows? Lifted, the right leg hangs free: an open lock.
function lockOn(i, j, lift) {
  if (i < 0 || i >= LOCK[0].length || j >= LOCK.length) return false;
  if (j >= SHACKLE) return LOCK[j][i] === '#';
  if (lift && j >= SHACKLE - lift) return i === LEG;
  const sj = j + lift;
  return sj >= 0 && LOCK[sj][i] === '#';
}

// One guide's cover: a fixed grid of colours (the scene) plus the dots that twinkle once it is clear.
function makeCover(n, label) {
  const N = COLS * ROWS, base = new Float32Array(N * 3), twinkle = [], c = [0, 0, 0];
  const seed = 101 + n * 7, kind = n % 4;                 // 0 gulf, 1 dunes, 2 night water, 3 ridges
  const sky = SKIES[kind === 2 ? 2 : kind === 1 ? 1 : 0];
  const YH = 0.58 + 0.1 * hash(n, 1, seed), xs = 0.2 + 0.6 * hash(n, 2, seed), SR = kind === 3 ? 0.17 : 0.11 + 0.04 * hash(n, 3, seed);
  const sunY = kind === 0 ? YH : YH - (kind === 2 ? 0.3 : 0.06 + 0.1 * hash(n, 4, seed));
  const a = COLS / ROWS;
  const ridge = (x, layer) => (0.05 + 0.05 * layer) + (0.1 - 0.02 * layer) * vnoise(x * (2.2 + layer) + 9 * layer, seed + layer) + 0.03 * vnoise(x * 9 + 3 * layer, seed + 40 + layer);
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    const o = (j * COLS + i) * 3, x = (i + 0.5) / ROWS, y = (j + 0.5) / ROWS, sx = xs * a;
    const dx = x - sx, dy = y - sunY, r = Math.sqrt(dx * dx + dy * dy);
    if (y < YH) {
      ramp(sky, y / YH, c);
      const glow = clamp01(Math.exp(-(r / (SR * 2.6)) * (r / (SR * 2.6))) * 0.55);
      const warm = kind === 2 ? [226, 222, 255] : [255, 190, 96];
      c[0] = lerp(c[0], warm[0], glow); c[1] = lerp(c[1], warm[1], glow); c[2] = lerp(c[2], warm[2], glow);
      if (r < SR) { const u = Math.pow(r / SR, 3); c[0] = kind === 2 ? 238 : 255; c[1] = kind === 2 ? 236 : lerp(252, 232, u); c[2] = kind === 2 ? 255 : lerp(230, 160, u); }
      else if (y / YH < (kind === 2 ? 0.6 : 0.28) && hash(i, j, seed + 5) < (kind === 2 ? 0.05 : 0.02)) twinkle.push([i, j, hash(i, j, seed + 6), 0]);
      // far ridges stand on the horizon (dunes, ridges)
      if (kind === 1 || kind === 3) for (let layer = 0; layer < 2; layer++) {
        if (y > YH - ridge(x, layer) * (kind === 3 ? 2.1 : 1)) { const L = kind === 3 ? LAND[3 + layer] : LAND[layer === 0 ? 0 : 3]; c[0] = L[0]; c[1] = L[1]; c[2] = L[2]; }
      }
    } else if (kind === 1) {
      // dunes: mustard where the light lands, olive in the folds
      const d = (y - YH) / (1 - YH), fold = sstep(0.35, 0.75, vnoise(x * 3.4 + d * 2.2, seed + 9) * 0.6 + 0.4 * vnoise(x * 8 + d * 9, seed + 10));
      c[0] = lerp(LAND[1][0], LAND[2][0], fold); c[1] = lerp(LAND[1][1], LAND[2][1], fold); c[2] = lerp(LAND[1][2], LAND[2][2], fold);
      const dark = d * 0.35; c[0] *= 1 - dark; c[1] *= 1 - dark; c[2] *= 1 - dark;
    } else {
      // water: teal, with the sun's road down it
      const d = (y - YH) / (1 - YH), k = Math.pow(d, 0.7);
      c[0] = lerp(62, 22, k); c[1] = lerp(150, 82, k); c[2] = lerp(158, 122, k);
      if (kind === 2) { c[0] *= 0.6; c[1] *= 0.62; c[2] *= 0.9; }
      const w = 0.03 + 0.26 * d, road = Math.exp(-(dx / w) * (dx / w) * 1.6) * (1 - 0.5 * d);
      const lit = kind === 2 ? [214, 214, 255] : [246, 150, 70];
      c[0] = lerp(c[0], lit[0], road * 0.5); c[1] = lerp(c[1], lit[1], road * 0.5); c[2] = lerp(c[2], lit[2], road * 0.5);
      if (j % 2 === 0 && hash(i, j, seed + 7) < 0.05 + 0.5 * road) twinkle.push([i, j, hash(i, j, seed + 8), 1]);
    }
    const v = (0.9 + 0.14 * hash(i, j, 99)) * (1 - 0.3 * (Math.pow((i + 0.5) / COLS - 0.5, 2) + Math.pow((j + 0.5) / ROWS - 0.5, 2)));
    base[o] = c[0] * v; base[o + 1] = c[1] * v; base[o + 2] = c[2] * v;
  }
  // the guide's number, top left, with a dark dot behind each lit one so it reads on any sky
  const put = (i, j, r, g, b) => { if (i >= 0 && i < COLS && j >= 0 && j < ROWS) { const o = (j * COLS + i) * 3; base[o] = r; base[o + 1] = g; base[o + 2] = b; } };
  [...label].forEach((ch, q) => (FONT[ch] || '').split(' ').forEach((row, j) => [...row].forEach((bit, i) => { if (bit === '1') put(4 + q * 6 + i, 4 + j, 30, 20, 52); })));
  [...label].forEach((ch, q) => (FONT[ch] || '').split(' ').forEach((row, j) => [...row].forEach((bit, i) => { if (bit === '1') put(3 + q * 6 + i, 3 + j, 255, 238, 204); })));
  return { base, twinkle, seed };
}

const quant = v => { const q = Math.round(v / 6) * 6; return q < 0 ? 0 : q > 255 ? 255 : q; };

// One card's screen. state: 'locked' | 'unlocking' (the shackle lifts) | 'resolving' (the dots settle) | 'open'
function makeCard(canvas, n, label, open) {
  const { base, twinkle, seed } = makeCover(n, label);
  const N = COLS * ROWS, TX = COLS / TILE_W, TY = ROWS / TILE_H, T = TX * TY;
  const perm = Array.from({ length: T }, (_, k) => k);
  for (let k = T - 1; k > 0; k--) { const m = Math.floor(hash(k, 3, seed) * (k + 1)); [perm[k], perm[m]] = [perm[m], perm[k]]; }
  const buf = new Uint8ClampedArray(N * 3);
  let prev = null, p = 0, ox = 0, oy = 0, state = open ? 'open' : 'locked', t0 = 0, lift = 0;
  const card = { canvas, visible: false, dirty: true };

  function frame(t) {
    if (state === 'unlocking') {
      const u = t - t0;
      lift = u >= LIFT_AT[1] ? 2 : u >= LIFT_AT[0] ? 1 : 0;
      if (u >= UNLOCK) { state = 'resolving'; t0 = t; }
    }
    const prog = state === 'open' ? 1 : state === 'resolving' ? clamp01((t - t0) / RESOLVE) : 0;
    if (state === 'resolving' && prog >= 1) state = 'open';
    const ease = prog * prog * (3 - 2 * prog);
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const n2 = j * COLS + i, o = n2 * 3;
      let r, g, b;
      if (hash(i, j, seed + 20) < ease) { r = base[o]; g = base[o + 1]; b = base[o + 2]; }   // this dot has settled
      else {
        // scrambled: this tile shows another tile of the cover, sliding sideways like a slow reel, dimmed toward dusk
        const tx = Math.floor(i / TILE_W), ty = Math.floor(j / TILE_H), k = ty * TX + tx, src = perm[k];
        const dir = hash(k, 1, seed) < 0.5 ? -1 : 1, slide = Math.floor(t * (0.6 + 1.4 * hash(k, 2, seed)) * dir);
        const si = (src % TX) * TILE_W + ((((i % TILE_W) + slide) % TILE_W) + TILE_W) % TILE_W, sj = Math.floor(src / TX) * TILE_H + (TILE_H - 1 - (j % TILE_H));
        const so = (sj * COLS + si) * 3, pulse = 0.82 + 0.18 * Math.sin(t * 0.9 + TAU * hash(k, 4, seed));
        r = lerp(base[so], 46, 0.3) * pulse; g = lerp(base[so + 1], 30, 0.3) * pulse; b = lerp(base[so + 2], 78, 0.3) * pulse;
      }
      buf[o] = quant(r); buf[o + 1] = quant(g); buf[o + 2] = quant(b);
    }
    if (state === 'open') for (const [i, j, h, water] of twinkle) {
      const tw = 0.5 + 0.5 * Math.sin(TAU * (t * (0.12 + 0.2 * h) + h));
      if (tw > (water ? 0.72 : 0.5)) { const o = (j * COLS + i) * 3, u = water ? 1 : (tw - 0.5) * 1.6; buf[o] = quant(lerp(buf[o], 255, u)); buf[o + 1] = quant(lerp(buf[o + 1], 244, u)); buf[o + 2] = quant(lerp(buf[o + 2], 226, u)); }
    }
    if (prog < 0.6) {
      // the padlock, on a dark plate in the middle
      const lw = LOCK[0].length, lh = LOCK.length, li = Math.floor((COLS - lw) / 2), lj = Math.floor((ROWS - lh) / 2);
      for (let j = -2 - lift; j < lh + 2; j++) for (let i = -2; i < lw + 2; i++) {
        const o = ((lj + j) * COLS + li + i) * 3, on = lockOn(i, j, lift);
        if (hash(li + i, lj + j, seed + 20) < ease) continue;
        buf[o] = on ? 255 : 26; buf[o + 1] = on ? 238 : 18; buf[o + 2] = on ? 204 : 44;
      }
    }
  }
  function fit() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3);
    const W = Math.round(r.width * dpr);
    if (!W) return false;
    p = Math.max(2, Math.floor(W / COLS));
    canvas.width = W; canvas.height = Math.round(W * ROWS / COLS);
    ox = Math.floor((canvas.width - COLS * p) / 2); oy = Math.floor((canvas.height - ROWS * p) / 2);
    prev = null;
    return true;
  }
  card.draw = t => {
    if (!p && !fit()) return;
    frame(t);
    const ctx = canvas.getContext('2d'), rad = p * 0.44, half = p / 2;
    if (!prev) { ctx.fillStyle = `rgb(${BG})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    for (let n2 = 0, o = 0; n2 < N; n2++, o += 3) {
      if (prev && buf[o] === prev[o] && buf[o + 1] === prev[o + 1] && buf[o + 2] === prev[o + 2]) continue;
      const x = ox + (n2 % COLS) * p, y = oy + Math.floor(n2 / COLS) * p;
      if (prev) { ctx.fillStyle = `rgb(${BG})`; ctx.fillRect(x, y, p, p); }
      ctx.fillStyle = `rgb(${buf[o]},${buf[o + 1]},${buf[o + 2]})`; ctx.beginPath(); ctx.arc(x + half, y + half, rad, 0, TAU); ctx.fill();
    }
    if (prev) prev.set(buf); else prev = new Uint8ClampedArray(buf);
    card.dirty = false;
  };
  card.refit = () => { p = 0; card.dirty = true; };
  // fresh: play the lock opening first. calm (reduced motion): no animation at all, the clear cover at once.
  card.open = (t, calm, fresh) => { if (state !== 'locked') return; state = calm ? 'open' : fresh ? 'unlocking' : 'resolving'; t0 = t; card.dirty = true; };
  card.lock = () => { state = 'locked'; lift = 0; card.dirty = true; };
  card.busy = () => state === 'unlocking';
  return card;
}

const slides = [...document.querySelectorAll('.gc-slide')];
if (slides.length && document.createElement('canvas').getContext) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const now = () => performance.now() / 1000;
  const cards = slides.map((s, k) => {
    const canvas = s.querySelector('canvas');
    if (!canvas) return null;
    const card = makeCard(canvas, k, s.dataset.label || String(k + 1).padStart(2, '0'), s.hasAttribute('data-open'));
    card.slide = s;
    return card;
  }).filter(Boolean);
  let raf = 0, last = -1;
  const tick = ms => {
    raf = requestAnimationFrame(tick);
    const f = Math.floor(ms / 1000 * FPS);
    if (f === last) return;
    last = f;
    for (const c of cards) if (c.visible && c.slide.dataset.side !== 'back') c.draw(f / FPS);   // a turned card's screen faces away
  };
  // nothing moves under reduced motion, in a hidden tab, or for a card that is off screen: each is drawn once, still
  const run = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (calm.matches || document.hidden) { for (const c of cards) if (c.visible && c.dirty) c.draw(0); }
    else raf = requestAnimationFrame(tick);
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => { for (const e of es) { const c = cards.find(x => x.canvas === e.target); if (c) { c.visible = e.isIntersecting; if (c.visible && c.dirty) c.draw(calm.matches ? 0 : now()); } } }, { rootMargin: '0px 120px' });
    cards.forEach(c => io.observe(c.canvas));
  } else cards.forEach(c => { c.visible = true; });
  // ww/free.js sets data-open when a card is unlocked ("now": play the lock opening) and removes it if the server says no after all
  new MutationObserver(ms => { for (const m of ms) { const c = cards.find(x => x.slide === m.target); if (!c) continue;
    if (c.slide.hasAttribute('data-open')) c.open(now(), calm.matches, c.slide.getAttribute('data-open') === 'now'); else c.lock();
    if (calm.matches && c.visible) c.draw(0); } })
    .observe(document.querySelector('.gc-track'), { attributes: true, attributeFilter: ['data-open'], subtree: true });
  calm.addEventListener('change', run);
  document.addEventListener('visibilitychange', run);
  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { cards.forEach(c => { c.refit(); if (c.visible) c.draw(calm.matches ? 0 : now()); }); }, 150); });
  run();
}
