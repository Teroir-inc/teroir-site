// rooms.js: inside the lab, the studio and on the rooftop (12-06, owner: "these should go in and up after each tap and
// the areas should be settings"). DATA ONLY, like every scene (the format: kit.js). Same room size as the guide shop
// (shop.js): a phone shows x from -0.43 to 0.43 and y from about -0.4 down to 1; everything you can tap sits inside
// x -0.43..0.43, y -0.3..1.
// What a place offers lives in the room as things, and a thing says only what KIND it is; the lessons' names and the
// download links stay on the server until a pass opens them (the page asks, ww/district.js):
//   l1, l2, ...  kind 'lesson'  one per lesson, in the order of the place's list (the lab: sixteen screens on the wall)
//   g1, g2, ...  kind 'files'   the deep guides (the lab: three flasks on the bench)
//   list         kind 'list'    the list of lessons by name (the clipboard), where there are many
//   lock         kind 'buy'     the lit terminal: the price is on it while the room is locked, and the way to buy opens from it
//   up, down     the ways on: a ladder or the dish UP to the next place, the hatch in the floor back DOWN
// A locked room is dark: every thing's light starts off, and the page switches them on when the server says the pass
// is good. The counts here are held equal to the server's lists by cloudflare/test_street.mjs.
import { WARM, DOOR, CYAN, PINK, CREAM, mul, rng, dish } from './kit.js';

const LAB = [120, 255, 214], GOLD = [255, 205, 96], FLOOR = 0.84, LX = 0.315;
export const COUNTS = { lab: { lessons: 16, guides: 3 }, studio: { lessons: 1, guides: 3 }, rooftop: { lessons: 1, guides: 1 } };

