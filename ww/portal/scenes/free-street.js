// free-street.js: the scene data for Free Street's portal (12-06). An original dot-matrix street at dusk, same family as
// the hub's "gulf at dusk" (ww/dusk/scene.js: the palette, the sun, the mast with the cyan signal).
// DATA ONLY. Nothing here draws. A room is a list of layers (back to front), each a list of plain shapes in world units
// (1 unit = the height of the dot area, y down, x = 0 at the open door), plus lights, hotspots and the lit trail.
// ww/portal/portal.js turns it into dots on a 2D canvas today; the same lists can feed a WebGL or WebXR renderer later
// (every layer carries its depth).
// Shapes: rect, arch, disc, poly, line, sky, glow, stars, water, noise. `light: id` ties a shape to a light that can be
// switched; `ghost` shapes show only while their light is on. `sway` marks dots that move with the wind.
const SKY = [[0, 34, 24, 74], [0.3, 78, 46, 128], [0.55, 164, 62, 128], [0.75, 232, 98, 80], [0.9, 250, 150, 62], [1, 255, 196, 96]];
const WARM = [255, 206, 110], DOOR = [255, 226, 156], CYAN = [63, 230, 255], PINK = [255, 120, 170], CREAM = [255, 240, 214];
const GROUND = 0.8, HORIZON = 0.72, KERB = 0.856;
const SUN = 0.23;   // in the sky layer's own units: behind the roofs from the door, inside the arch once the walk reaches it
const mul = (c, k) => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const WALLS = [[176, 84, 88], [52, 112, 118], [190, 136, 62], [120, 92, 160], [196, 104, 120], [84, 78, 128], [206, 150, 112]];

