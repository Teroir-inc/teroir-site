// shop-vault.ts: THE DEN's vault door, a heavy round door set in a gold ring on the back wall. Raea Manifold solids,
// joined into ww/3d/models/shop-vault.glb by scripts/raea_models.mjs (one mesh per part; the scene gives materials).
// Metres; the door faces +z; the origin is the door's centre on the wall's face.
import { manifold, crossSection } from "raea/3d";
const ring = (R: number, r: number, z: number, seg = 64) => crossSection.circle(r, 12).move(R, 0).revolve({ segments: seg }).move(0, 0, z);
const cyl = (r: number, h: number, z: number, seg = 64) => manifold.cylinder(r, h, r, seg).move(0, 0, z);
// the frame: a thick gold ring standing proud of the wall, a stepped collar behind it
const frame = manifold.union(ring(0.95, 0.085, 0.07), cyl(1.04, 0.05, 0.025).minus(cyl(0.9, 0.2, 0.02)));
// the door: a slab of steel with two machined rings cut in its face and a raised boss in the middle
const slab = cyl(0.875, 0.2, 0.1);
const groove = (R: number) => cyl(R + 0.012, 0.03, 0.205).minus(cyl(R - 0.012, 0.05, 0.205));
const door = manifold.union(slab.minus(groove(0.62)).minus(groove(0.42)), cyl(0.18, 0.04, 0.215));
// the trim: sixteen bolt heads round the rim, the wheel (rim, three spokes, hub), two hinge knuckles on the left
const bolts = Array.from({ length: 16 }, (_, k) => { const a = k / 16 * Math.PI * 2; return manifold.sphere(0.034, 10).scale(1, 1, 0.55).move(Math.cos(a) * 0.76, Math.sin(a) * 0.76, 0.2); });
const spokes = [0, 60, 120].map(d => manifold.box(0.6, 0.032, 0.032).rotate(0, 0, d).move(0, 0, 0.3));
const wheel = manifold.union(ring(0.29, 0.024, 0.3, 64), ...spokes, cyl(0.07, 0.11, 0.27, 32), ...[0, 60, 120, 180, 240, 300].map(d => manifold.sphere(0.03, 10).move(Math.cos(d * Math.PI / 180) * 0.29, Math.sin(d * Math.PI / 180) * 0.29, 0.3)));
const hinges = [-0.42, 0.42].map(y => manifold.cylinder(0.05, 0.24, 0.05, 24).rotate(90, 0, 0).move(-0.99, y, 0.16));
const trim = manifold.union(...bolts, wheel, ...hinges);
const thin = (m: any) => m.simplify(0.0015);   // facets flatter than 1.5 mm go (fits the 200 kB budget)
export default { frame: thin(frame), door: thin(door), trim: thin(trim) };
