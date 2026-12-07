// room-lab.js: the lab (the format: rooms.js, kit.js)
import { WARM, CYAN, PINK, mul } from './kit.js';
import { COUNTS, LAB, GOLD, FLOOR, start, thing, lock, ladder, hatch, room, inside } from './room-kit.js';
// ---- the lab (12-07, owner: "future biotech: a floating DNA helix, holograms, white and teal light"): sixteen hologram
// tiles floating over their emitter (the lessons), a hologram tablet (the lessons by name), a DNA helix turning in a glass
// column, three sample flasks on the white bench (the deep guides), the terminal
export function lab() {
  const R = start(), TEAL = [90, 255, 220], ICE = [210, 255, 250], TONES = [TEAL, ICE, CYAN, [150, 255, 200]];
  inside(R, [44, 70, 80], [24, 40, 52], [120, 150, 160], [70, 96, 110]);
  for (let x = -0.45; x < 0.5; x += 0.15) R.wall.push({ t: 'rect', x, y: -2, w: 0.006, h: 2 + FLOOR, c: [60, 92, 104] });   // the white wall's panel seams
  // the emitter and the sixteen tiles floating over it, in its light
  const SX = -0.385, SY = -0.24, SW = 0.105, SH = 0.105;
  const emit = R.light('emitter', TEAL, true, { fixed: true, pulse: 0.12, bloom: 0.1 });
  R.wall.push({ t: 'rect', x: SX - 0.01, y: SY + 4 * SH + 0.03, w: SW * 4 + 0.02, h: 0.018, c: [200, 220, 226] });
  R.things.push({ t: 'rect', x: SX, y: SY + 4 * SH + 0.024, w: SW * 4, h: 0.008, c: mul(TEAL, 0.5), light: emit });
  R.things.push({ t: 'poly', ghost: true, light: emit, a: 0.22, pts: [[SX, SY + 4 * SH + 0.024], [SX + SW * 4, SY + 4 * SH + 0.024], [SX + SW * 4 + 0.02, SY - 0.03], [SX - 0.02, SY - 0.03]] });
  for (let n = 0; n < COUNTS.lab.lessons; n++) {
    const x = SX + (n % 4) * SW + 0.011, y = SY + Math.floor(n / 4) * SH + 0.011, c = TONES[(n + Math.floor(n / 4)) % 4], w = SW - 0.022;
    const l = R.light(`l${n + 1}`, c, false, { fixed: true, pulse: 0.05, level: 0.9 });
    R.things.push({ t: 'rect', x, y, w, h: w, c: mul(c, 0.16), light: l });
    for (const [a, b, cc, d] of [[x, y, w, 0.005], [x, y + w - 0.005, w, 0.005], [x, y, 0.005, w], [x + w - 0.005, y, 0.005, w]]) R.things.push({ t: 'rect', x: a, y: b, w: cc, h: d, c: mul(c, 0.45), light: l });   // its bright edge
    for (let q = 0; q < 3; q++) R.things.push({ t: 'rect', x: x + 0.011, y: y + 0.016 + q * 0.022, w: [0.05, 0.062, 0.034][(q + n) % 3], h: 0.009, c: mul(c, 0.5), light: l });
    thing(R, `l${n + 1}`, 'lesson', x - 0.011, y - 0.011, SW, SH, l, c, { n: n + 1, at: [x + SW / 2 - 0.011, y - 0.02] });
  }
  // the hologram tablet beside them: the lessons by name
  const list = R.light('list', ICE, false, { fixed: true, level: 0.9 });
  R.things.push({ t: 'rect', x: 0.06, y: -0.24, w: 0.1, h: 0.13, c: mul(TEAL, 0.14), light: list }, { t: 'rect', x: 0.06, y: -0.24, w: 0.1, h: 0.006, c: mul(TEAL, 0.5), light: list });
  for (let q = 0; q < 4; q++) R.things.push({ t: 'rect', x: 0.072, y: -0.218 + q * 0.024, w: q % 2 ? 0.045 : 0.07, h: 0.009, c: [70, 130, 130], keep: true });
  R.wall.push({ t: 'rect', x: 0.09, y: -0.1, w: 0.04, h: 0.006, c: [200, 220, 226] });   // its little emitter
  thing(R, 'list', 'list', 0.045, -0.27, 0.13, 0.18, list, ICE);
  // the DNA helix, floating and turning in its glass column
  const HXc = 0.235, HT = -0.42, HB = 0.48, hA = R.light('helixA', TEAL, true, { fixed: true, pulse: 0.2, bloom: 0.1 }), hB = R.light('helixB', ICE, true, { fixed: true, pulse: 0.25, bloom: 0.08 });
  R.wall.push({ t: 'rect', x: HXc - 0.055, y: HT - 0.03, w: 0.11, h: 0.03, c: [200, 220, 226] }, { t: 'rect', x: HXc - 0.055, y: HB, w: 0.11, h: 0.04, c: [200, 220, 226] });
  R.wall.push({ t: 'rect', x: HXc - 0.05, y: HT, w: 0.1, h: HB - HT, c: [30, 60, 70] });
  for (const x of [HXc - 0.05, HXc + 0.044]) R.things.push({ t: 'rect', x, y: HT, w: 0.006, h: HB - HT, c: [120, 170, 176] });
  R.things.push({ t: 'rect', x: HXc - 0.05, y: HB - 0.006, w: 0.1, h: 0.006, c: mul(TEAL, 0.5), light: hA }, { t: 'poly', ghost: true, light: hA, a: 0.25, pts: [[HXc - 0.05, HB], [HXc + 0.05, HB], [HXc + 0.05, HT], [HXc - 0.05, HT]] });
  const at = k => { const a = k * 0.42; return { y: HT + 0.03 + k * 0.02, x1: HXc + 0.036 * Math.sin(a), x2: HXc - 0.036 * Math.sin(a), front: Math.cos(a) > 0 }; };
  for (let k = 0; k <= 43; k++) {
    const p = at(k);
    if (k % 3 === 0) R.things.push({ t: 'line', x1: p.x1, y1: p.y, x2: p.x2, y2: p.y, c: [40, 90, 96], light: hB });   // a rung
    if (k) { const q = at(k - 1); R.things.push({ t: 'line', x1: q.x1, y1: q.y, x2: p.x1, y2: p.y, c: mul(TEAL, p.front ? 0.55 : 0.28), light: hA, w: p.front ? 2 : 1 }, { t: 'line', x1: q.x2, y1: q.y, x2: p.x2, y2: p.y, c: mul(ICE, p.front ? 0.28 : 0.55), light: hB, w: p.front ? 1 : 2 }); }   // the two strands, the near one thicker
  }
  // the white bench: three flasks, and the terminal
  const BT = 0.52;
  R.wall.push({ t: 'rect', x: -0.41, y: BT, w: 0.68, h: 0.022, c: [226, 240, 244] }, { t: 'rect', x: -0.395, y: BT + 0.022, w: 0.65, h: FLOOR - BT - 0.022, c: [150, 176, 186], c2: [100, 126, 140] });
  R.wall.push({ t: 'rect', x: -0.395, y: BT + 0.022, w: 0.65, h: 0.006, c: mul(TEAL, 0.6) });   // a teal line along its edge
  for (const x of [-0.18, 0.04]) R.wall.push({ t: 'rect', x, y: BT + 0.045, w: 0.006, h: FLOOR - BT - 0.07, c: [90, 116, 130] });
  [[LAB, -0.385], [PINK, -0.255], [GOLD, -0.125]].forEach(([c, x], k) => {
    const l = R.light(`g${k + 1}`, c, false, { fixed: true, pulse: 0.1, bloom: 0.1 });
    R.things.push({ t: 'rect', x: x + 0.048, y: BT - 0.15, w: 0.024, h: 0.06, c: [150, 190, 196] }, { t: 'rect', x: x + 0.04, y: BT - 0.155, w: 0.04, h: 0.011, c: [210, 230, 236] });
    R.things.push({ t: 'poly', pts: [[x + 0.048, BT - 0.092], [x + 0.072, BT - 0.092], [x + 0.108, BT - 0.005], [x + 0.012, BT - 0.005]], c: [90, 130, 140] });
    R.things.push({ t: 'poly', pts: [[x + 0.04, BT - 0.05], [x + 0.08, BT - 0.05], [x + 0.1, BT - 0.011], [x + 0.02, BT - 0.011]], c: mul(c, 0.3), light: l });
    thing(R, `g${k + 1}`, 'files', x, BT - 0.17, 0.12, 0.17, l, c);
  });
  lock(R, 0.025, BT - 0.158);
  hatch(R, 'guides', WARM); ladder(R, 'the studio', PINK);
  // near you: two white strip lights
  for (const lx of [-0.2, 0.12]) {
    const id = R.light(`tube${lx}`, [225, 255, 250], true, { fixed: true, bloom: 0.2, level: 0.9 });
    R.near.push({ t: 'line', x1: lx - 0.06, y1: -2, x2: lx - 0.06, y2: -0.43, c: [20, 26, 40] }, { t: 'line', x1: lx + 0.06, y1: -2, x2: lx + 0.06, y2: -0.43, c: [20, 26, 40] });
    R.near.push({ t: 'rect', x: lx - 0.1, y: -0.43, w: 0.2, h: 0.022, c: [150, 180, 184], light: id });
    R.things.push({ t: 'poly', ghost: true, light: id, a: 0.1, pts: [[lx - 0.1, -0.4], [lx + 0.1, -0.4], [lx + 0.34, 0.52], [lx - 0.34, 0.52]] });
  }
  return room(R, 'lab', 'the.lab');
}

export const rooms = { lab };
