import { createRoot } from 'react-dom/client'
import { Canvas, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import { useEffect } from 'react'
import { Outside } from './Outside'
import { Bedroom } from './Bedroom'
import { Network } from './Network'

// Look test: ?shot=miami | bedroom | network renders one still.
const shot = new URLSearchParams(location.search).get('shot') || 'miami'
const CAMS = {
  miami: { pos: [30, 30, 46], look: [0, 0, -16], fov: 44 },
  bedroom: { pos: [-1.1, 1.6, 1.2], look: [0, 1.3, -2.6], fov: 52 },
  network: { pos: [3, 7, 14], look: [0, 2, -12], fov: 55 },
}
function Cam() {
  const { camera } = useThree(); const c = CAMS[shot]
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
  return <><fog attach="fog" args={['#fbd6bd', 120, 470]} /><Outside /></>
}
const CAP = { miami: 'Every business is a house.', bedroom: 'Look closer.', network: 'A request leaves.' }
const dark = shot !== 'miami' && shot !== 'bedroom'
createRoot(document.getElementById('root')).render(<>
  <Canvas frameloop="demand" dpr={[1, 1.5]} gl={{ antialias: true, preserveDrawingBuffer: true }} camera={{ near: 0.05, far: 600 }}>
    <Cam /><Scene /><Ready />
    <EffectComposer>
      <Bloom mipmapBlur luminanceThreshold={1} intensity={shot === 'network' ? 1.3 : 0.8} />
      <Vignette offset={0.3} darkness={0.45} />
    </EffectComposer>
  </Canvas>
  <div className={'cap' + (dark ? ' dark' : '')}>{CAP[shot]}</div>
  <div className="tag">A look at where we're headed</div>
</>)
