// An optional synthwave bed, made on the fly with WebAudio (no audio file). Off until the visitor turns it on.
let ctx, master
function start() {
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination)
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 6; lp.connect(master)
  const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 0.08; lfoG.gain.value = 500; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start()
  for (const [f, d] of [[55, 0], [82.4, 6], [110, -7], [164.8, 4]]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d
    const g = ctx.createGain(); g.gain.value = 0.05; o.connect(g); g.connect(lp); o.start()
  }
}
export const sound = {
  on: false,
  toggle() {
    if (!ctx) start()
    this.on = !this.on
    if (this.on) ctx.resume()
    master.gain.setTargetAtTime(this.on ? 0.35 : 0, ctx.currentTime, 0.4)
    return this.on
  },
}
