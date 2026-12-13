/* Arena · audio: attrezzi di sintesi per gli effetti (WebAudio puro, nessun file).
   Ogni funzione crea pochi nodi, li programma sul tempo `v.t (+ delay)` e li lascia spegnere da soli.
   Gli inviluppi sono esponenziali: niente click, niente nodi che restano accesi. */

export type Voice = {
  ac: AudioContext
  t: number            // tempo d'inizio (ac.currentTime)
  out: AudioNode       // uscita asciutta del suono
  rev: AudioNode       // mandata al riverbero condiviso
  g: number            // guadagno complessivo del suono (potenza, avversario più piano…)
  bright: number       // passa-basso generale del mazzo (Hz)
}

export const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12)
export const st = (f: number, semis: number) => f * Math.pow(2, semis / 12)

type Color = 'white' | 'pink' | 'brown'
const noiseCache = new WeakMap<AudioContext, Record<Color, AudioBuffer>>()
/** rumori da 2 s, generati una volta per contesto (seme fisso: sempre gli stessi) */
function noiseBuf(ac: AudioContext, c: Color): AudioBuffer {
  let m = noiseCache.get(ac)
  if (!m) {
    const n = ac.sampleRate * 2
    const mk = (fill: (d: Float32Array) => void) => { const b = ac.createBuffer(1, n, ac.sampleRate); fill(b.getChannelData(0)); return b }
    let s = 12345
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2147483648 - 1 }
    m = {
      white: mk(d => { for (let i = 0; i < d.length; i++) d[i] = rnd() }),
      pink: mk(d => { let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < d.length; i++) { const w = rnd(); b0 = 0.997 * b0 + 0.029591 * w; b1 = 0.985 * b1 + 0.032534 * w; b2 = 0.95 * b2 + 0.048056 * w; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.9 } }),
      brown: mk(d => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * rnd()) / 1.02; d[i] = l * 3.5 } }),
    }
    noiseCache.set(ac, m)
  }
  return m[c]
}

/** risposta all'impulso del riverbero condiviso: rumore stereo che decade, con le alte che si spengono prima */
export function makeImpulse(ac: AudioContext, seconds = 2.2): AudioBuffer {
  const n = Math.round(ac.sampleRate * seconds), b = ac.createBuffer(2, n, ac.sampleRate)
  let s = 777
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2147483648 - 1 }
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c)
    let lp = 0
    for (let i = 0; i < n; i++) {
      const t = i / ac.sampleRate, k = Math.min(0.95, 0.25 + t * 0.5)
      lp = lp * k + rnd() * (1 - k)
      d[i] = lp * Math.exp(-t * 3.2) * (i < 200 ? i / 200 : 1) * 2.2
    }
  }
  return b
}

const crushCurves = new Map<number, Float32Array<ArrayBuffer>>()
/** curva a gradini (bitcrush) o morbida (saturazione) per un WaveShaper */
export function shaperCurve(kind: 'crush' | 'drive', amt: number): Float32Array<ArrayBuffer> {
  const key = (kind === 'crush' ? 1000 : 0) + Math.round(amt * 100)
  let c = crushCurves.get(key)
  if (!c) {
    c = new Float32Array(1024)
    for (let i = 0; i < c.length; i++) {
      const x = (i / (c.length - 1)) * 2 - 1
      c[i] = kind === 'crush' ? Math.round(x * amt) / amt : Math.tanh(x * (1 + amt * 6)) / Math.tanh(1 + amt * 6)
    }
    crushCurves.set(key, c)
  }
  return c
}

function env(ac: AudioContext, t: number, a: number, d: number, peak: number, hold = 0): GainNode {
  const g = ac.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + Math.max(0.001, a))
  if (hold > 0) g.gain.setValueAtTime(Math.max(0.0002, peak), t + a + hold)
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + Math.max(0.01, d))
  return g
}

function route(v: Voice, node: AudioNode, pan = 0, rev = 0) {
  let last: AudioNode = node
  if (pan) { const p = v.ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); last.connect(p); last = p }
  last.connect(v.out)
  if (rev > 0) { const s = v.ac.createGain(); s.gain.value = rev; last.connect(s); s.connect(v.rev) }
}

