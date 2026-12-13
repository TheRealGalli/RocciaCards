/* Arena · audio: il motore (un solo AudioContext per pagina).
   - Si accende solo dopo un gesto dell'utente (pointerdown / keydown): prima non scarica e non decodifica niente.
   - Musica: la colonna resa dall'officina (public/audio/arena/colonna.json + colonna/*.ogg|m4a). Una scena per mazzo,
     strati in ciclo perfetto, tutti avviati insieme; i livelli accendono e spengono gli strati sulla battuta.
     Cambio di scena = dissolvenza incrociata. Si decodifica solo la scena corrente (e quella che sta entrando).
   - Effetti: sintesi al volo (sfx.ts + stili/), con un riverbero condiviso, limite di voci e ducking della musica.
   Grafo: scena → duck → musica → master → compressore → uscita;  effetti → sfx → master;  riverbero → sfx. */
import { BASE, DUCK, UI, type Profile, type SfxKind, type UiKind } from './sfx'
import { PROFILES } from './stili'
import { makeImpulse, shaperCurve, type Voice } from './synth'
import { getPrefs, subscribePrefs, toGain } from './settings'

type ManLayer = { id: string; livello: number; mono?: boolean; file: Record<string, string> }
type ManScene = { ciclo_s: number; campioni_ciclo: number; strati?: ManLayer[]; sezioni: string[] }
type Manifest = { bpm: number; metrica: number; cartella: string; scene: Record<string, ManScene>; stinger: { id: string; file: string }[] }

type Layer = { id: string; livello: number; gain: GainNode; src: AudioBufferSourceNode | null }
type Play = { id: string; out: GainNode; layers: Layer[]; t0: number; bar: number; alive: boolean }

const BASE_URL = import.meta.env.BASE_URL + 'audio/arena/'
const XFADE = 1.2
const MAX_VOICES = 14
/** livello «pericolo»: lo strato con questo livello suona solo col flag danger, sopra il livello corrente */
export const DANGER_LEVEL = 3

class ArenaAudio {
  private ac: AudioContext | null = null
  private master!: GainNode
  private musicBus!: GainNode
  private duckBus!: GainNode
  private sfxBus!: GainNode
  private revIn!: GainNode
  private armed = false
  private unlocked = false
  private manifest: Promise<Manifest | null> | null = null
  private ext: 'ogg' | 'm4a' = 'ogg'
  private bufs = new Map<string, Promise<AudioBuffer | null>>()
  private cur: Play | null = null
  private want: { scene: string | null; level: number; danger: boolean; dim: number } = { scene: null, level: 0, danger: false, dim: 1 }
  private loadingScene = ''
  private voices = 0
  private last = new Map<string, number>()
  private duckUntil = 0
  private wasRunning = false

  /** installa gli ascoltatori del primo gesto (idempotente, nessun costo finché non si tocca la pagina) */
  arm() {
    if (this.armed || typeof window === 'undefined') return
    this.armed = true
    const go = () => { this.unlock(); if (this.unlocked) { window.removeEventListener('pointerdown', go, true); window.removeEventListener('keydown', go, true) } }
    window.addEventListener('pointerdown', go, true)
    window.addEventListener('keydown', go, true)
    document.addEventListener('visibilitychange', () => {
      if (!this.ac) return
      if (document.hidden) { this.wasRunning = this.ac.state === 'running'; void this.ac.suspend() }
      else if (this.wasRunning) void this.ac.resume()
    })
    subscribePrefs(() => this.applyPrefs())
  }

  get ready() { return this.unlocked }

