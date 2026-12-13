/* Arena · audio: la banca delle one-shot registrate (public/audio/arena/sfx/, manifesto sfx.json; vedi SFX.md).
   - Niente byte prima del primo gesto: la banca si mette in moto solo quando suona il primo effetto (dentro una voce del
     motore, quindi dopo lo sblocco) o quando qualcuno chiama preloadSfx() dopo un gesto.
   - Si scaricano solo il pacco `comune` e i pacchi dei mazzi che servono (il mio e quello dell'avversario), ~25–50 kB l'uno.
   - Si decodifica con un OfflineAudioContext proprio (48 kHz): gli AudioBuffer valgono in qualunque contesto, quindi la banca
     non dipende dal motore; il contesto che suona li ricampiona da solo.
   - Finché un pacco non è pronto (o se manca), il chiamante usa la sintesi (playLayers restituisce false).
   Formato: Opus in Ogg dove il browser lo legge, altrimenti AAC in m4a (Safari). Per l'AAC si salta il priming (1024 campioni)
   se il buffer decodificato è più lungo della durata scritta nel manifesto. */
import type { Voice } from './synth'

type ManSound = { d: number; p?: 1 }
type Manifest = { versione: number; pacchi: Record<string, string[]>; suoni: Record<string, ManSound> }

/** uno strato di campione dentro una ricetta */
export type SLayer = {
  id: string
  /** guadagno relativo (1 = livello del file) */
  g?: number
  /** ritardo in secondi */
  at?: number
  /** velocità di lettura (1 = originale; < 1 più grave e lungo) */
  rate?: number
  /** mandata al riverbero condiviso 0..1 (solo per le parti intonate) */
  rev?: number
  /** suona solo con potenza (0..1) >= min / < max */
  min?: number
  max?: number
}

const BASE_URL = import.meta.env.BASE_URL + 'audio/arena/sfx/'
const SR = 48000
/** livello comune dei campioni rispetto alla sintesi (i file stanno a −12..−23 LUFS momentanei, picco −1 dBTP) */
const SAMPLE_GAIN = 0.62
/** il motore stacca la voce dopo 2,6 s: un campione che finirebbe dopo non parte */
const VOICE_LIFE = 2.5
const G3 = 196

let gestured = false
let manifest: Promise<Manifest | null> | null = null
/** copia sincrona del manifesto (durata e intonazione al momento di suonare) */
let manifestSync: Manifest | null = null
let ext: 'ogg' | 'm4a' | null = null
let dec: OfflineAudioContext | null = null
const packs = new Map<string, Promise<void>>()
const bufs = new Map<string, AudioBuffer>()
const queued = new Set<string>()

function format(): 'ogg' | 'm4a' {
  if (!ext) {
    const a = typeof document !== 'undefined' ? document.createElement('audio') : null
    ext = a && a.canPlayType('audio/ogg; codecs="opus"') ? 'ogg' : 'm4a'
  }
  return ext
}

function decoder(): OfflineAudioContext | null {
  if (!dec) {
    const OAC = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext
    if (!OAC) return null
    try { dec = new OAC(1, SR, SR) } catch { return null }
  }
  return dec
}

function loadManifest(): Promise<Manifest | null> {
  if (!manifest) {
    manifest = fetch(BASE_URL + 'sfx.json').then(r => (r.ok ? (r.json() as Promise<Manifest>) : null)).catch(() => null)
    void manifest.then(m => { manifestSync = m })
  }
  return manifest
}

function decode(ctx: OfflineAudioContext, data: ArrayBuffer): Promise<AudioBuffer | null> {
  // Safari vecchi: solo la forma a callback
  return new Promise(res => {
    try {
      const p = ctx.decodeAudioData(data, b => res(b), () => res(null))
      if (p && typeof p.catch === 'function') p.catch(() => res(null))
    } catch { res(null) }
  })
}

function loadPack(name: string): Promise<void> {
  let p = packs.get(name)
  if (p) return p
  p = (async () => {
    const man = await loadManifest()
    const ids = man?.pacchi[name]
    const ctx = decoder()
    if (!man || !ids || !ctx) return
    const e = format()
    await Promise.all(ids.map(async id => {
      try {
        const r = await fetch(`${BASE_URL}${name}/${id}.${e}`)
        if (!r.ok) return
        const b = await decode(ctx, await r.arrayBuffer())
        if (b) bufs.set(id, b)
      } catch { /* un file che manca lascia la sintesi */ }
    }))
  })()
  packs.set(name, p)
  return p
}

/** chiede i pacchi di questi stili (più `comune`); prima del primo gesto si limita a ricordarseli */
export function preloadSfx(styles: string[]) {
  for (const s of ['comune', ...styles]) if (s && s !== 'menu') queued.add(s)
  if (gestured) for (const s of queued) void loadPack(s)
}

/** chiamata dalle ricette (dunque dopo lo sblocco): da qui in poi la banca può scaricare */
function want(style: string) {
  if (!gestured) { gestured = true; preloadSfx([]) }
  if (style && style !== 'menu' && !packs.has(style)) void loadPack(style)
  if (!packs.has('comune')) void loadPack('comune')
}

/** semitoni (−6..+5) dal Sol dei file alla tonica del mazzo */
export function semisTo(root: number) {
  const s = Math.round(12 * Math.log2(root / G3))
  return (((s % 12) + 18) % 12) - 6
}

let seed = 1
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }

/** il campione è decodificato e pronto */
export const ready = (id: string) => bufs.has(id)

/**
 * suona gli strati nella voce del motore. power 0..1 (0 = colpo leggero, 1 = il più forte), k = guadagno della potenza.
 * Restituisce false (senza suonare niente) se anche uno solo degli strati richiesti non è ancora pronto.
 */
export function playLayers(v: Voice, style: string, root: number, layers: SLayer[] | undefined, power: number, k: number): boolean {
  want(style)
  if (!layers || !layers.length) return false
  const use = layers.filter(l => power >= (l.min ?? 0) && power < (l.max ?? 9))
  if (!use.length || !use.every(l => bufs.has(l.id))) return false
  const shift = Math.pow(2, semisTo(root) / 12)
  const heavy = 1 - 0.05 * power                   // più potenza: un filo più grave e lungo (solo i non intonati)
  for (const l of use) {
    const b = bufs.get(l.id)!
    const man = manifestSync?.suoni[l.id]
    const pitched = !!man?.p
    const r = (l.rate ?? 1) * (pitched ? shift * (1 + (rnd() - 0.5) * 0.006) : heavy * (1 + (rnd() - 0.5) * 0.04))
    const at = l.at ?? 0
    const off = ext === 'm4a' && man && b.duration - man.d > 0.02 ? 1024 / SR : 0
    if (at + (b.duration - off) / r > VOICE_LIFE) continue
    try {
      const src = v.ac.createBufferSource()
      src.buffer = b
      src.playbackRate.value = r
      const g = v.ac.createGain()
      g.gain.value = SAMPLE_GAIN * (l.g ?? 1) * k * v.g
      src.connect(g)
      let head: AudioNode = g
      if (v.bright < 9000) {                         // mazzi scuri / lo-fi: lo stesso passa-basso della sintesi
        const f = v.ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = v.bright; f.Q.value = 0.5
        g.connect(f); head = f
      }
      head.connect(v.out)
      if (l.rev && pitched) { const s = v.ac.createGain(); s.gain.value = l.rev; head.connect(s); s.connect(v.rev) }
      src.start(v.t + at, off)
    } catch { /* niente */ }
  }
  return true
}
