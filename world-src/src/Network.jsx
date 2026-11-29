import { useRef } from 'react'
import { useOwned } from './useOwned.js'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Edges, Line, Html } from '@react-three/drei'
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
  phone: [[[-0.55, -1], [-0.55, 1], [0.55, 1], [0.55, -1], [-0.55, -1]], [[-0.2, -0.75], [0.2, -0.75]]],
}
function Glyph({ kind, color, scale = 0.6 }) {
  return GLYPH[kind].map((p, i) => <Line key={i} points={p.map(([x, y]) => [x * scale, y * scale, 0])} color={c3(color)} lineWidth={2.2} toneMapped={false} />)
}

// A business: a glowing faceted shape with its glyph floating in front.
// dim: a business that is coming, not live yet (drawn at a third of the glow). label: a private partner build's tag.
function Biz({ position, kind, color, geo = 'icosahedronGeometry', dim = false, size = 1.6, label = null }) {
  const ref = useRef(); const G = geo
  const col = dim ? color.map((v) => v * 0.3) : color
  useFrame((s) => { if (ref.current) ref.current.rotation.y = s.clock.elapsedTime * 0.25 })
  return (
    <group position={position}>
      <mesh ref={ref}><G args={[size, 0]} /><meshBasicMaterial color="#0a0414" transparent opacity={dim ? 0.5 : 0.85} /><Edges color={c3(col)} toneMapped={false} /></mesh>
      <group position={[0, 0, size + 0.15]}><Glyph kind={kind} color={dim ? col : NEON.white} scale={0.6 * size / 1.6} /></group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -size - 0.6, 0]}><ringGeometry args={[size + 0.2, size + 0.4, 40]} /><meshBasicMaterial color={c3(col)} toneMapped={false} /></mesh>
      {label && <Html center position={[0, size + 1.6, 0]} zIndexRange={[2, 0]}><span className="tag">{label}</span></Html>}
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

