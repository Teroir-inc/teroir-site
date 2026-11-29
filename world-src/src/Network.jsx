import { useRef } from 'react'
import { useOwned } from './useOwned.js'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Edges, Line } from '@react-three/drei'
import { NEON } from './palette'
import { OFF } from './Rig'

const c3 = (a) => new THREE.Color(...a)

// Synthwave floor: glowing grid lines that recede to a horizon glow.
function GridFloor() {
  const mat = useOwned(() => new THREE.ShaderMaterial({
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
  }))
  useFrame((s) => { mat.uniforms.uT.value = s.clock.elapsedTime })
  return <mesh rotation={[-Math.PI / 2, 0, 0]} material={mat}><planeGeometry args={[300, 300]} /></mesh>
}

// Horizon: a striped synthwave sun behind everything.
function Sun() {
  const mat = useOwned(() => new THREE.ShaderMaterial({ transparent: true, toneMapped: false, depthWrite: false,
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; void main(){ vec2 p=vU-.5; float r=length(p); if(r>.5) discard;
      float band=step(.0,sin((vU.y)*70.)+ (vU.y-.5)*6.+1.2) ; if(vU.y<.45 && band<.5) discard;
      vec3 col=mix(vec3(1.5,.18,.8),vec3(1.5,.9,.15),vU.y); gl_FragColor=vec4(col,1.); }` }))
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

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const span = (o, a, b) => clamp01((o - a) / (b - a))
const lerp3 = (a, b, k) => new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), k)

// The scroll position drives every beat. In a monitor (o = null) it cycles the beats on a clock instead.
function useO(o) {
  const r = useRef(o ?? 0.36)
  useFrame((s) => { r.current = o === 'scroll' ? OFF.o : o ?? 0.36 + ((s.clock.elapsedTime * 0.035) % 0.34) })
  return r
}

// A pulse riding a link: a bright core inside a soft halo.
function Pulse({ getPos, color, size = 0.48 }) {
  const ref = useRef()
  useFrame(() => { const p = getPos(); if (!ref.current) return; ref.current.visible = !!p; if (p) ref.current.position.copy(p) })
  return (
    <group ref={ref}>
      <mesh><sphereGeometry args={[size, 16, 16]} /><meshBasicMaterial color={c3(color)} toneMapped={false} /></mesh>
      <mesh><sphereGeometry args={[size * 2.1, 16, 16]} /><meshBasicMaterial color={c3(color)} toneMapped={false} transparent opacity={0.18} depthWrite={false} /></mesh>
    </group>
  )
}

// A sentinel: a tall faceted guardian with an amber visor.
function Sentinel({ h = 5 }) {
  return (
    <group>
      <mesh position={[0, h / 2, 0]} scale={[0.7, h / 2, 0.7]}><octahedronGeometry args={[1, 0]} /><meshBasicMaterial color="#120a04" /><Edges color={c3(NEON.amber)} toneMapped={false} /></mesh>
      <mesh position={[0, h * 0.78, 0.45]}><boxGeometry args={[0.5, 0.08, 0.05]} /><meshBasicMaterial color={c3(NEON.amber)} toneMapped={false} /></mesh>
    </group>
  )
}

const ROGUE_HOME = [6.5, 3, -3]
// The rogue agent cuts in, the sentinels close their ring and lock it, and it dissolves at the edge.
function Standoff({ O }) {
  const rogue = useRef(), ring = useRef(), core = useRef()
  useFrame((s) => {
    const o = O.current, t = s.clock.elapsedTime
    const come = span(o, 0.60, 0.645), close = span(o, 0.62, 0.665), gone = span(o, 0.665, 0.70)
    if (rogue.current) {
      const p = lerp3([15, 3.4, 5], ROGUE_HOME, come)
      const j = 0.14 * (1 - gone) // glitch jitter: position only (no brightness flashing)
      rogue.current.position.set(p.x + Math.sin(t * 23) * j, p.y + Math.sin(t * 31) * j, p.z + Math.cos(t * 19) * j)
      rogue.current.rotation.set(t * 2.4, t * 1.7, 0)
      const sc = 1.9 * (1 - gone) + 0.0001; rogue.current.scale.setScalar(sc)
    }
    if (ring.current) ring.current.children.forEach((g, i) => {
      const a = (i / 5) * Math.PI * 2 + 0.3, r = 4.6 - 2.6 * close
      g.position.set(ROGUE_HOME[0] + Math.cos(a) * r, 0, ROGUE_HOME[2] + Math.sin(a) * r); g.lookAt(ROGUE_HOME[0], 0, ROGUE_HOME[2])
    })
    if (core.current) core.current.material.opacity = 0.35 + 0.65 * close
  })
  return (
    <group>
      <group ref={rogue}>
        <mesh><tetrahedronGeometry args={[0.8, 0]} /><meshBasicMaterial color={c3([1.6, 0.05, 0.1])} toneMapped={false} transparent opacity={0.35} /><Edges color={c3([3.2, 0.25, 0.3])} toneMapped={false} lineWidth={2.4} /></mesh>
        <mesh><sphereGeometry args={[0.28, 12, 12]} /><meshBasicMaterial color={c3([3.4, 0.3, 0.35])} toneMapped={false} /></mesh>
      </group>
      <group ref={ring}>{[5, 5.6, 4.6, 5.3, 4.9].map((h, i) => <group key={i}><Sentinel h={h} /></group>)}</group>
      {/* the lock: an amber ring on the floor that brightens as the sentinels close in */}
      <mesh ref={core} rotation={[-Math.PI / 2, 0, 0]} position={[ROGUE_HOME[0], 0.05, ROGUE_HOME[2]]}><ringGeometry args={[1.9, 2.15, 48]} /><meshBasicMaterial color={c3(NEON.amber)} toneMapped={false} transparent opacity={0.35} /></mesh>
    </group>
  )
}

// A person approves: a face-ID mark above the plumber that lights up for its beat.
function Approval({ O }) {
  const g = useRef()
  useFrame(() => { const on = span(O.current, 0.50, 0.53) * (1 - span(O.current, 0.60, 0.63)); if (g.current) g.current.children.forEach((m) => { m.material.opacity = 0.15 + 0.85 * on }) ; if (g.current) g.current.scale.setScalar(0.9 + 0.25 * on) })
  const s = 0.9, k = 0.32
  const corners = [[[-s, s - k], [-s, s], [-s + k, s]], [[s - k, s], [s, s], [s, s - k]], [[-s, -s + k], [-s, -s], [-s + k, -s]], [[s - k, -s], [s, -s], [s, -s + k]]]
  const face = [[[-0.32, 0.25], [-0.32, 0.08]], [[0.32, 0.25], [0.32, 0.08]], [[-0.36, -0.28], [-0.13, -0.44], [0.13, -0.44], [0.36, -0.28]], [[0, 0.2], [0, -0.13], [-0.1, -0.13]]]
  return (
    <group ref={g} position={[NODES.plumber[0], 5.4, NODES.plumber[2]]}>
      {[...corners, ...face].map((p, i) => <Line key={i} points={p.map(([x, y]) => [x, y, 0])} color={c3(NEON.green)} lineWidth={2.6} toneMapped={false} transparent opacity={0.15} />)}
    </group>
  )
}

function Gate({ O }) {
  const m = useRef()
  const mid = lerp3(NODES.pm, NODES.plumber, 0.5)
  useFrame(() => { if (!m.current) return; const ok = span(O.current, 0.445, 0.47); m.current.color.copy(c3(NEON.cyan)).lerp(c3(NEON.green), ok) })
  return (
    <mesh position={mid} rotation={[0, Math.atan2(NODES.plumber[0] - NODES.pm[0], NODES.plumber[2] - NODES.pm[2]), 0]}>
      <torusGeometry args={[1.2, 0.08, 8, 48]} /><meshBasicMaterial ref={m} toneMapped={false} />
    </mesh>
  )
}

// The door: a neon line-art doorway standing at the far edge of the grid.
export function Door({ position, O }) {
  const leaf = useRef(), glow = useRef()
  useFrame(() => { const k = O ? span(O.current, 0.755, 0.795) : 0; if (leaf.current) leaf.current.rotation.y = -k * 1.7; if (glow.current) glow.current.material.opacity = 0.12 + k * 0.85 })
  const fr = [[-1.6, 0, 0], [-1.6, 4.2, 0], [1.6, 4.2, 0], [1.6, 0, 0]]
  return (
    <group position={position}>
      <Line points={fr} color={c3(NEON.cyan)} lineWidth={3} toneMapped={false} />
      <group ref={leaf} position={[-1.5, 0, 0]}>
        <Line points={[[0, 0.05, 0], [0, 4.1, 0], [3, 4.1, 0], [3, 0.05, 0], [0, 0.05, 0]]} color={c3(NEON.magenta)} lineWidth={2.4} toneMapped={false} />
        <mesh position={[2.6, 2, 0]}><sphereGeometry args={[0.1, 8, 8]} /><meshBasicMaterial color={c3(NEON.amber)} toneMapped={false} /></mesh>
      </group>
      <mesh ref={glow} position={[0, 2.1, -0.05]}><planeGeometry args={[3.1, 4.1]} /><meshBasicMaterial color={c3([2.4, 2.1, 2.6])} toneMapped={false} transparent opacity={0.12} /></mesh>
    </group>
  )
}

export const NODES = { pm: [0, 2.6, 0], plumber: [-9, 2.6, -8], cleaner: [9, 2.6, -9], insurer: [1, 2.6, -18] }

export function Network({ o = null, background = true }) {
  const O = useO(o)
  const L = [['pm', 'plumber'], ['pm', 'cleaner'], ['pm', 'insurer'], ['plumber', 'insurer'], ['cleaner', 'insurer']]
  const req = () => { const k = span(O.current, 0.38, 0.52); return O.current > 0.36 && O.current < 0.535 ? lerp3(NODES.pm, NODES.plumber, k) : null }
  const rec = () => { const k = span(O.current, 0.56, 0.625); return O.current > 0.555 && O.current < 0.635 ? lerp3(NODES.plumber, NODES.pm, k) : null }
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
      {L.map(([a, b], i) => <Line key={i} points={[NODES[a], NODES[b]]} color={c3([0.5, 0.9, 1.4])} lineWidth={1.6} toneMapped={false} transparent opacity={0.7} />)}
      <Pulse getPos={req} color={NEON.cyan} />
      <Pulse getPos={rec} color={NEON.amber} size={0.42} />
      <Gate O={O} />
      <Approval O={O} />
      <Standoff O={O} />
      <Door position={[0, 0, -46]} O={O} />
    </group>
  )
}
