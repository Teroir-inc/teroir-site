// shop.js: the guide suite inside the shop on Free Street (12-07, owner: "be very creative", "much more premium").
// DATA ONLY, like every scene: plain shapes in world units for ww/portal/portal.js to turn into dots (1 unit = the
// screen's width / 0.86 on a phone; y runs down and the bottom row is y = 1). Three rooms in a row, and the drag walks
// you through them (the camera runs from x = 0 to x = DEN):
//   the free room (x around 0)   the the free guides under the FREE sign, the bell, the "start here" note, the door out
//                                to the street, the ladder up to the lab, and a red velvet curtain under a buzzing neon
//                                BACKROOM sign
//   the backroom (around BACK)   the ten upgrades in glass display cases, each under its own warm spotlight, a velvet
//                                rope in front; at the far end a black curtain with a heavy gold chain across it: THE DEN
//   the den (around DEN)         black and gold, a vault door on the back wall: the all-access pass on a pedestal
// A tap on a curtain takes you through it (the camera glides; `pan`). Depth: the back wall is a layer of its own that
// slides slower than the room (with the light falling off between the rooms), and the lamps, the drapes, the rope and
// the chandelier hang in front and slide faster.
// Lights the page switches (ww/free.js): `b-<id>` a book's cover (the free ones are on; an upgrade lights once it is
// yours), `g-<id>` its glow (once this device has opened it, or bought it), `chain` / `chain-down` (the chain across the
// den drops once the pass is bought here). The page (ww/room.js) decides what a tap on a thing does; nothing here does.
import { WARM, CYAN, CREAM, mul, rng } from './kit.js';

// the books, in the catalog's order (cloudflare/test_street.mjs holds this list equal to the cards in ww/free.html)
export const FREE = ['repeat-task', 'run-while-out', 'get-paid', 'ai-starter-kit', 'prompts-small-business'];   // the property-management guide stays off this personal-brand shelf
export const PAID = ['prompting-101', 'voice-and-brand', 'learning-materials', 'personal-newsline', 'claude-artifacts', 'content-pipeline', 'computer-use', 'harness-engineering', 'agent-engineering', 'remote-dev-setup'];
export const BACK = 1.1, DEN = 2.3;                 // where the camera stands to show the backroom and the den
const COVERS = [[255, 138, 122], [201, 167, 235], [63, 200, 220], [255, 158, 199], [255, 200, 162], [142, 124, 195]];
const GOLD = [255, 205, 96], GOLD_D = [150, 108, 40], LAB = [120, 255, 214], WOOD = [58, 34, 50], WOOD_LIT = [112, 72, 70];
const VELVET = [150, 18, 40], NEON = [255, 64, 112], SPOT = [255, 204, 140];
const FLOOR = 0.84, WD = 0.8, ND = 1.25;            // the floor line; the depth of the back wall and of the things near you
const bw = (c, v) => c * WD + v, nr = (c, v) => c * ND + v;   // where a back-wall (or near) shape goes to sit at v from the middle when the camera is at c

