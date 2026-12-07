import { AbsoluteFill, Composition, registerRoot } from "raea";
import { Cuboid } from "raea/3d";
import { StandardMaterial } from "raea/pbr";
import { Mesh3d } from "raea/mesh";
import { AmbientLight, DirectionalLight } from "raea/light";
import { Transform } from "raea/transform";
import { Camera3d } from "raea/camera";
import * as m from "./rooftop-heli";
const spec: Record<string, unknown> = (m as any).params ?? {};
const p: Record<string, unknown> = {};
for (const [k, v] of Object.entries(spec)) p[k] = Array.isArray(v) ? v[2] : (v && typeof v === "object" && "default" in (v as any)) ? (v as any).default : v;
Object.assign(p, {});
let parts: Record<string, any> | null = null;
const get = () => {
  if (parts) return parts;
  const made = typeof (m as any).default === "function" ? (m as any).default(p) : (m as any).default;
  return (parts = typeof made?.expr === "string" ? { solid: made } : made);
};
const COLOURS = ["#c9b79c", "#8fa6b8", "#b48a78", "#9cb48a", "#b8a46a", "#a08cb4", "#7fb0a8", "#c4a0a0"];
function View() {
  return (
    <AbsoluteFill style={{ background: "#1c1c1e" }}>
      <Camera3d transform={Transform.fromXyz(14.881520456625118, 11.537064319637583, 14.881520456625118).lookingAt([0, 1.12, 0])} projection={{ Perspective: { fov: (40 * Math.PI) / 180 } }} />
      <AmbientLight brightness={250} />
      <DirectionalLight transform={Transform.fromXyz(15.46532971485018, 26.8955495247503, 20.62043961980024).lookingAt([0, 1.12, 0])} illuminance={9000} shadow_maps_enabled />
      <Mesh3d transform={Transform.fromXyz(0, -0.6602864935045994, 0)}><Cuboid half_size={[8.88, 0.16028649350459945, 8.88]} /><StandardMaterial base_color="#55565a" perceptual_roughness={0.9} /></Mesh3d>
      {Object.entries(get()).map(([k, s], i) => (
        <Mesh3d key={k} shape={s}><StandardMaterial base_color={COLOURS[i % COLOURS.length]} perceptual_roughness={0.6} /></Mesh3d>
      ))}
    </AbsoluteFill>
  );
}
registerRoot(() => <Composition id="solid" component={View} width={1280} height={960} fps={30} durationInFrames={1} />);
