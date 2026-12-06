// shop.js: inside the guide shop on Free Street (12-06, owner: "the areas should be settings"). DATA ONLY, like every
// scene: plain shapes in world units for ww/portal/portal.js to turn into dots (1 unit = one screen-width / 0.86; y runs
// down and the bottom row is y = 1; x = 0 is the middle of the room). A phone shows x from -0.43 to 0.43 and y from about
// -0.4 (a short phone) or -0.85 (a tall one) down to 1, so everything you can tap sits inside x -0.43..0.43, y -0.3..1.
// What the shop offers lives in the room as things: every guide is a book on a shelf (the six free ones are lit, under
// the FREE sign), the all-access pass is the gold ticket on the counter, "start here" is the note on the counter's
// front, the bell is "new guides first". The door on the left goes back out to the street; the ladder goes UP to the lab.
// The page (ww/room.js) decides what a tap on a thing does; nothing here does.
import { WARM, DOOR, CYAN, CREAM, mul, rng } from './kit.js';

// the books, in the catalog's order (cloudflare/test_street.mjs holds this list equal to the cards in ww/free.html)
export const FREE = ['repeat-task', 'run-while-out', 'get-paid', 'ai-starter-kit', 'prompts-small-business', 'maintenance-intake'];
export const PAID = ['prompting-101', 'voice-and-brand', 'learning-materials', 'personal-newsline', 'claude-artifacts', 'content-pipeline', 'computer-use', 'harness-engineering', 'agent-engineering', 'remote-dev-setup'];
const COVERS = [[255, 138, 122], [201, 167, 235], [63, 200, 220], [255, 158, 199], [255, 200, 162], [142, 124, 195]];
const GOLD = [255, 205, 96], LAB = [120, 255, 214], WOOD = [58, 34, 50], WOOD_LIT = [112, 72, 70];
const FLOOR = 0.84, X0 = -0.27, SLOT = 0.09, BOOK_W = 0.068, BOOK_H = 0.135;
const SHELF = [-0.11, 0.09, 0.29];                 // the top of the books on each of the three shelves you can reach

