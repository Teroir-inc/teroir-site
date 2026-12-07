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
  for (let k = 0; k <= 34; k++) {
    const y = HT + 0.03 + k * 0.025, a = k * 0.55, x1 = HXc + 0.03 * Math.sin(a), x2 = HXc - 0.03 * Math.sin(a), front = Math.cos(a) > 0;
    if (k % 2 === 0) R.things.push({ t: 'line', x1, y1: y, x2, y2: y, c: [50, 110, 110], light: front ? hB : hA });   // a rung
    R.things.push({ t: 'disc', x: x1, y, r: front ? 0.009 : 0.006, c: mul(TEAL, front ? 0.5 : 0.3), light: hA }, { t: 'disc', x: x2, y, r: front ? 0.006 : 0.009, c: mul(ICE, front ? 0.3 : 0.5), light: hB });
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

// ---- the studio (12-07, owner: "an art-deco cinema palace, a gold proscenium, red velvet seats and a giant screen"):
// the giant screen is the lesson (it lights up when it plays); three film reels set in the stage front are the guides;
// the box office in the aisle is the terminal; rows of red velvet seats, the front row close to you
export function studio() {
  const R = start(), RED = [150, 22, 40], VELVET = [96, 14, 30];
  inside(R, [52, 14, 26], [30, 8, 18], [86, 20, 32], [52, 10, 22]);
  // the proscenium: stepped gold frame, a sunburst over it, marquee bulbs that chase round it
  const PX0 = -0.35, PX1 = 0.29, PT = -0.4, PB = 0.22, MID = (PX0 + PX1) / 2;
  const gilt = R.light('gilt', GOLD, true, { fixed: true, pulse: 0.06, level: 0.55 });
  for (let k = 0; k < 9; k++) { const a = Math.PI * (0.12 + 0.76 * k / 8); R.wall.push({ t: 'line', x1: MID, y1: PT - 0.005, x2: MID - 0.2 * Math.cos(a), y2: PT - 0.12 * Math.sin(a), c: [120, 90, 40], light: gilt, w: 2 }); }
  R.wall.push({ t: 'poly', pts: [[MID - 0.05, PT], [MID - 0.03, PT - 0.04], [MID + 0.03, PT - 0.04], [MID + 0.05, PT]], c: [150, 112, 44], light: gilt });
  for (const [d, c] of [[0.045, [110, 80, 34]], [0.028, [170, 128, 52]], [0.012, [70, 50, 24]]]) R.wall.push({ t: 'rect', x: PX0 - d, y: PT - d, w: PX1 - PX0 + 2 * d, h: PB - PT + d, c, light: d === 0.028 ? gilt : undefined });
  for (const x of [PX0 - 0.045, PX1 + 0.015]) for (let y = PT + 0.02; y < PB; y += 0.06) R.wall.push({ t: 'rect', x: x + 0.008, y, w: 0.014, h: 0.04, c: [70, 50, 24] });   // fluting down the sides
  R.wall.push({ t: 'rect', x: PX0, y: PT, w: PX1 - PX0, h: PB - PT, c: [16, 10, 16] });
  // the giant screen: silver when dark, bright when the lesson plays
  const scr = R.light('l1', [215, 230, 255], false, { fixed: true, pulse: 0.05, bloom: 0.16, level: 0.95 }), SX0 = PX0 + 0.06, SX1 = PX1 - 0.06, ST = PT + 0.05, SB = PB - 0.04;
  R.things.push({ t: 'rect', x: SX0, y: ST, w: SX1 - SX0, h: SB - ST, c: [64, 66, 78], c2: [44, 44, 56], light: scr });
  R.things.push({ t: 'ring', x: (SX0 + SX1) / 2, y: (ST + SB) / 2, r: 0.09, w: 0.008, c: [90, 92, 106], keep: true }, { t: 'line', x1: (SX0 + SX1) / 2, y1: (ST + SB) / 2 - 0.12, x2: (SX0 + SX1) / 2, y2: (ST + SB) / 2 + 0.12, c: [90, 92, 106], keep: true });   // the countdown's cross
  thing(R, 'l1', 'lesson', SX0, ST, SX1 - SX0, SB - ST, scr, [215, 230, 255], { n: 1, at: [(SX0 + SX1) / 2, ST + 0.03] });
  // red velvet drapes drawn back either side, and the swag across the top
  for (const [x0, x1, x2] of [[PX0, PX0 + 0.075, PX0 + 0.03], [PX1, PX1 - 0.075, PX1 - 0.03]]) R.things.push({ t: 'poly', pts: [[x0, PT], [x1, PT], [x2, PB * 0.4], [x1, PB], [x0, PB]], c: RED, c2: VELVET, stripe: { c: mul(RED, 0.7), n: 2 } });
  for (let k = 0; k < 4; k++) { const x = PX0 + k * (PX1 - PX0) / 4, w = (PX1 - PX0) / 4; R.things.push({ t: 'poly', pts: [[x, PT], [x + w, PT], [x + w, PT + 0.02], [x + w / 2, PT + 0.065], [x, PT + 0.02]], c: RED, c2: VELVET }); }
  R.things.push({ t: 'rect', x: PX0, y: PT - 0.004, w: PX1 - PX0, h: 0.01, c: [200, 160, 70], light: gilt });
  // marquee bulbs round the frame, two sets taking turns
  const bA = R.light('bulbA', [255, 214, 140], true, { fixed: true, pulse: 0.4, bloom: 0.05 }), bB = R.light('bulbB', [255, 214, 140], true, { fixed: true, blink: 3, bloom: 0.05 });
  const rim = []; for (let y = PB - 0.02; y > PT - 0.06; y -= 0.045) rim.push([PX0 - 0.065, y]); for (let x = PX0 - 0.02; x < PX1 + 0.04; x += 0.045) rim.push([x, PT - 0.065]); for (let y = PT - 0.02; y < PB; y += 0.045) rim.push([PX1 + 0.065, y]);
  rim.forEach(([x, y], k) => R.wall.push({ t: 'disc', x, y, r: 0.008, c: [120, 96, 60], light: k % 2 ? bA : bB }));
  // the stage front: gold trim, footlights, and the three reels set in it (the guides)
  R.wall.push({ t: 'rect', x: PX0 - 0.06, y: PB, w: PX1 - PX0 + 0.12, h: 0.15, c: [44, 12, 22], c2: [30, 8, 16] }, { t: 'rect', x: PX0 - 0.06, y: PB, w: PX1 - PX0 + 0.12, h: 0.01, c: [190, 150, 66], light: gilt });
  const foot = R.light('foot', [255, 200, 130], true, { fixed: true, pulse: 0.08, bloom: 0.06 });
  for (let x = PX0 - 0.03; x < PX1 + 0.04; x += 0.05) R.wall.push({ t: 'disc', x, y: PB + 0.018, r: 0.006, c: [150, 110, 60], light: foot });
  [[PINK, -0.215], [CYAN, -0.03], [GOLD, 0.155]].forEach(([c, x], k) => {
    const l = R.light(`g${k + 1}`, c, false, { fixed: true, pulse: 0.1, bloom: 0.1 }), cy = PB + 0.08;
    R.things.push({ t: 'disc', x, y: cy, r: 0.05, c: [130, 100, 46] }, { t: 'disc', x, y: cy, r: 0.04, c: mul(c, 0.28), light: l }, { t: 'disc', x, y: cy, r: 0.012, c: [30, 20, 30], keep: true });
    for (let q = 0; q < 5; q++) { const a = 2 * Math.PI * q / 5; R.things.push({ t: 'disc', x: x + 0.025 * Math.cos(a), y: cy + 0.025 * Math.sin(a), r: 0.007, c: [24, 14, 22], keep: true }); }   // the reel's holes
    thing(R, `g${k + 1}`, 'files', x - 0.065, cy - 0.065, 0.13, 0.13, l, c);
  });
  // a deco wall sconce on the left wall
  const sc = R.light('sconce', [255, 196, 120], true, { fixed: true, bloom: 0.1, level: 0.9 });
  R.wall.push({ t: 'poly', pts: [[-0.43, -0.12], [-0.395, -0.12], [-0.4, -0.06], [-0.425, -0.06]], c: [130, 96, 44] });
  R.things.push({ t: 'poly', pts: [[-0.44, -0.18], [-0.385, -0.18], [-0.395, -0.12], [-0.43, -0.12]], c: [170, 120, 70], light: sc });
  R.things.push({ t: 'poly', ghost: true, light: sc, a: 0.3, pts: [[-0.44, -0.18], [-0.385, -0.18], [-0.36, -0.36], [-0.465, -0.36]] });
  // the box office in the aisle: the terminal, in a gilt booth
  R.wall.push({ t: 'rect', x: 0.075, y: 0.395, w: 0.21, h: 0.2, c: [70, 22, 34] }, { t: 'rect', x: 0.075, y: 0.39, w: 0.21, h: 0.012, c: [190, 150, 66], light: gilt }, { t: 'rect', x: 0.075, y: 0.58, w: 0.21, h: 0.012, c: [190, 150, 66], light: gilt });
  lock(R, 0.105, 0.42);
  // three rows of red velvet seats behind it, toward the screen
  for (let row = 0; row < 3; row++) {
    const y = 0.62 + row * 0.07, n = 6;
    for (let k = 0; k < n; k++) { const x = -0.09 + k * 0.064; R.things.push({ t: 'arch', x, y, w: 0.054, h: 0.06, c: mul(RED, 0.75 + 0.1 * row), c2: mul(VELVET, 0.8) }, { t: 'rect', x: x + 0.005, y: y + 0.054, w: 0.044, h: 0.008, c: [160, 120, 52] }); }
  }
  hatch(R, 'the lab', LAB); ladder(R, 'rooftop', DOOR);
  // near you: the front row, big and dark, their gold numbers catching the screen
  for (let k = 0; k < 5; k++) { const x = -0.05 + k * 0.12; R.near.push({ t: 'arch', x, y: 0.92, w: 0.105, h: 0.2, c: [70, 10, 22], c2: [40, 6, 14] }, { t: 'rect', x: x + 0.04, y: 0.95, w: 0.025, h: 0.012, c: [170, 130, 56] }); }
  return room(R, 'studio', 'the.studio');
}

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
    const id = R.light(`search${k}`, [230, 235, 255], true, { fixed: true, pulse: 0.3, level: 0.14 });
    sky.push({ t: 'poly', c: [26, 18, 60], c2: [150, 140, 205], light: id, pts: [[bx - 0.005, 0.5], [bx + 0.005, 0.5], [bx + lean + 0.035, -1.6], [bx + lean - 0.035, -1.6]] });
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
  R.things.push({ t: 'rect', x: BX, y: BY, w: 0.26, h: 0.2, c: [20, 14, 34] });
  R.things.push({ t: 'rect', x: BX, y: BY + 0.06, w: 0.26, h: 0.012, c: [255, 60, 170], light: R.light('booth', [255, 60, 170], true, { fixed: true, pulse: 0.2, bloom: 0.06 }) });
  R.things.push({ t: 'rect', x: BX - 0.01, y: BY - 0.012, w: 0.28, h: 0.014, c: [90, 80, 120] });
  for (const dx of [0.06, 0.2]) R.things.push({ t: 'disc', x: BX + dx, y: BY - 0.035, r: 0.035, c: [60, 30, 70], light: dj }, { t: 'disc', x: BX + dx, y: BY - 0.035, r: 0.008, c: [20, 14, 34], keep: true });
  R.things.push({ t: 'poly', ghost: true, light: dj, a: 0.25, pts: [[BX, BY - 0.07], [BX + 0.26, BY - 0.07], [BX + 0.4, -0.5], [BX - 0.14, -0.5]] });
  thing(R, 'l1', 'lesson', BX - 0.01, BY - 0.09, 0.28, 0.17, dj, [255, 80, 200], { n: 1 });
  lock(R, -0.4, 0.2);
  hatch(R, 'the studio', PINK);
  arch(0.3, 'to-lounge', 'lounge \u2192', LOUNGE, [255, 200, 80]);

  // ==== THE SKY LOUNGE (around LOUNGE) ===============================================================================
  arch(LOUNGE - 0.43, 'to-club', '\u2190 club', 0, [255, 60, 170]);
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
  arch(LOUNGE + 0.3, 'to-helipad', 'helipad \u2192', PAD, [60, 230, 255]);

  // ==== THE VIP HELIPAD (around PAD) =================================================================================
  arch(PAD - 0.43, 'back-lounge', '\u2190 lounge', LOUNGE, [255, 200, 80]);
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
  for (let k = 0; k < 3; k++) { const px = -0.3 + k * 0.3; near.push({ t: 'rect', x: px - 0.007, y: 0.85, w: 0.014, h: 0.2, c: [200, 170, 110] }, { t: 'disc', x: px, y: 0.85, r: 0.013, c: [240, 210, 140] }); if (k < 2) for (let s = 0; s < 14; s++) { const u = s / 14; near.push({ t: 'disc', x: px + 0.3 * u, y: 0.86 + 0.05 * 4 * u * (1 - u), r: 0.008, c: [150, 20, 40] }); } }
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

export const rooms = { lab, studio, rooftop };
