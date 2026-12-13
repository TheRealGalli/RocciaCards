/* Arena · audio: preferenze del giocatore (musica / effetti), salvate in localStorage. */

export type AudioPrefs = { music: number; sfx: number; musicOn: boolean; sfxOn: boolean }

const KEY = 'rc-arena-audio'
// si parte acceso ma basso: la musica è un sottofondo, gli effetti stanno sopra
const DEFAULTS: AudioPrefs = { music: 0.5, sfx: 0.75, musicOn: true, sfxOn: true }

const clamp = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d)

function load(): AudioPrefs {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<AudioPrefs> | null
    if (v && typeof v === 'object') return {
      music: clamp(v.music, DEFAULTS.music), sfx: clamp(v.sfx, DEFAULTS.sfx),
      musicOn: v.musicOn !== false, sfxOn: v.sfxOn !== false,
    }
  } catch { /* niente */ }
  return { ...DEFAULTS }
}

let prefs: AudioPrefs = load()
const subs = new Set<() => void>()

export const getPrefs = () => prefs
export function setPrefs(p: Partial<AudioPrefs>) {
  prefs = { ...prefs, ...p }
  try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* niente */ }
  subs.forEach(f => f())
}
export const subscribePrefs = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

/** volume percepito → guadagno (curva al quadrato: metà cursore ≈ −12 dB) */
export const toGain = (v: number, on: boolean) => (on ? v * v : 0)
