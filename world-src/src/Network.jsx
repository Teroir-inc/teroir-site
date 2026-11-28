import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Edges, Line } from '@react-three/drei'
import { NEON } from './palette'

const c3 = (a) => new THREE.Color(...a)

// Synthwave floor: glowing grid lines that recede to a horizon glow.
function GridFloor() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, toneMapped: false,
    uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uT; varying vec2 vW;
      float line(float v,float w){ float d=abs(fract(v)-.5); return smoothstep(.5-w,.5,d); }
      void main(){ vec2 g=vW/4.; g.y+=uT*.25;
        float l=max(line(g.x,.03),line(g.y,.03));
        float fade=clamp(1.-length(vW)/140.,0.,1.);
        vec3 col=mix(vec3(2.,.3,1.5),vec3(.3,1.6,2.2),clamp(-vW.y/120.,0.,1.));
        gl_FragColor=vec4(col*l*fade + vec3(.04,.0,.08)*(1.-l), max(l*fade,.92)); }`,
  }), [])
  useFrame((s) => { mat.uniforms.uT.value = s.clock.elapsedTime })
  return <mesh rotation={[-Math.PI / 2, 0, 0]} material={mat}><planeGeometry args={[300, 300]} /></mesh>
}

// Horizon: a striped synthwave sun behind everything.
function Sun() {
  const mat = useMemo(() => new THREE.ShaderMaterial({ transparent: true, toneMapped: false, depthWrite: false,
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; void main(){ vec2 p=vU-.5; float r=length(p); if(r>.5) discard;
      float band=step(.0,sin((vU.y)*70.)+ (vU.y-.5)*6.+1.2) ; if(vU.y<.45 && band<.5) discard;
      vec3 col=mix(vec3(2.4,.25,1.2),vec3(2.4,1.4,.2),vU.y); gl_FragColor=vec4(col,1.); }` }), [])
  return <mesh position={[0, 10, -120]} material={mat}><planeGeometry args={[60, 60]} /></mesh>
}

// Glyphs drawn as neon line paths, in a 2x2 box.
const GLYPH = {
  house: [[[-1, -1], [-1, 0.2], [0, 1.1], [1, 0.2], [1, -1], [-1, -1]], [[-0.3, -1], [-0.3, -0.2], [0.3, -0.2], [0.3, -1]]],
  wrench: [[[-0.9, -0.9], [0.3, 0.3]], [[0.1, 0.6], [0.3, 0.3], [0.6, 0.1], [0.9, 0.5], [0.6, 0.9], [0.1, 0.6]]],
  broom: [[[0.8, 1], [-0.2, -0.2]], [[-0.6, -0.1], [0.1, -0.6], [-0.4, -1.1], [-1, -0.6], [-0.6, -0.1]]],
  shield: [[[0, 1], [0.9, 0.6], [0.8, -0.3], [0, -1], [-0.8, -0.3], [-0.9, 0.6], [0, 1]], [[-0.35, 0], [-0.05, -0.3], [0.4, 0.3]]],
}
function Glyph({ kind, color, scale = 0.6 }) {
  return GLYPH[kind].map((p, i) => <Line key={i} points={p.map(([x, y]) => [x * scale, y * scale, 0])} color={c3(color)} lineWidth={2.2} toneMapped={false} />)
}

// A business: a glowing faceted shape with its glyph floating in front.
function Biz({ position, kind, color, geo = 'icosahedronGeometry' }) {
  const ref = useRef(); const G = geo
  useFrame((s) => { if (ref.current) ref.current.rotation.y = s.clock.elapsedTime * 0.25 })
  return (
    <group position={position}>
      <mesh ref={ref}><G args={[1.6, 0]} /><meshBasicMaterial color="#0a0414" transparent opacity={0.85} /><Edges color={c3(color)} toneMapped={false} /></mesh>
      <group position={[0, 0, 1.75]}><Glyph kind={kind} color={NEON.white} /></group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.2, 0]}><ringGeometry args={[1.8, 2, 40]} /><meshBasicMaterial color={c3(color)} toneMapped={false} /></mesh>
    </group>
  )
}

// A pulse riding a link from a to b (k in 0..1).
function Pulse({ a, b, k, color, size = 0.28 }) {
  const p = new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), k)
  return <mesh position={p}><sphereGeometry args={[size, 12, 12]} /><meshBasicMaterial color={c3(color)} toneMapped={false} /></mesh>
}

