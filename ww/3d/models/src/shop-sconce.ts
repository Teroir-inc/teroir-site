// shop-sconce.ts: THE DEN's wall sconce: a gold backplate, an arm and a gallery holding a frosted tulip shade.
// Metres; the origin is on the wall's face at the plate's centre; out of the wall is +z; up is +y.
import { manifold, crossSection } from "raea/3d";
const up = (s: any) => s.rotate(-90, 0, 0);   // revolved shapes grow along z: stand them up along y
const plate = manifold.roundedBox(0.13, 0.32, 0.024, 0.008).move(0, 0, 0.012);
const arm = manifold.cylinder(0.011, 0.13, 0.011, 16).move(0, -0.07, 0.085);   // from the plate out to the gallery
const gallery = up(crossSection.polygon([[0.0, 0], [0.056, 0], [0.06, 0.012], [0.05, 0.024], [0.0, 0.024]]).revolve({ segments: 48 })).move(0, -0.082, 0.15);
const elbow = manifold.cylinder(0.011, 0.03, 0.011, 16).rotate(90, 0, 0).move(0, -0.072, 0.15);   // the arm turns up into the gallery
const gold = manifold.union(plate, arm, elbow, gallery);
const shade = up(crossSection.polygon([[0.0, 0], [0.046, 0], [0.062, 0.05], [0.082, 0.12], [0.084, 0.13], [0.0, 0.13]]).revolve({ segments: 48 })).move(0, -0.058, 0.15);
export default { gold, shade };