// ---- the pieces the three rooms share
function start() {
  const R = { lights: {}, wall: [], things: [], near: [], hotspots: [] };
  R.light = (id, c, on, o = {}) => { R.lights[id] = { c, on, ...o }; return id; };
  return R;
}
// a thing you pick up: its hotspot, at least a finger wide
const thing = (R, id, kind, x, y, w, h, light, flash, o = {}) => R.hotspots.push({ id, kind, pick: true, x, y, w, h, at: [x + w / 2, y - 0.02], light, flash, ...o });
// the terminal with the padlock: lit while the room is locked (the page puts the price beside it). The padlock and its
// keyhole are drawn in the screen's own colour and have lights of their own (`lock-pad`; `lock-key`, whose "light" is
// the keyhole's dark), so they are there only while those are on: for a pass the page switches all three off, and the
// terminal of an open room is a plain dark screen with no padlock on it (owner 12-07).
function lock(R, x, y) {
  const l = R.light('lock', GOLD, true, { fixed: true, pulse: 0.16, bloom: 0.12 }), SCREEN = mul(GOLD, 0.34);
  const pad = R.light('lock-pad', GOLD, true, { fixed: true }), key = R.light('lock-key', [60, 44, 30], true, { fixed: true });
  R.wall.push({ t: 'rect', x: x + 0.062, y: y + 0.118, w: 0.022, h: 0.03, c: [40, 34, 60] }, { t: 'rect', x: x + 0.03, y: y + 0.146, w: 0.09, h: 0.012, c: [58, 48, 80] });
  R.wall.push({ t: 'rect', x: x - 0.008, y: y - 0.008, w: 0.162, h: 0.128, c: [26, 22, 44] });
  R.things.push({ t: 'rect', x, y, w: 0.146, h: 0.112, c: SCREEN, light: l });
  R.things.push({ t: 'arch', x: x + 0.05, y: y + 0.016, w: 0.046, h: 0.05, c: SCREEN, light: pad }, { t: 'arch', x: x + 0.061, y: y + 0.028, w: 0.024, h: 0.04, c: SCREEN, light: l });
  R.things.push({ t: 'rect', x: x + 0.039, y: y + 0.05, w: 0.068, h: 0.05, c: SCREEN, light: pad }, { t: 'rect', x: x + 0.067, y: y + 0.064, w: 0.012, h: 0.022, c: SCREEN, light: key });
  thing(R, 'lock', 'buy', x - 0.02, y - 0.03, 0.19, 0.2, l, GOLD, { label: '' });
}
// the ladder UP, on the right, running out of the top of the screen; the next place's light comes down it
function ladder(R, label, c) {
  const up = R.light('up', c, true, { fixed: true, pulse: 0.14, bloom: 0.14, level: 0.95 });
  R.things.push({ t: 'poly', ghost: true, light: up, a: 0.34, pts: [[LX - 0.01, -2], [LX + 0.115, -2], [LX + 0.14, 0.35], [LX - 0.035, 0.35]] });
  for (const lx of [LX, LX + 0.093]) R.things.push({ t: 'rect', x: lx, y: -2, w: 0.012, h: 2 + FLOOR, c: [112, 110, 130] });
  for (let r = 0; r < 30; r++) {
    const y = FLOOR - 0.075 - r * 0.09;
    R.things.push(y < 0.05 ? { t: 'rect', x: LX, y, w: 0.105, h: 0.011, c: mul(c, 0.55), light: up } : { t: 'rect', x: LX, y, w: 0.105, h: 0.011, c: [96, 94, 116] });
  }
  R.hotspots.push({ id: 'up', kind: 'up', label: `↑ ${label}`, x: LX - 0.04, y: -0.3, w: 0.19, h: 0.75, at: [LX + 0.005, -0.2], light: up, flash: c });   // (its name sits a little in from the edge: a long name must not be pushed off its ladder)
}
// the hatch in the floor, bottom left: the place below shines up through it, and the top of its ladder stands out of it
function hatch(R, label, c) {
  const dn = R.light('down', c, true, { fixed: true, pulse: 0.1, bloom: 0.1, level: 0.9 });
  R.things.push({ t: 'poly', pts: [[-0.4, 0.9], [-0.17, 0.9], [-0.13, 0.985], [-0.44, 0.985]], c: [14, 10, 24] });
  R.things.push({ t: 'poly', pts: [[-0.385, 0.912], [-0.185, 0.912], [-0.155, 0.975], [-0.415, 0.975]], c: mul(c, 0.5), light: dn });
  R.things.push({ t: 'poly', ghost: true, light: dn, a: 0.3, pts: [[-0.4, 0.9], [-0.17, 0.9], [-0.1, 0.6], [-0.47, 0.6]] });
  for (const lx of [-0.335, -0.245]) R.things.push({ t: 'rect', x: lx, y: 0.76, w: 0.012, h: 0.2, c: [112, 110, 130] });
  for (const y of [0.8, 0.87, 0.94]) R.things.push({ t: 'rect', x: -0.335, y, w: 0.102, h: 0.011, c: mul(c, 0.6), light: dn });
  R.hotspots.push({ id: 'down', kind: 'down', label: `↓ ${label}`, x: -0.43, y: 0.72, w: 0.32, h: 0.28, at: [-0.285, 0.7], light: dn, flash: c });
}
const room = (R, id, name) => ({
  id, name, status: true, minWidth: 0.86, steps: false, starry: false, cam: { min: 0, max: 0, start: 0 }, lights: R.lights,
  layers: [{ id: 'room', depth: 1, fill: true, items: [...R.wall, ...R.things] }, { id: 'near', depth: 1.25, items: R.near }],
  hotspots: R.hotspots, trail: [],
});
const inside = (R, wall, wall2, floor, floor2) => {
  R.wall.push({ t: 'rect', x: -3, y: -2, w: 6, h: 2 + FLOOR, c: wall, c2: wall2 }, { t: 'noise', x: -3, y: -2, w: 6, h: 2 + FLOOR, amt: 0.1, sx: 5, sy: 14, seed: 5 });
  R.wall.push({ t: 'rect', x: -3, y: FLOOR, w: 6, h: 0.022, c: mul(floor, 1.3) }, { t: 'rect', x: -3, y: FLOOR + 0.022, w: 6, h: 0.2, c: floor, c2: floor2, stripe: { c: mul(floor, 0.8), n: 5 } });
};

