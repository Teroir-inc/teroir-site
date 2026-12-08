// den-wall.ts: one side wall of THE DEN, 6.5 m of panelling: four tall raised panels over four dado panels, a gold
// bead round each, a dado rail, a picture rail, a cornice and a skirting. Metres; the face is at x = 0 facing +x; the
// wall runs z -3.25 .. 3.25 (symmetric, so the scene turns it round for the other side); y = 0 the floor.
import { manifold } from "raea/3d";
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => manifold.box(w, h, d).move(x, y, z);
const L = 6.5, N = 4, P = L / N;
const slab = box(0.1, 3.2, L, -0.05, 1.6, 0);
const raised = (z: number, y: number, h: number) => manifold.hull([[0, y - h / 2, z - P / 2 + 0.16], [0, y + h / 2, z - P / 2 + 0.16], [0, y - h / 2, z + P / 2 - 0.16], [0, y + h / 2, z + P / 2 - 0.16],
  [0.035, y - h / 2 + 0.06, z - P / 2 + 0.22], [0.035, y + h / 2 - 0.06, z - P / 2 + 0.22], [0.035, y - h / 2 + 0.06, z + P / 2 - 0.22], [0.035, y + h / 2 - 0.06, z + P / 2 - 0.22]]);
const zs = Array.from({ length: N }, (_, k) => -L / 2 + P / 2 + k * P);
const wall = manifold.union(slab, ...zs.map(z => raised(z, 1.82, 1.55)), ...zs.map(z => raised(z, 0.52, 0.5)));
const bead = (z: number, y: number, h: number) => { const w = P - 0.26, t = 0.018; return manifold.union(box(t, t, w, 0.006, y + h / 2 + 0.01, z), box(t, t, w, 0.006, y - h / 2 - 0.01, z), box(t, h + 0.04, t, 0.006, y, z - w / 2), box(t, h + 0.04, t, 0.006, y, z + w / 2)); };
const trim = manifold.union(...zs.map(z => bead(z, 1.82, 1.55)), ...zs.map(z => bead(z, 0.52, 0.5)),
  box(0.045, 0.045, L, 0.022, 0.92, 0), box(0.05, 0.05, L, 0.025, 2.78, 0),
  manifold.hull([[0, 3.2, -L / 2], [0, 3.2, L / 2], [0.16, 3.2, -L / 2], [0.16, 3.2, L / 2], [0, 3.0, -L / 2], [0, 3.0, L / 2]]),
  box(0.03, 0.12, L, 0.015, 0.06, 0));
export default { wall, trim };