  private unlock() {
    if (!this.ac) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      const ac = new AC({ latencyHint: 'interactive' })
      this.ac = ac
      const comp = ac.createDynamicsCompressor()
      comp.threshold.value = -10; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2
      comp.connect(ac.destination)
      this.master = ac.createGain(); this.master.connect(comp)
      this.musicBus = ac.createGain(); this.musicBus.connect(this.master)
      this.duckBus = ac.createGain(); this.duckBus.connect(this.musicBus)
      this.sfxBus = ac.createGain(); this.sfxBus.connect(this.master)
      const conv = ac.createConvolver(); conv.buffer = makeImpulse(ac)
      this.revIn = ac.createGain(); this.revIn.gain.value = 0.5
      this.revIn.connect(conv); conv.connect(this.sfxBus)
      const probe = document.createElement('audio')
      this.ext = probe.canPlayType('audio/ogg; codecs="opus"') ? 'ogg' : 'm4a'
      this.applyPrefs()
    }
    if (this.ac.state !== 'running') void this.ac.resume()
    if (!this.unlocked) {
      this.unlocked = true
      this.sync()
    }
  }

  private applyPrefs() {
    if (!this.ac) return
    const p = getPrefs(), t = this.ac.currentTime
    this.musicBus.gain.setTargetAtTime(toGain(p.music, p.musicOn) * 0.9, t, 0.08)
    this.sfxBus.gain.setTargetAtTime(toGain(p.sfx, p.sfxOn), t, 0.05)
  }

  private loadManifest(): Promise<Manifest | null> {
    if (!this.manifest) this.manifest = fetch(BASE_URL + 'colonna.json').then(r => (r.ok ? r.json() as Promise<Manifest> : null)).catch(() => null)
    return this.manifest
  }

  private buffer(file: string): Promise<AudioBuffer | null> {
    const url = BASE_URL + 'colonna/' + file + '.' + this.ext
    let p = this.bufs.get(url)
    if (!p) {
      const ac = this.ac!
      p = fetch(url).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then(b => ac.decodeAudioData(b)).catch(() => null)
      this.bufs.set(url, p)
    }
    return p
  }
  /** libera i buffer delle scene che non suonano più (la memoria di una scena è ~25 MB) */
  private release(keep: string[]) {
    for (const k of [...this.bufs.keys()]) if (!keep.some(id => k.includes('/colonna/' + id + '-'))) this.bufs.delete(k)
  }

  /** scena da suonare (id del mazzo o 'menu'), livello 0..2, pericolo, attenuazione (0..1) */
  setScene(scene: string, level = 1, danger = false, dim = 1) {
    this.arm()
    this.want = { scene, level, danger, dim }
    if (this.ac && this.cur) { this.applyLevels(this.cur, false); this.cur.out.gain.setTargetAtTime(Math.max(0.0002, dim), this.ac.currentTime, 0.4) }
    this.sync()
  }
  setLevel(level: number, danger = this.want.danger) {
    if (level === this.want.level && danger === this.want.danger) return
    this.want.level = level; this.want.danger = danger
    if (this.cur) this.applyLevels(this.cur, false)
  }
  setDim(dim: number) {
    this.want.dim = dim
    if (this.ac && this.cur) this.cur.out.gain.setTargetAtTime(dim, this.ac.currentTime, 0.6)
  }
  stopMusic() {
    this.want.scene = null
    if (this.cur) this.fadeOut(this.cur)
    this.cur = null
  }

  private async sync() {
    if (!this.unlocked || !this.ac) return
    const want = this.want.scene
    if (!want) return
    if (this.cur?.id === want || this.loadingScene === want) return
    const man = await this.loadManifest()
    if (!man) return
    const id = man.scene[want]?.strati?.length ? want : man.scene.menu?.strati?.length ? 'menu' : ''   // ripiego: scena non ancora resa → sigla
    if (!id || this.cur?.id === id) return
    this.loadingScene = want
    const sc = man.scene[id], sez = sc.sezioni[0]
    const layers = sc.strati!
    const bufs = await Promise.all(layers.map(l => this.buffer(l.file[sez])))
    if (this.loadingScene !== want) return
    this.loadingScene = ''
    if (this.want.scene !== want) { this.sync(); return }
    const ac = this.ac
    const out = ac.createGain(); out.gain.value = 0.0001; out.connect(this.duckBus)
    const t0 = ac.currentTime + 0.08, cycle = sc.ciclo_s, bar = (60 / man.bpm) * man.metrica
    const play: Play = { id, out, layers: [], t0, bar, alive: true }
    layers.forEach((l, i) => {
      const b = bufs[i]
      if (!b) return
      const g = ac.createGain(); g.gain.value = 0; g.connect(out)
      const src = ac.createBufferSource()
      src.buffer = b; src.loop = true
      // AAC senza edit list: 1024 campioni di priming in testa (vedi colonna.json → m4a_senza_editlist)
      const prime = (1024 * b.sampleRate) / 48000
      const off = this.ext === 'm4a' && b.length - cycle * b.sampleRate >= prime * 0.9 ? prime / b.sampleRate : 0
      src.loopStart = off; src.loopEnd = off + cycle
      src.connect(g); src.start(t0, off)
      play.layers.push({ id: l.id, livello: l.livello, gain: g, src })
    })
    const old = this.cur
    this.cur = play
    this.applyLevels(play, true)
    out.gain.setValueAtTime(0.0001, t0)
    out.gain.exponentialRampToValueAtTime(Math.max(0.0002, this.want.dim), t0 + (old ? XFADE : 0.6))
    if (old) this.fadeOut(old)
    this.release([id])
  }

  private fadeOut(p: Play) {
    if (!this.ac || !p.alive) return
    p.alive = false
    const t = this.ac.currentTime
    p.out.gain.cancelScheduledValues(t)
    p.out.gain.setValueAtTime(Math.max(0.0002, p.out.gain.value), t)
    p.out.gain.exponentialRampToValueAtTime(0.0001, t + XFADE)
    for (const l of p.layers) l.src?.stop(t + XFADE + 0.1)
    window.setTimeout(() => p.out.disconnect(), (XFADE + 0.3) * 1000)
  }

  /** accende/spegne gli strati: subito all'avvio, altrimenti sulla battuta successiva */
  private applyLevels(p: Play, now: boolean) {
    if (!this.ac) return
    const t = this.ac.currentTime
    const at = now ? p.t0 : p.t0 + Math.ceil((t - p.t0 + 0.05) / p.bar) * p.bar
    const { level, danger } = this.want
    for (const l of p.layers) {
      const on = l.livello === DANGER_LEVEL ? danger : l.livello <= level
      const g = l.gain.gain
      g.cancelScheduledValues(t)
      g.setValueAtTime(g.value, t)
      if (now) g.setValueAtTime(on ? 1 : 0, at)
      else g.setTargetAtTime(on ? 1 : 0, at, on ? 0.06 : 0.4)
    }
  }

  /** stinger musicale (vittoria / sconfitta) dalla colonna; ripiego sintetizzato se il file manca */
  async stinger(id: 'vittoria' | 'sconfitta', fallback: () => void) {
    if (!this.unlocked || !this.ac) return
    const man = await this.loadManifest()
    const s = man?.stinger.find(x => x.id === id)
    const b = s ? await this.buffer(s.file) : null
    if (!b) { fallback(); return }
    const src = this.ac.createBufferSource(), g = this.ac.createGain()
    g.gain.value = 1.2
    src.buffer = b; src.connect(g); g.connect(this.musicBus)
    src.start(this.ac.currentTime + 0.05)
  }

  /** abbassa la musica sotto un effetto */
  duck(amount: number, hold: number) {
    if (!this.ac || amount <= 0) return
    const t = this.ac.currentTime, g = this.duckBus.gain
    const target = 1 - Math.min(0.6, amount)
    if (target > g.value + 0.01 && t < this.duckUntil) return
    g.cancelScheduledValues(t)
    g.setValueAtTime(g.value, t)
    g.setTargetAtTime(target, t, 0.015)
    g.setTargetAtTime(1, t + hold, 0.25)
    this.duckUntil = t + hold
  }

  private voice(style: string, gain: number): { v: Voice; p: Profile } | null {
    if (!this.unlocked || !this.ac || this.ac.state !== 'running') return null
    if (!getPrefs().sfxOn || getPrefs().sfx <= 0) return null
    if (this.voices >= MAX_VOICES) return null
    const ac = this.ac, p = PROFILES[style] ?? PROFILES.stark
    const out = ac.createGain(); out.gain.value = 1
    let head: AudioNode = out
    if (p.crush) { const w = ac.createWaveShaper(); w.curve = shaperCurve('crush', p.crush); out.connect(w); head = w }
    head.connect(this.sfxBus)
    const rev = ac.createGain(); rev.gain.value = 1; rev.connect(this.revIn)
    this.voices++
    window.setTimeout(() => { this.voices--; out.disconnect(); rev.disconnect(); if (head !== out) head.disconnect() }, 2600)
    return { v: { ac, t: ac.currentTime + 0.005, out, rev, g: gain, bright: p.bright }, p }
  }

  /** un effetto di mossa nello stile del mazzo. power ~ 0.3..2 */
  sfx(kind: SfxKind, style: string, power = 1, opts: { opp?: boolean } = {}) {
    const now = performance.now(), key = kind + style
    if (now - (this.last.get(key) ?? 0) < 70) return            // stesso suono a raffica: uno solo
    this.last.set(key, now)
    const k = Math.max(0.3, Math.min(2, power))
    const x = this.voice(style, opts.opp ? 0.82 : 1)
    if (!x) return
    const { v, p } = x
    try {
      ;(p.replace?.[kind] ?? BASE[kind])(v, p, k)
      p.extra?.[kind]?.(v, p, k)
    } catch { /* un suono rotto non deve fermare la partita */ }
    const [d, h] = DUCK[kind]
    this.duck(d * Math.min(1.3, k), h)
  }

  /** suoni dell'interfaccia (trascinamento, rifiuto, pulsanti) */
  ui(kind: UiKind, style = 'menu') {
    const now = performance.now(), key = 'ui' + kind
    if (now - (this.last.get(key) ?? 0) < 45) return
    this.last.set(key, now)
    const x = this.voice(style, 1)
    if (!x) return
    try { UI[kind](x.v, x.p, 1) } catch { /* niente */ }
  }

  /** ripiego degli stinger: arpeggio sintetizzato */
  synthStinger(win: boolean, style: string) {
    const x = this.voice(style, 1.2)
    if (!x) return
    const { v, p } = x
    const seq = win ? [0, 7, 12, 16, 19, 24] : [12, 10, 7, 3, 0, -12]
    seq.forEach((s, i) => BASE.counter({ ...v, t: v.t + i * (win ? 0.09 : 0.18) }, { ...p, root: p.root * Math.pow(2, (s - 19) / 12) }, 1.6))
    this.duck(0.5, win ? 1.2 : 2)
  }
}

export const arenaAudio = new ArenaAudio()
