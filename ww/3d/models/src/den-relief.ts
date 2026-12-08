// den-relief.ts: the sunburst over THE DEN's fireplace, a real art-deco wall relief: a half sun and fifteen stepped rays
// fanning from it, every other ray longer, in two depths, on a stepped arch. Lit from below by the mantel's uplights.
// Metres; the back is at z = 0 on the wall, it faces +z; the origin is the sun's centre at the bottom edge.
import { manifold, crossSection } from "raea/3d";
const sun = manifold.union(crossSection.circle(0.22, 48).extrude(0.07), crossSection.circle(0.15, 48).extrude(0.1)).trim(0, 1, 0, 0);
const rays = Array.from({ length: 15 }, (_, k) => {
  const a = (6 + k * 12) * Math.PI / 180, long = k % 2 === 0, r0 = 0.27, r1 = long ? 0.8 : 0.6, w0 = 0.025, w1 = long ? 0.06 : 0.045, d = long ? 0.06 : 0.04;
  const c = Math.cos(a), s = Math.sin(a), px = -s, py = c;
  const pts: [number, number, number][] = [];
  for (const [r, w] of [[r0, w0], [r1, w1]]) for (const sd of [-1, 1]) { pts.push([c * r + px * w * sd, s * r + py * w * sd, 0]); pts.push([c * r + px * w * sd * 0.6, s * r + py * w * sd * 0.6, d]); }
  return manifold.hull(pts);
});
const arch = (r0: number, r1: number, z: number) => crossSection.circle(r1, 64).minus(crossSection.circle(r0, 64)).extrude(z).trim(0, 1, 0, 0);
const plate = crossSection.circle(0.98, 64).extrude(0.012).trim(0, 1, 0, 0);   // the backing every ray stands on
const rays_ = manifold.union(plate, sun, ...rays, arch(0.86, 0.9, 0.03), arch(0.94, 0.96, 0.02), manifold.box(1.96, 0.04, 0.04).move(0, 0.02, 0.02));
export default { rays: rays_.simplify(0.001) };
