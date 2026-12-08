// shop-counter.ts: the FREE room's shop counter: a panelled oak front, a dark moulded top, a kick plinth.
// Metres; the front faces +z; the origin is on the floor under the counter's centre.
import { manifold } from "raea/3d";
const W = 1.5, H = 1.0, D = 0.6;
const body = manifold.box(W - 0.06, H - 0.1, D - 0.06).move(0, 0.06 + (H - 0.1) / 2, 0);   // up into the top by 1 cm, down into the kick
// three raised-and-fielded panels in the front: a recess with a raised field inside it
const panels = [-0.47, 0, 0.47].map(x => manifold.box(0.38, 0.58, 0.03).move(x, 0.5, (D - 0.06) / 2));
const fields = [-0.47, 0, 0.47].map(x => manifold.roundedBox(0.3, 0.5, 0.03, 0.008).move(x, 0.5, (D - 0.06) / 2 - 0.006));
const front = manifold.union(manifold.difference(body, ...panels), ...fields);
const top = manifold.roundedBox(W + 0.06, 0.05, D + 0.06, 0.018).move(0, H - 0.025, 0);
const kick = manifold.box(W - 0.1, 0.07, D - 0.1).move(0, 0.035, 0);
export default { oak: front, trim: manifold.union(top, kick) };
