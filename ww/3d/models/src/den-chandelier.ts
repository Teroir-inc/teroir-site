// den-chandelier.ts: an art-deco tiered chandelier for THE DEN's double-height room: a ceiling rose, a rod, three
// stepped frosted-glass tiers (the scene lights them) held in gold rings, a ball finial. Metres; the origin is the
// ceiling's face above it; it hangs down -y. Parts: gold, glass.
import { manifold, crossSection } from "raea/3d";
const up = (m: any) => m.rotate(-90, 0, 0);
const ring = (R: number, y: number) => up(manifold.torus(R, 0.018, 48, 10)).move(0, y, 0);
const gold = manifold.union(up(manifold.cylinder(0.2, 0.06, 0.14, 48)).move(0, -0.03, 0), up(manifold.cylinder(0.018, 1.32, 0.018, 12)).move(0, -0.7, 0),
  ring(0.44, -1.32), ring(0.33, -1.58), ring(0.22, -1.82), manifold.sphere(0.06, 20).move(0, -2.02, 0),
  ...[[0.44, -1.32], [0.33, -1.58], [0.22, -1.82]].flatMap(([R, y]) => [0, 60, 120, 180, 240, 300].map(d => manifold.box(R, 0.014, 0.014).move(R / 2, y, 0).rotate(0, d, 0))),
  up(manifold.cylinder(0.04, 0.72, 0.04, 16)).move(0, -1.67, 0));
const tier = (r0: number, r1: number, y0: number, h: number) => up(crossSection.polygon([[r0 - 0.03, 0], [r0, 0], [r1, h], [r1 - 0.03, h]]).revolve({ segments: 48 })).move(0, y0, 0);
const glass = manifold.union(tier(0.34, 0.44, -1.49, 0.17), tier(0.24, 0.33, -1.74, 0.16), tier(0.15, 0.22, -1.96, 0.14));   // each hangs from its ring
export default { gold: gold.simplify(0.001), glass: glass.simplify(0.001) };