function Sentinel({ position, h = 5 }) {
  return (
    <group position={position}>
      <mesh position={[0, h / 2, 0]} scale={[0.7, h / 2, 0.7]}><octahedronGeometry args={[1, 0]} /><meshBasicMaterial color="#120a04" /><Edges color={c3(NEON.amber)} toneMapped={false} /></mesh>
      <mesh position={[0, h * 0.78, 0.45]}><boxGeometry args={[0.5, 0.08, 0.05]} /><meshBasicMaterial color={c3(NEON.amber)} toneMapped={false} /></mesh>
    </group>
  )
}

function Rogue({ position }) {
  const ref = useRef()
  useFrame((s) => { const t = s.clock.elapsedTime; if (ref.current) { ref.current.rotation.set(t * 3, t * 2, 0); ref.current.position.x = position[0] + (Math.sin(t * 37) > 0.7 ? 0.25 : 0) } })
  return <mesh ref={ref} position={position}><tetrahedronGeometry args={[0.8, 0]} /><meshBasicMaterial color="#1a0004" /><Edges color={c3(NEON.red)} toneMapped={false} /></mesh>
}

// The door: a neon line-art doorway standing at the far edge of the grid.
export function Door({ position, open = 0 }) {
  const fr = [[-1.6, 0, 0], [-1.6, 4.2, 0], [1.6, 4.2, 0], [1.6, 0, 0]]
  return (
    <group position={position}>
      <Line points={fr} color={c3(NEON.cyan)} lineWidth={3} toneMapped={false} />
      <group position={[-1.5, 0, 0]} rotation={[0, -open * 1.7, 0]}>
        <Line points={[[0, 0.05, 0], [0, 4.1, 0], [3, 4.1, 0], [3, 0.05, 0], [0, 0.05, 0]]} color={c3(NEON.magenta)} lineWidth={2.4} toneMapped={false} />
        <mesh position={[2.6, 2, 0]}><sphereGeometry args={[0.1, 8, 8]} /><meshBasicMaterial color={c3(NEON.amber)} toneMapped={false} /></mesh>
      </group>
      <mesh position={[0, 2.1, -0.05]}><planeGeometry args={[3.1, 4.1]} /><meshBasicMaterial color={c3([1.4, 1.2, 1.6])} toneMapped={false} transparent opacity={0.12 + open * 0.8} /></mesh>
    </group>
  )
}

export const NODES = { pm: [0, 2.6, 0], plumber: [-9, 2.6, -8], cleaner: [9, 2.6, -9], insurer: [1, 2.6, -18] }

export function Network({ beat = 0.3, background = true }) {
  const L = [['pm', 'plumber'], ['pm', 'cleaner'], ['pm', 'insurer'], ['plumber', 'insurer'], ['cleaner', 'insurer']]
  return (
    <group>
      {background && <color attach="background" args={['#07020d']} />}
      {background && <fog attach="fog" args={['#07020d', 30, 150]} />}
      <GridFloor />
      <Sun />
      <Biz position={NODES.pm} kind="house" color={NEON.magenta} />
      <Biz position={NODES.plumber} kind="wrench" color={NEON.cyan} geo="octahedronGeometry" />
      <Biz position={NODES.cleaner} kind="broom" color={NEON.amber} geo="dodecahedronGeometry" />
      <Biz position={NODES.insurer} kind="shield" color={NEON.green} />
      {L.map(([a, b], i) => <Line key={i} points={[NODES[a], NODES[b]]} color={c3([0.5, 0.9, 1.4])} lineWidth={1.4} toneMapped={false} transparent opacity={0.7} />)}
      {/* a request out, a stamped receipt back */}
      <Pulse a={NODES.pm} b={NODES.plumber} k={beat} color={NEON.cyan} />
      <Pulse a={NODES.plumber} b={NODES.pm} k={(beat + 0.45) % 1} color={NEON.amber} size={0.22} />
      {/* the gate on the pm→plumber link */}
      <mesh position={new THREE.Vector3(...NODES.pm).lerp(new THREE.Vector3(...NODES.plumber), 0.5)} rotation={[0, Math.atan2(-8, -9) + Math.PI / 2, 0]}>
        <torusGeometry args={[1.1, 0.06, 8, 48]} /><meshBasicMaterial color={c3(NEON.green)} toneMapped={false} />
      </mesh>
      {/* a rogue cutting in, sentinels converging */}
      <Rogue position={[6.5, 3, -3]} />
      <Sentinel position={[4.6, 0, -2]} /><Sentinel position={[8, 0, -1]} h={5.6} /><Sentinel position={[6.2, 0, -5.5]} h={4.6} />
      <Door position={[0, 0, -46]} />
    </group>
  )
}