const ROGUE_HOME = [13, 3, -3] // out at the edge of the network, clear of the story
// The rogue agent cuts in, the sentinels close their ring and lock it, and it dissolves at the edge.
function Standoff({ O }) {
  const rogue = useRef(), ring = useRef(), core = useRef()
  useFrame((s) => {
    const o = O.current, t = s.clock.elapsedTime
    const come = span(o, 0.60, 0.645), close = span(o, 0.62, 0.665), gone = span(o, 0.665, 0.70)
    if (rogue.current) {
      const p = lerp3([27, 3.4, 5], ROGUE_HOME, come)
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
  useFrame(() => { const on = span(O.current, 0.49, 0.515) * (1 - span(O.current, 0.555, 0.58)); if (g.current) g.current.children.forEach((m) => { m.material.opacity = 0.15 + 0.85 * on }) ; if (g.current) g.current.scale.setScalar(0.9 + 0.25 * on) })
  const s = 0.9, k = 0.32
  const corners = [[[-s, s - k], [-s, s], [-s + k, s]], [[s - k, s], [s, s], [s, s - k]], [[-s, -s + k], [-s, -s], [-s + k, -s]], [[s - k, -s], [s, -s], [s, -s + k]]]
  const face = [[[-0.32, 0.25], [-0.32, 0.08]], [[0.32, 0.25], [0.32, 0.08]], [[-0.36, -0.28], [-0.13, -0.44], [0.13, -0.44], [0.36, -0.28]], [[0, 0.2], [0, -0.13], [-0.1, -0.13]]]
  return (
    <group ref={g} position={[NODES.pm[0], 5.6, NODES.pm[2]]}>
      {[...corners, ...face].map((p, i) => <Line key={i} points={p.map(([x, y]) => [x, y, 0])} color={c3(NEON.green)} lineWidth={2.6} toneMapped={false} transparent opacity={0.15} />)}
    </group>
  )
}

// The door on the way out: the request is checked against the owner's rules here (cyan -> green), then it opens.
const GATE_K = 0.32
function Gate({ O }) {
  const frame = useRef(), leaf = useRef()
  const at = lerp3(NODES.pm, NODES.plumber, GATE_K)
  const yaw = Math.atan2(NODES.plumber[0] - NODES.pm[0], NODES.plumber[2] - NODES.pm[2]) + Math.PI / 2
  useFrame(() => {
    const ok = span(O.current, 0.455, 0.48), open = span(O.current, 0.515, 0.53)
    const col = c3(NEON.cyan).lerp(c3(NEON.green), ok)
    for (const r of [frame, leaf]) r.current?.traverse((m) => { if (m.material?.color) m.material.color.copy(col) })
    if (leaf.current) leaf.current.rotation.y = -open * 1.4
  })
  return (
    <group position={[at.x, 0.02, at.z]} rotation={[0, yaw, 0]} scale={0.9}>
      <group ref={frame}><Line points={[[-1.3, 0, 0], [-1.3, 3.6, 0], [1.3, 3.6, 0], [1.3, 0, 0]]} color={c3(NEON.cyan)} lineWidth={2.6} toneMapped={false} /></group>
      <group ref={leaf} position={[-1.2, 0, 0]}><Line points={[[0, 0.05, 0], [0, 3.5, 0], [2.4, 3.5, 0], [2.4, 0.05, 0], [0, 0.05, 0]]} color={c3(NEON.cyan)} lineWidth={2} toneMapped={false} /></group>
    </group>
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

export const NODES = { pm: [0, 2.6, 0], plumber: [-9, 2.6, -8], cleaner: [9, 2.6, -9], insurer: [1, 2.6, -18], tenant: [5, 1.4, 6] }

// The story, by scroll offset: a tenant reports a leak (0.36-0.43) -> the house checks it at its door against the
// owner's rules (0.43-0.49) -> the owner's own person approves (0.49-0.53) -> through the door to the plumber's agent
// (0.52-0.56) -> a signed receipt comes back (0.565-0.62). label: the first node's tag in a private partner link.
export function Network({ o = null, background = true, label = null }) {
  const O = useO(o)
  const L = [['pm', 'plumber'], ['pm', 'cleaner'], ['pm', 'insurer'], ['plumber', 'insurer'], ['cleaner', 'insurer'], ['tenant', 'pm']]
  const gate = lerp3(NODES.pm, NODES.plumber, GATE_K)
  const tip = () => { const v = O.current; return v > 0.365 && v < 0.43 ? lerp3(NODES.tenant, NODES.pm, span(v, 0.37, 0.425)) : null }
  const req = () => {
    const v = O.current
    if (v > 0.43 && v < 0.52) return lerp3(NODES.pm, gate.toArray(), span(v, 0.435, 0.46))
    if (v >= 0.52 && v < 0.565) return gate.clone().lerp(new THREE.Vector3(...NODES.plumber), span(v, 0.52, 0.56))
    return null
  }
  const rec = () => { const v = O.current; return v > 0.565 && v < 0.63 ? lerp3(NODES.plumber, NODES.pm, span(v, 0.57, 0.62)) : null }
  return (
    <group>
      {background && <color attach="background" args={['#07020d']} />}
      {background && <fog attach="fog" args={['#07020d', 30, 150]} />}
      <GridFloor />
      <Sun />
      <Biz position={NODES.pm} kind="house" color={NEON.magenta} size={2} label={label} />
      <Biz position={NODES.plumber} kind="wrench" color={NEON.cyan} geo="octahedronGeometry" />
      <Biz position={NODES.cleaner} kind="broom" color={NEON.amber} geo="dodecahedronGeometry" dim />
      <Biz position={NODES.insurer} kind="shield" color={NEON.green} dim />
      <Biz position={NODES.tenant} kind="phone" color={NEON.white} geo="octahedronGeometry" size={0.8} />
      {L.map(([a, b], i) => { const live = !['cleaner', 'insurer'].some((n) => n === a || n === b)
        return <Line key={i} points={[NODES[a], NODES[b]]} color={c3(live ? [0.5, 0.9, 1.4] : [0.18, 0.3, 0.45])} lineWidth={live ? 1.8 : 1.2} toneMapped={false} transparent opacity={live ? 0.8 : 0.5} /> })}
      <Pulse getPos={tip} color={NEON.white} size={0.36} />
      <Pulse getPos={req} color={NEON.cyan} />
      <Pulse getPos={rec} color={NEON.amber} size={0.42} />
      <Gate O={O} />
      <Approval O={O} />
      <Standoff O={O} />
      <Door position={[0, 0, -46]} O={O} />
    </group>
  )
}
