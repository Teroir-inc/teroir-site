// den-stanchion.ts: a brass stanchion for THE DEN's way out: a weighted round foot, a fluted post, a ball top with the
// rope's hook. Metres; the origin is on the floor under the post; y up (revolved along z, then stood up).
import { manifold, crossSection } from "raea/3d";
const post = crossSection.polygon([[0, 0], [0.16, 0], [0.16, 0.02], [0.12, 0.04], [0.05, 0.06], [0.025, 0.09], [0.025, 0.86], [0.04, 0.88], [0.04, 0.9], [0, 0.9]]).revolve({ segments: 40 });
const brass = manifold.union(post, manifold.sphere(0.055, 24).move(0, 0, 0.93), manifold.torus(0.03, 0.008, 20, 8).rotate(90, 0, 0).move(0, 0.05, 0.9)).rotate(-90, 0, 0);
export default { brass };
