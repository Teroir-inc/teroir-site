// den-table.ts: a low round cocktail table for THE DEN, a dark stone top on a stepped gold drum, with an ashtray and a
// cigar resting in it (the smoke curls from its tip). Metres; the origin is on the floor under the table's centre; y up.
import { manifold } from "raea/3d";
const disc = (r: number, h: number, y: number, r2 = r, seg = 48) => manifold.cylinder(r, h, r2, seg).rotate(-90, 0, 0).move(0, y, 0);
const top = disc(0.42, 0.05, 0.47, 0.42, 64);
const base = manifold.union(disc(0.3, 0.04, 0.02), disc(0.2, 0.42, 0.22, 0.22), disc(0.27, 0.04, 0.43));
const ash = disc(0.09, 0.03, 0.505, 0.1, 32).minus(disc(0.07, 0.03, 0.525, 0.075, 32)).move(0.12, 0, 0.05);
const cigar = manifold.cylinder(0.011, 0.15, 0.011, 12).rotate(0, 90, 0).move(0.17, 0.522, 0.05);
export default { top, base, ash, cigar };
