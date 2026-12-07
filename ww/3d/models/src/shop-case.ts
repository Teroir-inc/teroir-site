// shop-case.ts: a BACKROOM display case (a vitrine): a panelled wooden stand with a moulded foot and top, a glass
// box in a slim brass frame, and a light strip under the glass that glows when the guide inside is opened or owned.
// Parts: stand (wood), frame (brass), glass, strip (the glow). Metres; it faces +z; the origin is on the floor at its
// centre; the glass sits on top of the stand at 0.95 m (the scene puts the guide there).
import { manifold } from "raea/3d";
const W = 0.48, H = 0.5, D = 0.42, BASE = 0.95, F = 0.012;
const B = (w: number, h: number, d: number, x: number, y: number, z: number) => manifold.box(w, h, d).move(x, y, z);
// the stand: a body set back from a moulded foot and a lipped top, with a recessed panel on each face
const body = B(W - 0.02, BASE - 0.15, D - 0.02, 0, 0.08 + (BASE - 0.15) / 2, 0);   // into the top's lip by 1 cm
const recess = manifold.union(B(W - 0.12, BASE - 0.36, 0.02, 0, BASE / 2, (D - 0.02) / 2), B(W - 0.12, BASE - 0.36, 0.02, 0, BASE / 2, -(D - 0.02) / 2),
  B(0.02, BASE - 0.36, D - 0.12, (W - 0.02) / 2, BASE / 2, 0), B(0.02, BASE - 0.36, D - 0.12, -(W - 0.02) / 2, BASE / 2, 0));
const foot = manifold.union(B(W + 0.06, 0.06, D + 0.06, 0, 0.03, 0), B(W + 0.03, 0.03, D + 0.03, 0, 0.075, 0));
const top = manifold.union(B(W + 0.03, 0.03, D + 0.03, 0, BASE - 0.055, 0), B(W + 0.06, 0.04, D + 0.06, 0, BASE - 0.02, 0));   // its face is BASE: the glass stands on it
const stand = manifold.union(body.minus(recess), foot, top);
// the frame: four corner posts and the rails round the top and bottom of the glass
const posts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => B(F, H + 0.005, F, sx * (W / 2 - F / 2), BASE - 0.005 + (H + 0.005) / 2, sz * (D / 2 - F / 2)));
const rails = [BASE + F / 2, BASE + H - F / 2].flatMap(y => [B(W, F, F, 0, y, D / 2 - F / 2), B(W, F, F, 0, y, -D / 2 + F / 2), B(F, F, D, W / 2 - F / 2, y, 0), B(F, F, D, -W / 2 + F / 2, y, 0)]);
const frame = manifold.union(...posts, ...rails);
// the glass: a closed box just inside the frame
const glass = B(W - 0.006, H - 0.003, D - 0.006, 0, BASE + (H - 0.003) / 2, 0).minus(B(W - 0.018, H - 0.018, D - 0.018, 0, BASE + H / 2, 0));
// the strip: a thin band of light round the stand just under the glass
const strip = B(W + 0.004, 0.012, D + 0.004, 0, BASE - 0.076, 0).minus(B(W - 0.03, 0.02, D - 0.03, 0, BASE - 0.076, 0));
export default { stand, frame, glass, strip };
