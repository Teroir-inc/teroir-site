// den-lamp.ts: a floor lamp for THE DEN: a stepped round base, a slim stem with two collars, a tapered drum shade.
// Metres; the origin is on the floor under the stem; y up (revolved along z, then stood up).
import { manifold, crossSection } from "raea/3d";
const up = (m: any) => m.rotate(-90, 0, 0);
const metal = up(manifold.union(
  crossSection.polygon([[0, 0], [0.17, 0], [0.17, 0.025], [0.12, 0.035], [0.11, 0.055], [0.03, 0.065], [0.016, 0.08], [0.016, 1.42], [0.03, 1.43], [0.03, 1.46], [0, 1.46]]).revolve({ segments: 48 }),
  manifold.torus(0.021, 0.008, 24, 8).move(0, 0, 0.62), manifold.torus(0.021, 0.008, 24, 8).move(0, 0, 1.05),
  manifold.cylinder(0.006, 0.18, 0.006, 8).move(0, 0, 1.52),
  ...[0, 120, 240].map(d => manifold.box(0.13, 0.01, 0.01).move(0.075, 0, 1.347).rotate(0, 0, d))));   // the spider arms that hold the shade
const shade = up(crossSection.polygon([[0.13, 1.34], [0.235, 1.34], [0.165, 1.66], [0.115, 1.66], [0.18, 1.355], [0.13, 1.355]]).revolve({ segments: 48 }));
export default { metal, shade };
