// rooftop-decks.ts: the DJ's set on the booth's top: two media players (a jog wheel each, a screen, a row of pads) either
// side of a four-channel mixer (knobs in rows, four faders, a crossfader), as raea Manifold solids. Parts, one per
// material: gear (the bodies, matte black), metal (jog wheels, knobs, fader caps), lit (screens and pads: they glow).
// Metres; the DJ stands at -z, the crowd at +z (the booth's front); the origin is on the desk top, at the mixer's centre.
// raea's cylinder is centred and runs along z: stood up with rotate(-90, 0, 0).
import { manifold } from "raea/3d";

const up = (r: number, h: number, x: number, y: number, z: number, seg = 24) => manifold.cylinder(r, h, seg).rotate(-90, 0, 0).move(x, y + h / 2, z);
const BH = 0.1;   // the bodies' height
const player = (x: number) => ({
  body: manifold.box(0.32, BH, 0.42, true).move(x, BH / 2, 0),
  metal: manifold.union(up(0.105, 0.02, x, BH - 0.004, 0.03, 40), up(0.03, 0.012, x, BH + 0.014, 0.03)),
  lit: manifold.union(manifold.box(0.18, 0.012, 0.07, true).move(x, BH, -0.15), ...[0, 1, 2, 3].map(k => manifold.box(0.05, 0.012, 0.04, true).move(x - 0.105 + k * 0.07, BH, 0.17))),
});
const L = player(-0.318), R = player(0.318);   // (butted against the mixer, as a booth sets them up)
const mixer = manifold.box(0.32, BH, 0.4, true).move(0, BH / 2, 0);
const knobs = [];
for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) knobs.push(up(0.013, 0.022, -0.105 + c * 0.07, BH - 0.004, -0.16 + r * 0.055, 14));
const faders = [0, 1, 2, 3].map(c => manifold.box(0.02, 0.016, 0.026, true).move(-0.105 + c * 0.07, BH + 0.006, 0.1));
const xfader = manifold.box(0.04, 0.016, 0.02, true).move(0, BH + 0.006, 0.17);
const slots = manifold.union(...[0, 1, 2, 3].map(c => manifold.box(0.006, 0.01, 0.1, true).move(-0.105 + c * 0.07, BH, 0.1)), manifold.box(0.12, 0.01, 0.006, true).move(0, BH, 0.17));

export default {
  gear: manifold.union(L.body, R.body, mixer.minus(slots)),
  metal: manifold.union(L.metal, R.metal, ...knobs, ...faders, xfader),
  lit: manifold.union(L.lit, R.lit),
};
