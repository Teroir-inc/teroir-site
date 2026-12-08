// den-glazing.ts: one side of THE DEN, a floor-to-ceiling bronze window wall (the penthouse's view, owner 12-08): a
// perimeter frame, mullions every ~0.8 m, a low transom (the sill line) and a high one, and an art-deco band of stepped
// arches across the top. The glass is the scene's. Metres; the wall's inner face is x = 0 (the frame stands proud into
// the room, +x); it runs z -3.25 .. 3.25; y = 0 the floor, up to 5.4. The scene mirrors it for the other side.
import { manifold } from "raea/3d";
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => manifold.box(w, h, d).move(x, y, z);
const L = 6.5, H = 5.4, T = 0.07, D = 0.12, N = 8;
const zs = Array.from({ length: N + 1 }, (_, k) => -L / 2 + k * L / N);
const verts = zs.map(z => box(D, H, k(z) ? 0.14 : T, 0, H / 2, z));
function k(z: number) { return Math.abs(Math.abs(z) - L / 2) < 1e-6; }
const rails = [0.06, 0.45, 3.3, 4.6, H - 0.06].map(y => box(D, y === 0.06 || y === H - 0.06 ? 0.12 : 0.06, L, 0, y, 0));
// the deco band: a stepped arch in each bay between the high transom and the top
const arches = zs.slice(0, N).map(z0 => { const zc = z0 + L / N / 2, w = L / N - T;
  return manifold.union(box(0.05, 0.04, w * 0.7, 0.01, 4.9, zc), box(0.05, 0.04, w * 0.42, 0.01, 5.08, zc), box(0.05, 0.04, w * 0.16, 0.01, 5.22, zc),
    box(0.05, 0.62, 0.035, 0.01, 4.91, zc)); });
const frame = manifold.union(...verts, ...rails, ...arches);
export default { frame: frame.simplify(0.001) };
