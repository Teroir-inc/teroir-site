// shop-neon-backroom.ts: one of the shop's neon signs (BACKROOM) as real tubes. Each word's letters are outlined by a glass tube (the
// letters' outline grown and shrunk, so the tube follows every stroke), on a dark board on two standoffs.
// Parts per sign: <word>-tube (glowing) and <word>-board (dark). Metres; each sign faces +z, centred on its origin.
import { manifold } from "raea/3d";
function sign(word: string, size: number, pad = 0.07) {
  const t = manifold.text3d(word, size, 0.02), b = t.bounds(), cx = (b.min[0] + b.max[0]) / 2, cy = (b.min[1] + b.max[1]) / 2;
  const flat = t.move(-cx, -cy, 0).project();
  // a 2 cm tube (reads at the phone's dot pitch), set into the board's face (the clips aren't modelled)
  const tube = flat.offset(0.011, { join: "round" }).minus(flat.offset(-0.009, { join: "round" })).extrude(0.016).move(0, 0, 0.006);
  const w = b.max[0] - b.min[0] + 2 * pad, h = b.max[1] - b.min[1] + 2 * pad;
  const board = manifold.union(manifold.roundedBox(w, h, 0.02, 0.008).move(0, 0, 0.0), ...[-1, 1].map(s => manifold.cylinder(0.008, 0.03, 0.008, 12).move(s * w * 0.35, 0, 0.02)));
  return { tube, board };
}
const S = sign("BACKROOM", 0.24);
export default { tube: S.tube.simplify(0.0015), board: S.board };   // (simplify: the font curves come very fine)
