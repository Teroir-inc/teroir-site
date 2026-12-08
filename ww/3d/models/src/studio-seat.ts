// studio-seat.ts: one cinema seat for the studio's velvet rows (instanced 154 times, so it stays near 300 triangles).
// Plain boxes, not rounded ones: 154 copies must fit the scene budget (150k triangles). Two parts, one per material: velvet (the cushion and the back, its top rounded like a shell) and frame (the deco end
// standard, stepped like the proscenium, with its armrest and the seat's pivot rail). Metres; the seat faces -z, up is
// +y, the origin is on the floor under the cushion's centre. scripts/raea_models.mjs joins the parts.
import { manifold, crossSection } from "raea/3d";

// the cushion, a little tipped back; the back, leaning, its top a half disc (a shell)
const cushion = manifold.box(0.55, 0.11, 0.46, true).rotate(-4, 0, 0).move(0, 0.45, -0.02);
const backPanel = manifold.box(0.54, 0.56, 0.1, true);
const shell = crossSection.circle(0.27, 14).intersect(crossSection.rect(0.6, 0.3).move(-0.3, 0)).extrude(0.1).move(0, 0, -0.05).move(0, 0.26, 0);
const back = manifold.union(backPanel, shell).rotate(-10, 0, 0).move(0, 0.74, 0.2);
const velvet = manifold.union(cushion, back);
// the end standard: a stepped deco profile (like the proscenium's steps) cut as a slab, the armrest on top
const prof = crossSection.polygon([[-0.26, 0], [0.3, 0], [0.3, 0.5], [0.24, 0.5], [0.24, 0.62], [0.16, 0.62], [0.16, 0.7], [-0.22, 0.7], [-0.26, 0.64]]);
const standard = prof.extrude(0.05).rotate(0, 90, 0).move(0.29, 0, 0);
const arm = manifold.box(0.07, 0.04, 0.42, true).move(0.29, 0.72, -0.02);
const rail = manifold.box(0.62, 0.05, 0.05, true).move(0.0, 0.32, 0.12);
const frame = manifold.union(standard, arm, rail);

const thin = (m: any) => m.simplify(0.002);   // (raea export checks the read-back to about 2 mm)
export default { velvet: thin(velvet), frame: thin(frame) };
