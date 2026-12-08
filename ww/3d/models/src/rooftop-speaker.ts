// rooftop-speaker.ts: a club speaker cabinet for the rooftop's DJ booth (two either side), as raea Manifold solids: a
// cabinet with its front recessed round a 15" woofer and a 6" mid, a horn above them, a steel edge trim. Parts, one per
// material: cabinet (black), driver (the cones and their surrounds, dark grey), trim (steel). Metres; the front faces +z;
// the origin is on the floor under the cabinet's centre. raea's cylinder, cone and torus are centred and run along z.
import { manifold } from "raea/3d";

const W = 0.9, H = 1.6, D = 0.8, F = D / 2, Y0 = 0.03;   // F: the front face's z; Y0: the cabinet stands on its feet
const disc = (r: number, d: number, y: number, z: number, seg = 40) => manifold.cylinder(r, d, seg).move(0, y, z);   // a disc facing +z, centred at z
// the cabinet: the box, the woofer and mid holes cut 6 cm in, the horn's mouth cut as a flared slot
const box = manifold.box(W, H, D, true).move(0, Y0 + H / 2, 0);
const holes = manifold.union(disc(0.36, 0.14, Y0 + 0.58, F), disc(0.16, 0.14, Y0 + 1.12, F), manifold.hull(manifold.box(0.6, 0.16, 0.01, true).move(0, Y0 + 1.42, F), manifold.box(0.16, 0.05, 0.01, true).move(0, Y0 + 1.42, F - 0.12)));
const cabinet = box.minus(holes);
// the drivers: a cone sitting in each hole (a shallow cone, its dust cap), with a rubber surround ring at its rim
// (the hole's floor is at F - 0.07: the cone stands on it, narrow at the back, its rim and surround at F - 0.01)
const cone = (r: number, y: number) => manifold.union(
  manifold.cone(r * 0.28, r * 0.94, 0.06, 40).move(0, y, F - 0.045),
  manifold.sphere(r * 0.2, 24).scale(1, 1, 0.4).move(0, y, F - 0.05),
  manifold.torus(r * 0.97, r * 0.05).move(0, y, F - 0.015));
const driver = manifold.union(cone(0.36, Y0 + 0.58), cone(0.16, Y0 + 1.12));
// the trim: a steel frame round the front edge, and four feet
const frame = manifold.box(W + 0.02, H + 0.02, 0.03, true).minus(manifold.box(W - 0.06, H - 0.06, 0.05, true)).move(0, Y0 + H / 2, F);
const feet = [-1, 1].flatMap(sx => [-1, 1].map(sz => manifold.cylinder(0.04, 0.035, 16).rotate(-90, 0, 0).move(sx * (W / 2 - 0.08), 0.0175, sz * (D / 2 - 0.08))));
const trim = manifold.union(frame, ...feet);

export default { cabinet, driver, trim };
