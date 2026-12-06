// world.js: the W world, one dot-matrix map (12-06). DATA ONLY (see free-street.js for the format): layers of plain
// shapes, lights, hotspots, and `places`: the road the camera rides. No drawing code here, so the same data can feed
// another renderer (WebXR) later.
//   home (the beach at dusk, the title in dots)  ->  right: free street (a shop at the foot of a high rise)
//   up the side of the high rise: the lab (a lit window), the studio (a door on a balcony), the rooftop, and above it
//   the dish under the night sky (socials: its own room, `sky`).
// World units: 1 = the height of the ground-level view (y = 0 its top, y = 1 its bottom). Up is negative y.
import { SKY, WARM, DOOR, CYAN, PINK, CREAM, DARK, mul, rng } from './kit.js';
import { HORIZON, SUN, farShore, birds, beachPalm } from './gulf.js';

export const XS = 1.5;                       // where the street (and the high rise over it) stands
const GROUND = 0.8, KERB = 0.86, ROOF = -2.45;
const TL = XS - 0.3, TW = 0.6;               // the high rise: its left edge, its width
const NIGHT = [[-2.9, 3, 3, 10], [-1.5, 8, 7, 24], [-0.5, 20, 14, 48], ...SKY];
const GLASS = [30, 26, 58], GOLD = [255, 200, 90], RED = [255, 84, 72], LANTERN = [255, 128, 84];
const WALLS = [[112, 70, 110], [86, 62, 112], [128, 78, 96], [72, 62, 116], [104, 84, 122], [92, 56, 92]];

export const PLACES = [
  { id: 'home', x: 0, y: 0, name: 'gulf.dusk' },
  { id: 'free-street', x: XS, y: 0, name: 'free.street' },
  { id: 'lab', x: XS, y: -1.05, name: 'the.lab' },
  { id: 'studio', x: XS, y: -2.1, name: 'the.studio' },
  { id: 'rooftop', x: XS, y: -3.0, name: 'rooftop.hq' },
  { id: 'socials', x: XS, y: -3.55, name: 'signal.sky' },
];

