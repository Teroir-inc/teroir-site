// room-kit.js: the pieces the lab, the studio and the rooftop share (each room is a file of its own, room-<name>.js, so a
// room page loads only its own room; rooms.js gathers the three for the tests).
import { mul } from './kit.js';

export const LAB = [120, 255, 214], GOLD = [255, 205, 96], FLOOR = 0.84, LX = 0.315;
export const COUNTS = { lab: { lessons: 16, guides: 3 }, studio: { lessons: 1, guides: 3 }, rooftop: { lessons: 1, guides: 1 } };

// ---- the pieces the three rooms share
export function start() {
  const R = { lights: {}, wall: [], things: [], near: [], hotspots: [] };
  R.light = (id, c, on, o = {}) => { R.lights[id] = { c, on, ...o }; return id; };
  return R;
}
// a thing you pick up: its hotspot, at least a finger wide
export const thing = (R, id, kind, x, y, w, h, light, flash, o = {}) => R.hotspots.push({ id, kind, pick: true, x, y, w, h, at: [x + w / 2, y - 0.02], light, flash, ...o });
// the terminal with the padlock: lit while the room is locked (the page puts the price beside it). The padlock and its
// keyhole are drawn in the screen's own colour and have lights of their own (`lock-pad`; `lock-key`, whose "light" is
// the keyhole's dark), so they are there only while those are on: for a pass the page switches all three off, and the
// terminal of an open room is a plain dark screen with no padlock on it (owner 12-07).
export function lock(R, x, y) {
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
export function ladder(R, label, c) {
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
export function hatch(R, label, c) {
  const dn = R.light('down', c, true, { fixed: true, pulse: 0.1, bloom: 0.1, level: 0.9 });
  R.things.push({ t: 'poly', pts: [[-0.4, 0.9], [-0.17, 0.9], [-0.13, 0.985], [-0.44, 0.985]], c: [14, 10, 24] });
  R.things.push({ t: 'poly', pts: [[-0.385, 0.912], [-0.185, 0.912], [-0.155, 0.975], [-0.415, 0.975]], c: mul(c, 0.5), light: dn });
  R.things.push({ t: 'poly', ghost: true, light: dn, a: 0.3, pts: [[-0.4, 0.9], [-0.17, 0.9], [-0.1, 0.6], [-0.47, 0.6]] });
  for (const lx of [-0.335, -0.245]) R.things.push({ t: 'rect', x: lx, y: 0.76, w: 0.012, h: 0.2, c: [112, 110, 130] });
  for (const y of [0.8, 0.87, 0.94]) R.things.push({ t: 'rect', x: -0.335, y, w: 0.102, h: 0.011, c: mul(c, 0.6), light: dn });
  R.hotspots.push({ id: 'down', kind: 'down', label: `↓ ${label}`, x: -0.43, y: 0.72, w: 0.32, h: 0.28, at: [-0.285, 0.7], light: dn, flash: c });
}
export const room = (R, id, name) => ({
  id, name, status: true, minWidth: 0.86, steps: false, starry: false, cam: { min: 0, max: 0, start: 0 }, lights: R.lights,
  layers: [{ id: 'room', depth: 1, fill: true, items: [...R.wall, ...R.things] }, { id: 'near', depth: 1.25, items: R.near }],
  hotspots: R.hotspots, trail: [],
});
export const inside = (R, wall, wall2, floor, floor2) => {
  R.wall.push({ t: 'rect', x: -3, y: -2, w: 6, h: 2 + FLOOR, c: wall, c2: wall2 }, { t: 'noise', x: -3, y: -2, w: 6, h: 2 + FLOOR, amt: 0.1, sx: 5, sy: 14, seed: 5 });
  R.wall.push({ t: 'rect', x: -3, y: FLOOR, w: 6, h: 0.022, c: mul(floor, 1.3) }, { t: 'rect', x: -3, y: FLOOR + 0.022, w: 6, h: 0.2, c: floor, c2: floor2, stripe: { c: mul(floor, 0.8), n: 5 } });
};

