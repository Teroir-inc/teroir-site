// shop-plinth.ts: THE DEN's plinth for the pass: a fluted black column on a stepped base, under a stepped cap.
// Metres; the origin is on the floor at its axis; up is +y; the top is at 1.0 m.
import { manifold, crossSection } from "raea/3d";
const up = (s: any) => s.rotate(-90, 0, 0);
const disc = (r: number, h: number, y: number) => up(manifold.cylinder(r, h, r, 64).move(0, 0, h / 2)).move(0, y, 0);
const shaft = disc(0.27, 0.78, 0.1).minus(manifold.union(...Array.from({ length: 20 }, (_, k) => { const a = k / 20 * Math.PI * 2; return up(manifold.cylinder(0.028, 0.66, 0.028, 16).move(0, 0, 0.33)).move(Math.cos(a) * 0.27, 0.16, Math.sin(a) * 0.27); })));
const stone = manifold.union(disc(0.36, 0.06, 0), disc(0.32, 0.04, 0.06), shaft, disc(0.32, 0.05, 0.88), disc(0.37, 0.07, 0.93));
const bands = manifold.union(up(crossSection.circle(0.012, 16).move(0.33, 0).revolve({ segments: 64 })).move(0, 0.1, 0), up(crossSection.circle(0.012, 16).move(0.375, 0).revolve({ segments: 64 })).move(0, 0.995, 0));
export default { stone, gold: bands };
