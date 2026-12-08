// shop-neon-den.ts: one of the shop's neon signs (THE DEN): solid lit letters, set with open spacing, on a dark board on
// two standoffs.
// Parts per sign: <word>-tube (glowing) and <word>-board (dark). Metres; each sign faces +z, centred on its origin.
import { manifold } from "raea/3d";
function sign(word: string, size: number, pad = 0.07) {
  // set letter by letter: tracking of a fifth of the size and a word space of most of a letter, so THE and DEN stay two
  // words through the dots (the font's own spacing ran them together)
  let x = 0; const parts: any[] = [];
  for (const ch of word) {
    if (ch === " ") { x += size * 0.7; continue; }
    const t = manifold.text3d(ch, size, 0.02), b = t.bounds(); parts.push(t.move(x - b.min[0], 0, 0)); x += b.max[0] - b.min[0] + size * 0.2;
  }
  const t = manifold.union(...parts), b = t.bounds(), cx = (b.min[0] + b.max[0]) / 2, cy = (b.min[1] + b.max[1]) / 2;
  const flat = t.move(-cx, -cy, 0).project();
  // solid letters, bolder than the font: hollow tube outlines turned to mush at the phone's dot pitch
  const tube = flat.offset(0.008, { join: "round" }).extrude(0.016).move(0, 0, 0.006);
  const w = b.max[0] - b.min[0] + 2 * pad, h = b.max[1] - b.min[1] + 2 * pad;
  const board = manifold.union(manifold.roundedBox(w, h, 0.02, 0.008).move(0, 0, 0.0), ...[-1, 1].map(s => manifold.cylinder(0.008, 0.03, 0.008, 12).move(s * w * 0.35, 0, 0.02)));
  return { tube, board };
}
const S = sign("THE DEN", 0.24);
export default { tube: S.tube.simplify(0.0015), board: S.board };   // (simplify: the font curves come very fine)
