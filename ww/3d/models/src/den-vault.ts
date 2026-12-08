// den-vault.ts: THE DEN's vault door, set into a round recess in the back wall (den-back). Raea Manifold solids, joined into
// ww/3d/models/den-vault.glb by scripts/raea_models.mjs (one mesh per part; the scene gives materials).
// Metres; the door faces +z; the origin is the door's centre on the recess floor. `bolt` is ONE bolt head at the origin
// and `wheel` is centred on the origin: the scene instances the bolts round the rim and turns the wheel.
import { manifold, crossSection } from "raea/3d";
const ring = (R: number, r: number, z: number, seg = 72) => crossSection.circle(r, 12).move(R, 0).revolve({ segments: seg }).move(0, 0, z);
const cyl = (r: number, h: number, z: number, seg = 72) => manifold.cylinder(r, h, r, seg).move(0, 0, z);
// the frame: a thick ring standing proud, a stepped collar behind it, four hinge blocks on the right inside the ring's line
const frame = manifold.union(ring(0.95, 0.085, 0.09), cyl(1.04, 0.06, 0.03).minus(cyl(0.9, 0.2, 0.03)), cyl(1.0, 0.04, 0.1).minus(cyl(0.93, 0.2, 0.1)));
// the door: a steel slab, two machined grooves, a raised boss, a dial plate with its ticks
const slab = cyl(0.875, 0.2, 0.12);
const groove = (R: number) => cyl(R + 0.014, 0.03, 0.225).minus(cyl(R - 0.014, 0.05, 0.225));
const ticks = Array.from({ length: 24 }, (_, k) => manifold.box(0.012, 0.05, 0.02).move(0, 0.56, 0.226).rotate(0, 0, k * 15));
const door = manifold.union(slab.minus(groove(0.62)).minus(groove(0.44)), cyl(0.2, 0.04, 0.235), ...ticks);
// one bolt head: a domed stud on a washer
const bolt = manifold.union(manifold.sphere(0.04, 14).scale(1, 1, 0.6), cyl(0.052, 0.014, -0.004, 20));
// the wheel: rim, six spokes with ball ends, a hub
const spokes = [0, 60, 120].map(d => manifold.box(0.62, 0.036, 0.036).rotate(0, 0, d));
const wheel = manifold.union(ring(0.3, 0.026, 0, 72), ...spokes, cyl(0.075, 0.12, -0.03, 32),
  ...[0, 60, 120, 180, 240, 300].map(d => manifold.sphere(0.034, 12).move(Math.cos(d * Math.PI / 180) * 0.3, Math.sin(d * Math.PI / 180) * 0.3, 0)));
const thin = (m: any) => m.simplify(0.0015);
export default { frame: thin(frame), door: thin(door), bolt, wheel: thin(wheel) };