export type ToneOpts = {
  f: number; f2?: number; glide?: number; type?: OscillatorType; a?: number; d: number; hold?: number; g: number
  pan?: number; lp?: number; lp2?: number; q?: number; hp?: number; rev?: number; delay?: number; detune?: number
  vib?: [rate: number, cents: number]; drive?: number
}
/** oscillatore con glide, filtro mobile, vibrato e saturazione facoltativi */
export function tone(v: Voice, o: ToneOpts) {
  const { ac } = v, t = v.t + (o.delay ?? 0), a = o.a ?? 0.005, end = t + a + (o.hold ?? 0) + o.d + 0.05
  const osc = ac.createOscillator()
  osc.type = o.type ?? 'sine'
  osc.frequency.setValueAtTime(Math.max(1, o.f), t)
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2), t + (o.glide ?? o.d))
  if (o.detune) osc.detune.value = o.detune
  if (o.vib) {
    const l = ac.createOscillator(), lg = ac.createGain()
    l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]
    l.connect(lg); lg.connect(osc.detune); l.start(t); l.stop(end)
  }
  let last: AudioNode = osc
  if (o.drive) { const w = ac.createWaveShaper(); w.curve = shaperCurve('drive', o.drive); last.connect(w); last = w }
  const lpF = Math.min(o.lp ?? v.bright, v.bright)
  if (lpF < 18000) {
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = o.q ?? 0.7
    f.frequency.setValueAtTime(lpF, t)
    if (o.lp2) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.lp2), t + a + (o.hold ?? 0) + o.d)
    last.connect(f); last = f
  }
  if (o.hp) { const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = o.hp; last.connect(f); last = f }
  const e = env(ac, t, a, o.d, o.g * v.g, o.hold)
  last.connect(e)
  route(v, e, o.pan, o.rev)
  osc.start(t); osc.stop(end)
}

export type NoiseOpts = {
  d: number; g: number; a?: number; hold?: number; color?: Color
  bp?: number; bp2?: number; q?: number; lp?: number; lp2?: number; hp?: number; hp2?: number
  pan?: number; rev?: number; delay?: number; rate?: number
}
/** rumore filtrato (soffi, crepitii, tuoni, sibili) */
export function noise(v: Voice, o: NoiseOpts) {
  const { ac } = v, t = v.t + (o.delay ?? 0), a = o.a ?? 0.003, len = a + (o.hold ?? 0) + o.d, end = t + len + 0.05
  const src = ac.createBufferSource()
  src.buffer = noiseBuf(ac, o.color ?? 'white'); src.loop = true
  if (o.rate) src.playbackRate.value = o.rate
  let last: AudioNode = src
  const mk = (type: BiquadFilterType, f: number, f2?: number, q?: number) => {
    const b = ac.createBiquadFilter(); b.type = type; b.Q.value = q ?? 0.8
    b.frequency.setValueAtTime(f, t)
    if (f2) b.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + len)
    last.connect(b); last = b
  }
  if (o.bp) mk('bandpass', o.bp, o.bp2, o.q ?? 1.2)
  if (o.hp) mk('highpass', o.hp, o.hp2)
  const lpF = Math.min(o.lp ?? v.bright, v.bright)
  if (lpF < 18000 || o.lp2) mk('lowpass', lpF, o.lp2)
  const e = env(ac, t, a, o.d, o.g * v.g, o.hold)
  last.connect(e)
  route(v, e, o.pan, o.rev)
  src.start(t, (t * 0.37) % 1.5); src.stop(end)
}

export type BellOpts = { f: number; ratio?: number; index?: number; d: number; g: number; a?: number; pan?: number; rev?: number; delay?: number; f2?: number }
/** campana / metallo FM a due operatori (rapporto non intero = metallo, intero = campana o marimba) */
export function bell(v: Voice, o: BellOpts) {
  const { ac } = v, t = v.t + (o.delay ?? 0), a = o.a ?? 0.002, end = t + a + o.d + 0.05
  const car = ac.createOscillator(), mod = ac.createOscillator(), mg = ac.createGain()
  const ratio = o.ratio ?? 3.5
  car.frequency.setValueAtTime(o.f, t); mod.frequency.setValueAtTime(o.f * ratio, t)
  if (o.f2) { car.frequency.exponentialRampToValueAtTime(o.f2, t + o.d); mod.frequency.exponentialRampToValueAtTime(o.f2 * ratio, t + o.d) }
  const idx = (o.index ?? 2) * o.f
  mg.gain.setValueAtTime(idx, t); mg.gain.exponentialRampToValueAtTime(Math.max(1, idx * 0.08), t + Math.max(0.02, o.d * 0.6))
  mod.connect(mg); mg.connect(car.frequency)
  let last: AudioNode = car
  if (v.bright < 18000) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = v.bright; last.connect(f); last = f }
  const e = env(ac, t, a, o.d, o.g * v.g)
  last.connect(e)
  route(v, e, o.pan, o.rev)
  car.start(t); mod.start(t); car.stop(end); mod.stop(end)
}

/** tonfo: seno che cade di tono (cassa, colpo, passo) */
export function boom(v: Voice, o: { f?: number; f2?: number; d: number; g: number; delay?: number; drive?: number; rev?: number }) {
  tone(v, { f: o.f ?? 150, f2: o.f2 ?? 42, glide: Math.min(0.12, o.d * 0.5), type: 'sine', a: 0.002, d: o.d, g: o.g, delay: o.delay, drive: o.drive, rev: o.rev, lp: 18000 })
}

/** accordo arpeggiato (semitoni sopra f), ogni nota `gap` secondi dopo la precedente */
export function arp(v: Voice, f: number, semis: number[], gap: number, mk: (f: number, delay: number, i: number) => void) {
  semis.forEach((s, i) => mk(st(f, s), i * gap, i))
}
