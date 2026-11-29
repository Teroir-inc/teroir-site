import { useMemo } from 'react'
import { useOwned } from './useOwned.js'
import * as THREE from 'three'
import { Edges } from '@react-three/drei'
import { BP } from './palette'
import { HeroHouse, Dimensions } from './Deco'
import { Bedroom } from './Bedroom'
const MOBILE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

// Flat pastel fill + thin ink edges: the blueprint look.
export function Ink({ geo, args, color, pos, rot, scale, children, edge = BP.ink, thresh = 15 }) {
  const G = geo || 'boxGeometry'
  return (
    <mesh position={pos} rotation={rot} scale={scale} castShadow>
      <G args={args} />
      <meshLambertMaterial color={color} flatShading />
      <Edges color={edge} threshold={thresh} />
      {children}
    </mesh>
  )
}

export function gridTexture(rep = 24) {
  const c = document.createElement('canvas'); c.width = c.height = 512
  const x = c.getContext('2d'); x.fillStyle = BP.paper; x.fillRect(0, 0, 512, 512)
  for (let i = 0; i <= 512; i += 32) {
    x.strokeStyle = i % 128 === 0 ? 'rgba(80,120,170,.55)' : 'rgba(110,150,200,.28)'; x.lineWidth = i % 128 === 0 ? 2 : 1
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 512); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(512, i); x.stroke()
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4
  return t
}

function seaTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256
  const x = c.getContext('2d'); x.fillStyle = BP.sea; x.fillRect(0, 0, 64, 256)
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2
  for (let y = 12; y < 256; y += 22) { x.beginPath(); x.moveTo(0, y); x.lineTo(64, y); x.stroke() }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(30, 6)
  return t
}

// A two-storey deco house. Front faces +z. The upstairs window is the camera's way in.
export function House({ position, rotation = 0, body, accent }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <Ink args={[10, 4, 8]} color={body} pos={[0, 2, 0]} />
      <Ink args={[8, 3.6, 7]} color={body} pos={[-0.6, 5.8, -0.3]} />
      <Ink args={[8.4, 0.35, 7.4]} color={accent} pos={[-0.6, 7.75, -0.3]} />
      <Ink args={[10.4, 0.3, 8.4]} color={accent} pos={[0, 4.15, 0]} />
      {/* eyebrow ledges + porthole: deco details */}
      <Ink args={[3.6, 0.15, 0.9]} color={accent} pos={[-1.4, 6.95, 3.6]} />
      <Ink geo="cylinderGeometry" args={[0.55, 0.55, 0.12, 20]} color={BP.glass} pos={[2.4, 5.9, 3.21]} rot={[Math.PI / 2, 0, 0]} />
      {/* upstairs bedroom window (the way in) */}
      <Ink args={[3, 1.9, 0.12]} color={BP.glass} pos={[-1.4, 5.7, 3.22]} />
      <Ink args={[0.08, 1.9, 0.14]} color={BP.ink} pos={[-1.4, 5.7, 3.24]} />
      {/* ground floor: door + two windows */}
      <Ink args={[1.5, 2.6, 0.12]} color={accent} pos={[1.2, 1.3, 4.02]} />
      <Ink args={[2.4, 1.5, 0.12]} color={BP.glass} pos={[-2.8, 2, 4.02]} />
      <Ink args={[1.4, 1.5, 0.12]} color={BP.glass} pos={[3.6, 2, 4.02]} />
      {/* balcony */}
      <Ink args={[4.2, 0.2, 1.4]} color={body} pos={[-1.4, 4.45, 3.7]} />
      <Ink args={[4.2, 0.8, 0.08]} color={accent} pos={[-1.4, 4.95, 4.38]} />
    </group>
  )
}

export function Palm({ position, h = 7, lean = 0.25, rot = 0 }) {
  const fronds = useMemo(() => Array.from({ length: 7 }, (_, i) => i * (Math.PI * 2 / 7)), [])
  const segs = 6
  return (
    <group position={position} rotation={[0, rot, 0]}>
      {Array.from({ length: segs }, (_, i) => {
        const t = (i + 0.5) / segs
        return <Ink key={i} geo="cylinderGeometry" args={[0.2 - t * 0.06, 0.24 - t * 0.06, h / segs, 7]} color={BP.trunk}
          pos={[lean * h * t * t, h * t, 0]} rot={[0, 0, -lean * 1.4 * t]} />
      })}
      <group position={[lean * h, h, 0]}>
        {fronds.map((a, i) => (
          <group key={i} rotation={[0, a, 0]}>
            <Ink geo="coneGeometry" args={[0.55, 3.4, 4]} color={BP.leaf} pos={[1.5, -0.35, 0]} rot={[0, 0, Math.PI / 2 + 0.38]} scale={[1, 1, 0.25]} />
          </group>
        ))}
      </group>
    </group>
  )
}