// ---- the lab: sixteen screens on the wall (the lessons), three flasks on the bench (the deep guides), the clipboard
export function lab() {
  const R = start(), TONES = [LAB, CYAN, [150, 220, 255], [170, 255, 190]];
  inside(R, [16, 30, 46], [22, 50, 62], [40, 60, 74], [22, 34, 50]);
  // the wall of screens: four by four, in a dark frame
  const SX = -0.385, SY = -0.24, SW = 0.105, SH = 0.105;
  R.wall.push({ t: 'rect', x: SX - 0.015, y: SY - 0.015, w: SW * 4 + 0.03, h: SH * 4 + 0.03, c: [10, 16, 28] });
  for (let n = 0; n < COUNTS.lab.lessons; n++) {
    const x = SX + (n % 4) * SW + 0.011, y = SY + Math.floor(n / 4) * SH + 0.011, c = TONES[(n + Math.floor(n / 4)) % 4];
    const l = R.light(`l${n + 1}`, c, false, { fixed: true, pulse: 0.05, level: 0.9 });
    R.things.push({ t: 'rect', x, y, w: SW - 0.022, h: SH - 0.022, c: mul(c, 0.2), light: l });
    for (let q = 0; q < 3; q++) R.things.push({ t: 'rect', x: x + 0.011, y: y + 0.014 + q * 0.022, w: [0.05, 0.062, 0.034][(q + n) % 3], h: 0.011, c: mul(c, 0.5), light: l });
    thing(R, `l${n + 1}`, 'lesson', x - 0.011, y - 0.011, SW, SH, l, c, { n: n + 1, at: [x + SW / 2 - 0.011, y - 0.02] });
  }
  // the clipboard beside them: the lessons by name
  const list = R.light('list', CREAM, false, { fixed: true, level: 0.9 });
  R.wall.push({ t: 'rect', x: 0.104, y: -0.262, w: 0.014, h: 0.03, c: [80, 90, 110] });
  R.things.push({ t: 'rect', x: 0.066, y: -0.24, w: 0.09, h: 0.13, c: mul(CREAM, 0.4), light: list });
  for (let q = 0; q < 4; q++) R.things.push({ t: 'rect', x: 0.077, y: -0.218 + q * 0.024, w: q % 2 ? 0.045 : 0.066, h: 0.011, c: [70, 80, 100], keep: true });
  thing(R, 'list', 'list', 0.045, -0.27, 0.13, 0.18, list, CREAM);
  // the bench: three flasks, and the terminal
  const BT = 0.52;
  R.wall.push({ t: 'rect', x: -0.41, y: BT, w: 0.68, h: 0.022, c: [150, 190, 196] }, { t: 'rect', x: -0.395, y: BT + 0.022, w: 0.65, h: FLOOR - BT - 0.022, c: [30, 60, 76], c2: [18, 36, 54] });
  for (const x of [-0.18, 0.04]) R.wall.push({ t: 'rect', x, y: BT + 0.045, w: 0.011, h: FLOOR - BT - 0.07, c: [16, 30, 46] });
  [[LAB, -0.385], [PINK, -0.255], [GOLD, -0.125]].forEach(([c, x], k) => {
    const l = R.light(`g${k + 1}`, c, false, { fixed: true, pulse: 0.1, bloom: 0.1 });
    R.things.push({ t: 'rect', x: x + 0.048, y: BT - 0.15, w: 0.024, h: 0.06, c: [120, 150, 160] }, { t: 'rect', x: x + 0.04, y: BT - 0.155, w: 0.04, h: 0.011, c: [150, 180, 190] });
    R.things.push({ t: 'poly', pts: [[x + 0.048, BT - 0.092], [x + 0.072, BT - 0.092], [x + 0.108, BT - 0.005], [x + 0.012, BT - 0.005]], c: [70, 96, 110] });
    R.things.push({ t: 'poly', pts: [[x + 0.04, BT - 0.05], [x + 0.08, BT - 0.05], [x + 0.1, BT - 0.011], [x + 0.02, BT - 0.011]], c: mul(c, 0.3), light: l });
    thing(R, `g${k + 1}`, 'files', x, BT - 0.17, 0.12, 0.17, l, c);
  });
  lock(R, 0.085, BT - 0.158);
  hatch(R, 'guides', WARM); ladder(R, 'the studio', PINK);
  // near you: two strip lights
  for (const lx of [-0.2, 0.12]) {
    const id = R.light(`tube${lx}`, [200, 255, 240], true, { fixed: true, bloom: 0.2, level: 0.9 });
    R.near.push({ t: 'line', x1: lx - 0.06, y1: -2, x2: lx - 0.06, y2: -0.43, c: [20, 26, 40] }, { t: 'line', x1: lx + 0.06, y1: -2, x2: lx + 0.06, y2: -0.43, c: [20, 26, 40] });
    R.near.push({ t: 'rect', x: lx - 0.1, y: -0.43, w: 0.2, h: 0.022, c: [70, 100, 104], light: id });
    R.things.push({ t: 'poly', ghost: true, light: id, a: 0.1, pts: [[lx - 0.1, -0.4], [lx + 0.1, -0.4], [lx + 0.34, 0.52], [lx - 0.34, 0.52]] });
  }
  return room(R, 'lab', 'the.lab');
}