export function street() {
  const lights = {}, items = [], fore = [], far = [], r = rng(1206);
  let wn = 0;
  const light = (id, c, on, o = {}) => { lights[id] = { c, on, ...o }; return id; };
  light('door', DOOR, true, { fixed: true, pulse: 0.16, bloom: 0.2 });
  light('shop', WARM, true, { fixed: true, pulse: 0.08, bloom: 0.13 });
  light('gate', CYAN, true, { fixed: true, pulse: 0.2, bloom: 0.1 });

  // ---- the street itself: pavement, kerb, road
  items.push({ t: 'rect', x: -6, y: GROUND, w: 12, h: KERB - GROUND, c: [98, 74, 104], c2: [74, 56, 88] });
  items.push({ t: 'rect', x: -6, y: KERB, w: 12, h: 0.012, c: [156, 122, 134] });
  items.push({ t: 'rect', x: -6, y: KERB + 0.012, w: 12, h: 1 - KERB, c: [40, 30, 58], c2: [22, 18, 38] });
  items.push({ t: 'noise', x: -6, y: GROUND, w: 12, h: 0.2, amt: 0.22, sx: 9, sy: 30, seed: 7 });

  // ---- a building: a wall, a cornice, a row or two of windows, and something on the ground floor
  function windows(x, w, top, rows, c) {
    const n = Math.max(2, Math.round(w / 0.105)), gap = w / n;
    for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) {
      const wx = x + gap * (i + 0.5) - 0.024, wy = top + 0.045 + k * 0.105;
      items.push({ t: 'rect', x: wx - 0.008, y: wy - 0.008, w: 0.064, h: 0.086, c: mul(c, 0.56) });
      items.push({ t: 'rect', x: wx, y: wy, w: 0.048, h: 0.07, c: [30, 26, 58], light: light(`w${wn++}`, r() < 0.5 ? WARM : CREAM, r() < 0.3) });
    }
  }
  function awning(x, w, y, c, c2) {
    items.push({ t: 'poly', pts: [[x, y], [x + w, y], [x + w + 0.016, y + 0.046], [x - 0.016, y + 0.046]], c, stripe: { c: c2, n: 2 } });
  }
  function wall(x, w, h, c) {
    const top = GROUND - h;
    items.push({ t: 'rect', x, y: top, w, h, c: mul(c, 1.04), c2: mul(c, 0.66) });
    items.push({ t: 'rect', x, y: top, w: 0.014, h, c: mul(c, 0.55) });
    items.push({ t: 'rect', x: x - 0.008, y: top - 0.014, w: w + 0.016, h: 0.022, c: mul(c, 1.32) });
    return top;
  }
  function plain(x, w, h, c, kind) {
    const top = wall(x, w, h, c), floors = h > 0.36 ? 2 : 1;
    windows(x + 0.02, w - 0.04, top, floors, c);
    const gy = GROUND - 0.15;
    if (kind === 0) {           // a closed shutter under an awning
      items.push({ t: 'rect', x: x + 0.05, y: gy + 0.03, w: w - 0.1, h: 0.12, c: mul(c, 0.5), stripeY: { c: mul(c, 0.4), n: 2 } });
      awning(x + 0.04, w - 0.08, gy - 0.016, [226, 208, 190], mul(c, 0.86));
    } else if (kind === 1) {    // a door with a lit pane over it, and one window
      items.push({ t: 'rect', x: x + 0.05, y: gy + 0.02, w: 0.07, h: 0.13, c: [34, 24, 50] });
      items.push({ t: 'rect', x: x + 0.06, y: gy + 0.03, w: 0.05, h: 0.026, c: [30, 26, 58], light: light(`w${wn++}`, WARM, r() < 0.5) });
      items.push({ t: 'rect', x: x + 0.16, y: gy + 0.03, w: w - 0.22, h: 0.085, c: [30, 26, 58], light: light(`w${wn++}`, CREAM, r() < 0.3) });
    } else {                    // a café window with a striped awning
      items.push({ t: 'rect', x: x + 0.04, y: gy + 0.035, w: w - 0.08, h: 0.095, c: [30, 26, 58], light: light(`w${wn++}`, WARM, r() < 0.45) });
      awning(x + 0.03, w - 0.06, gy - 0.012, mul(c, 1.3), [240, 224, 206]);
    }
    if (r() < 0.5) items.push({ t: 'rect', x: x + w * (0.2 + 0.5 * r()), y: top - 0.05, w: 0.05, h: 0.04, c: [40, 28, 60] });   // a water tank on the roof
    if (r() < 0.35) items.push({ t: 'line', x1: x + w * 0.8, y1: top - 0.014, x2: x + w * 0.8, y2: top - 0.09, c: [30, 22, 50] });   // an aerial
  }

  // the three buildings the path runs past, placed by hand (the narrow gaps between them are dark alleys)
  for (const ax of [-0.21, 0.165]) items.push({ t: 'rect', x: ax, y: GROUND - 0.3, w: 0.045, h: 0.3, c: [34, 24, 52], c2: [24, 18, 40] });
  plain(-0.86, 0.33, 0.4, WALLS[4], 1);
  plain(-0.53, 0.33, 0.26, WALLS[5], 0);
  { // the door: the brightest thing on the street
    const c = WALLS[0], top = wall(-0.17, 0.34, 0.37, c);
    for (const wx of [-0.135, 0.087]) {
      items.push({ t: 'rect', x: wx - 0.008, y: top + 0.042, w: 0.064, h: 0.086, c: mul(c, 0.56) });
      items.push({ t: 'rect', x: wx, y: top + 0.05, w: 0.048, h: 0.07, c: [30, 26, 58], light: light(`w${wn++}`, WARM, wx > 0) });
    }
    items.push({ t: 'disc', x: 0, y: top + 0.085, r: 0.036, c: mul(c, 0.56) });
    items.push({ t: 'disc', x: 0, y: top + 0.085, r: 0.026, c: [30, 26, 58], light: light(`w${wn++}`, CREAM, true) });
    items.push({ t: 'arch', x: -0.066, y: GROUND - 0.196, w: 0.132, h: 0.196, c: mul(c, 0.5) });               // the frame
    items.push({ t: 'arch', x: -0.05, y: GROUND - 0.18, w: 0.1, h: 0.18, c: [60, 30, 44], light: 'door' });       // the open doorway
    items.push({ t: 'rect', x: -0.05, y: GROUND - 0.18, w: 0.022, h: 0.18, c: [70, 36, 40], clip: 'arch', ax: -0.05, ay: GROUND - 0.18, aw: 0.1, ah: 0.18 });   // the door leaf, swung in
    items.push({ t: 'poly', ghost: true, light: 'door', a: 0.55, pts: [[-0.05, GROUND], [0.05, GROUND], [0.15, 0.93], [-0.15, 0.93]] });   // its light on the ground
    items.push({ t: 'rect', x: -0.08, y: GROUND - 0.006, w: 0.16, h: 0.014, c: [170, 132, 140] });              // the step
    for (const lx of [-0.094, 0.094]) {
      items.push({ t: 'rect', x: lx - 0.008, y: GROUND - 0.15, w: 0.016, h: 0.03, c: [36, 26, 52] });
      items.push({ t: 'rect', x: lx - 0.008, y: GROUND - 0.14, w: 0.016, h: 0.014, c: [60, 44, 60], light: light(lx < 0 ? 'lanternL' : 'lanternR', WARM, true, { bloom: 0.05 }) });
    }
  }
  { // the guide shop: a wide lit window with the guide cards in it
    const c = WALLS[1], top = wall(0.2, 0.32, 0.28, c);
    windows(0.22, 0.28, top - 0.012, 1, c);
    items.push({ t: 'rect', x: 0.242, y: 0.602, w: 0.236, h: 0.172, c: mul(c, 0.5) });
    items.push({ t: 'rect', x: 0.25, y: 0.61, w: 0.22, h: 0.156, c: [48, 40, 66], light: 'shop' });
    const cards = [[255, 138, 122], [201, 167, 235], [63, 200, 220], [255, 158, 199], [255, 200, 162], [142, 124, 195]];
    cards.forEach((cc, i) => items.push({ t: 'rect', x: 0.262 + (i % 3) * 0.07, y: 0.624 + Math.floor(i / 3) * 0.07, w: 0.05, h: 0.052, c: cc, keep: true }));
    awning(0.235, 0.25, 0.556, [240, 224, 206], [226, 110, 110]);
    items.push({ t: 'poly', ghost: true, light: 'shop', a: 0.3, pts: [[0.25, GROUND], [0.47, GROUND], [0.52, 0.9], [0.2, 0.9]] });
  }
  { // the way on: a low sea wall, the gulf behind it, and a lit arch
    items.push({ t: 'rect', x: 0.52, y: GROUND - 0.05, w: 0.47, h: 0.05, c: [58, 40, 76], c2: [44, 32, 62] });
    items.push({ t: 'rect', x: 0.52, y: GROUND - 0.056, w: 0.47, h: 0.012, c: [96, 70, 104] });
    for (const px of [0.63, 0.905]) items.push({ t: 'rect', x: px, y: GROUND - 0.3, w: 0.024, h: 0.3, c: [36, 26, 54] });
    items.push({ t: 'ring', x: 0.779, y: GROUND - 0.3, r: 0.15, w: 0.02, c: [30, 60, 76], light: 'gate', half: true });
    for (const px of [0.634, 0.909]) items.push({ t: 'rect', x: px, y: GROUND - 0.3, w: 0.016, h: 0.3, c: [30, 60, 76], light: 'gate' });
    items.push({ t: 'poly', ghost: true, light: 'gate', a: 0.2, pts: [[0.66, GROUND], [0.9, GROUND], [0.96, 0.9], [0.6, 0.9]] });
  }
  // the rest of the street, both ways, from a seed
  for (let x = 0.99; x < 5.2;) { const w = 0.26 + 0.12 * r(); plain(x, w, 0.22 + 0.2 * r(), WALLS[Math.floor(r() * WALLS.length)], Math.floor(r() * 3)); x += w + (r() < 0.3 ? 0.03 : 0); }
  for (let x = -0.89; x > -5.2;) { const w = 0.26 + 0.12 * r(); x -= w; plain(x, w, 0.22 + 0.2 * r(), WALLS[Math.floor(r() * WALLS.length)], Math.floor(r() * 3)); if (r() < 0.3) x -= 0.03; }

  // ---- far away (moves less): a spit of palms, and the headland with the hub's mast and its cyan signal
  const DARK = [40, 26, 62];
  far.push({ t: 'poly', pts: [[0.24, HORIZON], [0.3, HORIZON - 0.03], [0.42, HORIZON - 0.045], [0.56, HORIZON - 0.04], [0.74, HORIZON - 0.05], [1.3, HORIZON - 0.04], [1.3, HORIZON + 0.1], [0.24, HORIZON + 0.1]], c: DARK });
  far.push({ t: 'line', x1: 0.4, y1: HORIZON - 0.045, x2: 0.4, y2: HORIZON - 0.2, c: [30, 22, 50] });
  far.push({ t: 'rect', x: 0.415, y: HORIZON - 0.075, w: 0.05, h: 0.032, c: [34, 24, 52] });
  far.push({ t: 'rect', x: 0.43, y: HORIZON - 0.066, w: 0.012, h: 0.012, c: WARM });
  far.push({ t: 'disc', x: 0.4, y: HORIZON - 0.21, r: 0.011, c: [36, 72, 96], light: light('signal', CYAN, true, { fixed: true, blink: 5, bloom: 0.06 }) });
  far.push({ t: 'poly', pts: [[-1.5, HORIZON + 0.1], [-1.5, HORIZON - 0.03], [-0.9, HORIZON - 0.035], [-0.55, HORIZON - 0.02], [-0.42, HORIZON], [-0.42, HORIZON + 0.1]], c: DARK });
  for (const [px, ph] of [[-0.62, 0.13], [-0.74, 0.17], [-0.95, 0.12], [-1.2, 0.16], [0.9, 0.14], [1.1, 0.11]]) palm(far, px, HORIZON - 0.03, ph, 0.07, DARK, DARK, px > 0 ? 0.02 : -0.02, false);

  // ---- up close (moves most): street lamps with a string of bulbs between them, a palm
  function palm(into, bx, by, h, len, trunk, leaf, lean, sway = true) {
    const cx = bx + lean, cy = by - h;
    into.push({ t: 'line', x1: bx, y1: by, x2: bx + lean * 0.3, y2: by - h * 0.55, c: trunk, w: sway ? 3 : 1 });
    into.push({ t: 'line', x1: bx + lean * 0.3, y1: by - h * 0.55, x2: cx, y2: cy, c: trunk, w: sway ? 2 : 1 });
    for (let k = 0; k < 9; k++) {
      const th = 3.55 - (3.97 * k) / 8, dx = Math.cos(th), dy = -Math.sin(th), n = 7, L = len * (0.8 + 0.4 * ((k * 37) % 10) / 10);
      let px = cx, py = cy;
      for (let m = 1; m <= n; m++) {
        const s = m / n, x = cx + L * s * dx, y = cy + L * (s * dy + 0.3 * s * s);
        into.push({ t: 'line', x1: px, y1: py, x2: x, y2: y, c: sway ? mul(leaf, 1 + 0.9 * Math.max(0, dx) * s) : leaf, w: sway && m < 5 ? 2 : 1, sway: sway ? s : 0 });
        if (sway && m > 1 && m < n) into.push({ t: 'line', x1: x, y1: y, x2: x, y2: y + 0.022 * Math.sin(Math.PI * s), c: [26, 44, 44], sway: s });
        px = x; py = y;
      }
    }
  }
  const POLE = [24, 18, 40], BULBS = [WARM, PINK, CYAN, CREAM];
  const lamps = [];
  for (let k = -5; k <= 5; k++) lamps.push(-0.34 + 0.9 * k);
  let bn = 0;
  lamps.forEach((lx, k) => {
    fore.push({ t: 'line', x1: lx, y1: 0.955, x2: lx, y2: 0.3, c: POLE, w: 2 });
    fore.push({ t: 'rect', x: lx - 0.014, y: 0.94, w: 0.036, h: 0.03, c: POLE });
    fore.push({ t: 'line', x1: lx, y1: 0.3, x2: lx + 0.07, y2: 0.286, c: POLE, w: 2 });
    fore.push({ t: 'rect', x: lx + 0.046, y: 0.288, w: 0.05, h: 0.018, c: POLE });
    const id = light(`lamp${k}`, [255, 214, 140], true, { level: 0.75, bloom: 0.14 });
    fore.push({ t: 'rect', x: lx + 0.052, y: 0.306, w: 0.038, h: 0.016, c: [70, 54, 70], light: id });
    fore.push({ t: 'poly', ghost: true, light: id, a: 0.1, pts: [[lx + 0.052, 0.322], [lx + 0.09, 0.322], [lx + 0.24, 0.955], [lx - 0.1, 0.955]] });
    if (k < lamps.length - 1) {   // the string of bulbs to the next lamp: tap one and the light runs along it
      const x2 = lamps[k + 1], n = 13, chain = `string${k}`;
      let px = lx, py = 0.32;
      for (let m = 1; m <= n; m++) {
        const s = m / n, x = lx + (x2 - lx) * s, y = 0.32 + 0.3 * s * (1 - s);
        fore.push({ t: 'line', x1: px, y1: py, x2: x, y2: y, c: [34, 24, 54] });
        if (m < n) fore.push({ t: 'disc', x, y: y + 0.014, r: 0.0105, c: [86, 62, 96], light: light(`b${bn}`, BULBS[bn++ % 4], false, { chain, at: m }) });
        px = x; py = y;
      }
    }
  });
  for (const px of [-0.78, 1.34, -2.5, 3.1]) palm(fore, px, 0.99, 0.74, 0.19, [44, 28, 46], [40, 70, 50], 0.07);
  return {
    id: 'street', name: 'free.street', status: true,
    cam: { min: -0.28, max: 0.82, start: 0 },
    lights,
    layers: [
      { id: 'sky', depth: 0.05, fill: true, items: [
        { t: 'sky', stops: SKY, y1: HORIZON },
        { t: 'glow', x: SUN, y: HORIZON - 0.02, rx: 0.42, ry: 0.36, c: [255, 186, 92], k: 0.62 },
        { t: 'glow', x: SUN, y: HORIZON, rx: 3, ry: 0.07, c: [255, 186, 92], k: 0.3 },
        { t: 'disc', x: SUN, y: HORIZON - 0.012, r: 0.082, c: [255, 246, 214] },
        { t: 'stars', y1: 0.24, n: 0.012, seed: 77 },
        { t: 'water', y: HORIZON, h: 0.3, sun: SUN },
      ] },
      { id: 'clouds', depth: 0.1, drift: 0.012, clouds: { y0: 0.04, y1: HORIZON - 0.06, period: 4, seed: 11 }, items: [] },
      { id: 'far', depth: 0.3, items: far },
      { id: 'street', depth: 1, items },
      { id: 'near', depth: 1.6, items: fore },
    ],
    // where a tap goes somewhere. Rects are in the 'street' layer's units.
    hotspots: [
      { id: 'door', x: -0.05, y: GROUND - 0.18, w: 0.1, h: 0.18, label: 'start here', at: [0, GROUND - 0.25], light: 'door', flash: DOOR },
      { id: 'guide', x: 0.25, y: 0.61, w: 0.22, h: 0.156, label: 'first guide', at: [0.36, 0.53], light: 'shop', flash: WARM },
      { id: 'lab', x: 0.63, y: GROUND - 0.42, w: 0.3, h: 0.42, label: 'the lab', at: [0.779, GROUND - 0.5], light: 'gate', flash: CYAN },
    ],
    // the lit trail on the ground: trail[i] leads to hotspots[i]
    trail: [
      [[-0.44, 0.93], [-0.2, 0.93], [-0.06, 0.9], [0, 0.82]],
      [[0, 0.83], [0.12, 0.89], [0.28, 0.89], [0.36, 0.82]],
      [[0.36, 0.83], [0.48, 0.89], [0.68, 0.89], [0.779, 0.82]],
    ],
  };
}

