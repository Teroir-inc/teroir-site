import { PerspectiveCamera, RenderTexture } from '@react-three/drei'
import * as THREE from 'three'
import { useMemo } from 'react'
import { Ink, gridTexture } from './Outside'
import { Network } from './Network'
import { BP } from './palette'

// The blueprint bedroom behind the upstairs window. Its PC monitor already shows the network (a live render target),
// so pushing into the screen is one continuous move.
export function Monitor({ position, rotation = [0, 0, 0], beat = 0.3 }) {
  return (
    <group position={position} rotation={rotation}>
      <Ink args={[1.7, 1.05, 0.08]} color="#3a4a6b" pos={[0, 0.75, 0]} />
      <mesh position={[0, 0.75, 0.045]}>
        <planeGeometry args={[1.58, 0.93]} />
        <meshBasicMaterial toneMapped={false}>
          <RenderTexture attach="map" width={512} height={300}>
            <PerspectiveCamera makeDefault position={[0, 7, 16]} fov={55} onUpdate={(c) => c.lookAt(0, 1, -12)} />
            <Network beat={beat} />
          </RenderTexture>
        </meshBasicMaterial>
      </mesh>
      <Ink args={[0.12, 0.3, 0.12]} color="#3a4a6b" pos={[0, 0.12, -0.05]} />
      <Ink args={[0.6, 0.04, 0.35]} color="#3a4a6b" pos={[0, 0, -0.05]} />
    </group>
  )
}

export function Bedroom({ beat }) {
  const W = 7, H = 3.2, D = 6
  const wall = useMemo(() => gridTexture(5), [])
  return (
    <group>
      <hemisphereLight args={['#fff2e2', '#c6d4ec', 1.5]} />
      <pointLight position={[0, 1.6, -1.6]} color="#9fd8ff" intensity={6} distance={6} />
      {/* room shell, viewed from inside */}
      <mesh position={[0, H / 2, 0]}><boxGeometry args={[W, H, D]} /><meshBasicMaterial map={wall} side={THREE.BackSide} /></mesh>
      <Ink args={[W, 0.02, D]} color="#efe4d0" pos={[0, 0.01, 0]} />
      {/* floor planks drawn as ink lines */}
      {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[-W / 2 + (i + 1) * (W / 10), 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.02, D]} /><meshBasicMaterial color={BP.grid} /></mesh>)}
      {/* desk against the back wall, monitor on it */}
      <Ink args={[2.2, 0.08, 0.9]} color={BP.peach} pos={[0, 0.76, -D / 2 + 0.6]} />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], i) => <Ink key={i} args={[0.06, 0.76, 0.06]} color={BP.pink} pos={[x, 0.38, -D / 2 + 0.6 + z * 0.38]} />)}
      <Monitor position={[0, 0.8, -D / 2 + 0.5]} beat={beat} />
      <Ink args={[0.9, 0.04, 0.3]} color="#3a4a6b" pos={[0, 0.82, -D / 2 + 1]} />
      {/* chair */}
      <Ink args={[0.6, 0.08, 0.6]} color={BP.foam} pos={[0, 0.5, -D / 2 + 1.5]} />
      <Ink args={[0.6, 0.7, 0.08]} color={BP.foam} pos={[0, 0.88, -D / 2 + 1.82]} />
      {/* bed on the side wall */}
      <Ink args={[1.8, 0.45, 2.4]} color={BP.sky} pos={[W / 2 - 1.1, 0.25, 0.8]} />
      <Ink args={[1.6, 0.18, 0.5]} color="#ffffff" pos={[W / 2 - 1.1, 0.55, -0.15]} />
      {/* the window we came through, on the front wall */}
      <Ink args={[2, 1.3, 0.05]} color={BP.glass} pos={[-1.2, 1.7, D / 2 - 0.03]} />
      {/* a plant, a lamp */}
      <Ink geo="cylinderGeometry" args={[0.22, 0.18, 0.4, 8]} color={BP.pink} pos={[-W / 2 + 0.5, 0.2, -D / 2 + 0.5]} />
      <Ink geo="coneGeometry" args={[0.45, 1.1, 5]} color={BP.leaf} pos={[-W / 2 + 0.5, 0.95, -D / 2 + 0.5]} />
      <Ink geo="cylinderGeometry" args={[0.18, 0.28, 0.3, 10]} color={BP.sand} pos={[0.9, 1.15, -D / 2 + 0.5]} />
    </group>
  )
}