export function shop() {
  const lights = {}, wall = [], things = [], near = [], hotspots = [];
  const light = (id, c, on, o = {}) => { lights[id] = { c, on, ...o }; return id; };
  const rnd = rng(41);

  // ---- the room: a warm wall, a plank floor
  wall.push({ t: 'rect', x: -3, y: -2, w: 6, h: 2 + FLOOR, c: [70, 40, 62], c2: [96, 52, 66] });
  wall.push({ t: 'noise', x: -3, y: -2, w: 6, h: 2 + FLOOR, amt: 0.1, sx: 5, sy: 14, seed: 3 });
  wall.push({ t: 'rect', x: -3, y: FLOOR, w: 6, h: 0.022, c: [156, 108, 86] });
  wall.push({ t: 'rect', x: -3, y: FLOOR + 0.022, w: 6, h: 0.2, c: [126, 84, 72], c2: [78, 52, 60], stripe: { c: [104, 70, 64], n: 5 } });

  // ---- the bookcase: it fills the back wall and runs up out of sight. High shelves hold dim spines (the rest of the
  // library); the three you can reach hold the guides.
  wall.push({ t: 'rect', x: X0 - 0.03, y: -2, w: 0.6, h: 2 + 0.47, c: [44, 26, 44] });
  wall.push({ t: 'rect', x: X0 - 0.03, y: -2, w: 0.012, h: 2 + 0.47, c: WOOD });
  wall.push({ t: 'rect', x: X0 + 0.558, y: -2, w: 0.012, h: 2 + 0.47, c: WOOD });
  for (let s = 0; s < 6; s++) {
    const sy = -0.36 - s * 0.125;                                             // the foot of this high shelf
    wall.push({ t: 'rect', x: X0 - 0.03, y: sy, w: 0.6, h: 0.014, c: WOOD });
    for (let k = 0; k < 20; k++) {
      if (rnd() < 0.16) continue;
      const h = 0.05 + 0.04 * rnd(), c = COVERS[Math.floor(rnd() * 6)];
      wall.push({ t: 'rect', x: X0 - 0.015 + k * 0.0285, y: sy - h, w: 0.02, h, c: mul(c, 0.3 - s * 0.03) });
    }
  }
  // the sign over the free shelf
  wall.push({ t: 'rect', x: X0 + 0.15, y: -0.262, w: 0.3, h: 0.118, c: [36, 22, 40] });
  things.push({ t: 'text', x: X0 + 0.3, y: -0.243, s: 'FREE', c: [120, 70, 60], light: light('sign', WARM, true, { fixed: true, pulse: 0.08, bloom: 0.1 }) });

  // ---- the three shelves of guides. A book is a light: the free ones are on; an upgrade lights up once it is yours.
  const book = (id, k, n, row, on) => {
    const x = X0 + (6 - n) * SLOT / 2 + k * SLOT + (SLOT - BOOK_W) / 2, y = SHELF[row], c = COVERS[(k + row * 2) % 6];
    const l = light(`b-${id}`, c, on, { fixed: true, pulse: on ? 0.06 : 0, level: on ? 1 : 0.85 });
    things.push({ t: 'rect', x, y, w: BOOK_W, h: BOOK_H, c: mul(c, on ? 0.5 : 0.3), light: l });
    things.push({ t: 'rect', x: x + 0.011, y: y + 0.022, w: BOOK_W - 0.022, h: 0.034, c: mul(c, on ? 0.78 : 0.4), light: l });   // the title plate
    things.push({ t: 'rect', x, y: y + BOOK_H - 0.022, w: BOOK_W, h: 0.011, c: mul(c, 0.22), keep: true });                   // the band at its foot
    hotspots.push({ id, kind: 'guide', pick: true, x: x - (SLOT - BOOK_W) / 2, y: y - 0.02, w: SLOT, h: BOOK_H + 0.04, at: [x + BOOK_W / 2, y - 0.03], light: l, flash: c });
  };
  for (let row = 0; row < 3; row++) {
    wall.push({ t: 'rect', x: X0 - 0.03, y: SHELF[row] + BOOK_H, w: 0.6, h: 0.018, c: row ? WOOD : WOOD_LIT });
    wall.push({ t: 'rect', x: X0 - 0.018, y: SHELF[row] - 0.03, w: 0.576, h: BOOK_H + 0.03, c: [30, 18, 34] });
  }
  FREE.forEach((id, k) => book(id, k, 6, 0, true));
  PAID.slice(0, 5).forEach((id, k) => book(id, k, 5, 1, false));
  PAID.slice(5).forEach((id, k) => book(id, k, 5, 2, false));

  // ---- the counter: the gold ticket (every guide), the bell (new guides first), and the note on its front (start here)
  const CT = 0.63, CX = X0 + 0.02;                                            // the counter's top, and its left end
  wall.push({ t: 'rect', x: CX, y: CT, w: 0.5, h: 0.022, c: [206, 150, 104] });
  wall.push({ t: 'rect', x: CX + 0.015, y: CT + 0.022, w: 0.47, h: FLOOR - CT - 0.022, c: [46, 104, 110], c2: [30, 66, 82] });
  wall.push({ t: 'rect', x: CX + 0.015, y: CT + 0.022, w: 0.47, h: 0.011, c: [24, 52, 66] });
  const pass = light('pass', GOLD, true, { fixed: true, pulse: 0.12, bloom: 0.1 });
  things.push({ t: 'rect', x: CX + 0.06, y: CT - 0.09, w: 0.112, h: 0.068, c: mul(GOLD, 0.62), light: pass });
  things.push({ t: 'rect', x: CX + 0.075, y: CT - 0.068, w: 0.08, h: 0.011, c: [120, 84, 40], keep: true });
  things.push({ t: 'rect', x: CX + 0.075, y: CT - 0.045, w: 0.05, h: 0.011, c: [120, 84, 40], keep: true });
  things.push({ t: 'rect', x: CX + 0.105, y: CT - 0.022, w: 0.022, h: 0.022, c: [90, 60, 60] });                              // its stand
  hotspots.push({ id: 'bundle', kind: 'guide', pick: true, x: CX + 0.02, y: CT - 0.13, w: 0.19, h: 0.15, at: [CX + 0.115, CT - 0.14], light: pass, flash: GOLD });
  const bell = light('bell', CREAM, true, { fixed: true, pulse: 0.05 });
  things.push({ t: 'disc', x: CX + 0.39, y: CT - 0.034, r: 0.034, c: mul(CREAM, 0.7), light: bell });
  things.push({ t: 'rect', x: CX + 0.35, y: CT - 0.022, w: 0.08, h: 0.022, c: [150, 110, 90] });
  things.push({ t: 'disc', x: CX + 0.39, y: CT - 0.075, r: 0.008, c: mul(CREAM, 0.7), light: bell });
  hotspots.push({ id: 'news', kind: 'news', pick: true, x: CX + 0.31, y: CT - 0.13, w: 0.16, h: 0.15, at: [CX + 0.39, CT - 0.14], light: bell, flash: CREAM });
  const note = light('note', CREAM, true, { fixed: true, pulse: 0.16, bloom: 0.08 });
  things.push({ t: 'rect', x: CX + 0.2, y: CT + 0.05, w: 0.1, h: 0.118, c: mul(CREAM, 0.72), light: note });
  for (let q = 0; q < 3; q++) things.push({ t: 'rect', x: CX + 0.211, y: CT + 0.072 + q * 0.022, w: q === 2 ? 0.045 : 0.078, h: 0.011, c: [128, 96, 96], keep: true });
  hotspots.push({ id: 'note', kind: 'note', pick: true, label: 'start here', x: CX + 0.16, y: CT + 0.03, w: 0.18, h: 0.16, at: [CX + 0.25, CT + 0.205], light: note, flash: CREAM });

  // ---- the door back out to the street, on the left wall: dusk through it, and its light on the floor
  const out = light('out', [255, 190, 120], true, { fixed: true, pulse: 0.1, level: 0.9 });
  const DX = X0 - 0.062;                                                        // the door's right jamb
  wall.push({ t: 'rect', x: -3, y: 0.278, w: 3 + DX + 0.015, h: FLOOR - 0.278, c: [36, 22, 40] });
  things.push({ t: 'rect', x: -3, y: 0.3, w: 3 + DX, h: FLOOR - 0.3, c: [150, 62, 128], c2: [255, 176, 84], light: out });
  things.push({ t: 'disc', x: DX - 0.055, y: FLOOR - 0.11, r: 0.03, c: [255, 240, 200], light: out });                         // the sun, low over the gulf
  things.push({ t: 'rect', x: -3, y: FLOOR - 0.075, w: 3 + DX, h: 0.075, c: [60, 112, 132], light: out });                    // the gulf
  things.push({ t: 'poly', ghost: true, light: out, a: 0.5, pts: [[-0.5, FLOOR], [DX, FLOOR], [DX + 0.2, 1], [-0.5, 1]] });
  hotspots.push({ id: 'out', kind: 'out', label: 'street', x: -0.5, y: 0.278, w: 0.5 + DX + 0.02, h: FLOOR - 0.278 + 0.08, at: [DX - 0.045, 0.235], light: out, flash: [255, 190, 120] });

  // ---- the ladder UP, on the right: wood, running out of the top of the screen. The lab's light comes down it.
  const up = light('up', LAB, true, { fixed: true, pulse: 0.14, bloom: 0.14, level: 0.95 });
  const LX = X0 + 0.585;
  things.push({ t: 'poly', ghost: true, light: up, a: 0.34, pts: [[LX - 0.01, -2], [LX + 0.115, -2], [LX + 0.14, 0.35], [LX - 0.035, 0.35]] });
  for (const lx of [LX, LX + 0.093]) things.push({ t: 'rect', x: lx, y: -2, w: 0.012, h: 2 + FLOOR, c: [150, 108, 84] });
  for (let r = 0; r < 30; r++) {
    const y = FLOOR - 0.075 - r * 0.09;
    things.push(y < 0.05 ? { t: 'rect', x: LX, y, w: 0.105, h: 0.011, c: [120, 150, 140], light: up } : { t: 'rect', x: LX, y, w: 0.105, h: 0.011, c: [136, 98, 80] });
  }
  hotspots.push({ id: 'up', kind: 'up', label: '\u2191 the lab', x: LX - 0.04, y: -0.3, w: 0.19, h: 0.75, at: [LX + 0.052, -0.2], light: up, flash: LAB });

  // ---- near you: two lamps hang from above and wash the shelves (a wash lights the layer it is listed in)
  for (const lx of [X0 + 0.11, X0 + 0.41]) {
    near.push({ t: 'line', x1: lx, y1: -2, x2: lx, y2: -0.45, c: [30, 20, 40] });
    near.push({ t: 'poly', pts: [[lx - 0.062, -0.385], [lx - 0.022, -0.45], [lx + 0.022, -0.45], [lx + 0.062, -0.385]], c: [168, 120, 72] });
    const id = light(`lamp${lx.toFixed(2)}`, [255, 220, 150], true, { fixed: true, bloom: 0.2, level: 0.9 });
    near.push({ t: 'rect', x: lx - 0.034, y: -0.385, w: 0.068, h: 0.022, c: [120, 90, 70], light: id });
    things.push({ t: 'poly', ghost: true, light: id, a: 0.12, pts: [[lx - 0.034, -0.363], [lx + 0.034, -0.363], [lx + 0.3, 0.5], [lx - 0.3, 0.5]] });
  }

  return {
    id: 'shop', name: 'guide.shop', status: true, minWidth: 0.86, steps: false, starry: false,
    cam: { min: 0, max: 0, start: 0 },
    lights,
    layers: [{ id: 'room', depth: 1, fill: true, items: [...wall, ...things] }, { id: 'near', depth: 1.25, items: near }],
    hotspots, trail: [],
  };
}

export const rooms = { shop };