// ---- the studio: the camera on its tripod (the lesson), three reels on the shelf (the deep guides), a paper backdrop
export function studio() {
  const R = start();
  inside(R, [44, 20, 50], [70, 30, 62], [70, 44, 66], [40, 24, 46]);
  // the backdrop: a roll of paper down the wall and out over the floor
  R.wall.push({ t: 'rect', x: -0.3, y: -0.33, w: 0.5, h: 0.022, c: [150, 120, 150] }, { t: 'rect', x: -0.28, y: -0.31, w: 0.46, h: FLOOR + 0.31, c: [96, 60, 96], c2: [140, 84, 120] });
  R.wall.push({ t: 'poly', pts: [[-0.28, FLOOR], [0.18, FLOOR], [0.24, 0.93], [-0.36, 0.93]], c: [128, 78, 112] });
  // the shelf of reels
  const RY = -0.1;
  R.wall.push({ t: 'rect', x: -0.26, y: RY + 0.062, w: 0.42, h: 0.016, c: [170, 130, 150] });
  [[PINK, -0.245], [CYAN, -0.105], [GOLD, 0.035]].forEach(([c, x], k) => {
    const l = R.light(`g${k + 1}`, c, false, { fixed: true, pulse: 0.1, bloom: 0.1 });
    R.things.push({ t: 'disc', x: x + 0.058, y: RY, r: 0.058, c: [58, 40, 70] }, { t: 'disc', x: x + 0.058, y: RY, r: 0.045, c: mul(c, 0.3), light: l }, { t: 'disc', x: x + 0.058, y: RY, r: 0.014, c: [30, 20, 40], keep: true });
    thing(R, `g${k + 1}`, 'files', x - 0.005, RY - 0.075, 0.13, 0.15, l, c);
  });
  // the camera on its tripod: the lesson
  const cam = R.light('l1', PINK, false, { fixed: true, pulse: 0.12, bloom: 0.12 }), CX = -0.16, CY = 0.34;
  for (const dx of [-0.085, 0, 0.085]) R.things.push({ t: 'line', x1: CX + 0.07, y1: CY + 0.1, x2: CX + 0.07 + dx, y2: FLOOR, c: [36, 26, 46], w: 2 });
  R.things.push({ t: 'rect', x: CX, y: CY, w: 0.14, h: 0.1, c: [30, 22, 44] }, { t: 'rect', x: CX + 0.022, y: CY - 0.034, w: 0.056, h: 0.034, c: [30, 22, 44] });
  R.things.push({ t: 'disc', x: CX + 0.17, y: CY + 0.05, r: 0.04, c: [50, 40, 70] }, { t: 'disc', x: CX + 0.17, y: CY + 0.05, r: 0.024, c: mul(CYAN, 0.3), light: cam });
  R.things.push({ t: 'rect', x: CX + 0.014, y: CY + 0.016, w: 0.07, h: 0.056, c: mul(PINK, 0.3), light: cam }, { t: 'disc', x: CX + 0.115, y: CY + 0.024, r: 0.011, c: [140, 40, 50], light: cam });
  thing(R, 'l1', 'lesson', CX - 0.03, CY - 0.05, 0.25, 0.2, cam, PINK, { n: 1 });
  // a small desk for the terminal
  R.wall.push({ t: 'rect', x: 0.055, y: 0.56, w: 0.21, h: 0.02, c: [170, 130, 150] }, { t: 'rect', x: 0.07, y: 0.58, w: 0.012, h: FLOOR - 0.58, c: [96, 66, 96] }, { t: 'rect', x: 0.238, y: 0.58, w: 0.012, h: FLOOR - 0.58, c: [96, 66, 96] });
  lock(R, 0.085, 0.402);
  hatch(R, 'the lab', LAB); ladder(R, 'rooftop', DOOR);
  // near you: a soft box on a stand, washing the backdrop
  const box = R.light('soft', [255, 226, 220], true, { fixed: true, bloom: 0.22, level: 0.9 });
  R.near.push({ t: 'line', x1: -0.44, y1: 1.1, x2: -0.4, y2: -0.2, c: [26, 18, 36], w: 2 });
  R.near.push({ t: 'poly', pts: [[-0.5, -0.44], [-0.3, -0.37], [-0.31, -0.1], [-0.51, -0.05]], c: [26, 18, 36] });                      // its dark hood
  R.near.push({ t: 'poly', pts: [[-0.48, -0.41], [-0.32, -0.355], [-0.33, -0.125], [-0.49, -0.085]], c: [150, 130, 140], light: box });   // the lit face
  for (const u of [1 / 3, 2 / 3]) R.near.push({ t: 'line', x1: -0.48 + 0.16 * u, y1: -0.41 + 0.055 * u, x2: -0.49 + 0.16 * u, y2: -0.085 - 0.04 * u, c: [26, 18, 36] });   // the panel's seams
  R.things.push({ t: 'poly', ghost: true, light: box, a: 0.13, pts: [[-0.32, -0.355], [-0.33, -0.125], [0.2, 0.7], [0.2, -0.3]] });
  return room(R, 'studio', 'the.studio');
}

