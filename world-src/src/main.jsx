import { createRoot } from 'react-dom/client'
import '@fontsource/space-grotesk/latin-700.css'
import { Canvas, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import { useEffect } from 'react'
import { Outside } from './Outside'
import { Bedroom } from './Bedroom'
import { Network } from './Network'

// Look test: ?shot=miami | bedroom | network renders one still.
const shot = new URLSearchParams(location.search).get('shot') || 'miami'
const portrait = innerWidth < innerHeight
// Portrait phones: pull back and re-aim so the subject stays in the narrow frame.
const CAMS_P = {
  miami: { pos: [8, 52, 30], look: [0, 0, -1], fov: 52 },
  bedroom: { pos: [0.7, 1.75, 0.9], look: [-0.1, 1.3, -2.6], fov: 72 },
  network: { pos: [2, 8, 17], look: [0, 2, -12], fov: 70 },
}
const CAMS = {
  miami: { pos: [38, 13, 2], look: [-2, 4, 0], fov: 40 },
  bedroom: { pos: [1.2, 1.8, 0.2], look: [-1.0, 1.3, -2.4], fov: 58 },
  network: { pos: [3, 7, 14], look: [0, 2, -12], fov: 55 },
}
function Cam() {
  const { camera } = useThree(); const c = (portrait ? CAMS_P : CAMS)[shot]
  useEffect(() => { camera.position.set(...c.pos); camera.fov = c.fov; camera.updateProjectionMatrix(); camera.lookAt(...c.look) }, [])
  return null
}
// Still mode: render a few frames on demand, then flag ready (software GL can't keep up with a live loop).
function Ready() {
  const { invalidate, gl } = useThree(); const n = useRef(0)
  useEffect(() => { const tick = () => { if (n.current++ < 4) { invalidate(); setTimeout(tick, 400) } else window.__ready = true }; tick() }, [])
  return null
}
function Scene() {
  if (shot === 'network') return <Network beat={0.32} />
  if (shot === 'bedroom') return <><color attach="background" args={['#f4ecdc']} /><Bedroom beat={0.32} /></>
  return <><fog attach="fog" args={['#f9d3b8', 70, 380]} /><Outside /></>
}
const CAP = { miami: 'Every business is a house.', bedroom: '', network: 'A request leaves.' }
const dark = shot !== 'miami' && shot !== 'bedroom'
createRoot(document.getElementById('root')).render(<>
  <Canvas shadows frameloop="demand" dpr={[1, 1.5]} gl={{ antialias: true, preserveDrawingBuffer: true }} camera={{ near: 0.05, far: 600 }}>
    <Cam /><Scene /><Ready />
    <EffectComposer>
      <Bloom mipmapBlur luminanceThreshold={1} intensity={shot === 'network' ? 1.3 : 0.8} />
      <Vignette offset={0.3} darkness={0.45} />
    </EffectComposer>
  </Canvas>
  <div className={'cap' + (dark ? ' dark' : '')}>{CAP[shot]}</div>
  <div className="tag">Where we're headed</div>
</>)
