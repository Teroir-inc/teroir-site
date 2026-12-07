// shop-bell.ts: the brass service bell on the FREE room's counter (the newsletter). Metres; the origin is on the
// counter under the bell; up is +y.
import { manifold, crossSection } from "raea/3d";
const up = (s: any) => s.rotate(-90, 0, 0);   // revolved shapes grow along z: stand them up along y
const base = up(crossSection.polygon([[0, 0], [0.098, 0], [0.1, 0.006], [0.096, 0.022], [0.0, 0.022]]).revolve({ segments: 64 }));
const dome = up(crossSection.polygon([[0, 0.022], [0.08, 0.022], [0.08, 0.028], [0.074, 0.046], [0.062, 0.068], [0.044, 0.084], [0.022, 0.093], [0, 0.096]]).revolve({ segments: 64 }));
const plunger = manifold.union(manifold.cylinder(0.006, 0.03, 0.006, 16).rotate(90, 0, 0).move(0, 0.108, 0), manifold.sphere(0.017, 24).scale(1, 0.75, 1).move(0, 0.126, 0));
export default { base, brass: manifold.union(dome, plunger) };
