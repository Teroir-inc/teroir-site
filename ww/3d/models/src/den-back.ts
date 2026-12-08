// den-back.ts: THE DEN's back wall: 5.2 m by 3.2 m of panelling with a deep round recess for the vault, off-centre left,
// and a stepped art-deco surround round it. Metres; the wall's face is at z = 0 facing +z; x = 0 is the room's centre;
// y = 0 the floor. Parts: wall (the slab, its panels and the recess), trim (gold: the stepped surround, rails, skirting).
import { manifold, crossSection } from "raea/3d";
const VX = -1.15, VY = 1.45, R = 1.12, DEEP = 0.26;
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => manifold.box(w, h, d).move(x, y, z);
const cyl = (r: number, h: number, z: number, seg = 72) => manifold.cylinder(r, h, r, seg).move(VX, VY, z);
const slab = box(5.2, 3.2, 0.34, 0, 1.6, -0.17);
// raised panels on the right of the recess (behind the fireplace and relief they are covered; they show at the edges)
const panels = [[0.75, 2.0], [2.1, 2.0]].map(([x, w]) => manifold.union(box(0.9, 1.5, 0.03, x, 2.0, 0.015), box(0.9, 0.55, 0.03, x, 0.55, 0.015)));
const recess = cyl(R, DEEP * 2, 0);
const wall = manifold.union(slab, ...panels).minus(recess);
// the stepped surround: three rings stepping out from the recess's lip, and a keystone at the top
const step = (r0: number, r1: number, z: number) => cyl(r1, 0.04, z).minus(cyl(r0, 0.2, z));
const surround = manifold.union(step(R, R + 0.07, 0.03), step(R + 0.11, R + 0.16, 0.022), step(R + 0.2, R + 0.23, 0.015),
  box(0.22, 0.3, 0.06, VX, VY + R + 0.12, 0.03));
// rails: a dado rail at 0.9 m and a picture rail at 2.75 m, broken by the surround; skirting at the floor
const rail = (y: number, h: number, d: number) => box(5.2, h, d, 0, y, d / 2).minus(cyl(R + 0.25, 1, 0));
const trim = manifold.union(surround, rail(0.92, 0.04, 0.04), rail(2.78, 0.05, 0.05), box(5.2, 0.12, 0.03, 0, 0.06, 0.015).minus(cyl(R + 0.25, 1, 0)));
export default { wall: wall.simplify(0.001), trim: trim.simplify(0.001) };
