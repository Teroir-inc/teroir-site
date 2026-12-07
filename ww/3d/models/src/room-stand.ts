// room-stand.ts: the lock terminal's stand, shared by the rooftop and the lab: a host's podium, as raea Manifold solids.
// A plinth, a column tapering up to a gold band, and a slanted head with the screen's recess cut into its face (the
// scene puts its own lit screen and padlock in the recess). Parts: body (the plinth, column and head), band (gold).
// Metres; the screen faces +z; the origin is on the floor under the column. The head: centre (0, 1.28, 0), tipped back
// 16 degrees (rotate x -16), its face at local z +0.05, the recess 0.68 x 0.46 x 0.02 deep.
import { manifold } from "raea/3d";

const slab = (w: number, d: number, y: number) => manifold.box(w, 0.01, d, true).move(0, y, 0);
const plinth = manifold.box(0.62, 0.06, 0.46, true).move(0, 0.03, 0);
const column = manifold.hull(slab(0.5, 0.36, 0.06), slab(0.34, 0.24, 1.0));
const neck = manifold.hull(slab(0.34, 0.24, 1.0), slab(0.5, 0.12, 1.12));
const head = manifold.box(0.82, 0.6, 0.1, true).minus(manifold.box(0.68, 0.46, 0.04, true).move(0, 0, 0.05)).rotate(-16, 0, 0).move(0, 1.28, 0);
const body = manifold.union(plinth, column, neck, head);
const band = manifold.hull(slab(0.37, 0.27, 0.95), slab(0.35, 0.25, 1.02));

export default { body, band };
