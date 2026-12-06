// gulf.js: "gulf at dusk", the beach the W world starts on (12-06). The same picture as the hub's first dot-matrix loop
// (the dusk sky, the sun on the water, two palms, the headland with the mast and its cyan signal), now as scene data
// for the shared renderer, so it is drawn live on the GPU instead of played as a video, and so the world can walk on
// from it. DATA ONLY: layers of plain shapes (see free-street.js for the format).
import { SKY, WARM, CREAM, CYAN, DARK, palm } from './kit.js';
export const HORIZON = 0.58, SUN = 0.09;
const TRUNK = [44, 28, 44], BARK = [186, 102, 52], LEAF = [40, 72, 48], LIT = [228, 150, 58];

// the far shore: the headland on the right with the mast, the hut and the signal; a spit of palms far to the left
export function farShore(lights, light) {
  const far = [], top = HORIZON - 0.046;
  far.push({ t: 'poly', pts: [[0.2, HORIZON + 0.006], [0.26, HORIZON - 0.03], [0.33, top], [0.5, HORIZON - 0.05], [0.75, HORIZON - 0.04], [1.0, HORIZON - 0.052], [2.6, HORIZON - 0.045], [2.6, HORIZON + 0.006]], c: [28, 21, 48] });
  far.push({ t: 'line', x1: 0.3, y1: top, x2: 0.3, y2: top - 0.17, c: [30, 22, 50] });
  for (const q of [0.05, 0.085, 0.12]) far.push({ t: 'line', x1: 0.29, y1: top - q, x2: 0.312, y2: top - q, c: [30, 22, 50] });
  far.push({ t: 'rect', x: 0.314, y: top - 0.04, w: 0.066, h: 0.012, c: [24, 18, 42] });
  far.push({ t: 'rect', x: 0.32, y: top - 0.03, w: 0.054, h: 0.032, c: [34, 24, 52] });
  far.push({ t: 'rect', x: 0.33, y: top - 0.022, w: 0.011, h: 0.011, c: [52, 40, 60], light: light('hut1', WARM, true) });
  far.push({ t: 'rect', x: 0.352, y: top - 0.022, w: 0.011, h: 0.011, c: [52, 40, 60], light: light('hut2', CREAM, true) });
  far.push({ t: 'disc', x: 0.3, y: top - 0.18, r: 0.011, c: [36, 72, 96], light: light('signal', CYAN, true, { fixed: true, blink: 5, bloom: 0.06 }) });
  far.push({ t: 'poly', pts: [[-2.6, HORIZON + 0.006], [-2.6, HORIZON - 0.03], [-1.2, HORIZON - 0.035], [-0.75, HORIZON - 0.02], [-0.62, HORIZON + 0.006]], c: DARK });
  for (const [px, ph] of [[-0.8, 0.13], [-0.95, 0.17], [-1.25, 0.12], [-1.6, 0.16]]) palm(far, px, HORIZON - 0.02, ph, 0.07, DARK, DARK, -0.02, false);
  return far;
}
// birds that cross the sky, right to left, for ever (a layer that wraps)
export const birds = () => [[0.3, 0.17], [0.47, 0.235], [0.64, 0.125]].flatMap(([bx, by]) => [
  { t: 'line', x1: bx - 0.026, y1: by - 0.011, x2: bx, y2: by, c: [30, 20, 52], w: 2 }, { t: 'line', x1: bx, y1: by, x2: bx + 0.026, y2: by - 0.011, c: [30, 20, 52], w: 2 }]);
