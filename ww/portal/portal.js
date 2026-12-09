// portal.js: a district's portal, the first room of the W world (12-06). It turns scene data (ww/portal/scenes/<id>.js:
// layers of plain shapes, lights, hotspots, a lit trail) into a dot-matrix scene you can move in:
//   depth    the layers slide past each other with the cursor, a finger drag and (after a tap) the phone's tilt
//   touch    the dots under the pointer swell and glow; a tap lands with a ripple and a burst; lights switch on and off
//   doors    a hotspot pulls you in (a zoom through the layers, then light) and the page takes the next step
// The page stays in charge: this file only says `portal:hit` (which hotspot was entered) and listens to what the page
// sets (`root.portal.setStep`, `.setRoom`, `.look`, `.enter`). Scene data is separate from this renderer on purpose, so
// the same data can move to WebGL or WebXR later.
// Reduced motion: one still frame, no loop, hotspots act at once. No script: the still image and the links in the page.
// Nothing runs while the portal is off screen or the tab is hidden. Sound is off until its button is pressed.
// DRAWING (12-06, the phone was laggy): this file turns the data into grids of dots once (`raster`), then hands them to
// the shared renderer. ww/dots/gl.js draws them with WebGL2 (one point per dot, the layers stacked on the GPU: a frame
// costs a few uniform writes). Where WebGL2 is missing or would run in software, the layers are stacked here (`compose`)
// into ww/dots/flat.js: one canvas pixel per dot, fewer dots, 30 frames a second. Either way: the pixel ratio is capped
// at 1.5, nothing is allocated per frame, labels and the status line are plain elements moved with transforms, frames
// are only asked for while something moves (a slow tick keeps the water and the lights alive), and the layout is read
// once per resize or scroll, never per pointer move.
import { makeGL } from '../dots/gl.js';
import { makeFlat } from '../dots/flat.js';
import { DOOR_S, doorEase } from './motion.js';
const TAU = Math.PI * 2, BG = [11, 10, 18];
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace';
const CLOUD = [[0, 122, 86, 166], [0.45, 206, 96, 150], [0.8, 255, 138, 116], [1, 255, 190, 120]];
const DEPTH0 = 1;   // the layer depth hotspots and the trail live at

export function hash(i, j, s) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
// a 5 by 7 dot face for the few words a scene writes (the `text` shape). One number per row, the left dot is bit 4.
export const FONT = { A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17], Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31], 0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31],
  3: [30, 1, 1, 14, 1, 1, 30], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 2, 12], '.': [0, 0, 0, 0, 0, 12, 12], $: [4, 15, 20, 14, 5, 30, 4], '-': [0, 0, 0, 31, 0, 0, 0], '>': [8, 4, 2, 1, 2, 4, 8], '<': [2, 4, 8, 16, 8, 4, 2], '!': [4, 4, 4, 4, 4, 0, 4] };
// the small face (`small: true`): 3 by 5 letters, for a sign that must stay small on a phone (12-07: the exit sign is
// about 30% of a phone's width). Each entry: its width, then one number per row (the left dot is the top bit of that
// width). The exit arrow is 7 by 7, up and to the left: a head with two legs of four and a shaft of seven.
export const SMALL = { A: [3, 2, 5, 7, 5, 5], B: [3, 6, 5, 6, 5, 6], C: [3, 3, 4, 4, 4, 3], D: [3, 6, 5, 5, 5, 6], E: [3, 7, 4, 6, 4, 7], F: [3, 7, 4, 6, 4, 4],
  G: [3, 3, 4, 5, 5, 3], H: [3, 5, 5, 7, 5, 5], I: [3, 7, 2, 2, 2, 7], J: [3, 1, 1, 1, 5, 2], K: [3, 5, 5, 6, 5, 5], L: [3, 4, 4, 4, 4, 7], M: [3, 5, 7, 7, 5, 5],
  N: [3, 6, 5, 5, 5, 5], O: [3, 2, 5, 5, 5, 2], P: [3, 6, 5, 6, 4, 4], Q: [3, 2, 5, 5, 6, 3], R: [3, 6, 5, 6, 5, 5], S: [3, 3, 4, 2, 1, 6], T: [3, 7, 2, 2, 2, 2],
  U: [3, 5, 5, 5, 5, 7], V: [3, 5, 5, 5, 5, 2], W: [3, 5, 5, 7, 7, 5], X: [3, 5, 5, 2, 5, 5], Y: [3, 5, 5, 2, 2, 2], Z: [3, 7, 1, 2, 4, 7],
  '\u2196': [7, 120, 96, 80, 72, 4, 2, 1] };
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

