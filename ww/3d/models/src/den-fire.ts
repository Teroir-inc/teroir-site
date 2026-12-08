// den-fire.ts: THE DEN's fireplace, an art-deco chimney piece on the back wall: a stepped stone surround, a deep firebox,
// a hearth slab, gold bands and a mantel edge, two uplight cups at the mantel's ends (they light the sunburst relief
// above), a grate with logs, and three flames (the scene sways and flickers them). Metres; the back of the piece is at
// z = 0 against the wall, its front faces +z; x = 0 its centre; y = 0 the floor.
import { manifold } from "raea/3d";
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => manifold.box(w, h, d).move(x, y, z);
const W = 1.5, H = 1.18, D = 0.36, OW = 0.78, OH = 0.66;
const body = manifold.union(box(W, H, D, 0, H / 2, D / 2), box(W - 0.12, H - 0.06, 0.05, 0, (H - 0.06) / 2, D + 0.025), box(W - 0.26, H - 0.14, 0.05, 0, (H - 0.14) / 2, D + 0.06));
const opening = manifold.hull([[-OW / 2, 0.08, 0.06], [OW / 2, 0.08, 0.06], [-OW / 2, OH, 0.06], [OW / 2, OH, 0.06], [-OW / 2 - 0.05, 0.08, 0.5], [OW / 2 + 0.05, 0.08, 0.5], [-OW / 2 - 0.05, OH + 0.04, 0.5], [OW / 2 + 0.05, OH + 0.04, 0.5]]);
const stone = manifold.union(body.minus(opening), box(1.8, 0.05, 0.7, 0, 0.025, 0.35), box(1.72, 0.06, 0.5, 0, H + 0.03, 0.25));
const back = box(OW, OH - 0.08, 0.02, 0, 0.08 + (OH - 0.08) / 2, 0.07);   // the soot-dark back of the firebox
const trim = manifold.union(
  box(1.74, 0.025, 0.02, 0, H + 0.03, 0.505), box(OW + 0.14, 0.035, 0.02, 0, OH + 0.07, D + 0.095),
  ...[-1, 1].map(s => box(0.035, OH + 0.04, 0.02, s * (OW / 2 + 0.07), (OH + 0.04) / 2 + 0.04, D + 0.095)),
  ...[-1, 1].map(s => manifold.cylinder(0.045, 0.1, 0.07, 24).rotate(-90, 0, 0).move(s * 0.75, H + 0.11, 0.18)),   // uplight cups
  ...[-0.24, -0.08, 0.08, 0.24].map(x => box(0.025, 0.1, 0.28, x, 0.13, 0.25)), box(0.62, 0.025, 0.025, 0, 0.18, 0.37), box(0.62, 0.025, 0.025, 0, 0.18, 0.13));   // the grate
const logs = manifold.union(manifold.cylinder(0.06, 0.6, 0.055, 16).rotate(0, 90, 6).move(0, 0.24, 0.27), manifold.cylinder(0.05, 0.5, 0.05, 16).rotate(0, 90, -8).move(0.03, 0.3, 0.17));
const flame = (x: number, h: number, r: number) => manifold.hull([[x - r, 0.26, 0.22], [x + r, 0.26, 0.22], [x, 0.26, 0.22 + r], [x, 0.26, 0.22 - r], [x - r * 0.6, 0.26 + h * 0.4, 0.22], [x + r * 0.6, 0.26 + h * 0.4, 0.22], [x, 0.26 + h, 0.22]]);
const flames = manifold.union(flame(-0.13, 0.3, 0.07), flame(0.02, 0.42, 0.09), flame(0.16, 0.26, 0.06));
export default { stone, back, trim, logs, flames };
