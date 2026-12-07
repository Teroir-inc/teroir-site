import { RoundedBox, Edges, Line } from '@react-three/drei'
import { useOwned } from './useOwned.js'
import * as THREE from 'three'
import { BP } from './palette'

// The upper floor's front wall, with a real opening where the bedroom window is (the camera flies through it).
function FrontWall({ color }) {
  const geo = useOwned(() => {
    const s = new THREE.Shape(); s.moveTo(-4.6, 4.0); s.lineTo(3.4, 4.0); s.lineTo(3.4, 7.6); s.lineTo(-4.6, 7.6); s.lineTo(-4.6, 4.0)
    const h = new THREE.Path(); h.moveTo(-2.9, 4.75); h.lineTo(0.1, 4.75); h.lineTo(0.1, 6.65); h.lineTo(-2.9, 6.65); h.lineTo(-2.9, 4.75); s.holes.push(h)
    return new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false })
  })
  return <mesh geometry={geo} position={[0, 0, 3.0]} castShadow receiveShadow><meshLambertMaterial color={color} /><Edges color={BP.ink} lineWidth={INK} threshold={20} /></mesh>
}

const INK = 1.8 // px, ink edge weight on hero pieces
// One deco part: flat pastel fill, ink edges, casts and takes the long golden-hour shadows.
export function P({ geo = 'boxGeometry', args, color, pos, rot, scale, round, w = INK, thresh = 20, shadow = true }) {
  if (round) return (
    <RoundedBox args={args} radius={round} smoothness={3} position={pos} rotation={rot} castShadow={shadow} receiveShadow={shadow}>
      <meshLambertMaterial color={color} /><Edges color={BP.ink} lineWidth={w} threshold={thresh} />
    </RoundedBox>)
  const G = geo
  return (
    <mesh position={pos} rotation={rot} scale={scale} castShadow={shadow} receiveShadow={shadow}>
      <G args={args} /><meshLambertMaterial color={color} flatShading /><Edges color={BP.ink} lineWidth={w} threshold={thresh} />
    </mesh>)
}

// A window with its deco "eyebrow" ledge above it.
function Win({ x, y, z, w, h, accent }) {
  return (<>
    <P args={[w, h, 0.12]} color={BP.glass} pos={[x, y, z]} w={1.2} />
    <P args={[w + 0.6, 0.14, 0.8]} color={accent} pos={[x, y + h / 2 + 0.22, z + 0.35]} />
  </>)
}

// A window + eyebrow on any wall: ry turns it to face the wall's outward direction.
function WallWin({ p, ry, w = 1.6, h = 1.2, accent }) {
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <P args={[w, h, 0.12]} color={BP.glass} pos={[0, 0, 0]} w={1.2} />
      <P args={[w + 0.5, 0.13, 0.7]} color={accent} pos={[0, h / 2 + 0.2, 0.3]} />
    </group>)
}

// Glass block: a small grid of translucent tiles.
function GlassBlock({ x, y, z, cols = 3, rows = 5, s = 0.36 }) {
  const out = []
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
    out.push(<P key={i + '-' + j} args={[s * 0.9, s * 0.9, 0.12]} color="#e4f3fa" pos={[x + (i - (cols - 1) / 2) * s, y + j * s, z]} w={1} />)
  return out
}

