// rooftop-heli.ts: the helicopter on the rooftop's pad, as raea Manifold solids. `raea make solid export --part NAME`
// writes each part, and scripts/raea_models.mjs joins the parts into ww/3d/models/rooftop-heli.glb, one named mesh per part
// (the scene gives each part its material). Metres; the nose points +x, up is +y; the origin is on the pad, under the mast.
// Long round parts are tubes between two points (a hull of two spheres), so no part depends on which way a solid turns.
import { manifold, crossSection } from "raea/3d";

type V = [number, number, number];
const ball = (r: number, [x, y, z]: V, s: V = [1, 1, 1], seg = 28) => manifold.sphere(r, seg).scale(...s).move(x, y, z);
const tube = (a: V, b: V, ra: number, rb = ra, seg = 12) => manifold.hull(ball(ra, a, [1, 1, 1], seg), ball(rb, b, [1, 1, 1], seg));

// the cabin: a teardrop hull of three ellipsoids, the nose low and round, the back drawn up toward the boom
const cabin = manifold.hull(ball(1, [0.35, 1.38, 0], [1.55, 0.92, 0.95]), ball(0.8, [1.45, 1.18, 0], [0.75, 0.62, 0.72]), ball(0.55, [-1.35, 1.6, 0], [0.9, 0.7, 0.6]));
// the canopy: the hull's front upper quarter, a skin a little proud of it
const window = manifold.box(2.4, 1.3, 2.4, true).move(1.3, 1.85, 0);
const canopy = cabin.scale(1.015).intersect(window).minus(cabin.scale(0.985));
// the boom, tapering back to the fin; the fin; the stabiliser across the boom
const boom = tube([-1.6, 1.7, 0], [-5.2, 1.78, 0], 0.26, 0.09);
const fin = crossSection.polygon([[0, 0], [0.62, 0], [0.34, 1.1], [0.06, 1.1]]).extrude(0.07).move(0, 0, -0.035).move(-5.55, 1.62, 0);
const stab = manifold.box(0.5, 0.04, 1.4, true).move(-4.55, 1.76, 0);
const mast = tube([0, 2.15, 0], [0, 2.5, 0], 0.11);
const exhaust = tube([-0.9, 2.05, 0.25], [-1.5, 2.0, 0.3], 0.09, 0.07);
const body = manifold.union(cabin.minus(window.scale(0.999)), boom, fin, stab, mast, exhaust);
// the skids: two tubes, their fronts curled up, each on two struts that meet the cabin's belly
const skid = (z: number) => manifold.union(
  tube([-1.45, 0.06, z], [1.45, 0.06, z], 0.05),
  tube([1.45, 0.06, z], [1.78, 0.28, z], 0.05),
  tube([-0.8, 0.06, z], [-0.75, 0.85, z * 0.55], 0.04),
  tube([0.85, 0.06, z], [0.8, 0.78, z * 0.55], 0.04),
);
const skids = manifold.union(skid(0.8), skid(-0.8));
// the hub on the mast: a short drum and a cap
const hub = manifold.union(tube([0, 2.5, 0], [0, 2.62, 0], 0.2), ball(0.12, [0, 2.66, 0], [1, 0.6, 1]));
// the blades turn in the scene, so they are their own part, flat, centred on the origin
const blade = manifold.box(5.4, 0.035, 0.26, true).move(2.85, 0, 0);
const rotor = manifold.union(blade, blade.rotate(0, 90, 0), blade.rotate(0, 180, 0), blade.rotate(0, 270, 0), tube([0, -0.06, 0], [0, 0.06, 0], 0.22));
const tail = manifold.union(manifold.box(0.07, 1.0, 0.02, true), manifold.box(1.0, 0.07, 0.02, true), tube([0, 0, -0.04], [0, 0, 0.04], 0.07));

// simplify: drops facets flatter than 3 mm (the spheres come round at a fixed resolution), so the model fits its 200 kB
const thin = (m: any) => m.simplify(0.003);
export default { body: thin(body), canopy: thin(canopy), skids: thin(skids.union(hub)), rotor: thin(rotor), tail };