// a beach palm: a dark trunk with a lit bark edge, and nine heavy fronds (a lit spine, dark leaflets hanging from it)
export function beachPalm(into, bx, by, h, len, lean, seed = 1) {
  const cx = bx + lean, cy = by - h, mx = bx + lean * 0.3, my = by - h * 0.55;
  into.push({ t: 'line', x1: bx, y1: by, x2: mx, y2: my, c: TRUNK, w: 3 }, { t: 'line', x1: mx, y1: my, x2: cx, y2: cy, c: TRUNK, w: 2 });
  into.push({ t: 'line', x1: bx + 0.02, y1: by, x2: mx + 0.02, y2: my, c: BARK }, { t: 'line', x1: mx + 0.011, y1: my, x2: cx + 0.011, y2: cy + 0.03, c: BARK });
  for (let k = 0; k < 9; k++) {
    const th = 3.55 - (3.97 * k) / 8 + (((k * 37 + seed * 11) % 10) / 10 - 0.5) * 0.25, dx = Math.cos(th), dy = -Math.sin(th), n = 14;
    const L = len * (0.8 + 0.4 * ((k * 53 + seed * 7) % 10) / 10), droop = (0.1 + 0.07 * Math.abs(dx)) * 1.6, sun = Math.max(0, dx);
    const spine = []; let px = cx, py = cy;
    for (let m = 1; m <= n; m++) {
      const s = m / n, x = cx + L * s * dx, y = cy + L * (s * dy + droop * s * s);
      const hang = 0.04 * Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.08)), 0.8) * (0.55 + 0.9 * ((m * 29 + k * 17 + seed * 5) % 10) / 10);
      if (hang > 0.006) into.push({ t: 'line', x1: x, y1: y, x2: x, y2: y + hang, c: [27, 36, 46], sway: s });
      const lit = 0.18 + 0.72 * sun * (0.4 + 0.6 * s);
      spine.push({ t: 'line', x1: px, y1: py, x2: x, y2: y, c: [LEAF[0] + (LIT[0] - LEAF[0]) * lit, LEAF[1] + (LIT[1] - LEAF[1]) * lit, LEAF[2] + (LIT[2] - LEAF[2]) * lit], sway: s });
      px = x; py = y;
    }
    into.push(...spine);
  }
  into.push({ t: 'disc', x: cx, y: cy, r: 0.012, c: [30, 22, 44] });
}

export function gulf() {
  const lights = {}, near = [];
  const light = (id, c, on, o = {}) => { lights[id] = { c, on, ...o }; return id; };
  const far = farShore(lights, light);
  beachPalm(near, -0.06, 1.0, 0.32, 0.12, -0.025, 8); beachPalm(near, -0.27, 0.95, 0.5, 0.16, 0.06, 3);
  beachPalm(near, -1.25, 0.97, 0.44, 0.15, -0.05, 5); beachPalm(near, 1.7, 0.99, 0.4, 0.14, 0.05, 2);   // only a wide screen sees these two
  return {
    id: 'gulf', name: 'gulf.dusk', status: true,
    cam: { min: -0.1, max: 0.1, start: 0 },
    lights,
    layers: [
      { id: 'sky', depth: 0.05, fill: true, items: [
        { t: 'sky', stops: SKY, y1: HORIZON },
        { t: 'glow', x: SUN, y: HORIZON, rx: 0.22, ry: 0.176, c: [255, 186, 92], k: 0.5 },
        { t: 'glow', x: SUN, y: HORIZON, rx: 0.7, ry: 0.06, c: [255, 186, 92], k: 0.3 },
        { t: 'disc', x: SUN, y: HORIZON, r: 0.078, c: [255, 246, 214] },
        { t: 'stars', y1: 0.17, n: 0.012, seed: 77 },
        { t: 'water', y: HORIZON, h: 1 - HORIZON + 0.02, sun: SUN },
      ] },
      { id: 'clouds', depth: 0.1, drift: 0.012, clouds: { y0: 0.03, y1: HORIZON - 0.025, period: 4, seed: 11 }, items: [] },
      { id: 'birds', depth: 0.12, drift: 0.2, wrap: 2.4, items: birds() },
      { id: 'far', depth: 0.3, items: far },
      { id: 'beach', depth: 1, items: [{ t: 'sand', pts: [[-4, 0.78], [-0.42, 0.8], [0, 0.855], [0.42, 0.945], [0.95, 1.03], [4, 1.03]] }] },
      { id: 'near', depth: 1.6, items: near },
    ],
    hotspots: [],
    trail: [],
  };
}

export const rooms = { gulf };