// The hero: a two-storey deco house. Front faces +z; the upstairs window at (-1.4, 5.7) is the way in.
export function HeroHouse({ position, rotation = 0, body, accent, trim, children }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <P args={[10, 4, 8]} color={body} pos={[0, 2, 0]} round={0.45} />
      {/* upper floor: hollow (walls + roof) so the bedroom inside is real */}
      <FrontWall color={body} />
      <P args={[8, 3.6, 0.2]} color={body} pos={[-0.6, 5.8, -3.7]} />
      <P args={[0.2, 3.6, 7]} color={body} pos={[-4.5, 5.8, -0.3]} />
      <P args={[0.2, 3.6, 7]} color={body} pos={[3.3, 5.8, -0.3]} />
      <P args={[8, 0.2, 7]} color={body} pos={[-0.6, 7.5, -0.3]} />
      {/* rounded corner tower with speed-line bands */}
      <P geo="cylinderGeometry" args={[1.45, 1.45, 8.4, 28]} color={body} pos={[4.1, 4.2, 2.6]} thresh={40} />
      {[2.2, 3.0, 6.0, 6.8].map((y, i) => <P key={i} geo="cylinderGeometry" args={[1.55, 1.55, 0.14, 28]} color={trim} pos={[4.1, y, 2.6]} thresh={40} />)}
      {/* trim bands at the floor line and the roof line */}
      <P args={[10.3, 0.3, 8.3]} color={accent} pos={[0, 4.12, 0]} />
      <P args={[8.3, 0.28, 7.3]} color={accent} pos={[-0.6, 7.7, -0.3]} />
      {/* stepped parapet */}
      <P args={[4.4, 0.55, 0.5]} color={body} pos={[-0.6, 8.1, 3.0]} />
      <P args={[2.8, 0.55, 0.5]} color={trim} pos={[-0.6, 8.65, 3.0]} />
      <P args={[1.2, 0.55, 0.5]} color={accent} pos={[-0.6, 9.2, 3.0]} />
      {/* upstairs: the bedroom window (the way in), with balcony; portholes on the tower */}
      <mesh position={[-1.4, 5.7, 3.22]}><boxGeometry args={[3, 1.9, 0.06]} /><meshBasicMaterial color={BP.glass} transparent opacity={0.28} depthWrite={false} /><Edges color={BP.ink} lineWidth={1.2} /></mesh>
      <P args={[3.6, 0.14, 0.8]} color={accent} pos={[-1.4, 6.87, 3.57]} />
      <P args={[0.08, 1.9, 0.16]} color={BP.ink} pos={[-1.4, 5.7, 3.3]} w={1} />
      <P args={[4.2, 0.2, 1.4]} color={body} pos={[-1.4, 4.45, 3.7]} />
      {[-3.2, -2.3, -1.4, -0.5, 0.4].map((x, i) => <P key={i} args={[0.06, 0.8, 0.06]} color={trim} pos={[x, 4.95, 4.36]} w={1} />)}
      <P args={[4.2, 0.08, 0.1]} color={trim} pos={[-1.4, 5.35, 4.36]} w={1} />
      {[5.0, 6.4].map((y, i) => <P key={i} geo="cylinderGeometry" args={[0.42, 0.42, 0.12, 24]} color={BP.glass} pos={[4.1, y, 4.06]} rot={[Math.PI / 2, 0, 0]} thresh={40} w={1.2} />)}
      {/* ground floor: door under a round canopy, glass block, eyebrowed windows */}
      <P args={[1.5, 2.6, 0.12]} color={trim} pos={[0.9, 1.3, 4.02]} />
      <P geo="cylinderGeometry" args={[1.1, 1.1, 0.7, 24, 1, false, 0, Math.PI]} color={accent} pos={[0.9, 2.8, 4.2]} rot={[0, Math.PI / 2, Math.PI / 2]} thresh={40} />
      <GlassBlock x={2.35} y={0.55} z={4.03} />
      <Win x={-2.9} y={2} z={4.02} w={2.4} h={1.5} accent={accent} />
      {/* side and back walls: windows, eyebrows, a porthole */}
      {[-2.2, 1.6].map((z, i) => <WallWin key={'l' + i} p={[-5.03, 2, z]} ry={-Math.PI / 2} accent={accent} />)}
      {[-2.2, 0.6].map((z, i) => <WallWin key={'r' + i} p={[5.03, 2, z]} ry={Math.PI / 2} accent={accent} />)}
      {[-2.4, 0.6].map((z, i) => <WallWin key={'ul' + i} p={[-4.63, 5.8, z]} ry={-Math.PI / 2} w={1.4} accent={accent} />)}
      <WallWin p={[3.43, 5.8, -1.6]} ry={Math.PI / 2} w={1.4} accent={accent} />
      {[-3, 0, 3].map((x, i) => <WallWin key={'b' + i} p={[x, 2, -4.03]} ry={Math.PI} accent={accent} />)}
      {[-2.6, 1].map((x, i) => <WallWin key={'ub' + i} p={[x, 5.8, -3.83]} ry={Math.PI} w={1.4} accent={accent} />)}
      <P geo="cylinderGeometry" args={[0.42, 0.42, 0.12, 24]} color={BP.glass} pos={[-4.66, 6.9, -0.9]} rot={[0, 0, Math.PI / 2]} thresh={40} w={1.2} />
      {children}
    </group>
  )
}

// Faint white dimension lines and annotation ticks around a house (blueprint callouts).
export function Dimensions({ position, rotation = 0 }) {
  const C = '#ffffff', o = 1
  const L = (pts, w = 2.3) => <><Line points={pts} color="#2c3f63" lineWidth={w + 2.6} transparent opacity={0.35} /><Line points={pts} color={C} lineWidth={w} transparent opacity={o} /></>
  const tick = (x, y, z, axis) => axis === 'x' ? L([[x - 0.25, y, z + 0.25], [x + 0.25, y, z - 0.25]]) : L([[x - 0.25, y - 0.25, z], [x + 0.25, y + 0.25, z]])
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* width, on the ground in front */}
      {L([[-5, 0.12, 5.6], [5, 0.12, 5.6]])}{tick(-5, 0.12, 5.6, 'x')}{tick(5, 0.12, 5.6, 'x')}
      {L([[-5, 0.12, 4.2], [-5, 0.12, 6.1]], 1)}{L([[5, 0.12, 4.2], [5, 0.12, 6.1]], 1)}
      {/* height, up the left side */}
      {L([[-6.2, 0, 4], [-6.2, 9.5, 4]])}{tick(-6.2, 0, 4, 'y')}{tick(-6.2, 4.12, 4, 'y')}{tick(-6.2, 9.5, 4, 'y')}
      {/* callout to the bedroom window */}
      {L([[-1.4, 6.9, 3.6], [-3.6, 9.6, 3.6], [-5.6, 9.6, 3.6]], 1.1)}
      <mesh position={[-1.4, 6.9, 3.6]}><circleGeometry args={[0.16, 16]} /><meshBasicMaterial color={C} /></mesh>
    </group>
  )
}
