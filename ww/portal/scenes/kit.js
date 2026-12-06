// THE FORMAT every scene file here follows. A room is a list of layers (back to front), each a list of plain shapes in
// world units (1 unit = the height of the dot area, or the screen's width over `minWidth` on a tall screen; y runs down
// and the bottom row is y = 1), plus lights and hotspots (the doors and things a tap can enter). Nothing in a scene file
// draws: ww/portal/portal.js turns the lists into dots, and another renderer could read the same lists.
// Shapes: rect, arch, disc, poly, line, text, sky, glow, stars, water, noise. `light: id` ties a shape to a light that
// can be switched; `ghost` shapes show only while their light is on (a wash of light on the layer they are listed in).
// `sway` marks dots that move with the wind. A hotspot with `pick` is a thing in a room (a short lean, no light).
// kit.js: pieces the scenes share (12-06). DATA ONLY, like the scenes: every function here returns or appends plain
// shapes for ww/portal/portal.js to turn into dots. The palette is the hub's "gulf at dusk".
export const SKY = [[0, 34, 24, 74], [0.3, 78, 46, 128], [0.55, 164, 62, 128], [0.75, 232, 98, 80], [0.9, 250, 150, 62], [1, 255, 196, 96]];
export const WARM = [255, 206, 110], DOOR = [255, 226, 156], CYAN = [63, 230, 255], PINK = [255, 120, 170], CREAM = [255, 240, 214], DARK = [40, 26, 62];
export const mul = (c, k) => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// a palm: a leaning trunk and nine fronds. `sway` fronds move with the wind and catch the sun on their right side
// (`lit`: the colour the low sun turns them; without it they only brighten).
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function palm(into, bx, by, h, len, trunk, leaf, lean, sway = true, lit = null) {
  const cx = bx + lean, cy = by - h;
  into.push({ t: 'line', x1: bx, y1: by, x2: bx + lean * 0.3, y2: by - h * 0.55, c: trunk, w: sway ? 3 : 1 });
  into.push({ t: 'line', x1: bx + lean * 0.3, y1: by - h * 0.55, x2: cx, y2: cy, c: trunk, w: sway ? 2 : 1 });
  for (let k = 0; k < 9; k++) {
    const th = 3.55 - (3.97 * k) / 8, dx = Math.cos(th), dy = -Math.sin(th), n = 7, L = len * (0.8 + 0.4 * ((k * 37) % 10) / 10);
    let px = cx, py = cy;
    for (let m = 1; m <= n; m++) {
      const s = m / n, x = cx + L * s * dx, y = cy + L * (s * dy + 0.3 * s * s);
      into.push({ t: 'line', x1: px, y1: py, x2: x, y2: y, c: !sway ? leaf : lit ? mix(leaf, lit, 0.18 + 0.72 * Math.max(0, dx) * (0.4 + 0.6 * s)) : mul(leaf, 1 + 0.9 * Math.max(0, dx) * s), w: sway && m < 5 ? 2 : 1, sway: sway ? s : 0 });
      if (sway && m > 1 && m < n) into.push({ t: 'line', x1: x, y1: y, x2: x, y2: y + 0.022 * Math.sin(Math.PI * s), c: [26, 44, 44], sway: s });
      px = x; py = y;
    }
  }
}

// the sky every outdoor scene shares: the dusk ramp, the sun on the horizon with its glow, a few stars, the gulf under it
export const sky = (horizon, sun) => [
  { t: 'sky', stops: SKY, y1: horizon },
  { t: 'glow', x: sun, y: horizon - 0.02, rx: 0.42, ry: 0.36, c: [255, 186, 92], k: 0.62 },
  { t: 'glow', x: sun, y: horizon, rx: 3, ry: 0.07, c: [255, 186, 92], k: 0.3 },
  { t: 'disc', x: sun, y: horizon - 0.012, r: 0.082, c: [255, 246, 214] },
  { t: 'stars', y1: 0.24, n: 0.012, seed: 77 },
  { t: 'water', y: horizon, h: 1 - horizon + 0.02, sun },
];

// a satellite dish seen from the side, turned up to the sky: a mast on a small foot, the bowl (a deep half oval, pale so
// it does not read as a moon), one arm out of its middle and the lit feed at the end of it. (x, y): the foot of the mast;
// h: the mast's height; R: half the bowl's width.
export function dish(out, x, y, h, R, lit) {
  const D = R * 0.66, k = Math.SQRT1_2, bx = x, by = y - h;                    // (bx, by): the back of the bowl, on top of the mast
  const cx = bx + D * k, cy = by - D * k;                                       // the middle of the rim
  const tx = cx + R * 0.8 * k, ty = cy - R * 0.8 * k;                           // the feed, out in front
  out.push({ t: 'poly', pts: [[x - R * 0.4, y], [x + R * 0.4, y], [x, y - R * 0.5]], c: [44, 36, 70] });
  out.push({ t: 'line', x1: x, y1: y, x2: bx, y2: by, c: [44, 36, 70], w: 2 });
  const pts = [];
  for (let q = 0; q <= 10; q++) { const a = Math.PI * q / 10, u = R * Math.cos(a), v = -D * Math.sin(a); pts.push([cx + u * k + v * k, cy + u * k - v * k]); }
  out.push({ t: 'poly', pts, c: [214, 206, 230] });
  out.push({ t: 'line', x1: cx, y1: cy, x2: tx, y2: ty, c: [150, 140, 176], w: 2 });
  out.push({ t: 'disc', x: tx, y: ty, r: Math.max(0.014, R * 0.16), c: [36, 72, 96], light: lit });
  // what it sends: two short arcs of dots going out from the feed, lit with it (the sign for a signal)
  for (const [rr, n] of [[R * 0.55, 3], [R * 0.95, 5]]) for (let q = 0; q < n; q++) { const a = (q - (n - 1) / 2) * (0.95 / (n - 1)) * 1.6, ux = Math.cos(a) * k - Math.sin(a) * k, uy = -Math.cos(a) * k - Math.sin(a) * k; out.push({ t: 'disc', x: tx + rr * ux, y: ty + rr * uy, r: 0.006, c: [30, 84, 104], light: lit }); }
}
