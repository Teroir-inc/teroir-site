// room-studio.js: the studio (the format: rooms.js, kit.js)
import { DOOR, CYAN, PINK, mul } from './kit.js';
import { LAB, GOLD, start, thing, lock, ladder, hatch, room, inside } from './room-kit.js';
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

export const rooms = { studio };