export function Sky() {
  const mat = useOwned(() => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vP; void main(){ float h = clamp(vP.y*2.2, 0., 1.);
      vec3 low = vec3(1., .80, .62), mid = vec3(.98, .72, .74), top = vec3(.66, .84, .95);
      vec3 c = mix(low, mid, smoothstep(0., .35, h)); c = mix(c, top, smoothstep(.3, 1., h)); gl_FragColor = vec4(c, 1.); }` }))
  return <mesh material={mat}><sphereGeometry args={[480, 32, 16]} /></mesh>
}

// interiors: the two bedrooms inside the hero houses (left out of the window's own render of the street).
// live: which monitor renders the real network right now ('main', 'neighbour' or none).
export function Outside({ interiors = true, live = null }) {
  const grid = useOwned(() => gridTexture(24)); const sea = useOwned(seaTexture)
  return (
    <group>
      <Sky />
      <hemisphereLight args={['#fff1e0', '#c9cfee', 1.45]} />
      <directionalLight position={[-55, 18, 22]} intensity={1.9} color="#ffd29e" castShadow
        shadow-mapSize={MOBILE ? [1024, 1024] : [2048, 2048]} shadow-bias={-0.0004} shadow-radius={4}
        shadow-camera-left={-45} shadow-camera-right={45} shadow-camera-top={30} shadow-camera-bottom={-30} shadow-camera-near={1} shadow-camera-far={160} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]} receiveShadow><planeGeometry args={[200, 80]} /><shadowMaterial color="#6a4a7a" opacity={0.28} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}><planeGeometry args={[400, 400]} /><meshBasicMaterial map={grid} /></mesh>
      {/* street + sidewalks + centre dashes */}
      <mesh position={[0, 0.03, 0]} receiveShadow><boxGeometry args={[200, 0.06, 9]} /><meshLambertMaterial color={BP.road} /></mesh>
      {Array.from({ length: 24 }, (_, i) => <mesh key={i} position={[-92 + i * 8, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[3, 0.25]} /><meshBasicMaterial color="#fff" /></mesh>)}
      <mesh position={[0, 0.09, 5.5]} receiveShadow><boxGeometry args={[200, 0.18, 2]} /><meshLambertMaterial color={BP.paper} /></mesh>
      <mesh position={[0, 0.09, -5.5]} receiveShadow><boxGeometry args={[200, 0.18, 2]} /><meshLambertMaterial color={BP.paper} /></mesh>
      {/* houses face each other across the street */}
      <HeroHouse position={[-3, 0, 12]} rotation={Math.PI} body={BP.peach} accent={BP.pink} trim={BP.foam}>
        {interiors && <Bedroom live={live === 'main'} view={{ pos: [-1.0, 6.2, 6.4], look: [3, 4.0, -12] }} />}
      </HeroHouse>
      <Dimensions position={[-3, 0, 12]} rotation={Math.PI} />
      <HeroHouse position={[3, 0, -12]} rotation={0} body={BP.foam} accent={BP.sky} trim={BP.peach}>
        {interiors && <Bedroom live={live === 'neighbour'} />}
      </HeroHouse>
      <group scale={0.7}><House position={[-40, 0, -17]} body="#f7e6ea" accent="#fbf3e8" /><House position={[40, 0, 17]} rotation={Math.PI} body="#e8f3f8" accent="#fbf3e8" />
      <House position={[-62, 0, 17]} rotation={Math.PI} body="#e6f1e9" accent="#efe6d6" /><House position={[62, 0, -17]} body="#f7e5d6" accent="#efe6d6" /></group>
      {[-34, -18, 22, 40].map((x, i) => <Palm key={'a' + i} position={[x, 0, 6.6]} lean={0.18 + (i % 3) * 0.06} rot={i * 1.3} h={6 + (i % 2) * 1.5} />)}
      {[-40, -16, 14, 30].map((x, i) => <Palm key={'b' + i} position={[x, 0, -6.6]} lean={0.2 + (i % 2) * 0.07} rot={2 + i} h={6.5 + (i % 3)} />)}
      {/* beach + ocean behind the far row */}
      <mesh position={[0, 0.05, -30]}><boxGeometry args={[400, 0.1, 14]} /><meshLambertMaterial color={BP.sand} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.12, -227]}><planeGeometry args={[900, 380]} /><meshBasicMaterial map={sea} /></mesh>
    </group>
  )
}
