import { createRoot } from 'react-dom/client'
import '@fontsource/space-grotesk/latin-700.css'
import { Canvas, useThree } from '@react-three/fiber'
import { ScrollControls } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Outside } from './Outside'
import { Network } from './Network'
import { Rig } from './Rig'
import { sound } from './sound'

const q = new URLSearchParams(location.search)
// still mode (?o=0.42): one frame at that scroll offset. capture mode (?capture): frames on request, for recordings.
const capture = q.has('capture')
const fixed = capture ? 'capture' : q.has('o') ? +q.get('o') : null
const portrait = innerWidth < innerHeight
const mobile = matchMedia('(pointer: coarse)').matches
// A private partner link may name the first business: ?node=XX.BOS (2-4 capitals, then .BOS). Nothing else is shown,
// and the public page names no product. The name lives only in the link, never in this code.
const label = /^[A-Z]{2,4}\.BOS$/.test(q.get('node') || '') ? q.get('node') : null

function Ready() { // still mode: a few frames on demand, then flag ready for the screenshot
  const { invalidate, advance, gl } = useThree(); const n = useRef(0)
  useEffect(() => {
    if (capture) { // the recorder sets the offset, then waits for two painted frames
      window.__o = 0; window.__mem = () => ({ ...gl.info.memory, programs: gl.info.programs?.length })
      window.__frame = (o) => new Promise((res) => { window.__o = o; invalidate(); requestAnimationFrame(() => { invalidate(); requestAnimationFrame(() => requestAnimationFrame(res)) }) })
      setTimeout(() => { window.__ready = true }, 2500); return
    }
    const t = () => { if (n.current++ < 5) { invalidate(); setTimeout(t, 400) } else window.__ready = true }; t()
  }, [])
  return null
}
function FirstFrame() { // hide the poster once the scene has painted
  const done = useRef(false)
  useThree(); useEffect(() => { requestAnimationFrame(() => requestAnimationFrame(() => { if (!done.current) { done.current = true; document.body.classList.add('live') } })) }, [])
  return null
}

function World() {
  const [world, setWorld] = useState('outside'), [live, setLive] = useState(null)
  const rig = <Rig fixed={fixed} onWorld={setWorld} onLive={setLive} />
  const { scene } = useThree()
  useEffect(() => { // each world brings its own sky and haze
    if (world === 'outside') { scene.background = null; scene.fog = new THREE.Fog('#f9d3b8', 70, 380) }
    else { scene.background = new THREE.Color('#07020d'); scene.fog = new THREE.Fog('#07020d', 30, 150) }
  }, [world])
  return (<>
    {world === 'outside' ? <Outside live={live} /> : <Network o="scroll" background={false} key="net" label={label} />}
    {rig}
  </>)
}

// The network world reads the scroll offset through the rig's shared ref.
function App() {
  return (
    <Canvas shadows={{ type: 2 }} frameloop={fixed == null ? 'always' : 'demand'} dpr={[1, mobile ? 1.5 : 2]}
      gl={{ antialias: !mobile, preserveDrawingBuffer: fixed != null, powerPreference: 'high-performance' }}
      camera={{ near: 0.05, far: 900, fov: portrait ? 64 : 44 }}>
      {fixed == null
        ? <ScrollControls pages={12} infinite damping={0.25}><World /></ScrollControls>
        : <World />}
      <EffectComposer multisampling={0} resolutionScale={mobile ? 0.5 : 1}>
        <Bloom mipmapBlur luminanceThreshold={1} intensity={1.1} />
        <Vignette offset={0.3} darkness={0.4} />
      </EffectComposer>
      {fixed != null ? <Ready /> : <FirstFrame />}
    </Canvas>
  )
}

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches && fixed == null
if (reduce) document.body.classList.add('still')
else createRoot(document.getElementById('stage')).render(<App />)

const btn = document.getElementById('snd')
if (btn) btn.addEventListener('click', () => { const on = sound.toggle(); btn.setAttribute('aria-pressed', String(on)) })