// ---- the rooftop: open to the night. The map table (the lesson), the trunk (every guide), and the dish: the way UP
export function rooftop() {
  const R = start(), rnd = rng(23), DECK = 0.8;
  R.wall.push({ t: 'sky', stops: [[0, 4, 4, 14], [0.55, 16, 12, 44], [0.85, 60, 30, 84], [1, 120, 52, 96]], y1: 0.5 }, { t: 'stars', y1: 0.3, n: 0.03, seed: 12 });
  R.wall.push({ t: 'disc', x: -0.26, y: -0.34, r: 0.05, c: [244, 238, 214] }, { t: 'disc', x: -0.238, y: -0.352, r: 0.045, c: [8, 7, 22] });
  for (let k = 0; k < 16; k++) {   // the town below, far off
    const x = -0.5 + k * 0.066, h = 0.05 + 0.13 * rnd();
    R.wall.push({ t: 'rect', x, y: 0.5 - h, w: 0.058, h: h + 0.02, c: [62, 46, 112] });
    for (let q = 0; q < 3; q++) if (rnd() < 0.62) R.wall.push({ t: 'rect', x: x + 0.011 + (q % 2) * 0.022, y: 0.5 - h + 0.022 + q * 0.03, w: 0.011, h: 0.011, c: mul(WARM, 0.95) });
  }
  // the parapet and the deck
  R.wall.push({ t: 'rect', x: -3, y: 0.5, w: 6, h: 0.03, c: [110, 84, 130] }, { t: 'rect', x: -3, y: 0.53, w: 6, h: DECK - 0.53, c: [52, 40, 88], c2: [38, 30, 70], stripe: { c: [44, 34, 78], n: 9 } });
  R.wall.push({ t: 'rect', x: -3, y: DECK, w: 6, h: 0.022, c: [96, 76, 124] }, { t: 'rect', x: -3, y: DECK + 0.022, w: 6, h: 0.3, c: [44, 36, 78], c2: [26, 22, 52] });
  // the map table: the lesson
  const map = R.light('l1', WARM, false, { fixed: true, pulse: 0.1, bloom: 0.1 }), TX = -0.2, TY = 0.6;
  R.wall.push({ t: 'rect', x: TX + 0.02, y: TY + 0.03, w: 0.014, h: DECK - TY, c: [30, 24, 56] }, { t: 'rect', x: TX + 0.226, y: TY + 0.03, w: 0.014, h: DECK - TY, c: [30, 24, 56] });
  R.things.push({ t: 'poly', pts: [[TX + 0.03, TY - 0.05], [TX + 0.23, TY - 0.05], [TX + 0.26, TY + 0.03], [TX, TY + 0.03]], c: mul(WARM, 0.32), light: map });
  for (const [dx, dy] of [[0.06, 0.012], [0.1, -0.012], [0.14, -0.006], [0.18, -0.03]]) R.things.push({ t: 'disc', x: TX + dx, y: TY + dy, r: 0.008, c: [120, 80, 50], keep: true });
  thing(R, 'l1', 'lesson', TX - 0.01, TY - 0.09, 0.28, 0.16, map, WARM, { n: 1 });
  // the trunk: every guide
  const tr = R.light('g1', GOLD, false, { fixed: true, pulse: 0.1, bloom: 0.1 }), GX = -0.4, GY = 0.3;
  R.things.push({ t: 'rect', x: GX, y: GY + 0.045, w: 0.17, h: 0.11, c: [70, 50, 70] }, { t: 'arch', x: GX, y: GY, w: 0.17, h: 0.09, c: [90, 64, 84] });
  R.things.push({ t: 'rect', x: GX, y: GY + 0.045, w: 0.17, h: 0.022, c: mul(GOLD, 0.5), light: tr }, { t: 'rect', x: GX + 0.072, y: GY + 0.056, w: 0.026, h: 0.034, c: mul(GOLD, 0.6), light: tr });
  R.things.push({ t: 'poly', ghost: true, light: tr, a: 0.2, pts: [[GX, GY + 0.045], [GX + 0.17, GY + 0.045], [GX + 0.23, GY - 0.16], [GX - 0.06, GY - 0.16]] });
  thing(R, 'g1', 'files', GX - 0.02, GY - 0.03, 0.21, 0.2, tr, GOLD);
  lock(R, 0.07, 0.31);
  R.wall.push({ t: 'rect', x: 0.04, y: 0.468, w: 0.21, h: 0.02, c: [110, 84, 130] });
  // the dish: UP, to the night sky
  const up = R.light('up', CYAN, true, { fixed: true, blink: 5, bloom: 0.16, level: 0.95 });
  R.things.push({ t: 'rect', x: 0.235, y: 0.3, w: 0.24, h: 0.2, c: [44, 36, 78] }, { t: 'rect', x: 0.235, y: 0.3, w: 0.24, h: 0.016, c: [96, 76, 124] });
  dish(R.things, 0.265, 0.3, 0.13, 0.11, up);
  R.things.push({ t: 'poly', ghost: true, light: up, a: 0.16, pts: [[0.33, 0.04], [0.4, -0.03], [0.9, -2], [0.2, -2]] });
  R.hotspots.push({ id: 'up', kind: 'up', label: '↑ the sky', x: 0.2, y: -0.22, w: 0.25, h: 0.49, at: [0.3, -0.09], light: up, flash: CYAN });
  hatch(R, 'the studio', PINK);
  // near you: a string of lights across the top
  for (let k = 0; k < 9; k++) {
    const x = -0.5 + k * 0.125, y = -0.52 + 0.07 * Math.sin((k / 8) * Math.PI), id = R.light(`s${k}`, k % 2 ? WARM : PINK, true, { fixed: true, pulse: 0.2, bloom: 0.12 });
    if (k) R.near.push({ t: 'line', x1: x - 0.125, y1: -0.52 + 0.07 * Math.sin(((k - 1) / 8) * Math.PI), x2: x, y2: y, c: [30, 24, 56] });
    R.near.push({ t: 'disc', x, y: y + 0.016, r: 0.014, c: mul(k % 2 ? WARM : PINK, 0.5), light: id });
  }
  return room(R, 'rooftop', 'rooftop.hq');
}

export const rooms = { lab, studio, rooftop };
