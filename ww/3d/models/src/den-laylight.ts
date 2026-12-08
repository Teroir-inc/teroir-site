// den-laylight.ts: an art-deco laylight in THE DEN's ceiling: a stepped gold coffer round a 1.8 m by 1.3 m opening, and
// its leading: a fan of bars from the middle of each long side, two rectangles and a centre lozenge. The key light sits
// above it, so the bars throw their pattern on the rug. Metres; the ceiling's face is y = 0 (the bars hang just below),
// x along the room's width, z along its depth; the origin is the opening's centre.
import { manifold } from "raea/3d";
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => manifold.box(w, h, d).move(x, y, z);
const W = 1.8, D = 1.3, T = 0.03, Y = 0.03;
const frame = manifold.union(box(W + 0.16, 0.06, 0.08, 0, 0.03, -D / 2 - 0.04).union(box(W + 0.16, 0.06, 0.08, 0, 0.03, D / 2 + 0.04)),
  box(0.08, 0.06, D, -W / 2 - 0.04, 0.03, 0), box(0.08, 0.06, D, W / 2 + 0.04, 0.03, 0),
  box(W + 0.4, 0.04, 0.06, 0, -0.02, -D / 2 - 0.15), box(W + 0.4, 0.04, 0.06, 0, -0.02, D / 2 + 0.15), box(0.06, 0.04, D + 0.36, -W / 2 - 0.17, -0.02, 0), box(0.06, 0.04, D + 0.36, W / 2 + 0.17, -0.02, 0),
  box(W + 0.4, 0.012, D + 0.36, 0, 0.006, 0).minus(box(W + 0.02, 0.1, D + 0.02, 0, 0, 0)));   // the flat soffit that ties the steps together
const bar = (x0: number, z0: number, x1: number, z1: number) => { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); return manifold.box(L, T, T).rotate(0, -Math.atan2(dz, dx) * 180 / Math.PI, 0).move((x0 + x1) / 2, Y, (z0 + z1) / 2); };
const rect = (w: number, d: number) => [bar(-w / 2, -d / 2, w / 2, -d / 2), bar(-w / 2, d / 2, w / 2, d / 2), bar(-w / 2, -d / 2, -w / 2, d / 2), bar(w / 2, -d / 2, w / 2, d / 2)];
const fans = [-1, 1].flatMap(s => [-0.8, -0.5, -0.25, 0, 0.25, 0.5, 0.8].map(x => bar(0, s * D / 2, x, s * 0.12)));
const lozenge = [bar(-0.3, 0, 0, -0.12), bar(0, -0.12, 0.3, 0), bar(0.3, 0, 0, 0.12), bar(0, 0.12, -0.3, 0)];
const lead = manifold.union(...rect(W - 0.02, D - 0.02), ...rect(1.2, 0.8), ...fans, ...lozenge, bar(-W / 2, 0, -0.3, 0), bar(0.3, 0, W / 2, 0));
export default { frame, lead };
