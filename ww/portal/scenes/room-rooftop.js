// room-rooftop.js: the rooftop (the format: rooms.js, kit.js)
import { WARM, CYAN, PINK, mul, rng, dish } from './kit.js';
import { start, thing, lock, hatch } from './room-kit.js';
// ---- the rooftop (12-07, owner: "all three ideas combined"): three parts in a row on the roof, walked by the finger or
// through the archways (`pan`): the NIGHTCLUB (x around 0: the DJ booth = the lesson, a dance floor, the terminal, the
// hatch down), the SKY LOUNGE (around LOUNGE: an infinity pool on the edge, two fire pits, the gold case = every guide),
// the VIP HELIPAD (around PAD: a helicopter on the pad, lasers into the sky, the dish = the way UP). Behind it all, an
// extreme neon skyline with searchlights, on layers of their own that slide slower than the roof.
export const ROOF_VIEWS = [0, 1.05, 2.1];
export function rooftop() {
  const R = start(), rnd = rng(23), DECK = 0.8, [, LOUNGE, PAD] = ROOF_VIEWS;
  const sky = [], city = [], near = [];
  const NEONS = [[255, 60, 170], [60, 230, 255], [170, 90, 255], [255, 200, 80], [90, 255, 170]];
  // ==== the sky (barely moves): deep night going magenta at the horizon, stars, searchlights sweeping up
  sky.push({ t: 'sky', stops: [[0, 4, 4, 16], [0.5, 22, 10, 52], [0.8, 80, 20, 96], [1, 150, 40, 120]], y1: 0.5 }, { t: 'stars', y1: 0.25, n: 0.03, seed: 12 });
  sky.push({ t: 'rect', x: -3, y: 0.5, w: 6, h: 0.6, c: [40, 14, 60] });   // (under the skyline: the back layer has no holes)
  for (const [k, bx, lean] of [[0, -0.3, -0.45], [1, 0.06, 0.3], [2, 0.4, 0.7]]) {   // three searchlights from the city below, pale at the bottom, fading up into the night
    const id = R.light(`search${k}`, [200, 205, 255], true, { fixed: true, pulse: 0.3, level: 0.1 });
    sky.push({ t: 'poly', c: [12, 8, 30], c2: [62, 54, 112], light: id, pts: [[bx - 0.005, 0.5], [bx + 0.005, 0.5], [bx + lean + 0.035, -1.6], [bx + lean - 0.035, -1.6]] });
  }
  sky.push({ t: 'rect', x: -3, y: 0.5, w: 6, h: 0.6, c: [40, 14, 60] });   // (under the skyline: the back layer has no holes)
  for (let k = 0; k < 5; k++) {
    const bx = -0.5 + k * 0.32, lean = (k % 2 ? 1 : -1) * (0.15 + 0.1 * k), id = R.light(`search${k}`, [190, 210, 255], true, { fixed: true, pulse: 0.3, level: 0.28 });
    sky.push({ t: 'poly', c: [20, 12, 44], light: id, pts: [[bx - 0.006, 0.5], [bx + 0.006, 0.5], [bx + lean + 0.03, -1.6], [bx + lean - 0.03, -1.6]] });   // a thin pale beam (a ghost with no colour would paint the base grey)
  }
  // ==== the skyline (slower than the roof): towers in neon outline, lit windows, spires with blinking tips
  for (let k = 0; k < 26; k++) {
    const x = -0.55 + k * 0.075 + 0.02 * rnd(), h = 0.12 + 0.42 * rnd() * rnd() + (k % 7 === 3 ? 0.3 : 0), w = 0.05 + 0.03 * rnd(), c = NEONS[k % 5];
    const top = 0.52 - h, id = R.light(`tower${k}`, c, true, { fixed: true, pulse: 0.12 + 0.1 * rnd(), bloom: k % 7 === 3 ? 0.08 : 0 });
    city.push({ t: 'rect', x, y: top, w, h: h + 0.04, c: [18, 12, 38], c2: [10, 8, 26] });
    city.push({ t: 'rect', x, y: top, w, h: 0.006, c: mul(c, 0.4), light: id }, { t: 'rect', x, y: top, w: 0.005, h, c: mul(c, 0.3), light: id }, { t: 'rect', x: x + w - 0.005, y: top, w: 0.005, h, c: mul(c, 0.3), light: id });
    for (let j = top + 0.03; j < 0.5; j += 0.03) for (let i = x + 0.012; i < x + w - 0.012; i += 0.018) if (rnd() < 0.45) city.push({ t: 'rect', x: i, y: j, w: 0.008, h: 0.01, c: mul(rnd() < 0.7 ? WARM : c, 0.7) });
    if (k % 7 === 3) { city.push({ t: 'line', x1: x + w / 2, y1: top, x2: x + w / 2, y2: top - 0.12, c: [60, 50, 90] }); city.push({ t: 'disc', x: x + w / 2, y: top - 0.12, r: 0.008, c: [255, 60, 60], light: R.light(`tip${k}`, [255, 60, 60], true, { fixed: true, blink: 4, bloom: 0.05 }) }); }
  }
  // ==== the roof: the parapet and the deck, one long stretch
  R.wall.push({ t: 'rect', x: -3, y: 0.5, w: 6, h: 0.03, c: [110, 84, 130] }, { t: 'rect', x: -3, y: 0.53, w: 6, h: DECK - 0.53, c: [40, 30, 70], c2: [28, 22, 54], stripe: { c: [34, 26, 62], n: 9 } });
  R.wall.push({ t: 'rect', x: -3, y: DECK, w: 6, h: 0.022, c: [96, 76, 124] }, { t: 'rect', x: -3, y: DECK + 0.022, w: 6, h: 0.3, c: [34, 28, 64], c2: [20, 16, 42] });
  const arch = (x, hid, label, to, c) => {   // a lit archway to the next part: string lights round it
    const id = R.light(`arch${to}`, c, true, { fixed: true, pulse: 0.1, bloom: 0.08 });
    R.things.push({ t: 'arch', x, y: 0.22, w: 0.13, h: 0.58, c: [24, 18, 44] });
    for (let q = 0; q <= 14; q++) { const a = Math.PI * q / 14, px = x + 0.065 - 0.065 * Math.cos(a), py = 0.285 - 0.065 * Math.sin(a); R.things.push({ t: 'disc', x: px, y: py, r: 0.006, c: mul(c, 0.5), light: id }); }
    for (let y = 0.3; y < 0.8; y += 0.04) for (const px of [x, x + 0.13]) R.things.push({ t: 'disc', x: px, y, r: 0.006, c: mul(c, 0.5), light: id });
    R.hotspots.push({ id: hid, kind: 'pan', pan: to, label, x: x - 0.01, y: 0.2, w: 0.15, h: 0.6, at: [x + 0.065, 0.19], light: id, flash: c });
  };

  // ==== THE NIGHTCLUB (around 0) ===============================================================================
  // the dance floor: tiles in three colours that take turns
  for (let i = 0; i < 14; i++) for (let j = 0; j < 4; j++) {
    const k = (i + j * 2) % 3, id = R.light(`floor${k}`, [[255, 60, 170], [60, 230, 255], [170, 90, 255]][k], true, { fixed: true, pulse: 0.5, level: 0.55 });
    R.wall.push({ t: 'rect', x: -0.42 + i * 0.06 + 0.004, y: 0.63 + j * 0.043 + 0.004, w: 0.052, h: 0.035, c: [30, 22, 52], light: id });
  }
  // the DJ booth: the decks are the lesson; speaker stacks either side
  const dj = R.light('l1', [255, 80, 200], false, { fixed: true, pulse: 0.1, bloom: 0.12 }), BX = -0.13, BY = 0.42;
  for (const sx of [BX - 0.1, BX + 0.3]) { R.things.push({ t: 'rect', x: sx, y: 0.22, w: 0.085, h: 0.4, c: [16, 12, 28] }); for (const sy of [0.29, 0.43, 0.55]) R.things.push({ t: 'disc', x: sx + 0.0425, y: sy, r: 0.03, c: [44, 36, 70] }, { t: 'disc', x: sx + 0.0425, y: sy, r: 0.01, c: [90, 80, 120] }); }
  R.things.push({ t: 'rect', x: BX, y: BY, w: 0.26, h: 0.2, c: [58, 30, 84], c2: [30, 16, 48], stripe: { c: [48, 24, 70], n: 3 } });   // the booth's front, padded
  R.things.push({ t: 'rect', x: BX, y: BY + 0.06, w: 0.26, h: 0.012, c: [255, 60, 170], light: R.light('booth', [255, 60, 170], true, { fixed: true, pulse: 0.2, bloom: 0.06 }) });
  R.things.push({ t: 'rect', x: BX - 0.01, y: BY - 0.012, w: 0.28, h: 0.014, c: [90, 80, 120] });
  for (const dx of [0.06, 0.2]) R.things.push({ t: 'disc', x: BX + dx, y: BY - 0.035, r: 0.035, c: [60, 30, 70], light: dj }, { t: 'disc', x: BX + dx, y: BY - 0.035, r: 0.008, c: [20, 14, 34], keep: true });
  R.things.push({ t: 'poly', ghost: true, light: dj, a: 0.25, pts: [[BX, BY - 0.07], [BX + 0.26, BY - 0.07], [BX + 0.4, -0.5], [BX - 0.14, -0.5]] });
  thing(R, 'l1', 'lesson', BX - 0.01, BY - 0.09, 0.28, 0.17, dj, [255, 80, 200], { n: 1 });
  lock(R, -0.4, 0.2);
  hatch(R, 'the studio', PINK);
  arch(0.28, 'to-lounge', 'lounge \u2192', LOUNGE, [255, 200, 80]);

  // ==== THE SKY LOUNGE (around LOUNGE) ===============================================================================
  arch(LOUNGE - 0.41, 'to-club', '\u2190 club', 0, [255, 60, 170]);
  // the infinity pool: its far edge is the roof's edge, so the water runs into the skyline
  const pool = R.light('pool', [60, 230, 255], true, { fixed: true, pulse: 0.08, bloom: 0.05 });
  R.things.push({ t: 'rect', x: LOUNGE - 0.28, y: 0.5, w: 0.62, h: 0.1, c: [20, 90, 120], c2: [10, 50, 80], light: pool });
  for (let q = 0; q < 9; q++) R.things.push({ t: 'rect', x: LOUNGE - 0.26 + q * 0.07, y: 0.52 + (q % 3) * 0.022, w: 0.03, h: 0.005, c: [150, 240, 255], keep: true });   // the shimmer
  R.things.push({ t: 'rect', x: LOUNGE - 0.28, y: 0.6, w: 0.62, h: 0.012, c: [210, 220, 240] });
  // the fire pits
  for (const [fx, k] of [[LOUNGE - 0.2, 1], [LOUNGE + 0.22, 2]]) {
    const id = R.light(`fire${k}`, [255, 150, 50], true, { fixed: true, pulse: 0.25, buzz: 0.08, bloom: 0.14 });
    R.things.push({ t: 'poly', pts: [[fx - 0.06, 0.7], [fx + 0.06, 0.7], [fx + 0.045, 0.745], [fx - 0.045, 0.745]], c: [70, 60, 80] });
    for (const [dx, h] of [[-0.03, 0.05], [-0.01, 0.08], [0.012, 0.065], [0.032, 0.045]]) R.things.push({ t: 'poly', pts: [[fx + dx - 0.014, 0.7], [fx + dx + 0.014, 0.7], [fx + dx + 0.002, 0.7 - h]], c: [180, 70, 20], light: id });
    R.things.push({ t: 'poly', ghost: true, light: id, a: 0.3, pts: [[fx - 0.12, 0.745], [fx + 0.12, 0.745], [fx + 0.2, 0.84], [fx - 0.2, 0.84]] });
  }
  // the low table and on it the gold case: every guide
  const gc = R.light('g1', [255, 205, 96], false, { fixed: true, pulse: 0.1, bloom: 0.12 }), CX = LOUNGE - 0.05;
  R.things.push({ t: 'rect', x: CX - 0.04, y: 0.74, w: 0.18, h: 0.016, c: [200, 170, 120] }, { t: 'rect', x: CX, y: 0.756, w: 0.012, h: 0.05, c: [90, 70, 60] }, { t: 'rect', x: CX + 0.088, y: 0.756, w: 0.012, h: 0.05, c: [90, 70, 60] });
  R.things.push({ t: 'rect', x: CX - 0.005, y: 0.69, w: 0.11, h: 0.05, c: [120, 90, 40], light: gc }, { t: 'rect', x: CX + 0.035, y: 0.68, w: 0.03, h: 0.012, c: [160, 120, 50], light: gc });
  thing(R, 'g1', 'files', CX - 0.05, 0.64, 0.2, 0.17, gc, [255, 205, 96]);
  arch(LOUNGE + 0.28, 'to-helipad', 'helipad \u2192', PAD, [60, 230, 255]);

  // ==== THE VIP HELIPAD (around PAD) =================================================================================
  arch(PAD - 0.41, 'back-lounge', '\u2190 lounge', LOUNGE, [255, 200, 80]);
  // the pad: a dark disc seen low, a yellow ring and the H
  R.things.push({ t: 'poly', pts: [[PAD - 0.32, 0.72], [PAD - 0.2, 0.6], [PAD + 0.2, 0.6], [PAD + 0.32, 0.72], [PAD + 0.2, 0.8], [PAD - 0.2, 0.8]], c: [50, 48, 64] });
  const padL = R.light('pad', [255, 220, 80], true, { fixed: true, pulse: 0.1 });
  for (let q = 0; q < 24; q++) { const a = 2 * Math.PI * q / 24; R.things.push({ t: 'disc', x: PAD + 0.24 * Math.cos(a), y: 0.7 + 0.08 * Math.sin(a), r: 0.007, c: [140, 120, 40], light: padL }); }
  R.things.push({ t: 'rect', x: PAD - 0.06, y: 0.67, w: 0.014, h: 0.06, c: [230, 220, 200] }, { t: 'rect', x: PAD + 0.046, y: 0.67, w: 0.014, h: 0.06, c: [230, 220, 200] }, { t: 'rect', x: PAD - 0.046, y: 0.694, w: 0.092, h: 0.012, c: [230, 220, 200] });
  // the helicopter on it: black and gold, its canopy lit, rotors over it, its lights blinking
  const HX = PAD + 0.04, HY = 0.56, Z = 1.4, P = (dx, dy) => [HX - dx * Z, HY + dy * Z];   // (nose to the right, its tail away from the dish)
  const rim = R.light('heli', [255, 205, 96], true, { fixed: true, pulse: 0.08, level: 0.85 }), cab = R.light('cabin', [120, 220, 255], true, { fixed: true, pulse: 0.1, bloom: 0.05 });
  R.things.push({ t: 'poly', pts: [P(-0.1, 0.07), P(-0.08, -0.01), P(0.02, -0.04), P(0.12, -0.03), P(0.14, 0.02), P(0.12, 0.08)], c: [14, 12, 22] });
  R.things.push({ t: 'poly', pts: [P(-0.085, 0.035), P(-0.07, 0), P(-0.02, -0.012), P(-0.02, 0.035)], c: [30, 60, 90], light: cab });                       // the canopy
  R.things.push({ t: 'poly', pts: [P(-0.09, 0.042), P(0.13, 0.042), P(0.13, 0.052), P(-0.09, 0.052)], c: [140, 110, 50], light: rim });                     // the gold stripe
  R.things.push({ t: 'poly', pts: [P(0.13, 0), P(0.32, -0.015), P(0.32, 0.005), P(0.13, 0.035)], c: [14, 12, 22] });                                        // the tail
  R.things.push({ t: 'poly', pts: [P(0.33, -0.06), P(0.3, -0.06), P(0.3, 0.01), P(0.33, 0.01)], c: [24, 20, 34] });
  R.things.push({ t: 'line', x1: P(0.14, 0)[0], y1: P(0, 0.1)[1], x2: P(-0.08, 0)[0], y2: P(0, 0.1)[1], c: [120, 116, 140], w: 2 });                       // the skids
  for (const dx of [-0.04, 0.08]) R.things.push({ t: 'line', x1: P(dx, 0)[0], y1: P(0, 0.075)[1], x2: P(dx - 0.01, 0)[0], y2: P(0, 0.1)[1], c: [120, 116, 140] });
  R.things.push({ t: 'poly', pts: [P(0.03, -0.065), P(0.012, -0.065), P(0.012, -0.04), P(0.03, -0.04)], c: [40, 36, 50] });                                   // the mast
  R.things.push({ t: 'line', x1: P(0.26, 0)[0], y1: P(0, -0.072)[1], x2: P(-0.22, 0)[0], y2: P(0, -0.07)[1], c: [190, 186, 210], light: rim, w: 2 });                    // the rotor
  R.things.push({ t: 'disc', x: P(-0.095, 0)[0], y: P(0, 0.05)[1], r: 0.01, c: [255, 60, 60], light: R.light('navR', [255, 60, 60], true, { fixed: true, blink: 6, bloom: 0.06 }) });
  R.things.push({ t: 'disc', x: P(0.33, 0)[0], y: P(0, -0.06)[1], r: 0.01, c: [60, 255, 120], light: R.light('navG', [60, 255, 120], true, { fixed: true, blink: 5, bloom: 0.06 }) });
  // lasers from the pad's edge into the sky
  for (let k = 0; k < 6; k++) {
    const x0 = k < 3 ? PAD - 0.3 : PAD + 0.3, c = [[60, 255, 120], [255, 60, 170], [60, 230, 255]][k % 3], id = R.light(`laser${k}`, c, true, { fixed: true, blink: 3 + k, bloom: 0.03 });
    R.things.push({ t: 'line', x1: x0, y1: 0.7, x2: x0 + (k < 3 ? -0.5 + 0.35 * k : -0.2 + 0.35 * (k - 3)), y2: -1.8, c: mul(c, 0.25), light: id });   // from the pad's two ends, fanned
  }
  // the dish on the pad's far corner: UP, to the night sky
  const up = R.light('up', CYAN, true, { fixed: true, blink: 5, bloom: 0.16, level: 0.95 });
  dish(R.things, PAD + 0.27, 0.6, 0.11, 0.08, up);
  R.hotspots.push({ id: 'up', kind: 'up', label: '\u2191 the sky', x: PAD + 0.2, y: 0.3, w: 0.16, h: 0.34, at: [PAD + 0.27, 0.27], light: up, flash: CYAN });

  // ==== near you: string lights the whole way, the club's rope, a lounge chair, the pad's edge lights
  for (let k = 0; k < 26; k++) {
    const x = -0.55 + k * 0.125 * 1.3, y = -0.52 + 0.06 * Math.sin((k % 4) / 3 * Math.PI), id = R.light(`s${k % 4}`, k % 2 ? WARM : PINK, true, { fixed: true, pulse: 0.2, bloom: 0.1 });
    if (k) near.push({ t: 'line', x1: x - 0.1625, y1: -0.52 + 0.06 * Math.sin(((k - 1) % 4) / 3 * Math.PI), x2: x, y2: y, c: [30, 24, 56] });
    near.push({ t: 'disc', x, y: y + 0.016, r: 0.013, c: mul(k % 2 ? WARM : PINK, 0.5), light: id });
  }
  for (let k = 0; k < 3; k++) { const px = -0.05 + k * 0.25;   // (the rope stands clear of the hatch)
    near.push({ t: 'rect', x: px - 0.007, y: 0.85, w: 0.014, h: 0.2, c: [200, 170, 110] }, { t: 'disc', x: px, y: 0.85, r: 0.013, c: [240, 210, 140] }); if (k < 2) for (let s = 0; s < 14; s++) { const u = s / 14; near.push({ t: 'disc', x: px + 0.25 * u, y: 0.86 + 0.05 * 4 * u * (1 - u), r: 0.008, c: [150, 20, 40] }); } }
  return {
    id: 'rooftop', name: 'rooftop.hq', status: true, minWidth: 0.86, steps: false, starry: false, fine: 1.2, views: ROOF_VIEWS,
    cam: { min: 0, max: PAD, start: 0 }, lights: R.lights,
    layers: [
      { id: 'sky', depth: 0.05, items: sky },
      { id: 'city', depth: 0.35, items: city },
      { id: 'room', depth: 1, items: [...R.wall, ...R.things] },
      { id: 'near', depth: 1.3, items: near },
    ],
    hotspots: R.hotspots, trail: [],
  };
}

export const rooms = { rooftop };