// a satellite dish seen from the side, turned up to the sky: a mast on a small foot, the bowl (a deep half oval, pale so
// it does not read as a moon), one arm out of its middle and the lit feed at the end of it. (x, y): the foot of the mast;
// h: the mast's height; R: half the bowl's width.
function dish(out, x, y, h, R, lit) {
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

const SIGN_X = -0.365, SIGN_Y = 0.68;   // the exit sign: the left edge of its words, and their top
export function world() {
  const lights = {}, r = rng(1207);
  const light = (id, c, on, o = {}) => { lights[id] = { c, on, ...o }; return id; };
  let wn = 0;
  const win = (into, x, y, w, h, frame, p = 0.35) => {   // a window: a frame and a pane that can be lit
    into.push({ t: 'rect', x: x - 0.008, y: y - 0.008, w: w + 0.016, h: h + 0.016, c: frame });
    into.push({ t: 'rect', x, y, w, h, c: GLASS, light: light(`w${wn++}`, r() < 0.6 ? WARM : CREAM, r() < p) });
  };

  // ---- far: the gulf's far shore, and a town on it (the buildings stand behind the street, and fall away as you climb)
  const far = farShore(lights, light), town = [];
  for (const [x, w, top] of [[0.56, 0.16, 0.2], [0.63, 0.1, -0.08], [0.75, 0.21, -0.62], [0.99, 0.17, -0.2], [1.19, 0.24, -0.95], [1.46, 0.19, -0.42], [1.68, 0.25, -1.3], [1.96, 0.2, -0.05], [2.2, 0.3, -0.7], [2.55, 0.22, 0.1], [2.82, 0.18, -0.3], [3.05, 0.26, 0.05]]) {
    const c = [30 + 14 * r(), 22 + 8 * r(), 56 + 14 * r()];
    town.push({ t: 'rect', x, y: top, w, h: 1 - top, c: mul(c, 0.8), c2: c });
    town.push({ t: 'rect', x, y: top, w: 0.012, h: 1 - top, c: [120, 66, 84] });   // the side the low sun still reaches
    for (let wy = top + 0.05; wy < 0.5; wy += 0.085) for (let wx = x + 0.03; wx < x + w - 0.04; wx += 0.05) if (r() < 0.3) town.push({ t: 'rect', x: wx, y: wy, w: 0.018, h: 0.026, c: [36, 28, 64], light: light(`k${wn++}`, r() < 0.7 ? WARM : CYAN, r() < 0.55) });
    if (r() < 0.5) town.push({ t: 'line', x1: x + w * 0.3, y1: top, x2: x + w * 0.3, y2: top - 0.08, c: mul(c, 0.8) });
  }

  // ---- the ground: the beach, then a sea wall, the pavement and the road
  const gr = [];
  gr.push({ t: 'text', x: 0, y: 0.07, s: 'WYATT\nWORLDWIDE', fit: 0.9, max: 1.5, full: true, c: [255, 236, 204], light: light('title', CREAM, true, { fixed: true, pulse: 0.05 }) });
  gr.push({ t: 'sand', pts: [[-4, 0.78], [-0.42, 0.8], [0, 0.855], [0.36, 0.935], [0.6, 0.9], [0.8, 0.79], [0.81, 0.79]] });
  gr.push({ t: 'rect', x: 0.76, y: 0.775, w: 0.05, h: 0.3, c: [70, 54, 86], c2: [40, 30, 58] });                 // the sea wall
  gr.push({ t: 'rect', x: 0.8, y: GROUND, w: 6, h: KERB - GROUND, c: [98, 74, 104], c2: [74, 56, 88] });       // pavement
  gr.push({ t: 'rect', x: 0.8, y: KERB, w: 6, h: 0.012, c: [156, 122, 134] });
  gr.push({ t: 'rect', x: 0.8, y: KERB + 0.012, w: 6, h: 0.3, c: [40, 30, 58], c2: [22, 18, 38] });             // the road
  for (let x = 0.9; x < 4; x += 0.16) gr.push({ t: 'rect', x, y: 0.935, w: 0.07, h: 0.012, c: [150, 130, 120] });
  gr.push({ t: 'noise', x: 0.8, y: GROUND, w: 6, h: 0.22, amt: 0.2, sx: 9, sy: 30, seed: 7 });
  // a street lamp
  gr.push({ t: 'line', x1: 1.06, y1: GROUND, x2: 1.06, y2: 0.42, c: [34, 26, 52], w: 2 }, { t: 'line', x1: 1.06, y1: 0.42, x2: 1.1, y2: 0.42, c: [34, 26, 52] });
  gr.push({ t: 'disc', x: 1.1, y: 0.435, r: 0.014, c: [90, 70, 80], light: light('lamp', WARM, true, { bloom: 0.1 }) });

  // ---- the street's buildings and the high rise
  const tw = [];
  const block = (x, w, h, c) => {   // a low neighbour: a wall, a cornice, windows, a shutter or a lit pane on the ground floor
    const top = GROUND - h;
    tw.push({ t: 'rect', x, y: top, w, h, c: mul(c, 1.04), c2: mul(c, 0.66) }, { t: 'rect', x, y: top, w: 0.014, h, c: mul(c, 0.55) }, { t: 'rect', x: x - 0.008, y: top - 0.014, w: w + 0.016, h: 0.022, c: mul(c, 1.3) });
    for (let wy = top + 0.045; wy < GROUND - 0.24; wy += 0.105) for (let wx = x + 0.035; wx < x + w - 0.07; wx += 0.1) win(tw, wx, wy, 0.048, 0.07, mul(c, 0.56), 0.3);
    if (r() < 0.5) tw.push({ t: 'rect', x: x + 0.04, y: GROUND - 0.13, w: w - 0.08, h: 0.13, c: mul(c, 0.5), stripeY: { c: mul(c, 0.4), n: 2 } });
    else tw.push({ t: 'rect', x: x + 0.04, y: GROUND - 0.12, w: w - 0.08, h: 0.09, c: GLASS, light: light(`w${wn++}`, WARM, r() < 0.5) });
    if (r() < 0.4) tw.push({ t: 'rect', x: x + w * 0.3, y: top - 0.05, w: 0.05, h: 0.04, c: [40, 28, 60] });
  };
  { let x = 4.3, k = 0; while (x > TL + TW + 0.1) { const w = 0.2 + 0.12 * r(); x -= w; block(Math.max(x, TL + TW + 0.03), w, 0.24 + 0.4 * r(), WALLS[k++ % 6]); x -= 0.03; } }
  block(TL - 0.3, 0.27, 0.3, WALLS[2]);

  // the high rise, roof to pavement
  tw.push({ t: 'rect', x: TL, y: ROOF, w: TW, h: GROUND - ROOF, c: [32, 26, 64], c2: [62, 42, 88] });
  tw.push({ t: 'rect', x: TL, y: ROOF, w: 0.018, h: GROUND - ROOF, c: [70, 40, 80], c2: [176, 92, 92] });       // the edge the sun catches
  for (let y = ROOF + 0.15; y < 0.28; y += 0.2) {
    if ((y > -0.78 && y < -0.3) || (y > -1.86 && y < -1.3)) continue;                                           // the lab and the studio have these floors
    for (let i = 0; i < 4; i++) win(tw, TL + 0.055 + i * 0.125, y, 0.07, 0.1, [24, 20, 50], 0.38);
  }
  // a ladder up the side: the way the camera climbs
  for (const lx of [TL + TW - 0.075, TL + TW - 0.045]) tw.push({ t: 'line', x1: lx, y1: ROOF, x2: lx, y2: 0.34, c: [18, 14, 38] });
  for (let y = ROOF + 0.03; y < 0.34; y += 0.045) tw.push({ t: 'line', x1: TL + TW - 0.075, y1: y, x2: TL + TW - 0.045, y2: y, c: [18, 14, 38] });

  // the lab: one wide window, lit green, with glass on the bench
  tw.push({ t: 'rect', x: XS - 0.2, y: -0.66, w: 0.34, h: 0.27, c: [20, 18, 44] });
  tw.push({ t: 'rect', x: XS - 0.185, y: -0.645, w: 0.31, h: 0.24, c: [20, 62, 70], light: light('lab', [120, 255, 214], true, { fixed: true, pulse: 0.12, bloom: 0.2 }) });
  tw.push({ t: 'rect', x: XS - 0.185, y: -0.45, w: 0.31, h: 0.045, c: [16, 30, 40] });                           // the bench
  for (const [fx, fh] of [[-0.14, 0.07], [-0.07, 0.1], [0.03, 0.06]]) tw.push({ t: 'rect', x: XS + fx, y: -0.45 - fh, w: 0.014, h: fh * 0.5, c: [16, 30, 40] }, { t: 'disc', x: XS + fx + 0.007, y: -0.45 - fh * 0.3, r: 0.022, c: [16, 30, 40] });
  tw.push({ t: 'rect', x: XS + 0.07, y: -0.56, w: 0.04, h: 0.11, c: [16, 30, 40] }, { t: 'line', x1: XS - 0.03, y1: -0.645, x2: XS - 0.03, y2: -0.405, c: [20, 18, 44] });
  tw.push({ t: 'rect', x: XS - 0.21, y: -0.392, w: 0.36, h: 0.018, c: [84, 64, 110] });

  // the studio: a balcony, a door lit pink, an "on air" lamp over it
  tw.push({ t: 'rect', x: XS - 0.23, y: -1.42, w: 0.42, h: 0.024, c: [92, 70, 112] });
  for (let x = XS - 0.22; x < XS + 0.19; x += 0.035) tw.push({ t: 'line', x1: x, y1: -1.42, x2: x, y2: -1.48, c: [26, 20, 48] });
  tw.push({ t: 'line', x1: XS - 0.23, y1: -1.485, x2: XS + 0.19, y2: -1.485, c: [26, 20, 48] });
  tw.push({ t: 'arch', x: XS - 0.085, y: -1.66, w: 0.15, h: 0.24, c: [22, 18, 44] });
  tw.push({ t: 'arch', x: XS - 0.07, y: -1.645, w: 0.12, h: 0.225, c: [86, 34, 70], light: light('studio', PINK, true, { fixed: true, pulse: 0.14, bloom: 0.2 }) });
  tw.push({ t: 'rect', x: XS - 0.05, y: -1.735, w: 0.08, h: 0.04, c: [60, 20, 26], light: light('onair', RED, true, { fixed: true, blink: 4, bloom: 0.07 }) });
  for (const wx of [XS - 0.23, XS + 0.11]) win(tw, wx, -1.62, 0.07, 0.12, [24, 20, 50], 0.6);

  // the rooftop: a parapet, the HQ's hut with its door, a canopy (vip), and the dish
  tw.push({ t: 'rect', x: TL - 0.02, y: ROOF - 0.03, w: TW + 0.04, h: 0.045, c: [84, 64, 110] });
  tw.push({ t: 'rect', x: XS - 0.25, y: -2.76, w: 0.3, h: 0.3, c: [44, 34, 80], c2: [58, 42, 90] }, { t: 'rect', x: XS - 0.265, y: -2.775, w: 0.33, h: 0.024, c: [96, 72, 120] });
  tw.push({ t: 'arch', x: XS - 0.19, y: -2.66, w: 0.13, h: 0.2, c: [24, 18, 46] });
  tw.push({ t: 'arch', x: XS - 0.176, y: -2.646, w: 0.102, h: 0.186, c: [84, 50, 40], light: light('roofdoor', DOOR, true, { fixed: true, pulse: 0.14, bloom: 0.18 }) });
  win(tw, XS - 0.03, -2.64, 0.05, 0.07, [24, 20, 50], 1);
  tw.push({ t: 'poly', pts: [[XS + 0.09, -2.63], [XS + 0.27, -2.63], [XS + 0.285, -2.585], [XS + 0.075, -2.585]], c: [150, 40, 60], stripe: { c: GOLD, n: 2 } });
  tw.push({ t: 'rect', x: XS + 0.14, y: -2.585, w: 0.08, h: 0.125, c: [70, 50, 30], light: light('vip', GOLD, true, { fixed: true, pulse: 0.1, bloom: 0.1 }) });
  for (const px of [XS + 0.1, XS + 0.26]) tw.push({ t: 'line', x1: px, y1: -2.585, x2: px, y2: -2.46, c: [30, 22, 50] });
  dish(tw, XS - 0.1, -2.775, 0.15, 0.115, light('dish', CYAN, true, { fixed: true, blink: 5, bloom: 0.12 }));

  // the ground floor: the guide shop. An awning, lanterns, the open doorway, a neon word.
  tw.push({ t: 'rect', x: TL, y: 0.36, w: TW, h: GROUND - 0.36, c: [84, 52, 92], c2: [60, 40, 76] }, { t: 'rect', x: TL - 0.01, y: 0.35, w: TW + 0.02, h: 0.02, c: [128, 92, 134] });
  tw.push({ t: 'text', x: XS - 0.09, y: 0.39, s: 'FREE', c: [110, 40, 80], light: light('neon', PINK, true, { fixed: true, pulse: 0.1, bloom: 0.12 }) });
  tw.push({ t: 'poly', pts: [[XS - 0.27, 0.5], [XS + 0.09, 0.5], [XS + 0.11, 0.56], [XS - 0.29, 0.56]], c: [214, 84, 84], stripe: { c: [246, 228, 206], n: 2 } });
  tw.push({ t: 'arch', x: XS - 0.175, y: 0.585, w: 0.15, h: 0.215, c: [44, 26, 50] });
  tw.push({ t: 'arch', x: XS - 0.16, y: 0.6, w: 0.12, h: 0.2, c: [96, 50, 44], light: light('shop', DOOR, true, { fixed: true, pulse: 0.16, bloom: 0.2 }) });
  for (let k = 0; k < 3; k++) tw.push({ t: 'rect', x: XS - 0.158 + k * 0.041, y: 0.602, w: 0.034, h: 0.05, c: [44, 60, 124] });   // the curtain in the doorway
  tw.push({ t: 'poly', ghost: true, light: 'shop', a: 0.5, pts: [[XS - 0.16, GROUND], [XS - 0.04, GROUND], [XS + 0.06, 0.93], [XS - 0.26, 0.93]] });
  tw.push({ t: 'rect', x: XS, y: 0.62, w: 0.1, h: 0.1, c: GLASS, light: light('shopwin', WARM, true) }, { t: 'rect', x: XS, y: 0.722, w: 0.1, h: 0.012, c: [128, 92, 134] });
  for (let k = 0; k < 5; k++) {
    const lx = XS - 0.25 + k * 0.078;
    tw.push({ t: 'line', x1: lx, y1: 0.56, x2: lx, y2: 0.575, c: [30, 22, 44] });
    tw.push({ t: 'disc', x: lx, y: 0.59, r: 0.016, c: [120, 50, 44], light: light(`lan${k}`, LANTERN, true, { chain: 'lan', at: k, bloom: 0.05 }) });
  }
  tw.push({ t: 'rect', x: XS + 0.16, y: 0.63, w: 0.08, h: 0.17, c: [36, 26, 54] });                              // the side door: the way into the district
  tw.push({ t: 'rect', x: XS + 0.17, y: 0.64, w: 0.06, h: 0.16, c: [70, 60, 50], light: light('side', CREAM, true, { fixed: true, pulse: 0.1, bloom: 0.08 }) });
  tw.push({ t: 'rect', x: TL + TW - 0.03, y: 0.4, w: 0.04, h: 0.2, c: [24, 60, 80], stripeY: { c: [20, 44, 66], n: 2 }, light: light('banner', CYAN, true, { pulse: 0.1 }) });
  // on the pavement: a newspaper box (the log), a drinks machine
  tw.push({ t: 'rect', x: XS - 0.29, y: 0.7, w: 0.075, h: 0.085, c: [196, 62, 62] }, { t: 'rect', x: XS - 0.28, y: 0.71, w: 0.055, h: 0.035, c: [70, 50, 44], light: light('news', CREAM, true, { fixed: true, pulse: 0.12, bloom: 0.07 }) });
  for (const lx of [XS - 0.283, XS - 0.227]) tw.push({ t: 'line', x1: lx, y1: 0.785, x2: lx, y2: GROUND, c: [60, 30, 40] });
  tw.push({ t: 'rect', x: XS + 0.375, y: 0.64, w: 0.085, h: 0.16, c: [206, 214, 230] }, { t: 'rect', x: XS + 0.385, y: 0.65, w: 0.065, h: 0.08, c: [40, 70, 90], light: light('vend', [170, 240, 255], true, { bloom: 0.09 }) });

  // ---- near: the beach palms, close to the eye
  const near = [];
  beachPalm(near, 0.13, 1.0, 0.32, 0.12, -0.025, 8); beachPalm(near, -0.27, 0.95, 0.5, 0.16, 0.06, 3);   // the small palm stands clear of the exit sign
  beachPalm(near, -1.25, 0.97, 0.44, 0.15, -0.05, 5); beachPalm(near, 1.7, 0.99, 0.4, 0.14, 0.05, 2);

  // the way to teroir.com: a freeway exit sign at the roadside, on the LEFT of the beach and in front of the tall palm,
  // its arrow up and to the left (owner 12-06: on the right it read as a second way to Free Street). Green panel, pale
  // edge, the name in dot letters (the panel is measured in those dots, so it fits them on every screen); two posts.
  for (const px of [SIGN_X + 0.03, SIGN_X + 0.25]) near.push({ t: 'rect', x: px, y: SIGN_Y + 0.05, w: 0.016, h: 1.1 - SIGN_Y, c: [84, 80, 104] });
  near.push({ t: 'text', x: SIGN_X, y: SIGN_Y, align: 'l', s: 'TEROIR\n\u2196', c: [224, 244, 226], plate: { c: [18, 96, 62], edge: [214, 236, 216], pad: 2 }, light: light('teroir', [150, 255, 190], true, { fixed: true, pulse: 0.1, bloom: 0.05 }) });

  const spot = (id, place, label, lightId, flash, x, y, w, h, o = {}) => ({ id, place, label, light: lightId, flash, at: [x + w / 2, y - 0.045], x, y, w, h, ...o });
  return {
    id: 'world', name: 'gulf.dusk', status: true, minWidth: 0.8,
    places: PLACES, lights,
    layers: [
      { id: 'sky', depth: 0.05, depthY: 0.22, fill: true, box: [-9, -1.75, 9, 1.03], items: [
        { t: 'sky', stops: NIGHT, y1: HORIZON },
        { t: 'glow', x: SUN, y: HORIZON, rx: 0.22, ry: 0.176, c: [255, 186, 92], k: 0.5 },
        { t: 'glow', x: SUN, y: HORIZON, rx: 0.7, ry: 0.06, c: [255, 186, 92], k: 0.3 },
        { t: 'disc', x: SUN, y: HORIZON, r: 0.078, c: [255, 246, 214] },
        { t: 'disc', x: 0.34, y: -0.6, r: 0.052, c: [244, 238, 214] }, { t: 'disc', x: 0.362, y: -0.615, r: 0.046, c: [11, 9, 30] },   // a new moon over the roof
        { t: 'stars', y1: 0.17, n: 0.012, seed: 77 },
        { t: 'stars', y0: -1.75, y1: -0.02, n: 0.035, seed: 5 },
        { t: 'water', y: HORIZON, h: 1 - HORIZON + 0.03, sun: SUN },
      ] },
      { id: 'clouds', depth: 0.1, depthY: 0.22, drift: 0.012, box: [-9, 0, 9, 0.6], clouds: { y0: 0.03, y1: HORIZON - 0.025, period: 4, seed: 11 }, items: [] },
      { id: 'birds', depth: 0.12, depthY: 0.22, drift: 0.2, wrap: 2.4, box: [-9, 0.04, 9, 0.3], items: birds() },
      { id: 'far', depth: 0.3, depthY: 0.22, box: [-9, 0.3, 9, 0.62], items: far },
      { id: 'town', depth: 0.6, depthY: 0.6, box: [0.5, -1.5, 3.4, 1.02], items: town },
      { id: 'ground', depth: 1, box: [-9, 0, 9, 1.02], items: gr },
      { id: 'tower', depth: 1, box: [TL - 0.34, -3.2, 4.34, 0.94], items: tw },
      { id: 'near', depth: 1.6, depthY: 1.6, box: [-9, 0.2, 9, 1.05], items: near },
    ],
    hotspots: [
      spot('guides', 'free-street', 'guides', 'shop', DOOR, XS - 0.175, 0.585, 0.15, 0.215, { href: '/free?src=hub' }),
      spot('start', 'free-street', 'start', 'side', CREAM, XS + 0.15, 0.62, 0.1, 0.18, { href: '/d/free-street' }),
      spot('log', 'free-street', 'log', 'news', CREAM, XS - 0.3, 0.69, 0.095, 0.11, { href: '/blog' }),
      spot('teroir', 'home', 'teroir.com', 'teroir', [150, 255, 190], SIGN_X - 0.03, SIGN_Y - 0.03, 0.46, 0.3, { href: 'https://teroir.com/?src=wyattworldwide' }),
      spot('lab', 'lab', 'the lab', 'lab', [120, 255, 214], XS - 0.2, -0.66, 0.34, 0.27, { href: '/d/the-lab' }),
      spot('studio', 'studio', 'the studio', 'studio', PINK, XS - 0.1, -1.68, 0.18, 0.26, { href: '/d/the-studio' }),
      spot('rooftop', 'rooftop', 'rooftop', 'roofdoor', DOOR, XS - 0.2, -2.67, 0.15, 0.21, { href: '/d/rooftop-hq' }),
      spot('vip', 'rooftop', 'vip', 'vip', GOLD, XS + 0.09, -2.63, 0.19, 0.17, { href: 'https://teroir.com/talk?for=coaching&src=wyattworldwide-vip' }),
      spot('socials', 'socials', 'socials', 'dish', CYAN, XS - 0.2, -3.12, 0.26, 0.24, { room: 'sky' }),
    ],
    trail: [],
  };
}

// ---- the night sky over the roof: the socials. Each bright star is a channel; the dish below is the way back.
export function sky() {
  const lights = {}, items = [], fore = [];
  const light = (id, c, on, o = {}) => { lights[id] = { c, on, ...o }; return id; };
  const STARS = [
    ['instagram', 'instagram', -0.2, 0.22, PINK, 'https://www.instagram.com/_wyattworldwide_/'],
    ['tiktok', 'tiktok', 0.19, 0.31, CYAN, 'https://www.tiktok.com/@wyatt.hortton'],
    ['youtube', 'youtube', -0.04, 0.43, [255, 96, 84], 'https://www.youtube.com/channel/UCNuHk2QIYh6yZo_xX4RPTYA'],
    ['x', 'x', 0.24, 0.56, CREAM, 'https://x.com/WyattHorton'],
    ['video', 'latest video', -0.23, 0.6, WARM, 'https://www.youtube.com/channel/UCNuHk2QIYh6yZo_xX4RPTYA/videos'],
  ];
  const hotspots = [];
  for (const [id, label, x, y, c, href] of STARS) {
    items.push({ t: 'disc', x, y, r: 0.03, c: mul(c, 0.45), light: light(id, c, true, { fixed: true, pulse: 0.2, bloom: 0.16 }) });
    for (const [dx, dy] of [[-0.05, 0], [0.05, 0], [0, -0.05], [0, 0.05]]) items.push({ t: 'disc', x: x + dx, y: y + dy, r: 0.008, c: mul(c, 0.4), light: id });   // its four rays
    hotspots.push({ id, label, light: id, flash: c, at: [x, y - 0.08], x: x - 0.07, y: y - 0.07, w: 0.14, h: 0.14, href });
  }
  // faint lines from star to star, like a constellation on a chart
  for (let k = 0; k < STARS.length - 1; k++) { const a = STARS[k], b = STARS[k + 1], n = 9; for (let q = 2; q < n - 1; q += 2) items.push({ t: 'disc', x: a[2] + (b[2] - a[2]) * q / n, y: a[3] + (b[3] - a[3]) * q / n, r: 0.005, c: [70, 60, 120] }); }
  // the roof's edge and the dish, close up
  fore.push({ t: 'rect', x: -3, y: 0.93, w: 6, h: 0.1, c: [44, 34, 80] }, { t: 'rect', x: -3, y: 0.915, w: 6, h: 0.02, c: [96, 72, 120] });
  dish(fore, -0.03, 0.93, 0.1, 0.125, light('dish', CYAN, true, { fixed: true, blink: 5, bloom: 0.14 }));
  hotspots.push({ id: 'back', label: 'rooftop', light: 'dish', flash: CYAN, at: [0, 0.655], x: -0.13, y: 0.68, w: 0.28, h: 0.26, room: 'world', place: 'socials' });
  return {
    id: 'sky', name: 'signal.sky', status: true, minWidth: 0.8, steps: false,
    cam: { min: -0.04, max: 0.04, start: 0 }, lights,
    layers: [
      { id: 'night', depth: 0.05, fill: true, items: [
        { t: 'sky', stops: [[0, 3, 3, 10], [0.6, 10, 8, 28], [1, 26, 16, 54]], y1: 1.02 },
        { t: 'disc', x: 0.3, y: 0.1, r: 0.06, c: [244, 238, 214] }, { t: 'disc', x: 0.326, y: 0.084, r: 0.054, c: [5, 4, 14] },
        { t: 'stars', y1: 0.9, n: 0.04, seed: 9 },
      ] },
      { id: 'stars', depth: 1, items },
      { id: 'roof', depth: 1.25, items: fore },
    ],
    hotspots, trail: [],
  };
}

export const rooms = { world, sky };
