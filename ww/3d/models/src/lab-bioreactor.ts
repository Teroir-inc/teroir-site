// lab-bioreactor.ts: one benchtop stirred-tank bioreactor for the lab's bench (g1..g3), as raea Manifold solids, built
// the way the real ones are: a glass vessel on a steel base, held between the base and a steel headplate by three tie
// rods; on the headplate the stirrer's motor and two probes reaching down into the culture. Three parts, one per
// material: glass (the vessel's wall), steel, liquid (the culture: the scene makes it glow when the light is on).
// Metres; up is +y; the origin is on the bench under the vessel's axis. scripts/raea_models.mjs joins the parts.
import { manifold, crossSection } from "raea/3d";

const R = 0.15, T = 0.006, B = 0.05, H = 0.4;   // vessel radius, wall, base height, vessel height
// a cylinder stood on its foot at (x, y, z), h tall (raea's cylinder runs along z, centred on its middle)
const col = (r: number, h: number, y: number, x = 0, z = 0, seg = 32) => manifold.cylinder(r, h, seg).rotate(-90, 0, 0).move(x, y + h / 2, z);
const ring = (r: number, h: number, y: number) => col(r, h, y);
// the glass: the wall revolved from its section, a rounded foot into the base, open at the top under the headplate
const wall = crossSection.polygon([[R - T, B - 0.004], [R, B - 0.004], [R, B + H], [R - T, B + H]]).revolve({ segments: 48 }).rotate(-90, 0, 0);   // (revolve runs along z, as cylinders do)
const floor = ring(R, T + 0.004, B - 0.004);   // (seated 4 mm into the base's lip)
const glass = manifold.union(wall, floor);
// the steel: the base (a short drum with a lip), three tie rods, the headplate, the motor, two probes and a sample port
const base = manifold.union(ring(R + 0.04, B, 0), ring(R + 0.02, 0.012, B - 0.006));
const rods = [0, 120, 240].map(a => { const x = Math.cos(a * Math.PI / 180) * (R + 0.025), z = Math.sin(a * Math.PI / 180) * (R + 0.025); return col(0.006, H + 0.03, B - 0.01, x, z, 12); });
const head = ring(R + 0.035, 0.018, B + H);
const motor = manifold.union(ring(0.05, 0.124, B + H + 0.014), ring(0.035, 0.02, B + H + 0.138));
const probes = [[0.07, 0.03], [-0.05, -0.07]].map(([x, z]) => manifold.union(col(0.006, 0.3, B + H - 0.26, x, z, 10), col(0.011, 0.05, B + H + 0.014, x, z, 12)));
const shaft = col(0.005, 0.3, B + H - 0.28, 0, 0, 10);
const impeller = manifold.union(manifold.box(0.08, 0.012, 0.01, true), manifold.box(0.01, 0.012, 0.08, true)).move(0, B + H - 0.27, 0);
const port = col(0.008, 0.064, B + H + 0.014, -0.09, 0.06, 10);
const steel = manifold.union(base, ...rods, head, motor, ...probes, shaft, impeller, port);
// the culture: fills the vessel two thirds up (a hair inside the glass, so the two never share a face)
const liquid = ring(R - T - 0.001, H * 0.66, B + T);

export default { glass, steel, liquid };
