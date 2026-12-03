// Synthesized retro sound effects. No audio files.
let ctx: AudioContext | null = null
let muted = localStorage.getItem('hud-muted') === '1'

function ac(): AudioContext | null {
  if (muted) return null
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!C) return null
    ctx = new C()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

export function isMuted() { return muted }
export function setMuted(m: boolean) {
  muted = m
  localStorage.setItem('hud-muted', m ? '1' : '0')
}
export function unlockAudio() {
  const c = ac()
  if (c) void c.resume()
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, vol = 0.12, endFreq?: number) {
  const c = ac()
  if (!c) return
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  const t0 = c.currentTime + start
  o.frequency.setValueAtTime(freq, t0)
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur)
  g.gain.setValueAtTime(vol, t0)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  o.connect(g).connect(c.destination)
  o.start(t0)
  o.stop(t0 + dur + 0.02)
}

function noise(start: number, dur: number, vol = 0.1) {
  const c = ac()
  if (!c) return
  const len = Math.floor(c.sampleRate * dur)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const s = c.createBufferSource()
  const g = c.createGain()
  s.buffer = buf
  g.gain.value = vol
  s.connect(g).connect(c.destination)
  s.start(c.currentTime + start)
}

export const sfx = {
  chime(level = 0) {
    const notes = [523, 659, 784, 1047, 1319, 1568]
    const n = Math.min(3 + Math.floor(level / 2), notes.length)
    for (let i = 0; i < n; i++) tone(notes[i], i * 0.09, 0.25, 'square', 0.08)
  },
  achievement() {
    ;[392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.2, 'square', 0.09))
    tone(1047, 0.45, 0.5, 'triangle', 0.1)
  },
  broadcast() {
    tone(880, 0, 0.12, 'sine', 0.1)
    tone(660, 0.14, 0.12, 'sine', 0.1)
    tone(880, 0.28, 0.2, 'sine', 0.1)
  },
  glitch() {
    noise(0, 0.25, 0.12)
    tone(220, 0, 0.3, 'sawtooth', 0.08, 55)
    tone(1800, 0.05, 0.15, 'square', 0.05, 90)
  },
  tick() {
    tone(1400 + Math.random() * 200, 0, 0.02, 'square', 0.025)
  },
  boxShake() {
    tone(120, 0, 0.12, 'square', 0.1)
    tone(100, 0.15, 0.12, 'square', 0.1)
  },
  boxOpen(level = 0) {
    noise(0, 0.15, 0.1)
    const base = [392, 440, 523, 587, 659, 784][Math.min(level, 5)]
    ;[1, 1.25, 1.5, 2].forEach((m, i) => tone(base * m, 0.1 + i * 0.07, 0.25, 'square', 0.09))
  },
  theme() {
    tone(300, 0, 0.3, 'sawtooth', 0.06, 900)
    noise(0.05, 0.2, 0.05)
  },
}
