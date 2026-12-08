// shop-bookcase.ts: the FREE room's oak bookcase: two sides, a back, five shelves, a moulded crown and a plinth.
// The books are the scene's (instanced, and the six guides). Metres; it faces +z; the origin is on the floor at its centre.
import { manifold, crossSection } from "raea/3d";
const W = 1.5, H = 2.3, D = 0.36, T = 0.032;
const B = (w: number, h: number, d: number, x: number, y: number, z: number) => manifold.box(w, h, d).move(x, y, z);
const sides = [-1, 1].map(s => B(T, H - 0.09, D, s * (W / 2 - T / 2), 0.09 + (H - 0.09) / 2, 0));   // from inside the plinth to the crown
const back = B(W - 2 * T, H - 0.1, 0.012, 0, 0.1 + (H - 0.1) / 2, -D / 2 + 0.006);
export const SHELVES = [0.1, 0.62, 1.16, 1.7, 2.22];
const shelves = SHELVES.map(y => B(W - 2 * T, 0.028, D - 0.02, 0, y + 0.014, 0.01));
// the crown: an ogee-ish profile run along the front and the two returns (extruded along z, then turned)
const prof = crossSection.polygon([[0, 0], [0.05, 0], [0.05, 0.02], [0.035, 0.035], [0.05, 0.06], [0.07, 0.075], [0.07, 0.09], [0, 0.09]]);
const crownFront = prof.extrude(W + 0.14).rotate(0, 90, 0).move(-(W + 0.14) / 2, H - 0.005, D / 2 - 0.01);   // profile x -> outward (+z after turning)
const crownSlab = B(W + 0.1, 0.03, D + 0.06, 0, H + 0.01, 0.01);   // sits on the sides (1 cm into them)
const plinth = B(W + 0.02, 0.1, D + 0.02, 0, 0.05, 0.005);
export default { oak: manifold.union(...sides, back, ...shelves, crownSlab, plinth), trim: crownFront };
