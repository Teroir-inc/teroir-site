import { useMemo } from 'react'
import * as THREE from 'three'
import { PerspectiveCamera, RenderTexture, Line } from '@react-three/drei'
import { gridTexture, Outside } from './Outside'
import { P } from './Deco'
import { Network } from './Network'
import { BP } from './palette'

// The PC monitor. Its screen is a live render of the network, so pushing into it is one continuous move.
export function Monitor({ position, beat = 0.3 }) {
  return (
    <group position={position}>
      <P args={[1.7, 1.05, 0.08]} color="#3a4a6b" pos={[0, 0.75, 0]} w={1.5} />
      <mesh position={[0, 0.75, 0.045]}>
        <planeGeometry args={[1.58, 0.93]} />
        <meshBasicMaterial toneMapped={false}>
          <RenderTexture attach="map" width={512} height={300}>
            <PerspectiveCamera makeDefault manual aspect={1.7} position={[0, 7, 16]} fov={55} onUpdate={(c) => c.lookAt(0, 1, -12)} />
            <Network beat={beat} />
          </RenderTexture>
        </meshBasicMaterial>
      </mesh>
      <P args={[0.12, 0.3, 0.12]} color="#3a4a6b" pos={[0, 0.12, -0.05]} w={1.2} />
      <P args={[0.6, 0.04, 0.35]} color="#3a4a6b" pos={[0, 0, -0.05]} w={1.2} />
    </group>
  )
}

// A window onto the real street: the outside scene rendered once from the bedroom, looking at the house across the road.
function StreetWindow({ position, rotation }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <planeGeometry args={[1.9, 1.35]} />
        <meshBasicMaterial toneMapped={false}>
          <RenderTexture attach="map" width={640} height={456} frames={2}>
            <PerspectiveCamera makeDefault manual aspect={1.41} position={[-1.0, 6.2, 6.4]} fov={46} onUpdate={(c) => c.lookAt(3, 4.0, -12)} />
            <Outside />
          </RenderTexture>
        </meshBasicMaterial>
      </mesh>
      <P args={[2.05, 0.1, 0.12]} color={BP.pink} pos={[0, 0.72, 0.02]} w={1.4} />
      <P args={[2.05, 0.1, 0.12]} color={BP.pink} pos={[0, -0.72, 0.02]} w={1.4} />
      <P args={[0.1, 1.5, 0.12]} color={BP.pink} pos={[-1, 0, 0.02]} w={1.4} />
      <P args={[0.1, 1.5, 0.12]} color={BP.pink} pos={[1, 0, 0.02]} w={1.4} />
      <P args={[0.06, 1.35, 0.1]} color={BP.pink} pos={[0, 0, 0.02]} w={1.2} />
      <P args={[2.3, 0.08, 0.32]} color={BP.peach} pos={[0, -0.8, 0.14]} w={1.4} />
    </group>
  )
}

// Blueprint callouts on the furniture: thin ink dimension lines with end ticks.
function Dim({ a, b, n = [0, 0.08, 0] }) {
  const t = (p) => [[p[0] - n[0] - 0.05, p[1] - n[1], p[2] - n[2] + 0.05], [p[0] + n[0] + 0.05, p[1] + n[1], p[2] + n[2] - 0.05]]
  return (<>
    <Line points={[a, b]} color={BP.ink} lineWidth={1.1} transparent opacity={0.75} />
    <Line points={t(a)} color={BP.ink} lineWidth={1.1} transparent opacity={0.75} />
    <Line points={t(b)} color={BP.ink} lineWidth={1.1} transparent opacity={0.75} />
  </>)
}

export function Bedroom({ beat }) {
  const W = 7, H = 3.2, D = 6, dz = -D / 2 + 0.6
  const wall = useMemo(() => gridTexture(5), [])
  return (
    <group>
      <hemisphereLight args={['#fff2e2', '#c6d4ec', 1.3]} />
      <pointLight position={[-0.15, 1.6, -2.0]} color="#9fd8ff" intensity={1.6} distance={2.5} />
      {/* warm lamp glow */}
      <pointLight position={[-1.0, 1.55, dz]} color="#ffb867" intensity={9} distance={4.5} decay={1.6} />
      <mesh position={[0, H / 2, 0]}><boxGeometry args={[W, H, D]} /><meshBasicMaterial map={wall} side={THREE.BackSide} /></mesh>
      <P args={[W, 0.02, D]} color="#efe4d0" pos={[0, 0.01, 0]} w={1} />
      {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[-W / 2 + (i + 1) * (W / 10), 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.02, D]} /><meshBasicMaterial color={BP.grid} /></mesh>)}
      {/* desk, monitor, keyboard, lamp */}
      <P args={[2.4, 0.08, 0.9]} color={BP.peach} pos={[0, 0.76, dz]} />
      {[[-1.1, -1], [1.1, -1], [-1.1, 1], [1.1, 1]].map(([x, z], i) => <P key={i} args={[0.06, 0.76, 0.06]} color={BP.pink} pos={[x, 0.38, dz + z * 0.38]} w={1.2} />)}
      <Monitor position={[0.2, 0.8, dz - 0.1]} beat={beat} />
      <P args={[0.9, 0.04, 0.3]} color="#3a4a6b" pos={[-0.15, 0.82, dz + 0.32]} w={1.2} />
      <P geo="cylinderGeometry" args={[0.04, 0.04, 0.45, 8]} color={BP.ink} pos={[-1.0, 1.02, dz - 0.1]} w={1} />
      <mesh position={[-1.0, 1.32, dz - 0.1]}><cylinderGeometry args={[0.16, 0.26, 0.28, 16, 1, true]} /><meshBasicMaterial color={[2.2, 1.5, 0.75]} toneMapped={false} side={THREE.DoubleSide} /></mesh>
      {/* chair */}
      <P args={[0.6, 0.08, 0.6]} color={BP.foam} pos={[-0.15, 0.5, dz + 0.95]} />
      <P args={[0.6, 0.66, 0.08]} color={BP.foam} pos={[-0.15, 0.86, dz + 1.24]} />
      {/* bed, plant */}
      <P args={[1.8, 0.45, 2.4]} color={BP.sky} pos={[W / 2 - 1.1, 0.25, 0.8]} />
      <P args={[1.6, 0.18, 0.5]} color="#ffffff" pos={[W / 2 - 1.1, 0.55, -0.15]} />
      <P geo="cylinderGeometry" args={[0.22, 0.18, 0.4, 8]} color={BP.pink} pos={[-W / 2 + 0.5, 0.2, -D / 2 + 0.5]} />
      <P geo="coneGeometry" args={[0.3, 0.75, 5]} color={BP.leaf} pos={[-W / 2 + 0.5, 0.78, -D / 2 + 0.5]} />
      {/* the window onto the street and the house across it */}
      <StreetWindow position={[-W / 2 + 0.02, 1.7, -0.9]} rotation={[0, Math.PI / 2, 0]} />
      {/* furniture callouts */}
      <Dim a={[-1.2, 0.95, dz + 0.5]} b={[1.2, 0.95, dz + 0.5]} />
      <Dim a={[1.2, 0.8, dz - 0.1]} b={[1.2, 1.85, dz - 0.1]} n={[0.08, 0, 0]} />
      <Dim a={[-W / 2 + 0.05, 2.55, -1.85]} b={[-W / 2 + 0.05, 2.55, 0.05]} n={[0, 0.08, 0]} />
    </group>
  )
}