export function shop() {
  const lights = {}, back = [], wall = [], things = [], near = [], hotspots = [];
  const light = (id, c, on, o = {}) => { lights[id] = { c, on, ...o }; return id; };
  const rnd = rng(41);
  const W = (x, y, w, h, c, o = {}) => wall.push({ t: 'rect', x, y, w, h, c, ...o });
  const T = (x, y, w, h, c, o = {}) => things.push({ t: 'rect', x, y, w, h, c, ...o });

  // ==== the back wall (its own layer, slower than the room): each room's colour, lit where its lights are, dark between
  back.push({ t: 'rect', x: -4, y: -2, w: 9, h: 3.1, c: [20, 10, 22] });
  back.push({ t: 'rect', x: bw(0, -0.9), y: -2, w: 1.42, h: 3.1, c: [70, 40, 62], c2: [96, 52, 66] });          // the free room: warm plum
  back.push({ t: 'rect', x: bw(BACK, -0.62), y: -2, w: 1.3, h: 3.1, c: [62, 14, 28], c2: [40, 8, 20], stripe: { c: [54, 12, 25], n: 3 } });   // the backroom: oxblood, striped
  back.push({ t: 'rect', x: bw(DEN, -0.7), y: -2, w: 2, h: 3.1, c: [14, 12, 12] });                             // the den: black
  for (let k = -9; k <= 9; k++) back.push({ t: 'rect', x: bw(DEN, k * 0.075), y: -2, w: 0.006, h: 3.1, c: [44, 34, 14] });   // gold pinstripes
  back.push({ t: 'noise', x: -4, y: -2, w: 9, h: 3.1, amt: 0.1, sx: 5, sy: 14, seed: 3 });
  // the vault door behind the pedestal
  const vx = bw(DEN, 0), vy = -0.04;
  back.push({ t: 'disc', x: vx, y: vy, r: 0.33, c: [40, 32, 18] });
  back.push({ t: 'ring', x: vx, y: vy, r: 0.32, w: 0.022, c: [170, 128, 52] });
  back.push({ t: 'ring', x: vx, y: vy, r: 0.25, w: 0.01, c: [120, 90, 36] });
  for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; back.push({ t: 'disc', x: vx + 0.285 * Math.cos(a), y: vy + 0.285 * Math.sin(a), r: 0.011, c: [200, 160, 80] }); }   // the bolts
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3; back.push({ t: 'line', x1: vx + 0.05 * Math.cos(a), y1: vy + 0.05 * Math.sin(a), x2: vx + 0.2 * Math.cos(a), y2: vy + 0.2 * Math.sin(a), c: [190, 146, 64], w: 2 }); }   // the wheel
  back.push({ t: 'disc', x: vx, y: vy, r: 0.05, c: [210, 168, 84] });
  // where the light falls on the wall, and the dark between the rooms
  back.push({ t: 'glow', x: bw(0, 0), y: -0.1, rx: 0.5, ry: 0.6, c: [150, 90, 90], k: 0.3 });
  for (let k = 0; k < 5; k++) back.push({ t: 'glow', x: bw(BACK, -0.33 + k * 0.104), y: 0.05, rx: 0.05, ry: 0.32, c: [255, 170, 110], k: 0.3 });
  back.push({ t: 'glow', x: vx, y: vy, rx: 0.42, ry: 0.42, c: [255, 196, 96], k: 0.22 });
  for (const x of [bw(0.55, 0), bw(1.7, 0)]) back.push({ t: 'glow', x, y: 0.2, rx: 0.12, ry: 3, c: [6, 4, 8], k: 0.75 });

  // ==== the floor, room by room: planks, a red carpet, black and gold tiles
  W(-3, FLOOR, 3.62, 0.022, [156, 108, 86]);
  W(-3, FLOOR + 0.022, 3.62, 0.2, [126, 84, 72], { c2: [78, 52, 60], stripe: { c: [104, 70, 64], n: 5 } });
  W(0.62, FLOOR, 1.04, 0.022, [170, 120, 70]);
  W(0.62, FLOOR + 0.022, 1.04, 0.2, [104, 20, 34], { c2: [58, 10, 22] });
  for (let i = 0; i < 26; i++) for (let j = 0; j < 4; j++) W(1.66 + i * 0.05, FLOOR + j * 0.05, 0.05, 0.05, (i + j) % 2 ? [24, 20, 16] : [96, 74, 32], { c2: (i + j) % 2 ? [12, 10, 8] : [52, 40, 18] });
  W(1.66, FLOOR, 1.3, 0.012, [210, 168, 84]);

  // ==== THE FREE ROOM ===================================================================================================
  // the bookcase: high shelves of dim spines run up out of sight; the two you can reach hold the six free guides
  const BX = -0.22, BWD = 0.34, SLOT = 0.105, BOOK_W = 0.078, BOOK_H = 0.15, SHELF = [-0.04, 0.17];
  W(BX - 0.02, -2, BWD + 0.04, 2 + 0.4, [44, 26, 44]);
  W(BX - 0.02, -2, 0.012, 2 + 0.4, WOOD); W(BX + BWD + 0.008, -2, 0.012, 2 + 0.4, WOOD);
  for (let s = 0; s < 6; s++) {
    const sy = -0.3 - s * 0.125;
    W(BX - 0.02, sy, BWD + 0.04, 0.014, WOOD);
    for (let k = 0; k < 12; k++) { if (rnd() < 0.16) continue; const h = 0.05 + 0.04 * rnd(); W(BX - 0.005 + k * 0.0285, sy - h, 0.02, h, mul(COVERS[Math.floor(rnd() * 6)], 0.3 - s * 0.03)); }
  }
  // the FREE sign
  W(BX + 0.02, -0.23, 0.3, 0.118, [36, 22, 40]);
  things.push({ t: 'text', x: BX + 0.17, y: -0.211, s: 'FREE', c: [120, 70, 60], light: light('sign', WARM, true, { fixed: true, pulse: 0.08, bloom: 0.1 }) });

  // a guide: a book (its cover is a light), its glow (a halo, off until this device has opened or bought it)
  const book = (id, x, y, w, h, k, on) => {
    const c = COVERS[k % 6];
    const l = light(`b-${id}`, c, on, { fixed: true, level: on ? 0.8 : 0.85 });
    const g = light(`g-${id}`, mul(c, 1.25), false, { fixed: true, pulse: 0.12, bloom: 0.11 });
    things.push({ t: 'rect', x: x - 0.02, y: y - 0.02, w: w + 0.04, h: h + 0.04, ghost: true, light: g, a: 0.6 });
    things.push({ t: 'poly', ghost: true, light: g, a: 0.5, pts: [[x - 0.01, y + h], [x + w + 0.01, y + h], [x + w + 0.05, y + h + 0.06], [x - 0.05, y + h + 0.06]] });   // its light on the shelf
    T(x, y, w, h, mul(c, on ? 0.5 : 0.26), { light: l });
    T(x + w * 0.15, y + h * 0.15, w * 0.7, h * 0.22, mul(c, on ? 0.78 : 0.36), { light: l });   // the title plate
    T(x, y + h - 0.016, w, 0.011, mul(c, 0.2), { keep: true });                                  // the band at its foot
    T(x + 0.008, y + h + 0.002, w - 0.016, 0.008, [34, 22, 30], { light: g });                  // a sill that lights with the glow (and carries its bloom)
    return l;
  };
  for (let row = 0; row < 2; row++) {
    W(BX - 0.02, SHELF[row] + BOOK_H, BWD + 0.04, 0.018, row ? WOOD : WOOD_LIT);
    W(BX - 0.008, SHELF[row] - 0.03, BWD + 0.016, BOOK_H + 0.03, [30, 18, 34]);
    for (let k = 0; k < 3; k++) {
      const n = row * 3 + k, id = FREE[n]; if (!id) continue;   // fewer free guides than slots: the slot stays empty
      const x = BX + 0.012 + k * SLOT + (SLOT - BOOK_W) / 2, y = SHELF[row], c = COVERS[n % 6];
      const l = book(id, x, y, BOOK_W, BOOK_H, n, true);
      hotspots.push({ id, kind: 'guide', pick: true, x: x - (SLOT - BOOK_W) / 2, y: y - 0.02, w: SLOT, h: BOOK_H + 0.04, at: [x + BOOK_W / 2, y - 0.03], light: l, flash: c });
    }
  }
  W(BX - 0.02, 0.36, BWD + 0.04, 0.27, [40, 24, 40]);                                       // the cupboard under the shelves

  // the counter: the bell (new guides first) and the note on its front (start here)
  const CT = 0.63, CX = -0.235;
  W(CX, CT, 0.37, 0.022, [206, 150, 104]);
  W(CX + 0.015, CT + 0.022, 0.34, FLOOR - CT - 0.022, [46, 104, 110], { c2: [30, 66, 82] });
  W(CX + 0.015, CT + 0.022, 0.34, 0.011, [24, 52, 66]);
  things.push({ t: 'poly', pts: [[CX + 0.03, FLOOR], [CX + 0.37, FLOOR], [CX + 0.42, FLOOR + 0.05], [CX + 0.06, FLOOR + 0.05]], c: [60, 36, 42] });   // its shadow on the floor
  const bell = light('bell', CREAM, true, { fixed: true, pulse: 0.05 });
  things.push({ t: 'disc', x: CX + 0.28, y: CT - 0.034, r: 0.034, c: mul(CREAM, 0.7), light: bell });
  T(CX + 0.24, CT - 0.022, 0.08, 0.022, [150, 110, 90]);
  things.push({ t: 'disc', x: CX + 0.28, y: CT - 0.075, r: 0.008, c: mul(CREAM, 0.7), light: bell });
  hotspots.push({ id: 'news', kind: 'news', pick: true, x: CX + 0.2, y: CT - 0.13, w: 0.16, h: 0.15, at: [CX + 0.28, CT - 0.14], light: bell, flash: CREAM });
  const note = light('note', CREAM, true, { fixed: true, pulse: 0.16, bloom: 0.08 });
  T(CX + 0.07, CT + 0.05, 0.1, 0.118, mul(CREAM, 0.72), { light: note });
  for (let q = 0; q < 3; q++) T(CX + 0.081, CT + 0.072 + q * 0.022, q === 2 ? 0.045 : 0.078, 0.011, [128, 96, 96], { keep: true });
  hotspots.push({ id: 'note', kind: 'note', pick: true, label: 'start here', x: CX + 0.03, y: CT + 0.03, w: 0.18, h: 0.16, at: [CX + 0.12, CT + 0.205], light: note, flash: CREAM });

  // the door back out to the street, on the left: dusk through it, and its light on the floor
  const out = light('out', [255, 190, 120], true, { fixed: true, pulse: 0.1, level: 0.9 });
  const DX = -0.345;
  W(-3, 0.278, 3 + DX + 0.015, FLOOR - 0.278, [36, 22, 40]);
  T(-3, 0.3, 3 + DX, FLOOR - 0.3, [150, 62, 128], { c2: [255, 176, 84], light: out });
  things.push({ t: 'disc', x: DX - 0.05, y: FLOOR - 0.11, r: 0.028, c: [255, 240, 200], light: out });
  T(-3, FLOOR - 0.075, 3 + DX, 0.075, [60, 112, 132], { light: out });
  things.push({ t: 'poly', ghost: true, light: out, a: 0.5, pts: [[-0.5, FLOOR], [DX, FLOOR], [DX + 0.2, 1], [-0.5, 1]] });
  hotspots.push({ id: 'out', kind: 'out', label: 'street', x: -0.5, y: 0.278, w: 0.5 + DX, h: FLOOR - 0.278 + 0.08, at: [DX + 0.005, 0.235], light: out, flash: [255, 190, 120] });

  // the ladder UP, beside the door: the lab's light comes down it
  const up = light('up', LAB, true, { fixed: true, pulse: 0.14, bloom: 0.14, level: 0.95 });
  const LX = -0.322;
  things.push({ t: 'poly', ghost: true, light: up, a: 0.34, pts: [[LX - 0.01, -2], [LX + 0.09, -2], [LX + 0.11, 0.35], [LX - 0.03, 0.35]] });
  for (const lx of [LX, LX + 0.07]) T(lx, -2, 0.012, 2 + FLOOR, [150, 108, 84]);
  for (let r = 0; r < 30; r++) { const y = FLOOR - 0.075 - r * 0.09; T(LX, y, 0.082, 0.011, y < 0.05 ? [120, 150, 140] : [136, 98, 80], y < 0.05 ? { light: up } : {}); }
  hotspots.push({ id: 'up', kind: 'up', label: '↑ the lab', x: LX - 0.02, y: -0.3, w: 0.12, h: 0.75, at: [LX + 0.041, -0.2], light: up, flash: LAB });

  // the red velvet curtain to the backroom, under its neon sign; warm light spills through where it parts
  const curtain = (x0, x1, top, c, dark, fringe) => {
    T(x0, top, x1 - x0, FLOOR - top, c, { c2: mul(c, 0.55) });
    for (let x = x0 + 0.012; x < x1 - 0.01; x += 0.034) { T(x, top, 0.012, FLOOR - top, mul(c, 0.5), { c2: mul(c, 0.25) }); T(x + 0.016, top, 0.005, FLOOR - top, mul(c, 1.3), { c2: mul(c, 0.7) }); }   // the folds, and the sheen on each
    T(x0 - 0.01, top - 0.05, x1 - x0 + 0.02, 0.05, fringe);                                   // the valance
    for (let x = x0; x < x1; x += 0.016) T(x, top, 0.008, 0.018, mul(fringe, 0.8));           // its fringe
    things.push({ t: 'poly', pts: [[x0, FLOOR], [x1, FLOOR], [x1 + 0.04, FLOOR + 0.04], [x0 + 0.02, FLOOR + 0.04]], c: mul(dark, 1) });   // its shadow
  };
  const R0 = 0.15, R1 = 0.62, RT = -0.12, RM = 0.285;
  curtain(R0, R1, RT, VELVET, [40, 14, 24], [176, 126, 60]);
  const crack = light('crack', SPOT, true, { fixed: true, pulse: 0.05, level: 0.8 });
  T(RM, RT + 0.02, 0.008, FLOOR - RT - 0.02, [90, 30, 30], { light: crack });
  things.push({ t: 'poly', ghost: true, light: crack, a: 0.45, pts: [[RM - 0.01, FLOOR], [RM + 0.018, FLOOR], [RM + 0.09, 1.02], [RM - 0.08, 1.02]] });
  W(0.075, -0.385, 0.36, 0.1, [30, 12, 22]);
  things.push({ t: 'text', small: true, x: 0.255, y: -0.363, s: 'BACKROOM', c: [110, 30, 50], light: light('neon-back', NEON, true, { fixed: true, pulse: 0.04, bloom: 0.13, buzz: 0.05 }) });
  hotspots.push({ id: 'backroom', kind: 'pan', pan: BACK, x: R0, y: RT - 0.06, w: R1 - R0, h: FLOOR - RT + 0.06, at: [RM, RT - 0.08], light: 'neon-back', flash: NEON });

  // ==== THE BACKROOM ====================================================================================================
  // the back of the red curtain, and the way back through it
  curtain(0.62, 0.705, RT, mul(VELVET, 0.7), [30, 10, 18], [140, 100, 50]);
  hotspots.push({ id: 'front', kind: 'pan', pan: 0, label: '\u2190 free', x: 0.6, y: FLOOR + 0.04, w: 0.22, h: 0.16, at: [0.74, FLOOR + 0.06], light: 'crack', flash: NEON });
  // ten display cases in two rows, each with its own spotlight: a glass box on a plinth, the guide standing in it
  const spotA = light('spotA', SPOT, true, { fixed: true, level: 0.9 }), spotB = light('spotB', SPOT, true, { fixed: true, level: 0.9 });
  const CS = 0.715, CSL = 0.104, CW = 0.084, CH = 0.17, ROWY = [-0.1, 0.36];
  for (let row = 0; row < 2; row++) {
    const y = ROWY[row], sp = row ? spotB : spotA;
    if (!row) { W(CS - 0.01, y + CH, 5 * CSL + 0.01, 0.03, [70, 40, 34]); W(CS - 0.01, y + CH + 0.03, 5 * CSL + 0.01, 0.012, [28, 12, 18]); }   // the shelf the top row stands on
    for (let k = 0; k < 5; k++) {
      const n = row * 5 + k, id = PAID[n], x = CS + k * CSL + (CSL - CW) / 2, c = COVERS[(k + row * 2) % 6];
      const lx = x + CW / 2, ly = y - 0.075;
      T(lx - 0.014, ly - 0.02, 0.028, 0.02, [60, 44, 40]);                                     // the spotlight's can
      T(lx - 0.008, ly, 0.016, 0.006, SPOT, { light: sp });
      things.push({ t: 'poly', ghost: true, light: sp, a: 0.2, pts: [[lx - 0.008, ly + 0.006], [lx + 0.008, ly + 0.006], [x + CW + 0.01, y + CH], [x - 0.01, y + CH]] });
      T(x, y, CW, CH, [26, 22, 36]);                                                            // the glass, dark
      T(x, y, CW, 0.008, [210, 170, 110]);                                                     // its brass top
      T(x, y, 0.005, CH, [96, 80, 92]); T(x + CW - 0.005, y, 0.005, CH, [96, 80, 92]);
      things.push({ t: 'line', x1: x + 0.012, y1: y + 0.02, x2: x + 0.03, y2: y + 0.06, c: [84, 80, 112] });   // a glint on the glass
      const l = book(id, x + (CW - 0.054) / 2, y + 0.04, 0.054, 0.11, k + row * 2, false);
      T(x - 0.006, y + CH, CW + 0.012, 0.018, [176, 136, 84]);                                  // the plinth's brass rim
      if (row) {
        T(x + 0.008, y + CH + 0.018, CW - 0.016, FLOOR - y - CH - 0.018, [52, 22, 30], { c2: [30, 12, 20] });   // the plinth
        things.push({ t: 'poly', pts: [[x + 0.008, FLOOR], [x + CW - 0.008, FLOOR], [x + CW + 0.02, FLOOR + 0.03], [x + 0.03, FLOOR + 0.03]], c: [40, 8, 18] });
      }
      hotspots.push({ id, kind: 'guide', pick: true, x: CS + k * CSL, y: y - 0.02, w: CSL, h: CH + 0.04, at: [x + CW / 2, y - 0.09], light: l, flash: c });
    }
  }

  // the black curtain to the den, its gold sign, and the heavy chain across it on two brass posts
  const D0 = 1.255, D1 = 1.66, DM = 1.355;
  curtain(D0, D1, RT, [34, 26, 30], [10, 8, 10], [210, 160, 70]);
  W(DM - 0.17, -0.32, 0.34, 0.1, [16, 12, 10]);
  W(DM - 0.17, -0.32, 0.34, 0.006, GOLD_D); W(DM - 0.17, -0.226, 0.34, 0.006, GOLD_D);
  things.push({ t: 'text', small: true, x: DM, y: -0.298, s: 'THE DEN', c: [120, 90, 40], light: light('neon-den', GOLD, true, { fixed: true, pulse: 0.05, bloom: 0.13, buzz: 0.025 }) });
  const P0 = D0 + 0.02, P1 = 1.505, PY = 0.4;
  for (const px of [P0, P1]) {
    T(px - 0.009, PY, 0.018, FLOOR - PY, [190, 150, 80], { c2: [110, 80, 40] });
    things.push({ t: 'disc', x: px, y: PY, r: 0.02, c: [230, 190, 110] });
    T(px - 0.025, FLOOR - 0.02, 0.05, 0.02, [150, 116, 60]);
  }
  const chain = light('chain', GOLD, true, { fixed: true }), down = light('chain-down', GOLD, false, { fixed: true });
  for (let s = 0; s <= 24; s++) { const u = s / 24, x = P0 + (P1 - P0) * u, y = PY + 0.02 + 0.1 * 4 * u * (1 - u); things.push({ t: 'ring', x, y, r: 0.011, w: 0.006, c: GOLD, ghost: true, light: chain, a: 1 }); }
  for (let s = 0; s <= 14; s++) { const u = s / 14, x = P0 + 0.016 + 0.03 * u * u, y = PY + 0.02 + (FLOOR - PY - 0.03) * Math.min(1, u * 1.15); things.push({ t: 'ring', x, y, r: 0.011, w: 0.006, c: GOLD, ghost: true, light: down, a: 1 }); }
  const gold = light('gold-spill', GOLD, true, { fixed: true, pulse: 0.06, level: 0.7 });
  things.push({ t: 'poly', ghost: true, light: gold, a: 0.4, pts: [[D0 + 0.02, FLOOR], [D1, FLOOR], [D1 + 0.06, 1.03], [D0 - 0.03, 1.03]] });
  hotspots.push({ id: 'den', kind: 'pan', pan: DEN, x: D0, y: RT - 0.06, w: 1.53 - D0, h: FLOOR - RT + 0.06, at: [DM, RT - 0.08], light: 'neon-den', flash: GOLD });

  // ==== THE DEN =========================================================================================================
  curtain(1.66, 1.95, RT, [24, 18, 22], [8, 6, 8], [180, 136, 60]);
  hotspots.push({ id: 'back', kind: 'pan', pan: BACK, label: '\u2190 backroom', x: 1.84, y: FLOOR + 0.04, w: 0.26, h: 0.16, at: [1.98, FLOOR + 0.06], light: 'neon-den', flash: GOLD });
  // two fluted gold columns
  for (const cx of [DEN - 0.3, DEN + 0.3]) {
    T(cx - 0.035, -2, 0.07, 2 + FLOOR, [84, 62, 24], { c2: [40, 30, 12], stripe: { c: [150, 112, 46], n: 2 } });
    T(cx - 0.05, -0.05, 0.1, 0.03, [210, 168, 84]); T(cx - 0.05, FLOOR - 0.04, 0.1, 0.04, [180, 140, 64]);
  }
  // the pedestal under its spotlight, a velvet cushion, and on it the gold ticket: the all-access pass
  const ds = light('den-spot', [255, 236, 190], true, { fixed: true, level: 0.9, pulse: 0.03 });
  things.push({ t: 'poly', ghost: true, light: ds, pts: [[DEN - 0.02, -2], [DEN + 0.02, -2], [DEN + 0.13, 0.5], [DEN - 0.13, 0.5]], a: 0.32 });
  T(DEN - 0.07, 0.52, 0.14, FLOOR - 0.52, [30, 26, 22], { c2: [14, 12, 10] });
  T(DEN - 0.085, 0.5, 0.17, 0.025, [210, 168, 84]); T(DEN - 0.085, FLOOR - 0.03, 0.17, 0.03, [180, 140, 64]);
  for (const y of [0.6, 0.72]) T(DEN - 0.07, y, 0.14, 0.006, [130, 98, 40]);
  things.push({ t: 'poly', pts: [[DEN - 0.07, FLOOR], [DEN + 0.07, FLOOR], [DEN + 0.13, FLOOR + 0.05], [DEN - 0.03, FLOOR + 0.05]], c: [8, 6, 4] });
  things.push({ t: 'poly', pts: [[DEN - 0.08, 0.5], [DEN + 0.08, 0.5], [DEN + 0.07, 0.465], [DEN - 0.07, 0.465]], c: [110, 14, 34] });   // the cushion
  const pass = light('pass', GOLD, true, { fixed: true, pulse: 0.12, bloom: 0.14 });
  T(DEN - 0.065, 0.375, 0.13, 0.08, mul(GOLD, 0.62), { light: pass });
  T(DEN - 0.048, 0.396, 0.09, 0.011, [120, 84, 40], { keep: true });
  T(DEN - 0.048, 0.42, 0.055, 0.011, [120, 84, 40], { keep: true });
  hotspots.push({ id: 'bundle', kind: 'guide', pick: true, x: DEN - 0.12, y: 0.33, w: 0.24, h: 0.2, at: [DEN, 0.32], light: pass, flash: GOLD });

  // ==== near you (slides faster than the room) ==========================================================================
  // the free room's two lamps over the shelves (a wash lights the layer it is listed in)
  for (const v of [-0.13, 0.03]) {
    const lx = nr(0, v);
    near.push({ t: 'line', x1: lx, y1: -2, x2: lx, y2: -0.45, c: [30, 20, 40] });
    near.push({ t: 'poly', pts: [[lx - 0.055, -0.385], [lx - 0.02, -0.45], [lx + 0.02, -0.45], [lx + 0.055, -0.385]], c: [168, 120, 72] });
    const id = light(`lamp${v.toFixed(2)}`, [255, 220, 150], true, { fixed: true, bloom: 0.2, level: 0.9 });
    near.push({ t: 'rect', x: lx - 0.03, y: -0.385, w: 0.06, h: 0.022, c: [120, 90, 70], light: id });
    things.push({ t: 'poly', ghost: true, light: id, a: 0.12, pts: [[v - 0.03, -0.363], [v + 0.03, -0.363], [v + 0.26, 0.5], [v - 0.26, 0.5]] });
  }
  // a heavy drape at each doorway, close to you: it sweeps past as you go through
  for (const [c, col, fr] of [[0.55, VELVET, [176, 126, 60]], [1.72, [30, 22, 26], [210, 160, 70]]]) {
    const x = nr(c, 0);
    near.push({ t: 'poly', pts: [[x - 0.1, -2], [x + 0.1, -2], [x + 0.05, 0.1], [x - 0.02, 0.32], [x - 0.08, 0.1]], c: col, c2: mul(col, 0.45) });
    near.push({ t: 'disc', x: x - 0.02, y: 0.1, r: 0.02, c: fr });
    near.push({ t: 'line', x1: x - 0.02, y1: 0.12, x2: x - 0.02, y2: 0.3, c: fr, w: 2 });
  }
  // the velvet rope in front of the cases, on brass posts
  for (let k = 0; k < 4; k++) {
    const px = nr(BACK, -0.36 + k * 0.24);
    near.push({ t: 'rect', x: px - 0.007, y: 0.8, w: 0.014, h: 0.25, c: [196, 156, 84], c2: [110, 84, 40] });
    near.push({ t: 'disc', x: px, y: 0.8, r: 0.014, c: [236, 200, 120] });
    if (k < 3) for (let s = 0; s < 16; s++) { const u = s / 16, x = px + 0.24 * u, y = 0.81 + 0.06 * 4 * u * (1 - u); near.push({ t: 'disc', x, y, r: 0.009, c: [150, 20, 40] }); }
  }
  // the den's chandelier, and a gold side table at your knee
  { const cx = nr(DEN, 0), cy = -0.52, ch = light('chandelier', [255, 226, 160], true, { fixed: true, bloom: 0.22, pulse: 0.04 });
    near.push({ t: 'line', x1: cx, y1: -2, x2: cx, y2: cy - 0.06, c: [120, 90, 40] });
    near.push({ t: 'ring', x: cx, y: cy, r: 0.08, w: 0.008, c: [200, 160, 80], half: false });
    for (let k = 0; k < 9; k++) { const a = Math.PI * (0.1 + 0.8 * k / 8); near.push({ t: 'disc', x: cx - 0.09 * Math.cos(a), y: cy + 0.03 * Math.sin(a), r: 0.009, c: [255, 230, 180], light: ch }); near.push({ t: 'line', x1: cx - 0.09 * Math.cos(a), y1: cy + 0.03 * Math.sin(a), x2: cx - 0.09 * Math.cos(a), y2: cy + 0.03 * Math.sin(a) + 0.04, c: [220, 230, 255] }); }
    near.push({ t: 'disc', x: nr(DEN, 0.36), y: 0.9, r: 0.06, c: [200, 160, 80] }); near.push({ t: 'rect', x: nr(DEN, 0.355), y: 0.9, w: 0.01, h: 0.2, c: [150, 116, 50] }); }

  return {
    id: 'shop', name: 'guide.shop', status: true, minWidth: 0.86, steps: false, starry: false, fine: 1.2,
    cam: { min: 0, max: DEN, start: 0 },
    lights,
    layers: [
      { id: 'wall', depth: WD, items: back },
      { id: 'room', depth: 1, items: [...wall, ...things] },
      { id: 'near', depth: ND, items: near },
    ],
    hotspots, trail: [],
  };
}

export const rooms = { shop };
