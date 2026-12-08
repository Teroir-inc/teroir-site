// shop-chair.ts: a leather club chair for THE DEN: a deep seat, rolled arms, a low tilted back, short gold feet.
// Metres; the seat faces +z; the origin is on the floor under the chair's centre.
import { manifold } from "raea/3d";
const rb = (w: number, h: number, d: number, r: number, x: number, y: number, z: number) => manifold.roundedBox(w, h, d, r).move(x, y, z);
const roll = (x: number) => manifold.cylinder(0.095, 0.84, 0.095, 32).move(x, 0.66, 0);   // the rolled top of an arm (cylinder along z)
const base = rb(0.86, 0.3, 0.82, 0.05, 0, 0.24, 0);
const cushion = rb(0.58, 0.15, 0.66, 0.06, 0, 0.45, 0.06);
const arms = [-1, 1].map(s => manifold.union(rb(0.17, 0.3, 0.84, 0.05, s * 0.35, 0.5, 0), roll(s * 0.35)));
const back = rb(0.86, 0.52, 0.2, 0.08, 0, 0.64, 0).rotate(-9, 0, 0).move(0, 0.06, -0.33);
const leather = manifold.union(base, cushion, ...arms, back);
const feet = manifold.union(...[[-0.34, -0.32], [0.34, -0.32], [-0.34, 0.32], [0.34, 0.32]].map(([x, z]) => manifold.cylinder(0.028, 0.1, 0.02, 20).rotate(90, 0, 0).move(x, 0.05, z)));
export default { leather, feet };