// inside the door: a small warm room. The doorway on the left leads back out to the street.
export function inside() {
  const lights = {}, items = [], near = [];
  const light = (id, c, on, o = {}) => { lights[id] = { c, on, ...o }; return id; };
  const FLOOR = 0.8;
  items.push({ t: 'rect', x: -6, y: 0, w: 12, h: FLOOR, c: [92, 50, 64], c2: [64, 38, 58] });
  items.push({ t: 'noise', x: -6, y: 0, w: 12, h: FLOOR, amt: 0.14, sx: 5, sy: 14, seed: 3 });
  items.push({ t: 'rect', x: -6, y: FLOOR, w: 12, h: 0.03, c: [150, 104, 84] });
  items.push({ t: 'rect', x: -6, y: FLOOR + 0.03, w: 12, h: 0.2, c: [122, 82, 70], c2: [80, 54, 60], stripe: { c: [104, 70, 64], n: 6 } });
  // the doorway back to the street: dusk outside
  items.push({ t: 'arch', x: -1.13, y: 0.14, w: 0.46, h: FLOOR - 0.14, c: [44, 26, 44] });
  items.push({ t: 'arch', x: -1.09, y: 0.18, w: 0.38, h: FLOOR - 0.18, c: [120, 56, 124], c2: [250, 150, 62], light: light('out', [255, 190, 120], true, { fixed: true, pulse: 0.1, level: 0.25 }) });
  items.push({ t: 'rect', x: -0.96, y: 0.5, w: 0.03, h: 0.3, c: [30, 20, 44], keep: true });
  items.push({ t: 'rect', x: -0.96, y: 0.48, w: 0.09, h: 0.03, c: [30, 20, 44], keep: true });
  items.push({ t: 'poly', ghost: true, light: 'out', a: 0.5, pts: [[-1.09, FLOOR], [-0.71, FLOOR], [-0.5, 1], [-1.3, 1]] });
  // shelves of guides: every spine is a light
  const C = [[255, 138, 122], [201, 167, 235], [63, 200, 220], [255, 158, 199], [255, 200, 162], [142, 124, 195]];
  let n = 0;
  for (let s = 0; s < 3; s++) {
    const sy = 0.22 + s * 0.19;
    items.push({ t: 'rect', x: -0.42, y: sy + 0.13, w: 1.9, h: 0.03, c: [50, 30, 46] });
    for (let k = 0; k < 19; k++) {
      if ((k * 7 + s * 3) % 11 === 0) continue;
      const h = 0.09 + 0.035 * ((k * 5 + s) % 3);
      items.push({ t: 'rect', x: -0.38 + k * 0.096, y: sy + 0.13 - h, w: 0.07, h, c: mul(C[(k + s * 2) % 6], 0.42), light: light(`g${n++}`, C[(k + s * 2) % 6], (k + s) % 4 === 0) });
    }
  }
  for (const lx of [-0.2, 0.55, 1.3]) {
    near.push({ t: 'line', x1: lx, y1: 0, x2: lx, y2: 0.1, c: [30, 20, 40] });
    near.push({ t: 'poly', pts: [[lx - 0.05, 0.16], [lx - 0.02, 0.1], [lx + 0.02, 0.1], [lx + 0.05, 0.16]], c: [40, 26, 48] });
    const id = light(`p${lx}`, [255, 220, 150], true, { bloom: 0.22, level: 0.9 });
    near.push({ t: 'rect', x: lx - 0.03, y: 0.16, w: 0.06, h: 0.035, c: [80, 60, 70], light: id });
    near.push({ t: 'poly', ghost: true, light: id, a: 0.13, pts: [[lx - 0.03, 0.195], [lx + 0.03, 0.195], [lx + 0.34, 1], [lx - 0.34, 1]] });
  }
  return {
    id: 'inside', name: 'free.street / inside', status: true,
    cam: { min: -0.5, max: 0.6, start: 0 },
    lights,
    layers: [{ id: 'room', depth: 1, fill: true, items }, { id: 'near', depth: 1.5, items: near }],
    hotspots: [{ id: 'out', x: -1.09, y: 0.18, w: 0.38, h: FLOOR - 0.18, label: 'street', at: [-0.9, 0.1], light: 'out', flash: [255, 190, 120] }],
    trail: [],
  };
}

export const rooms = { street, inside };
