// Crowd roar, thuds and the kentongan, all synthesised. Starts on a click.
export function createSound() {
  let ctx, roar, out, noise, last = 0
  function start() {
    ctx = new AudioContext()
    out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    roar = ctx.createGain(); roar.gain.value = 0; roar.connect(out)
    for (const [f, q, g, wobble] of [[420, 1.2, 0.5, 0.31], [900, 2.5, 0.3, 0.47], [1500, 3, 0.12, 0.73]]) {
      const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain()
      s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.value = g
      lfo.frequency.value = wobble; depth.gain.value = f * 0.25; lfo.connect(depth).connect(b.frequency); lfo.start()
      s.connect(b).connect(v).connect(roar); s.start(0, Math.random() * 2)
    }
  }
  const tone = (f0, f1, length, gain, type, at = 0) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + length)
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + length)
    o.connect(g).connect(out); o.start(t); o.stop(t + length)
  }
  return {
    on: false,
    toggle() {
      if (!ctx) start()
      this.on = !this.on
      this.on ? ctx.resume() : ctx.suspend()
      return this.on
    },
    frame(intensity, hits) {
      if (!this.on) return
      roar.gain.setTargetAtTime(0.12 + intensity * 0.5, ctx.currentTime, 0.4)
      if (hits && ctx.currentTime - last > 0.07) { last = ctx.currentTime; tone(150 + Math.random() * 90, 45, 0.11, 0.16, 'triangle') }
    },
    whale() { if (this.on) for (let i = 0; i < 6; i++) tone(620, 540, 0.1, 0.4, 'square', i * 0.13 + (i > 2 ? 0.16 : 0)) },
  }
}
