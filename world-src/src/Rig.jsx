import { useMemo, useRef, useState, useEffect } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useScroll } from '@react-three/drei'

// One camera, three legs. Each key is [scroll offset, camera position, look-at point] in world coordinates.
// Leg A: the street, the main house's window, its bedroom, into its monitor (the network shows on the screen).
// Leg N: inside the network (its own world, swapped in when the screen fills the frame).
// Leg B: out of the neighbour's monitor, their bedroom, their window, across the street, back up to the first frame.
const START = [0, [26, 34, 4], [-1, 2, 0]]
const A = [START,
  [0.10, [14, 20, -6], [-2, 5, 8]],
  [0.18, [-2.35, 6.2, 1.0], [-2.35, 5.8, 9]],
  [0.23, [-2.35, 5.85, 8.0], [-2.4, 5.8, 12]],
  [0.27, [-2.4, 6.0, 11.4], [-2.6, 5.8, 15]],
  [0.32, [-2.6, 5.86, 14.3], [-2.6, 5.85, 16]],
  [0.345, [-2.6, 5.85, 14.78], [-2.6, 5.85, 16]]]
// Leg N stays high and wide (Wyatt 11-29: "way too close to the action"): the whole network is always in view, and
// the camera glides around it from beat to beat. It starts where the monitor's camera sits, so the dive is continuous,
// and falls from there to the overview.
const N = [
  [0.345, [0, 40, 34], [0, 0, -5]],
  [0.385, [0, 27, 24], [-1, 0, -5]],
  [0.44, [-7, 24, 20], [-3, 0, -4]],
  [0.50, [-10, 23, 17], [-3, 0, -3]],
  [0.56, [-12, 24, 15], [-4, 0, -4]],
  [0.62, [11, 24, 18], [8, 0, -4]],
  [0.68, [8, 23, 14], [6, 0, -7]],
  [0.73, [0, 12, -18], [0, 2.4, -46]],
  [0.78, [0, 2.2, -42.5], [0, 2.1, -50]],
  [0.80, [0, 2.1, -46.3], [0, 2.1, -52]]]
const B = [
  [0.80, [2.6, 5.85, -14.7], [2.6, 5.8, -10]],
  [0.84, [2.4, 5.9, -11.6], [2.2, 5.8, -6]],
  [0.875, [2.35, 5.85, -8.2], [2.0, 5.6, -2]],
  [0.93, [8, 14, 0], [-1, 4, 6]],
  [1.0, START[1], START[2]]]

// Portrait screens are narrow: inside the network the camera backs away from its look point so the whole system
// still fits across (the dive start and the door approach stay as they are).
const PORTRAIT = innerWidth < innerHeight
const widen = (keys, k) => keys.map(([o, p, l]) => o > 0.36 && o < 0.7
  ? [o, p.map((v, i) => l[i] + (v - l[i]) * k), l] : [o, p, l])

function leg(keys) {
  const pos = new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k[1])), false, 'centripetal')
  const look = new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k[2])), false, 'centripetal')
  const ts = keys.map((k) => k[0])
  const u = (o) => { // offset -> curve parameter, piecewise linear between keys, eased per segment
    let i = 0; while (i < ts.length - 2 && o > ts[i + 1]) i++
    const f = Math.min(1, Math.max(0, (o - ts[i]) / (ts[i + 1] - ts[i])))
    const e = f * f * (3 - 2 * f)
    return (i + e) / (ts.length - 1)
  }
  return { a: ts[0], b: ts[ts.length - 1], at: (o, P, L) => { const t = u(o); pos.getPoint(t, P); look.getPoint(t, L) } }
}

// Captions, the end card and the door-light fade live in the DOM; the rig sets their opacity each frame.
const $ = (id) => document.getElementById(id)
// The current scroll offset, shared with the network so its beats follow the scroll.
export const OFF = { o: 0 }

export const DIVE = 0.345 // the monitor fills the frame: the world swaps to the network

export function Rig({ fixed = null, onWorld, onLive }) {
  const scroll = fixed == null ? useScroll() : null
  const { camera } = useThree()
  const legs = useMemo(() => [leg(A), leg(PORTRAIT ? widen(N, 1.5) : N), leg(B)], [])
  const P = useMemo(() => new THREE.Vector3(), []), L = useMemo(() => new THREE.Vector3(), [])
  const state = useRef({ world: null, live: null, loops: 0, last: 0, fov: camera.fov })
  const beats = useMemo(() => Array.from(document.querySelectorAll('#beats li')), [])
  useEffect(() => { // keyboard scrolling
    if (!scroll) return
    const el = scroll.el, step = () => el.clientHeight * 0.5
    const k = (e) => { if (e.target.closest?.('a,button,input')) return; const d = { ArrowDown: 1, PageDown: 2, ' ': 2, ArrowUp: -1, PageUp: -2 }[e.key]; if (d) { el.scrollBy({ top: d * step(), behavior: 'smooth' }); e.preventDefault() } }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [])
  useFrame(() => {
    const o = fixed === 'capture' ? window.__o ?? 0 : fixed ?? scroll.offset
    const s = state.current
    OFF.o = o
    if (s.last > 0.9 && o < 0.1) s.loops++
    s.last = o
    const g = o < 0.345 ? 0 : o < 0.80 ? 1 : 2
    legs[g].at(o, P, L); camera.position.copy(P); camera.lookAt(L)
    // The dive: past the screen the view opens wide and settles back as the camera falls toward the grid.
    const k = g === 1 ? 1 - Math.min(1, Math.max(0, (o - DIVE) / 0.04)) : 0
    const fov = s.fov + 46 * k * k
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix() }
    const world = g === 1 ? 'network' : 'outside'
    if (world !== s.world) { s.world = world; onWorld(world) }
    const live = o > 0.15 && o < 0.36 ? 'main' : o > 0.77 && o < 0.88 ? 'neighbour' : null
    if (live !== s.live) { s.live = live; onLive(live) }
    for (const li of beats) {
      const a = +li.dataset.a, b = +li.dataset.b, f = 0.012
      li.style.opacity = Math.min(1, Math.max(0, Math.min((o - a) / f, (b - o) / f)))
    }
    // Scanlines and a bloom that peak as the screen fills the frame, then spread out and fade into the grid.
    const d = o - DIVE
    const scan = $('scan'); if (scan) { // the screen's pixels: they build up as it fills the frame, then spread into the grid
      const a = d < 0 ? Math.max(0, 1 + d / 0.04) : Math.max(0, 1 - d / 0.035)
      scan.style.opacity = (a * 0.9).toFixed(3); scan.style.transform = `scale(${(1 + Math.max(0, d) * 90).toFixed(3)})`
    }
    const dive = $('dive'); if (dive) { // one bloom at the hand-off
      const a = d < 0 ? Math.max(0, 1 + d / 0.01) : Math.max(0, 1 - d / 0.025)
      dive.style.opacity = (a * a).toFixed(3); dive.style.transform = `scale(${(1 + Math.max(0, d) * 40).toFixed(3)})`
    }
    const flash = $('flash'); if (flash) flash.style.opacity = Math.max(0, 1 - Math.abs(o - 0.80) / 0.02).toFixed(3)
    const card = $('card'); if (card && s.loops > 0 && !card.classList.contains('on')) card.classList.add('on')
  })
  return null
}