// ---- scene data -> one grid of dots per layer. x0..x1 (and y0..y1) is the stretch of the world this layer can ever
// show. `unit` = dots per world unit. A layer with `clouds` or `wrap` (a period in units) repeats sideways for ever.
const loud = msg => { const e = new Error(msg); if (typeof globalThis.reportError === 'function') globalThis.reportError(e); else console.error(e.message); };   // fails a walk, never the page
export function raster(layer, unit, x0, x1, lightIndex, y0 = 0, y1 = 1, aspect = 1) {
  const C = layer.clouds, period = C ? C.period : layer.wrap || 0;
  const cols = period ? Math.round(period * unit) : Math.max(2, Math.ceil((x1 - x0) * unit)), rows = Math.max(1, Math.round((y1 - y0) * unit)), n = cols * rows;
  const g = { id: layer.id, cols, rows, x0: period ? 0 : x0, y0, depth: layer.depth, drift: layer.drift || 0, wrap: !!period,
    rgb: new Uint8ClampedArray(n * 3), a: new Uint8Array(n), fx: new Uint8Array(n), ph: new Uint8Array(n), ex: new Uint8Array(n), tag: new Uint16Array(n),
    wr: null, wa: null, ghosts: [], cells: new Map(), at: new Map(), boxes: [], sig: NaN, anim: false, sway: false };
  const { rgb, a: al, fx, ph, ex, tag } = g;
  const X = i => g.x0 + (i + 0.5) / unit, Y = j => y0 + (j + 0.5) / unit;
  const ci = x => Math.round((x - g.x0) * unit), cj = y => Math.round((y - y0) * unit);
  const c3 = [0, 0, 0];
  if (C) {   // a band of cloud that repeats every `period` units, so it can drift for ever
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = (i + 0.5) / unit, y = Y(j), m = j * cols + i;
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
      const cx = (it.x - g.x0) * unit, cy = (it.y - y0) * unit, R = Math.max(0.7, it.r * unit), W = it.t === 'ring' ? Math.max(1.2, it.w * unit) / 2 : 0;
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
      const ax = (it.x1 - g.x0) * unit, ay = (it.y1 - y0) * unit, bx = (it.x2 - g.x0) * unit, by = (it.y2 - y0) * unit;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 1.5)), w = it.w || 1, tall = Math.abs(by - ay) >= Math.abs(bx - ax);
      for (let s = 0; s <= steps; s++) {
        const i = Math.floor(ax + ((bx - ax) * s) / steps), j = Math.floor(ay + ((by - ay) * s) / steps);
        for (let q = 0; q < w; q++) put(tall ? i + q : i, tall ? j : j + q, it.c, it);
      }
    } else if (it.t === 'sky') {
      for (let j = 0; j < Math.min(rows, cj(it.y1)); j++) { ramp(it.stops, Y(j) / it.y1, c3); for (let i = 0; i < cols; i++) put(i, j, c3, it); }   // above y = 0 the sky keeps its top colour
    } else if (it.t === 'glow') {
      for (let m = 0; m < n; m++) {
        if (!al[m]) continue;
        const dx = (X(m % cols) - it.x) / it.rx, dy = (Y(Math.floor(m / cols)) - it.y) / it.ry, k = it.k * Math.exp(-dx * dx - dy * dy);
        if (k < 0.01) continue;
        const o = m * 3; rgb[o] = lerp(rgb[o], it.c[0], k); rgb[o + 1] = lerp(rgb[o + 1], it.c[1], k); rgb[o + 2] = lerp(rgb[o + 2], it.c[2], k);
      }
    } else if (it.t === 'stars') {
      for (let j = Math.max(0, it.y0 === undefined ? 0 : cj(it.y0)); j < Math.min(rows, cj(it.y1)); j++) for (let i = 0; i < cols; i++) if (hash(i, j, it.seed) < it.n) { fx[j * cols + i] = 1; ph[j * cols + i] = 255 * hash(i, j, it.seed + 1); g.anim = true; }
    } else if (it.t === 'water') {   // the gulf: teal, warmer far away, a road of light under the sun
      for (let j = Math.max(0, cj(it.y)); j < Math.min(rows, cj(it.y + it.h)); j++) for (let i = 0; i < cols; i++) {
        const dn = (Y(j) - it.y) / it.h, k = Math.pow(dn, 0.7), warm = 0.34 * Math.exp(-dn * 9), m = j * cols + i;
        c3[0] = lerp(lerp(62, 22, k), 255, warm); c3[1] = lerp(lerp(150, 82, k), 172, warm); c3[2] = lerp(lerp(158, 122, k), 104, warm);
        const rx = (X(i) - it.sun) / (0.035 + 0.3 * dn), R = Math.exp(-rx * rx * 1.6) * (1 - 0.55 * dn);
        c3[0] = lerp(c3[0], 246, R * 0.45); c3[1] = lerp(c3[1], 150, R * 0.45); c3[2] = lerp(c3[2], 70, R * 0.45);
        put(i, j, c3, it); fx[m] = 2; ph[m] = Math.round(255 * R); ex[m] = Math.round(255 * clamp(dn, 0, 1)); g.anim = true;
      }
    } else if (it.t === 'sand') {   // a beach under a shoreline (`pts`: [x, y] along it): mustard where the light lands, olive scrub, a wet band the surf runs up
      const P = it.pts, AMP = 0.05;
      for (let i = 0; i < cols; i++) {
        const x = X(i); let k = 0; while (k < P.length - 2 && x > P[k + 1][0]) k++;
        const u = clamp((x - P[k][0]) / (P[k + 1][0] - P[k][0]), 0, 1), ys = lerp(P[k][1], P[k + 1][1], u * u * (3 - 2 * u)) + 0.012 * Math.sin(x * 9);
        for (let j = Math.max(0, cj(ys)); j < rows; j++) {
          const y = Y(j), d = y - ys; if (d < 0) continue;
          const sh = sstep(0.42, 0.72, vnoise(x * 3.1 + 20, y * 9 + 5, 41)), scrub = sstep(0.58, 0.78, vnoise(x * 4.3 + 40, y * 6.5 + 11, 42)) * sstep(AMP + 0.03, AMP + 0.09, d), wet = (1 - sstep(AMP * 0.7, AMP * 1.25, d)) * 0.8;
          c3[0] = lerp(lerp(lerp(204, 124, sh), 38, scrub), 104, wet); c3[1] = lerp(lerp(lerp(158, 88, sh), 58, scrub), 80, wet); c3[2] = lerp(lerp(lerp(66, 50, sh), 40, scrub), 104, wet);
          put(i, j, c3, it);
          if (d < AMP + 1.5 / unit) { const m = j * cols + i; fx[m] = 5; ph[m] = Math.round(255 * clamp(d / 0.065, 0, 1)); g.anim = true; }
        }
      }
    } else if (it.t === 'text') {   // words in dots (5 by 7, or 3 by 5 with `small`; `k` dots per font dot). x: the middle (the left edge with align 'l'); y: the top. A new line: \n
      // `fit`: as large as fits in that share of the screen's width (of at most `max` world units), in whole dots
      const face = it.small ? SMALL : FONT, gap = it.small ? 2 : 3, blank = { w: it.small ? 3 : 5, r: [] };   // gap: the dots between two lines
      const miss = [...new Set([...it.s.replace(/[ \n]/g, '')].filter(ch => !face[ch]))];   // a letter the face lacks would draw as a gap: say so (the walks fail on a page error), still draw the rest
      if (miss.length) loud(`portal: the ${it.small ? 'small 3x5' : '5x7'} face has no ${miss.map(ch => JSON.stringify(ch)).join(', ')} (in ${JSON.stringify(it.s)}): drawn as a gap`);
      const rowsOf = it.s.split('\n').map(str => { const gs = [...str].map(ch => !face[ch] ? blank : it.small ? { w: face[ch][0], r: face[ch].slice(1) } : { w: 5, r: face[ch] });
        return { gs, w: gs.reduce((n, g) => n + g.w + 1, 0) - 1, h: Math.max(it.small ? 5 : 7, ...gs.map(g => g.r.length)) }; });
      const fw = Math.max(...rowsOf.map(l => l.w)), k = it.fit ? Math.max(1, Math.floor(it.fit * Math.min(aspect, it.max || 1.5) * unit / fw)) : it.k || 1, j0 = cj(it.y);
      if (it.plate) {   // a sign's panel behind the words, measured in the words' own dots so it fits them on every screen: `pad` dots of margin, an edge one dot wide, the corners cut
        const W = fw * k, H = (rowsOf.reduce((n, l) => n + l.h + gap, 0) - gap) * k, p = it.plate.pad || 2, iL = ci(it.x) - (it.align === 'l' ? 0 : Math.round(W / 2)), a0 = iL - p, a1 = iL + W + p - 1, b0 = j0 - p, b1 = j0 + H + p - 1;
        for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) { const ex = i === a0 || i === a1, ey = j === b0 || j === b1; if (!(ex && ey)) put(i, j, ex || ey ? it.plate.edge : it.plate.c, it.plate); }
        if (it.hot) g.boxes.push({ hot: it.hot, x: X(a0) - 0.5 / unit, y: Y(b0) - 0.5 / unit, w: (a1 - a0 + 1) / unit, h: (b1 - b0 + 1) / unit });   // `hot`: this panel IS that door's tap area, in its own dots on every screen
        // `posts`: where the panel's posts stand, as shares of its width (so they stay under it on every screen), down to world y `to`
        if (it.plate.posts && !it.plate.post) loud(`portal: a sign's plate has posts but no post colour (in ${JSON.stringify(it.s)}): drawn in its edge colour`);
        if (it.plate.posts) { const pw = Math.max(1, Math.round(0.016 * unit)), post = { c: it.plate.post || it.plate.edge }; for (const f of it.plate.posts) { const pi = a0 + Math.round(f * (a1 - a0)) - (pw >> 1); for (let j = b1 + 1; j < cj(it.plate.to); j++) for (let q = 0; q < pw; q++) put(pi + q, j, post.c, post); } }
      }
      let jl = j0;
      for (const l of rowsOf) {
        let il = ci(it.x) - (it.align === 'l' ? 0 : Math.round(l.w * k / 2));
        for (const g of l.gs) {
          for (let r = 0; r < g.r.length; r++) for (let c = 0; c < g.w; c++) if ((g.r[r] >> (g.w - 1 - c)) & 1) for (let b = 0; b < k * k; b++) put(il + c * k + (b % k), jl + r * k + Math.floor(b / k), it.c, it);
          il += (g.w + 1) * k;
        }
        jl += (l.h + gap) * k;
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
    g.at.set(li, [g.x0 + (sx / l.length + 0.5) / unit, y0 + (sy / l.length + 0.5) / unit]);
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
  if (!g.wr) { g.wr = new Uint8ClampedArray(g.rgb.length); g.wa = new Uint8Array(g.a.length); }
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

// how many dots fit a screen of w x h CSS px: `cols` across (the caller picks it from the width and the device), a
// status strip under them when wanted. The dot pitch is exact (not rounded), so the dots fill the width.
export function grid(w, h, cols, strip = true) {
  const pc = w / cols, st = strip ? Math.max(5 * pc, 24) : 0, rows = Math.max(8, Math.floor((h - st) / pc));
  return { cols, rows, pc, strip: h - rows * pc };
}
// how many dots across for a screen this wide (CSS px): about 90 on a phone, up to 192 on a wide screen
export const colsFor = w => (w >= 760 ? Math.min(192, Math.round(w / 6.6)) : clamp(Math.round(w / 4.33), 64, 104));

export function layout(W, H, targetCols, strip5 = true) {
  const p = Math.max(4, Math.round(W / targetCols)), strip = strip5 ? 5 * p : 0;
  const cols = Math.floor(W / p), rows = Math.max(8, Math.floor((H - strip) / p));
  return { W, H, p, cols, rows, ox: Math.floor((W - cols * p) / 2), strip: H - rows * p, fs: 2.5 * p };
}

// ---- the portal on a page
const IDLE_FPS = 20, IDLE_FPS_2D = 12;   // nothing touched: the water, the stars and the lights tick this often (less where the CPU stacks the layers)
export function mount(root, rooms, opts = {}) {
  const screen = root.querySelector('.portal-screen');
  let canvas = screen && screen.querySelector('canvas');
  if (!canvas || !canvas.getContext) return null;
  const calmQ = matchMedia('(prefers-reduced-motion: reduce)');
  const want = (/[?&]dots=(gl|2d)\b/.exec(location.search) || [])[1] || (window.__dots === 'gl' || window.__dots === '2d' ? window.__dots : '');   // tests: force a backend
  let be = null;                                   // the renderer in use: ww/dots/gl.js or ww/dots/flat.js
  let V = null, data = null, jit = null;           // the view; (2D only) its pixels and each dot's own brightness
  let room = null, S = null, grids = [], L = [], hot = [], step = 0, blooms = [];
  let cam = 0, camTo = 0, camY = 0, look = 0, lookTo = 0, tilt = 0;
  // a scene with `places` is a road of them (a line from place to place, each stretch level or upright): the camera rides
  // it. s = how far along. A drag moves it along the stretch that runs the finger's way; letting go settles on a place.
  // offX, offY: how far the camera still is from its road (a drag took it over while it was coming round a corner); it glides in.
  let glide = null, PL = false, P = [], cum = [], sPos = 0, sTo = 0, placeAt = -1, wheelOn = false, wheelAcc = 0, wheelT = 0, wheelLast = 0, offX = 0, offY = 0;
  const AT = [0, 0];
  let Z = 1, white = 0, flash = [255, 255, 255], anim = null;
  const focus = [0, 0.5], pos = [0, 0];
  let raf = 0, timer = 0, onScreen = true, lastT = 0, t = 0, busyUntil = 0, lastDraw = 0, cost = 0, frames = 0, gov = 0, slow = 0, wasActive = false;
  const ptr = { x: -99, y: -99, on: false, down: false, drag: false, mouse: false, sx: 0, sy: 0, cam0: 0, t0: 0, vx: 0, lx: 0, lt: 0, axis: 0, s0: 0, ls: 0, vs: 0, id: -1, tool: false, way: 0, ext: 0, endT: -9, cap: false, btn: null };
  const rc = { l: 0, t: 0, dirty: true };          // where the canvas is on the page, read once per scroll or resize
  const ripples = [], bursts = [], pending = [], stars = [];
  let lightsOn = 0, lightsAll = 0, emph = null, bare = false;
  const calm = () => calmQ.matches;
  const now = () => performance.now() / 1000;
  const busy = (s = 2.5) => { busyUntil = Math.max(busyUntil, now() + s); };

  // ---- words on the scene are plain elements over the canvas: short labels at the places you can go, and the status line
  const mk = (tag, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; return x; };
  const labels = mk('div', 'portal-labels'), status = mk('div', 'portal-status');
  const stName = mk('b'), stKey = mk('span'), stVal = mk('i'), stNext = mk('em');
  labels.setAttribute('aria-hidden', 'true'); status.setAttribute('aria-hidden', 'true');
  status.append(stName, stKey, stVal, stNext); screen.append(labels, status);
  let labelEls = [], labelSig = NaN, stOn = -1, stAll = -1, stStep = -2;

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
  const screenAngle = () => { const a = (window.screen && window.screen.orientation && window.screen.orientation.angle) || 0; return a === 90 || a === 270; };
  const startTilt = () => { if (tiltOn || calm()) return; tiltOn = true; tilt0 = null; addEventListener('deviceorientation', onTilt, { passive: true }); };
  const DOE = window.DeviceOrientationEvent, tiltBtn = root.querySelector('.portal-tilt');
  const coarse = matchMedia('(pointer: coarse)').matches, asksTilt = DOE && typeof DOE.requestPermission === 'function';
  if (tiltBtn && asksTilt && coarse) {
    tiltBtn.hidden = false;
    tiltBtn.addEventListener('click', () => {
      if (tiltOn) { tiltOn = false; tilt = 0; removeEventListener('deviceorientation', onTilt); tiltBtn.setAttribute('aria-pressed', 'false'); return; }
      DOE.requestPermission().then(r => { if (r === 'granted') { startTilt(); tiltBtn.setAttribute('aria-pressed', 'true'); } }).catch(() => {});   // a no leaves the scene as it is
    });
  }

  // ---- which renderer: WebGL2 where it is real, else the plain canvas (on a fresh element: a canvas keeps its first context)
  function toFlat() { if (be && be.dispose) be.dispose(); const c2 = canvas.cloneNode(false); canvas.replaceWith(c2); canvas = c2; be = makeFlat(canvas); V = null; }
  function pick() {
    if (want !== '2d') {
      be = makeGL(canvas, { force: want === 'gl' });
      if (be) { be.onLost(() => { toFlat(); kick(); if (calm()) still(); }); return; }
    }
    toFlat();
  }

  // ---- build a room for this screen
  const act = new Int8Array(16);
  function fit() {
    const r = screen.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return false;
    if (!be) pick();
    if (!be) return false;
    // how many dots: from the screen's width; fewer where they are stacked on the CPU, or where frames came late
    let cols = colsFor(r.width);
    if (be.kind === '2d') cols = Math.min(Math.round(cols * 0.84), Math.max(48, Math.floor(Math.sqrt((coarse ? 9600 : 16000) * r.width / r.height))));   // and never more than about 9,600 of them on a phone: a tall screen gets larger dots
    if (opts.span) cols = Math.max(cols, Math.ceil(34 * r.width / r.height));   // a short wide strip: enough rows to read the scene
    if (gov > 1) cols = Math.round(cols * 0.8);
    if (S.fine && be.kind === 'gl' && !gov) cols = Math.round(cols * S.fine);   // a room with fine detail (a chain, a curtain's folds) asks for smaller dots, only where the GPU draws them and frames come on time
    const dpr = Math.min(window.devicePixelRatio || 1, gov ? 1 : 1.5);
    V = grid(r.width, r.height, cols, S.status !== false);
    V.cssW = r.width; V.cssH = V.rows * V.pc; V.W = Math.round(r.width * dpr); V.H = Math.round(V.cssH * dpr); V.p = V.W / cols;
    // dots per world unit: the screen's height is one unit, unless the scene asks for a least width (then a tall screen shows more sky)
    const { rows } = V, unit = opts.span ? Math.max(8, Math.round(rows / opts.span)) : S.minWidth ? Math.max(8, Math.min(rows, Math.floor(cols / S.minWidth))) : rows,   // span: a strip shows only this much of the world's height, from the ground up
       a = cols / unit, hgt = rows / unit, top = 1 - hgt, reach = a / 2 + 0.16;
    V.unit = unit; V.a = a; V.hgt = hgt; V.top = top;   // top: the world y of the screen's first row when the camera is at height 0 (the bottom row is always y = 1)
    canvas.style.height = labels.style.height = `${V.cssH}px`;
    status.hidden = S.status === false || V.strip < 14; status.style.height = `${V.strip}px`; status.style.fontSize = `${clamp(2.5 * V.pc, 10, 13).toFixed(1)}px`;
    const index = Object.fromEntries(L.map((l, i) => [l.id, i]));
    let yLo = 0, yHi = 0; for (const p of P) { yLo = Math.min(yLo, p[1]); yHi = Math.max(yHi, p[1]); }
    grids = S.layers.map(l => {
      const dY = l.depthY === undefined ? l.depth : l.depthY, B = l.box;   // box: the only part of the world this layer draws in [x0, y0, x1, y1]
      let xa = (S.cam.min - 0.08) * l.depth - reach, xb = (S.cam.max + 0.08) * l.depth + reach;   // moved left by a part of a dot, so that at the starting place this layer sits exactly on the dots (thin lines stay crisp)
      const off = (S.cam.start * l.depth - xa - a / 2) * unit; xa -= (Math.ceil(off) - off) / unit;
      let ya = top + Math.floor(yLo * dY * unit) / unit, yb = yHi * dY + 1;                        // rows stay whole dots away from the screen's first row
      if (B) { if (B[0] > xa) xa += Math.floor((B[0] - xa) * unit) / unit; xb = Math.min(xb, B[2]); if (B[1] > ya) ya += Math.floor((B[1] - ya) * unit) / unit; yb = Math.min(yb, B[3]); }
      const lay = opts.span && l.items.some(it => it.full) ? { ...l, items: l.items.filter(it => !it.full) } : l;   // `full`: a shape made for the whole view (the title) is left out of a strip, which would crop it
      const g = raster(lay, unit, xa, Math.max(xb, xa + 2 / unit), index, ya, Math.max(yb, ya + 1 / unit), a); g.dY = dY; return g;
    });
    if (be.kind === 'gl') {
      be.view(cols, rows, V.W, V.H, V.p, unit);
      if (L.length > 1024 || !be.layers(grids)) { toFlat(); return fit(); }   // more than this GPU holds: the plain canvas
      for (let i = 0; i < L.length; i++) { be.lights[i * 4] = L[i].c[0]; be.lights[i * 4 + 1] = L[i].c[1]; be.lights[i * 4 + 2] = L[i].c[2]; }
    } else {
      data = be.size(cols, rows);
      const mask = be.mask(); if (mask) mask.style.height = `${V.cssH}px`;
      jit = new Float32Array(cols * rows);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const vx = (i + 0.5) / cols - 0.5, vy = (j + 0.5) / rows - 0.5; jit[j * cols + i] = (0.9 + 0.14 * hash(i, j, 99)) * (1 - 0.3 * (vx * vx + vy * vy)); }
    }
    for (const g of grids) if (!g.drift && !g.wrap) for (const b of g.boxes) { const h = hot.find(x => x.id === b.hot); if (h) Object.assign(h, { x: b.x, y: b.y, w: b.w, h: b.h, d: g.depth, dY: g.dY, at: [b.x + b.w / 2, b.y - 0.027] }); }   // (not on a drifting layer: a tap does not follow its drift)   // a door drawn as a panel: its tap area and label are the panel, at its layer's depth
    blooms = [];   // where light spills past its dots
    for (const g of grids) for (const [li, at] of g.at) if (L[li].bloom) blooms.push({ li, x: at[0], y: at[1], depth: g.depth, dY: g.dY });
    cam = clamp(cam, S.cam.min, S.cam.max); camTo = clamp(camTo, S.cam.min, S.cam.max); if (PL) along(sPos);
    L.forEach((l, i) => { l.seen = grids.some(g => g.cells.has(i)); });   // only the lights this screen can ever show are counted
    lightsAll = L.filter(l => !l.fixed && l.seen).length;
    rc.dirty = true; labelSig = NaN; stOn = stAll = -1; stStep = -2;
    for (const el of labelEls) el._w = 0;
    return true;
  }
  function setScene(name) {
    room = name; S = rooms[name]();
    PL = !!S.places; P = PL ? S.places.map(p => [p.x, p.y]) : [[0, 0], [0, 0]];
    cum = [0]; for (let q = 1; q < P.length; q++) cum.push(cum[q - 1] + Math.hypot(P[q][0] - P[q - 1][0], P[q][1] - P[q - 1][1]));
    if (PL && !S.cam) S.cam = { min: Math.min(...P.map(p => p[0])), max: Math.max(...P.map(p => p[0])), start: P[0][0] };
    sPos = sTo = 0; camY = 0; placeAt = PL ? 0 : -1; if (PL) root.dataset.place = S.places[0].id; else delete root.dataset.place;
    if (PL && !opts.flat && !wheelOn) { wheelOn = true; screen.addEventListener('wheel', onWheel, { passive: false });
      root.addEventListener('touchmove', e => { if (PL && !opts.flat && ptr.down && (ptr.drag || !ptr.tool) && e.cancelable) e.preventDefault(); }, { passive: false }); }   // nor may the page rubber-band or pull to refresh under a finger that has the world (WebKit); a finger resting on a button is left alone, its tap is the button's   // only a scene with places takes the wheel (it must stop the page scrolling under it)
    if (PL || S.steps === false) step = -1;
    L = Object.entries(S.lights).map(([id, l]) => ({ id, ...l, max: l.level === undefined ? 1 : l.level, v: l.on ? (l.level === undefined ? 1 : l.level) : 0, e: 0, kickT: -9 }));
    hot = S.hotspots; ripples.length = bursts.length = pending.length = stars.length = 0;
    cam = camTo = S.cam.start; Z = 1; root.dataset.room = name;
    labelEls = hot.map(h => { const el = mk('span', 'portal-label'); el.textContent = h.label; if (h.lock) { const i = mk('i'); i.textContent = h.lock; el.append(' ', i); } el.style.setProperty('--c', `rgb(${h.flash})`); el.style.visibility = 'hidden'; el._show = false; el._cls = ''; el._w = 0; return el; });
    labels.replaceChildren(...labelEls);
    stName.textContent = (PL && S.places[0].name) || S.name; stKey.textContent = 'lights';
  }
  const lightOf = id => L.find(l => l.id === id);

  // ---- one frame
  function levels(dt) {
    lightsOn = 0;
    const target = hot[step] && hot[step].light, em = emph && emph.until > t ? emph.light : null, still = calm();
    for (let i = 0; i < L.length; i++) {
      const l = L[i], to = l.on ? l.max : 0;
      l.v += (to - l.v) * Math.min(1, dt * 7);
      let e = l.v;
      if (t - l.kickT < 0.22 && hash(i, Math.floor(t * 40), 5) < 0.4) e *= 0.3;                       // a new light flickers once
      if (l.pulse) e *= 1 + (l.id === target || l.id === em ? 0.34 : l.pulse) * Math.sin(t * (l.id === target ? 3.4 : 2.1) + i);
      if (l.blink) e *= frac(t * l.blink / 10) < 0.22 ? 1 : 0.1;
      if (l.buzz) { const q = hash(i, Math.floor(t * 16), 9); if (q < l.buzz) e *= 0.2 + 3 * q; }   // a neon tube: now and then it drops for a beat
      if (step >= 0 && l.id !== target && l.fixed && l.pulse && hot.length > 1 && l.id !== em) e *= 0.62;          // the next step is the bright one
      l.e = still ? to * (step >= 0 && l.id !== target && l.fixed && l.pulse && hot.length > 1 ? 0.62 : 1) : e;
      if (!l.fixed && l.on && l.seen) lightsOn++;
    }
    for (let q = pending.length - 1; q >= 0; q--) if (pending[q].when <= t) { const l = L[pending[q].li]; if (l.on !== pending[q].on) { l.on = pending[q].on; l.kickT = t; if (l.on) pluck(pending[q].note, 0.25); } pending.splice(q, 1); }
  }
  // a place in the world -> where it is on the screen, in dots (into `pos`)
  function toDot(wx, wy, depth, dY = depth) {
    let vx = wx - (cam + look) * depth, vy = wy - camY * dY - V.top;
    if (Z > 1.001) { const zk = 1 + (Z - 1) * (0.25 + 0.75 * depth); vx = focus[0] + (vx - focus[0]) * zk; vy = focus[1] + (vy - focus[1]) * zk; }
    pos[0] = (vx + V.a / 2) * V.unit; pos[1] = vy * V.unit;
  }
  // the camera's place on its road, `s` along it
  function xy(s) {   // -> AT: the point of the road `s` along it
    let k = 0; while (k < P.length - 2 && s > cum[k + 1]) k++;
    const len = cum[k + 1] - cum[k], u = len > 0 ? clamp((s - cum[k]) / len, 0, 1) : 0;
    AT[0] = lerp(P[k][0], P[k + 1][0], u); AT[1] = lerp(P[k][1], P[k + 1][1], u);
  }
  function along(s) { xy(s); cam = camTo = AT[0] + offX; camY = AT[1] + offY + (opts.lift || 0); }   // lift: a strip may look a little higher than the place's own view
  // from s, move m world units along an axis (0 = across, 1 = up and down), staying on the road. At a corner the stretch
  // that runs along this axis the right way is taken; a stretch that runs the other way does not move.
  function walk(s, ax, m) {
    for (let n = 0; n < 12 && Math.abs(m) > 1e-6; n++) {
      let k = -1;
      for (let q = 0; q < P.length - 1; q++) {
        const d = P[q + 1][ax] - P[q][ax]; if (Math.abs(d) < 1e-9) continue;
        const fwd = d * m > 0;
        if ((s > cum[q] + 1e-6 && s < cum[q + 1] - 1e-6) || (Math.abs(s - cum[q]) <= 1e-6 && fwd) || (Math.abs(s - cum[q + 1]) <= 1e-6 && !fwd)) { k = q; break; }
      }
      if (k < 0) break;
      const sg = Math.sign(P[k + 1][ax] - P[k][ax]), s2 = clamp(s + m * sg, cum[k], cum[k + 1]);
      m -= (s2 - s) * sg; s = s2;
    }
    return s;
  }
  // which place the camera is at, or heading for: named in the status line, told to the page
  function placeCheck() {
    if (!PL) return;
    let k = 0, bd = 1e9; for (let q = 0; q < cum.length; q++) { const d = Math.abs(cum[q] - sTo); if (d < bd) { bd = d; k = q; } }
    if (k === placeAt) return;
    placeAt = k; stName.textContent = S.places[k].name || S.name; root.dataset.place = S.places[k].id;
    root.dispatchEvent(new CustomEvent('portal:place', { detail: { id: S.places[k].id, room }, bubbles: true }));
  }
  function go(id, instant) {
    const k = PL ? S.places.findIndex(p => p.id === id) : -1; if (k < 0) return false;
    sTo = cum[k]; if (instant || calm() || !V) { sPos = sTo; offX = offY = 0; if (V) along(sPos); }
    placeCheck(); busy(2); kick(); if (calm()) still();
    return true;
  }
  const stepBy = n => PL && go(S.places[clamp(placeAt + n, 0, P.length - 1)].id);
  // the arrow keys: to the neighbour that lies that way (dx, dy = -1, 0 or 1)
  function move(dx, dy) {
    if (!PL) return false;
    for (const n of [placeAt + 1, placeAt - 1]) {
      if (n < 0 || n >= P.length) continue;
      const vx = P[n][0] - P[placeAt][0], vy = P[n][1] - P[placeAt][1];
      if (dx && vx * dx > 0 && Math.abs(vx) > Math.abs(vy) || dy && vy * dy > 0 && Math.abs(vy) >= Math.abs(vx)) return go(S.places[n].id);
    }
    return false;
  }
  const onWheel = e => {
    if (!PL || !V) return;
    e.preventDefault(); if (anim) return;
    const tn = now(), d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 30 : 1);
    if (tn - wheelT < 0.55) { wheelAcc = 0; return; }   // one place per flick: a trackpad keeps sending after the fingers lift
    if (tn - wheelLast > 0.25) wheelAcc = 0;
    wheelLast = tn; wheelAcc += d;
    if (Math.abs(wheelAcc) >= 40) { stepBy(wheelAcc > 0 ? 1 : -1); wheelAcc = 0; wheelT = tn; }
  };
  // marks on top of the layers, one dot each: stars the visitor put up, and the lit trail to the next step
  function marks(put) {
    if (Z > 1.001) return;
    const { unit, a } = V, cx = cam + look, still = calm(), fade = 1 - white;
    for (let q = 0; q < stars.length; q++) { const st = stars[q]; put(Math.round((st.x - cx * st.depth + a / 2) * unit - 0.5), Math.round((st.y - camY * st.dY - V.top) * unit - 0.5), 240, 232, 255, (still ? 1 : 0.6 + 0.4 * Math.sin(t * 3 + st.x * 9)) * fade); }
    const tr = S.trail[step], h = hot[step];
    if (!tr || !h) return;
    const head = Math.floor(t * 11), c = h.flash;
    for (let s = 0, m = 0; s < tr.length - 1; s++) {
      const x1 = tr[s][0], y1 = tr[s][1], x2 = tr[s + 1][0], y2 = tr[s + 1][1], len = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) * unit));
      for (let q = 0; q < len; q++, m++) {
        if (m % 2) continue;
        const u = q / len, ph = ((m / 2 - head) % 7 + 7) % 7, lit = still ? 0.75 : ph === 0 ? 1 : ph === 6 ? 0.6 : 0.28;
        put(Math.round((lerp(x1, x2, u) - cx * DEPTH0 + a / 2) * unit - 0.5), Math.round((lerp(y1, y2, u) - camY - V.top) * unit - 0.5), c[0], c[1], c[2], lit * fade);
      }
    }
  }
  const markGL = (i, j, r, g, b, k) => { if (i >= 0 && i < V.cols && j >= 0 && j < V.rows) be.mark((i + 0.5) * V.p, (j + 0.5) * V.p, V.p * 0.88, r, g, b, k); };
  const mark2D = (i, j, r, g, b, k) => { if (i < 0 || i >= V.cols || j < 0 || j >= V.rows) return; const o = (j * V.cols + i) * 4; data[o] = lerp(data[o], r, k); data[o + 1] = lerp(data[o + 1], g, k); data[o + 2] = lerp(data[o + 2], b, k); };
  // WebGL: hand the camera, the lights and the loose discs to the GPU. No loop over the dots here.
  function drawGL() {
    const { rows, p, W, H, unit, a } = V, cx = cam + look;
    for (let k = 0; k < grids.length; k++) {
      const g = grids[k], o = k * 4, yt = camY * g.dY + V.top; let off = (cx * g.depth + g.drift * t - g.x0 - a / 2) * unit;
      if (g.wrap) off -= Math.floor(off / g.cols) * g.cols;
      be.A[o] = off; be.A[o + 1] = Math.round((yt - g.y0) * unit); be.B[o + 2] = 1 + (Z - 1) * (0.25 + 0.75 * g.depth); be.D[o + 2] = cx * g.depth + g.drift * t; be.D[o + 3] = yt;
    }
    for (let i = 0; i < L.length; i++) be.lights[i * 4 + 3] = Math.min(255, Math.round(L[i].e * 170));
    be.t = t; be.zoom = Z; be.white = white; be.focus[0] = focus[0]; be.focus[1] = focus[1];
    be.flash[0] = flash[0] / 255; be.flash[1] = flash[1] / 255; be.flash[2] = flash[2] / 255;
    be.ptr[0] = ptr.x; be.ptr[1] = ptr.y; be.ptr[2] = ptr.on ? (ptr.down ? 0.75 : 0.5) : 0; be.ptr[3] = 7.5;
    for (let q = 0; q < 5; q++) { const rp = ripples[q], o = q * 3; if (rp && t - rp.t0 < 1.1) { be.rip[o] = rp.x; be.rip[o + 1] = rp.y; be.rip[o + 2] = t - rp.t0; } else be.rip[o + 2] = -1; }
    be.begin();
    marks(markGL);
    for (let q = 0; q < blooms.length; q++) {
      const b = blooms[q], l = L[b.li]; if (l.e < 0.05) continue;
      toDot(b.x, b.y, b.depth, b.dY); const x = pos[0] * p, y = pos[1] * p; if (x < -W * 0.3 || x > W * 1.3 || y < -H * 0.3 || y > H * 1.3) continue;
      be.glow(x, y, 2 * l.bloom * unit * p * (Z > 1 ? 1 + (Z - 1) * 0.6 : 1) * (1 + 0.1 * l.e), l.c[0], l.c[1], l.c[2], Math.min(0.5, 0.34 * l.e) * (1 - white), true);
    }
    for (let q = 0; q < bursts.length; q++) {   // a tap's burst: dots thrown out along the grid
      const b = bursts[q], age = t - b.t0; if (age > b.life) continue;
      const u = age / b.life, j = Math.round(b.y + b.vy * age * (1 - 0.4 * u) + 14 * u * u); if (j >= rows) continue;
      be.glow((Math.round(b.x + b.vx * age * (1 - 0.4 * u)) + 0.5) * p, (j + 0.5) * p, p * (1 - 0.5 * u), b.c[0], b.c[1], b.c[2], 1 - u * u, false);
    }
    be.draw();
  }
  // no WebGL: stack the layers here, one pixel per dot
  const s0 = [], fr = [], oy = [], yt = [];
  function draw2D() {
    const { cols, rows, unit, a } = V, K = grids.length, zoom = Z > 1.001;
    const cx = cam + look;
    for (let k = 0; k < K; k++) { const g = grids[k], off = (cx * g.depth + g.drift * t - g.x0 - a / 2) * unit; s0[k] = Math.floor(off); fr[k] = off - s0[k]; yt[k] = camY * g.dY + V.top; oy[k] = Math.round((yt[k] - g.y0) * unit); relight(g, L); }
    const px = ptr.on ? ptr.x : -99, py = ptr.y, RG = 7.5, gl = ptr.down ? 0.75 : 0.5, nr = Math.min(ripples.length, 5), wave = TAU * 0.3 * t;
    for (let j = 0; j < rows; j++) {
      const sw = Math.sin(t * 1.5 + j * 0.2);
      // the layers that have a row here, front first: most of a tall world is sky, so most rows stack one or two layers, not all of them
      let na = 0;
      for (let k = K - 1; k >= 0; k--) { const rr = j + oy[k]; if (zoom || (rr >= 0 && rr < grids[k].rows)) act[na++] = k; }
      for (let i = 0; i < cols; i++) {
        let R = 0, G = 0, B = 0, T = 1;
        for (let qa = 0; qa < na && T > 0.02; qa++) {
          const k = act[qa], g = grids[k], gc = g.cols;
          let r, gg, b, al;
          if (zoom) {
            const zk = 1 + (Z - 1) * (0.25 + 0.75 * g.depth), vx = (i + 0.5) / unit - a / 2, vy = (j + 0.5) / unit;
            let c = Math.floor((focus[0] + (vx - focus[0]) / zk + cx * g.depth + g.drift * t - g.x0) * unit); const rr = Math.floor((focus[1] + (vy - focus[1]) / zk + yt[k] - g.y0) * unit);
            if (g.wrap) c = ((c % gc) + gc) % gc;
            if (c < 0 || c >= gc || rr < 0 || rr >= g.rows) continue;
            const m = rr * gc + c; al = g.wa[m] / 255; if (!al) continue;
            r = g.wr[m * 3]; gg = g.wr[m * 3 + 1]; b = g.wr[m * 3 + 2];
          } else {
            let c = i + s0[k], f = fr[k]; const rr = j + oy[k];
            if (g.wrap) c = ((c % gc) + gc) % gc; else if (c < 0 || c >= gc - 1) continue;
            let m0 = rr * gc + c;
            if (g.sway && g.fx[m0] === 3) {   // wind: these dots lean with the row's sway
              const d = sw * 1.5 * g.ph[m0] / 255 + f, dc = Math.floor(d); c += dc; f = d - dc;
              if (c < 0 || c >= gc - 1) continue; m0 = rr * gc + c;
            }
            const m1 = g.wrap && c === gc - 1 ? rr * gc : m0 + 1, w0 = g.wa[m0] * (1 - f), w1 = g.wa[m1] * f, ws = w0 + w1;
            if (ws < 1) continue;
            al = ws / 255; const o0 = m0 * 3, o1 = m1 * 3;
            r = (g.wr[o0] * w0 + g.wr[o1] * w1) / ws; gg = (g.wr[o0 + 1] * w0 + g.wr[o1 + 1] * w1) / ws; b = (g.wr[o0 + 2] * w0 + g.wr[o1 + 2] * w1) / ws;
            if (g.anim) {
              const e = g.fx[m0];
              if (e === 1) { const tw = (0.5 + 0.5 * Math.sin(TAU * (t * 0.1 * (1 + (g.ph[m0] & 3)) + g.ph[m0] / 255))) * 0.8; r = lerp(r, 236, tw); gg = lerp(gg, 226, tw); b = lerp(b, 255, tw); }
              else if (e === 2) {
                const Rr = g.ph[m0] / 255, band = Math.sin(55 * Math.pow(g.ex[m0] / 255, 0.55) - wave), bm = 1 + 0.1 * band, h = frac(m0 * 0.6180339887);
                r *= bm; gg *= bm; b *= bm;
                if (frac((1 + (m0 % 3) + 10 * Rr) * t * 0.1 + h) < (0.008 + 0.5 * Math.pow(Rr, 1.5)) * (0.7 + 0.5 * band)) { r = 255; gg = lerp(252, 236, Rr); b = lerp(238, 190, Rr); }
              } else if (e === 5) {
                const over = (0.05 * Math.pow(0.5 - 0.5 * Math.cos(TAU * 0.2 * t - 1.8 * ((c + 0.5) / unit + g.x0)), 1.4) - g.ph[m0] / 255 * 0.065) * unit;
                if (over > -0.9) { if (over < 1.25) { r = 240; gg = 244; b = 234; } else { r = lerp(r, 84, 0.62); gg = lerp(gg, 158, 0.62); b = lerp(b, 160, 0.62); } }
              }
            }
          }
          R += T * al * r; G += T * al * gg; B += T * al * b; T *= 1 - al;
        }
        if (T > 0.02) { R += T * BG[0]; G += T * BG[1]; B += T * BG[2]; }
        const n = j * cols + i, q = jit[n]; R *= q; G *= q; B *= q;
        // the pointer: the dots near it glow; a tap sends a ring out
        let up = 0;
        const dx = i + 0.5 - px, dy = j + 0.5 - py;
        if (dx > -RG && dx < RG && dy > -RG && dy < RG) { const d = Math.sqrt(dx * dx + dy * dy); if (d < RG) { const u = 1 - d / RG; up = gl * u * u; } }
        for (let q2 = 0; q2 < nr; q2++) {
          const rp = ripples[q2], age = t - rp.t0; if (age >= 1.1) continue;
          const d = Math.abs(Math.hypot(i + 0.5 - rp.x, j + 0.5 - rp.y) - age * 42);
          if (d < 2.4) up += (1 - d / 2.4) * (1 - age / 1.1) * 0.7;
        }
        if (up > 0.02) { if (up > 1) up = 1; R += (255 - R) * up * 0.55; G += (250 - G) * up * 0.5; B += (236 - B) * up * 0.42; }
        if (white > 0) { R = lerp(R, flash[0], white); G = lerp(G, flash[1], white); B = lerp(B, flash[2], white); }
        const o = n * 4; data[o] = R; data[o + 1] = G; data[o + 2] = B;
      }
    }
    marks(mark2D);
    for (let q = 0; q < bursts.length; q++) {
      const b = bursts[q], age = t - b.t0; if (age > b.life) continue;
      const u = age / b.life; mark2D(Math.round(b.x + b.vx * age * (1 - 0.4 * u)), Math.round(b.y + b.vy * age * (1 - 0.4 * u) + 14 * u * u), b.c[0], b.c[1], b.c[2], 1 - u * u);
    }
    be.present();
  }
  // the labels follow the scene: a transform each, written only when something moved
  function words() {
    const cx = cam + look, hide = bare || Z >= 1.02 || white >= 0.3;
    const sig = hide ? -1e9 : (Math.round(cx * V.unit * V.pc * 2) * 8192 + Math.round(camY * V.unit * V.pc)) * 64 + step + 1;   // half a pixel of travel, and the step: a number, so a frame builds no string
    if (sig !== labelSig) {
      labelSig = sig;
      for (let k = 0; k < hot.length; k++) {
        const h = hot[k], el = labelEls[k], nextUp = k === step;
        toDot(h.at[0], h.at[1], h.d || DEPTH0, h.dY || h.d || DEPTH0);
        const x = pos[0] * V.pc, y = pos[1] * V.pc, off = x < 0 ? -1 : x > V.cssW ? 1 : 0;
        const cls = !nextUp ? '' : off < 0 ? ' is-next is-left' : ' is-next';
        if (el._cls !== cls) { el.className = `portal-label${cls}`; el._cls = cls; el._w = 0; }
        let show = !!h.label && !hide && !(off && !nextUp) && y > 6 && y < V.cssH - 6;   // a thing with no label (a book on a shelf) gets no chip   // only the next step is named while it is off screen: its label waits at the edge it lies beyond
        if (show && !el._w) el._w = el.offsetWidth || 60;
        const w = el._w, xx = clamp(x, w / 2 + 4, V.cssW - w / 2 - 4);
        if (show && !nextUp && Math.abs(xx - x) > w * 0.3) show = false;
        if (show) el.style.transform = `translate3d(${xx.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%)`;
        if (el._show !== show) { el.style.visibility = show ? 'visible' : 'hidden'; el._show = show; }
      }
    }
    if (status.hidden) return;
    if (lightsOn !== stOn || lightsAll !== stAll) { stOn = lightsOn; stAll = lightsAll; stKey.hidden = stVal.hidden = !lightsAll; stVal.textContent = `${String(lightsOn).padStart(2, '0')}/${String(lightsAll).padStart(2, '0')}`; }
    if (step !== stStep) { stStep = step; const h = hot[step]; stNext.hidden = !h; if (h) { stNext.textContent = h.label; stNext.style.setProperty('--c', `rgb(${h.flash})`); } }
  }
  function draw() {
    if (!V) return;
    if (be.kind === 'gl') drawGL(); else draw2D();
    words();
  }
  // is anything moving that a person started? (if not, the slow tick is enough.) A finger that rests without dragging
  // moves nothing, and a touch whose end never reaches the page must not hold the scene at full rate.
  const idle = () => now() > busyUntil && !anim && !ptr.drag && Math.abs(camTo - cam) < 0.0004 && sTo === sPos && !offX && !offY && Math.abs(ptr.vx) < 0.002 && Math.abs(lookTo - look) < 0.0004 && !bursts.length && !ripples.length && !pending.length;
  function tick(ms) {
    raf = 0;
    const tn = ms / 1000, gap = lastT ? tn - lastT : 0.016, dt = Math.min(0.1, gap), active = !idle();
    if (be.kind === '2d' && active && cost > 7 && tn - lastDraw < 1 / 31) { raf = requestAnimationFrame(tick); return; }
    lastT = tn;   // after the skip above, so a skipped frame's time is not lost: the scene keeps its speed at 30 a second   // stacking on a slow CPU: 30 a second, so the page itself keeps the main thread
    lastDraw = tn; t += dt; frames++;
    // frames keep coming late while something moves: first a lower pixel ratio, then fewer dots
    if (active && wasActive) { slow = Math.max(0, slow + (gap > 0.04 ? 1 : -0.5)); if (slow > 40 && gov < 2) { gov++; slow = 0; V = null; if (!fit()) return; } }
    wasActive = active;
    if (anim) stepAnim();
    if (PL) { const off = offX || offY; if (off) { const k = Math.exp(-6.5 * dt); offX *= k; offY *= k; if (Math.abs(offX) + Math.abs(offY) < 0.0008) offX = offY = 0; }
      if (ptr.drag) glide = null;
      if (!ptr.drag && sPos !== sTo) {   // (12-09) one place to the next in DOOR_S on the door curve, however far (ww/portal/motion.js)
        if (!glide || glide.to !== sTo) glide = { from: sPos, to: sTo, t0: now() };
        const u = clamp((now() - glide.t0) / DOOR_S, 0, 1); sPos = u >= 1 ? sTo : glide.from + (glide.to - glide.from) * doorEase(u); if (u >= 1) glide = null; along(sPos); } else if (off) along(sPos); }
    else if (!ptr.drag) { cam += (camTo - cam) * Math.min(1, dt * 4.5); if (Math.abs(ptr.vx) > 0.002) { camTo = clamp(camTo + ptr.vx * dt, S.cam.min, S.cam.max); ptr.vx *= Math.pow(0.02, dt); } }
    lookTo = (ptr.on && !ptr.drag && ptr.mouse ? (ptr.x / V.cols - 0.5) * 0.09 : 0) + tilt * 0.13;
    look += (lookTo - look) * Math.min(1, dt * 6);
    const c0 = performance.now(); levels(dt); draw(); cost += (performance.now() - c0 - cost) * 0.08;   // what a frame costs the main thread, smoothed (ms)
    while (ripples.length && t - ripples[0].t0 > 1.2) ripples.shift();
    while (bursts.length && t - bursts[0].t0 > bursts[0].life) bursts.shift();
    schedule();
  }
  const moving = () => !calm() && onScreen && !document.hidden;
  const wake = () => { timer = 0; if (!raf && moving()) raf = requestAnimationFrame(tick); };
  // the next frame: at once while something moves, else on the slow tick. Never while off screen, hidden, or calm.
  function schedule() {
    if (raf || timer || !moving()) return;
    if (idle()) timer = setTimeout(wake, 1000 / (be && be.kind === '2d' ? IDLE_FPS_2D : IDLE_FPS) - 6); else raf = requestAnimationFrame(tick);
  }
  function still() { if (!V && !fit()) return; if (PL) { sPos = sTo; along(sPos); } cam = camTo; look = 0; white = anim ? white : 0; levels(1); draw(); }
  function kick() {
    if (!V && !fit()) return;
    canvas.hidden = false; root.classList.add('is-live');
    if (moving()) {
      if (timer && !idle()) { clearTimeout(timer); timer = 0; }
      if (!raf && !timer) { lastT = 0; raf = requestAnimationFrame(tick); }
    } else { cancelAnimationFrame(raf); raf = 0; clearTimeout(timer); timer = 0; lastT = 0; wasActive = false; if (calm() && onScreen) still(); }
  }

  // ---- going through a hotspot: the layers rush past, the light takes the screen, the page takes the next step
  function stepAnim() {
    if (anim.wait) { anim.t0 = Math.max(anim.t0, now() + 0.12); if (!be || be.kind !== 'gl') anim.wait = false; }   // (the plain canvas draws this very frame)
    const u = clamp((now() - anim.t0) / anim.dur, 0, 1);
    if (anim.kind === 'in') {
      const e = u * u * u; Z = 1 + 13 * e; white = sstep(0.45, 0.96, u);
      if (u >= 1) { const id = anim.id, done = anim.done; anim = { kind: 'hold', t0: now(), dur: 1.4 }; done(id); }
    } else if (anim.kind === 'hold') { white = 1; if (u >= 1) anim = { kind: 'out', t0: now(), dur: 0.5 }; }   // the page went nowhere: come back
    else if (anim.kind === 'pick') {   // a thing in the room, picked up: a short lean toward it and back, no light. The page opens it half way.
      Z = 1 + 0.22 * Math.sin(Math.PI * u);
      if (u >= 0.5 && anim.done) { const id = anim.id, done = anim.done; anim.done = null; done(id); }
      if (u >= 1) { anim = null; Z = 1; }
    }
    else {
      if (anim.via && V) { const h = hot.find(x => x.id === anim.via); anim.via = ''; if (h) { focus[0] = h.x + h.w / 2 - (cam + look) * DEPTH0; focus[1] = h.y + h.h * 0.55 - camY - V.top; } }   // you came up the ladder or down the hatch: the room opens out from where you came in
      white = 1 - sstep(0, 1, u); Z = 1 + 0.5 * (1 - u) * (1 - u); if (u >= 1) { anim = null; Z = 1; white = 0; }
    }
  }
  const hit = id => { const h = hot.find(x => x.id === id); root.dispatchEvent(new CustomEvent('portal:hit', { detail: { id, room, href: h && h.href, to: h && h.room, place: h && h.place, kind: h && h.kind, flash: h && h.flash }, bubbles: true })); };
  function enter(id) {
    const h = hot.find(x => x.id === id);
    if (h && h.pan !== undefined) {   // a way through to another part of the same room (a curtain): the camera goes there, nothing is entered
      if (!V || anim) return;
      camTo = clamp(h.pan, S.cam.min, S.cam.max); ptr.vx = 0;
      if (calm() || !onScreen || document.hidden) { cam = camTo; still(); }
      else { const c = V.unit * (h.x + h.w / 2 - (cam + look) * (h.d || DEPTH0) + V.a / 2), r = V.unit * (h.y + h.h * 0.3 - camY - V.top); ripples.push({ x: c, y: r, t0: t }); burst(c, r, h.flash, 14); busy(2); kick(); }
      root.dispatchEvent(new CustomEvent('portal:pan', { detail: { id, to: camTo } }));
      return;
    }
    if (!h || !V || calm() || !onScreen || document.hidden) { hit(id); return; }
    if (anim) return;
    const a = V.a, cxw = h.x + h.w / 2, cyw = h.y + h.h * 0.55;
    if (!PL) camTo = cam = clamp(cam, cxw - a / 2 + 0.06, cxw + a / 2 - 0.06);   // on screen before the zoom
    focus[0] = cxw - (cam + look) * (h.d || DEPTH0); focus[1] = cyw - camY * (h.dY || h.d || DEPTH0) - V.top; flash = h.flash;
    const c = V.unit * (focus[0] + a / 2), r = V.unit * focus[1];
    ripples.push({ x: c, y: r, t0: t }); burst(c, r, h.flash, 22);
    if (h.pick) { busy(2); anim = { kind: 'pick', t0: now(), dur: 0.36, id, done: hit }; kick(); return; }
    whoosh(); busy(3);
    anim = { kind: 'in', t0: now(), dur: DOOR_S, id, done: hit };
    kick();
  }
  function setRoom(name, o = {}) {
    if (!rooms[name]) return;
    const was = room;
    if (name !== room) { setScene(name); V = null; if (!fit()) { canvas.hidden = true; return; } }
    if (o.step !== undefined) step = o.step; else if (was !== name) step = PL || S.steps === false ? -1 : 0;
    if (o.place) go(o.place, true);
    if (was && was !== name && !calm() && anim) { anim = { kind: 'out', t0: now(), dur: DOOR_S, wait: !!anim.wait }; white = 1; flash = o.flash || flash; busy(2); }
    else if (anim && anim.kind === 'hold') anim = { kind: 'out', t0: now(), dur: 0.45 };
    kick(); if (calm()) still();
  }
  function setStep(k) { step = clamp(k, 0, Math.max(0, hot.length - 1)); lookAt(hot[step] && hot[step].id, false); busy(1.5); kick(); if (calm()) still(); }
  function lookAt(id, mark = true) {
    const h = hot.find(x => x.id === id); if (!h || !V || PL) return;
    const a = V.a, x = h.x + h.w / 2, m = 0.24 * a;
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
  // the pointer in dots. The canvas's place on the page is read once per scroll or resize, not per move.
  const cell = e => { if (rc.dirty) { const r = canvas.getBoundingClientRect(); rc.l = r.left; rc.t = r.top; rc.dirty = false; } ptr.x = (e.clientX - rc.l) / V.pc; ptr.y = (e.clientY - rc.t) / V.pc; };
  const hotAt = (c, r) => { const pad = 0.035; return hot.find(h => { const d = h.d || DEPTH0, wx = c / V.unit - V.a / 2 + (cam + look) * d, wy = r / V.unit + camY * (h.dY || d) + V.top; return wx > h.x - pad && wx < h.x + h.w + pad && wy > h.y - pad && wy < h.y + h.h + pad; }); };
  const colOf = (g, c) => Math.round(c - 0.5 + ((cam + look) * g.depth + g.drift * t - g.x0 - V.a / 2) * V.unit);
  const rowOf = (g, r) => Math.floor(r) + Math.round((camY * g.dY + V.top - g.y0) * V.unit);
  function lightAt(c, r) {   // the nearest light under a tap, front layer first
    for (let k = grids.length - 1; k >= 0; k--) {
      const g = grids[k], gc = colOf(g, c), gr = rowOf(g, r);
      let best = -1, bd = 9;
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
        const i = gc + di, j = gr + dj; if (i < 0 || i >= g.cols || j < 0 || j >= g.rows) continue;
        const tg = g.tag[j * g.cols + i]; if (tg && !L[tg - 1].fixed && di * di + dj * dj < bd) { bd = di * di + dj * dj; best = tg - 1; }
      }
      if (best >= 0) return best;
      if (gr >= 0 && gr < g.rows && g.a[gr * g.cols + clamp(gc, 0, g.cols - 1)] > 200 && g.depth >= DEPTH0) return -1;   // something solid is in the way
    }
    return -1;
  }
  function colourAt(c, r) {   // what is under a tap, brightened: the colour of its burst
    for (let k = grids.length - 1; k >= 0; k--) {
      const g = grids[k], j = rowOf(g, r); let i = colOf(g, c); if (g.wrap) i = ((i % g.cols) + g.cols) % g.cols;
      if (i < 0 || i >= g.cols || j < 0 || j >= g.rows) continue;
      const m = j * g.cols + i; if (g.a[m] > 100) return [Math.min(255, g.rgb[m * 3] * 1.5 + 50), Math.min(255, g.rgb[m * 3 + 1] * 1.5 + 44), Math.min(255, g.rgb[m * 3 + 2] * 1.5 + 40)];
    }
    return [90, 76, 110];
  }
  function tap(c, r) {
    busy(3);
    const h = hotAt(c, r);
    if (h) { enter(h.id); return; }
    if (calm()) return;
    ripples.push({ x: c, y: r, t0: t }); if (ripples.length > 5) ripples.shift();
    const note = (c / V.cols) * 8, li = r < V.rows ? lightAt(c, r) : -1;
    if (li >= 0) {
      const l = L[li]; l.on = !l.on; l.kickT = t; burst(c, r, l.c, 16); pluck(note, 0.5);
      if (l.chain) L.forEach((x, k) => { if (x.chain === l.chain && k !== li) pending.push({ li: k, on: l.on, when: t + Math.abs(x.at - l.at) * 0.07, note: (note + Math.abs(x.at - l.at)) % 9 }); });
    } else {
      burst(c, r, colourAt(c, r)); pluck(note, 0.35);
      const sky = grids[0];   // a tap on open sky leaves a star there
      if (S.starry !== false && r / V.rows < 0.42 && !grids.slice(2).some(g => { if (g.wrap) return false; const gc = colOf(g, c), gr = rowOf(g, r); return gc >= 0 && gc < g.cols && gr >= 0 && gr < g.rows && g.a[gr * g.cols + gc] > 100; })) {
        stars.push({ x: c / V.unit - V.a / 2 + (cam + look) * sky.depth, y: (Math.floor(r) + 0.5) / V.unit + camY * sky.dY + V.top, depth: sky.depth, dY: sky.dY }); if (stars.length > 40) stars.shift();
      }
    }
    kick();
  }
  const onTool = e => e.target && e.target.closest && e.target.closest('button, a');   // the round buttons on the screen are not the scene
  const roads = () => PL && !opts.flat;   // a world of places: the screen is one drag surface, across and up and down
  const can = (q, a) => walk(q, a, 1e-4) !== q || walk(q, a, -1e-4) !== q;   // does the road run along this axis from there
  // a touch's own time: when the finger was there, not when this page got round to it (a busy phone runs the handler late,
  // which made a quick flick look slow). Its clock is performance.now()'s; an event made up here has none: then now.
  const et = e => { const s = e && e.timeStamp, n = performance.now(); return (s > 0 && Math.abs(s - n) < 5000 ? s : n) / 1000; };
  const pdown = (e, tool) => {
    if (!V || anim) return;
    if (ptr.down) { if (e.pointerId !== ptr.id && ptr.drag && et(e) - ptr.lt < 0.6) return; up({ type: 'pointercancel', pointerId: ptr.id }); }   // a second finger does not take a drag over; a drag whose end never came is closed first
    ptr.endT = -9;   // a new press: the click of the last gesture has come and gone, so the next click is this one's
    cell(e);
    ptr.id = e.pointerId; ptr.tool = !!tool; ptr.on = true; ptr.down = true; ptr.drag = false; ptr.cap = false; ptr.btn = tool && e.pointerType !== 'mouse' ? e.target.closest('button') : null; ptr.sx = ptr.lx = e.clientX; ptr.sy = e.clientY; ptr.cam0 = camTo; ptr.t0 = ptr.lt = et(e); ptr.vx = ptr.vs = 0; ptr.mouse = e.pointerType === 'mouse';
    if (!asksTilt && coarse && e.pointerType !== 'mouse' && DOE) startTilt();
    busy(ptr.mouse ? 2.5 : 0.6); kick();   // a finger may be starting a page scroll: full rate only for as long as it stays ours
  };
  screen.addEventListener('pointerdown', e => { if (!onTool(e)) pdown(e, false); }, { passive: true });
  let cursor = '';
  const pmove = e => {
    if (!V || (ptr.down && e.pointerId !== ptr.id)) return;
    if (ptr.down && ptr.mouse && e.pointerType === 'mouse' && !e.buttons) up({ type: 'pointercancel', pointerId: ptr.id });   // a mouse let go where no page could see it (off the window): the press is over
    cell(e); ptr.on = true; ptr.mouse = e.pointerType === 'mouse';
    if (ptr.down && !anim) {
      let dx = e.clientX - ptr.sx, dy = e.clientY - ptr.sy;
      if (!ptr.drag) {
        const ax = Math.abs(dx), ay = Math.abs(dy), slop = ptr.tool ? 12 : 8; let a = -1;   // a thumb resting on a button wobbles: it gets a tap's width before it is a drag
        if (!roads()) { if (ax > 8 && ax > ay) a = 0; }
        else {   // the way the finger mostly goes, if the road runs that way from here; else the other way, once the finger has gone that way too
          const first = ax >= ay ? 0 : 1, runs = k => can(sPos, k) || can(sTo, k);
          if (Math.max(ax, ay) > slop && runs(first)) a = first; else if (Math.min(ax, ay) > slop && runs(1 - first)) a = 1 - first;
        }
        if (a >= 0) {
          ptr.drag = true; ptr.axis = a; ptr.way = 0; ptr.sx = ptr.lx = e.clientX; ptr.sy = e.clientY; dx = dy = 0;   // from here on the world is under the finger, one to one
          ptr.cap = true; try { screen.setPointerCapture(e.pointerId); } catch {}
          if (PL) {   // start from where the camera is if the road runs this way from there, else from the place it is settling on:
            const s0 = can(sPos, a) || !can(sTo, a) ? sPos : sTo;   // then it glides the rest of the way round the corner (offX, offY) while the drag has it
            if (s0 !== sPos && !calm()) { xy(sPos); const x = AT[0], y = AT[1]; xy(s0); offX += x - AT[0]; offY += y - AT[1]; }
            ptr.s0 = ptr.ls = ptr.ext = s0;
          }
        }
      }
      if (ptr.drag && PL) {
        // The world goes with the finger, along the road, for a finger and a mouse alike: pull it down and the camera climbs,
        // pull it left and the camera goes right. The same at every place; where the road ends, it stays.
        const u = V.pc * V.unit, s = walk(ptr.s0, ptr.axis, -(ptr.axis ? dy : dx) / u), tn = et(e);
        if (tn > ptr.lt) { ptr.vs = lerp(ptr.vs, (s - ptr.ls) / (tn - ptr.lt), 0.5); ptr.ls = s; ptr.lt = tn; }   // two moves with one time: the next speed counts both
        // which way it is going: it has to come back a good 40 px before that counts as turned round
        if (!ptr.way) { ptr.way = Math.sign(s - ptr.s0); ptr.ext = s; } else if ((s - ptr.ext) * ptr.way >= 0) ptr.ext = s; else if (Math.abs(s - ptr.ext) * u > 40) { ptr.way = -ptr.way; ptr.ext = s; }
        sPos = sTo = s; along(s); placeCheck();
      } else if (ptr.drag) {
        const unit = V.pc * V.unit;   // css px per world unit
        camTo = cam = clamp(ptr.cam0 - dx / unit, S.cam.min, S.cam.max);
        const tn = et(e); if (tn > ptr.lt) { ptr.vx = lerp(ptr.vx, -(e.clientX - ptr.lx) / unit / (tn - ptr.lt), 0.5); ptr.lx = e.clientX; ptr.lt = tn; }
      }
    }
    if (ptr.mouse) { const cur = ptr.drag ? 'grabbing' : hotAt(ptr.x, ptr.y) ? 'pointer' : ''; if (cur !== cursor) screen.style.cursor = cursor = cur; }
    busy(ptr.mouse || ptr.drag ? 2.5 : 0.6); kick();
  };
  screen.addEventListener('pointermove', pmove, { passive: true });
  const up = e => {
    if (!ptr.down || (e.pointerId !== undefined && e.pointerId !== ptr.id)) return;
    ptr.down = false; const te = et(e);
    if (ptr.cap) { ptr.cap = false; try { screen.releasePointerCapture(ptr.id); } catch {} }   // hand the capture back now: WebKit keeps it past a cancelled touch (see below)
    if (!ptr.drag && !ptr.tool && te - ptr.t0 < 0.7 && e.type === 'pointerup' && Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) < 12 && !onTool(e)) tap(ptr.x, ptr.y);   // a tap stays put: a swipe the scene did not take is not one
    if (ptr.drag && te - ptr.lt > 0.08) ptr.vx = 0;
    if (ptr.drag && PL) {
      // Let go: settle on a place. One rule, the same up, down, left and right. A slow let-go takes the nearest place, but
      // never back against the way it was going once it is a thumb's width (56 px) past the place behind: then it goes on
      // to the next. A flick goes on to the next place the way it was thrown. How far a drag goes is how far the finger
      // went (it can pass several places), never how hard it was thrown; and it never turns the corner on its own.
      const u = V.pc * V.unit, n = cum.length - 1, v = te - ptr.lt > 0.12 ? 0 : ptr.vs, fast = Math.abs(v) * u > 160, dir = fast ? Math.sign(v) : ptr.way;
      let to = 0, bd = 1e9; for (let q = 0; q <= n; q++) { const dd = Math.abs(cum[q] - sPos); if (dd < bd) { bd = dd; to = q; } }
      if (dir && (cum[to] - sPos) * dir <= 1e-4) {   // the nearest place lies behind
        let b = dir > 0 ? 0 : n; for (let q = 0; q <= n; q++) if ((cum[q] - sPos) * dir <= 1e-4 && (cum[q] - cum[b]) * dir > 0) b = q;   // the place just passed
        const nx = clamp(b + dir, 0, n), on = Math.abs(P[nx][ptr.axis] - P[b][ptr.axis]) > 1e-9;   // does the road run on this way from there
        to = on && (fast || Math.abs(sPos - cum[b]) * u > 56) ? nx : b;
      }
      sTo = cum[to]; ptr.vs = 0; placeCheck();
    }
    // a finger that came down on one of the page's buttons and went nowhere pressed it, however it wobbled and whatever the
    // browser makes of that (some send no click after a wobble): press it here; the browser's own click, if one comes, is swallowed below
    const btn = !ptr.drag && e.type === 'pointerup' && te - ptr.t0 < 0.7 && Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) < 17 ? ptr.btn : null; ptr.btn = null;
    if (ptr.drag || btn) ptr.endT = now();
    ptr.drag = false; if (!ptr.mouse) ptr.on = false;
    if (e.type === 'pointercancel') busyUntil = Math.min(busyUntil, now() + 0.15); else busy(1);   // the browser took the touch (a page scroll): back to the slow tick
    kick(); if (btn) btn.click();
  };
  screen.addEventListener('pointerup', up, { passive: true }); screen.addEventListener('pointercancel', up, { passive: true });
  // The page's own buttons over a world of places (the chevrons) lie under the thumb: a drag may start on one. A tap on one
  // stays the button's (a finger's tap is pressed in up(), above); the click a browser may send after a drag that began
  // there is not one, and its click after a finger's tap would be a second press.
  const outside = e => roads() && !screen.contains(e.target);
  root.addEventListener('pointerdown', e => { if (outside(e) && onTool(e)) pdown(e, true); }, { passive: true });
  root.addEventListener('pointermove', e => { if (ptr.down && ptr.tool && outside(e)) pmove(e); }, { passive: true });
  for (const ev of ['pointerup', 'pointercancel']) root.addEventListener(ev, e => { if (ptr.down && ptr.tool && outside(e)) up(e); }, { passive: true });
  root.addEventListener('click', e => { if (e.isTrusted && e.detail && now() - ptr.endT < 0.4 && outside(e)) { e.preventDefault(); e.stopPropagation(); } }, true);
  // a finger let go outside the page, or a window that lost the pointer: the drag is over all the same (else it held the full frame rate until the next touch)
  // the screen's own capture only: taking it from the canvas under the finger also says "lost", there. And only a capture
  // this touch took: after a touch the system cancelled, WebKit says "lost" late, in the middle of the NEXT touch (which has
  // the same pointer id), and that would end the new drag before it began
  screen.addEventListener('lostpointercapture', e => { if (e.target === screen && ptr.cap) up(e); }, { passive: true });
  addEventListener('blur', () => up({ type: 'pointercancel' }), { passive: true });
  screen.addEventListener('pointerleave', () => { if (!ptr.down) ptr.on = false; }, { passive: true });

  // ---- when to run
  calmQ.addEventListener('change', () => { tilt = 0; kick(); });
  document.addEventListener('visibilitychange', kick);
  addEventListener('scroll', () => { rc.dirty = true; }, { passive: true });
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { onScreen = es[0].isIntersecting; kick(); }).observe(screen);
  let rz = 0, lastW = 0, lastH = 0;
  const refit = () => { const r = screen.getBoundingClientRect(); rc.dirty = true; if (Math.abs(r.width - lastW) < 1 && Math.abs(r.height - lastH) < 1) return; lastW = r.width; lastH = r.height; clearTimeout(rz); rz = setTimeout(() => { V = null; kick(); if (calm()) still(); }, 140); };
  if ('ResizeObserver' in window) new ResizeObserver(refit).observe(screen); else addEventListener('resize', refit, { passive: true });
  addEventListener('pageshow', e => { if (e.persisted) { anim = null; Z = 1; white = 0; kick(); if (calm()) still(); } });   // back from the next page: the street again, not the light

  setScene(opts.room && rooms[opts.room] ? opts.room : Object.keys(rooms)[0]);
  if (opts.step) step = opts.step;
  if (opts.place && PL) { const k = S.places.findIndex(p => p.id === opts.place); if (k >= 0) { sPos = sTo = cum[k]; placeAt = k; root.dataset.place = opts.place; stName.textContent = S.places[k].name || S.name; } }
  else if (opts.place && S.cam) { const h = hot.find(x => x.id === opts.place && x.pan !== undefined); if (h) cam = camTo = clamp(h.pan, S.cam.min, S.cam.max); }   // a room of curtains (the shop): #backroom opens it looking through that curtain (the way back from a 3D room)
  { const r = screen.getBoundingClientRect(); lastW = r.width; lastH = r.height; }
  // arrive: this page was entered through a door on the page before, whose light filled the screen. Start in that same
  // light and let it open into the room, so the way in is one move across the two pages.
  if (Array.isArray(opts.arrive) && !calm()) { anim = { kind: 'out', t0: now() + 0.12, dur: DOOR_S, via: opts.arriveVia || '', wait: true }; white = 1; Z = 1.5; flash = opts.arrive; }
  // the light opens only once the scene is on the screen: a slow first frame (a phone busy loading, WebGL compiling) must still be the
  // full light the page before handed on, never a light already half open. The WebGL canvas says when its first frame is drawn.
  root.addEventListener('dots:drawn', () => { if (anim && anim.wait) anim.wait = false; });
  kick(); if (calm()) still();
  const setLock = (id, text, label) => { const k = hot.findIndex(h => h.id === id); if (k < 0) return; if (label !== undefined) hot[k].label = label; const el = labelEls[k]; el.textContent = hot[k].label;   // (label: the page may also name a thing, or take its name away)
    if (text) { const i = mk('i'); i.textContent = text; el.append(' ', i); } el._w = 0; labelSig = NaN; kick(); if (calm()) still(); };
  const setLight = (id, on) => { const l = lightOf(id); if (!l || l.on === !!on) return; l.on = !!on; l.kickT = t; busy(1.5); kick(); if (calm()) still(); };
  const api = { enter, setRoom, setStep, look: lookAt, go, move, stepBy, setLock, setLight, get room() { return room; }, get step() { return step; }, get place() { return PL ? S.places[placeAt].id : ''; },
    places: () => (PL ? S.places.map(p => ({ id: p.id, x: p.x, y: p.y, name: p.name })) : []), hotspots: () => hot.map(h => h.id), _be: () => be, _bare: v => { bare = !!v; labelSig = NaN; status.style.visibility = bare ? 'hidden' : ''; still(); },
    _state: () => ({ hot: hot.map(h => ({ id: h.id, x: h.x, y: h.y, w: h.w, h: h.h, d: h.d || DEPTH0, dY: h.dY || h.d || DEPTH0 })), look, cam, camY, place: PL ? S.places[placeAt].id : '', unit: V && V.unit, Z, white, lightsOn, lightsAll, cols: V && V.cols, rows: V && V.rows, focus: [focus[0], focus[1]], seen: L.filter(l => l.seen).map(l => l.id), lit: L.filter(l => l.e > 0.3).map(l => l.id), running: !!(raf || timer), idle: idle(), backend: be && be.kind, gov, dpr: V && V.W / V.cssW, sound, stars: stars.length, ms: cost, frames }) };
  root.portal = api;
  root.dispatchEvent(new CustomEvent('portal:ready', { bubbles: true }));
  return api;
}
