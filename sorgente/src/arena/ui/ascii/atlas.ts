/* Arena · ASCII: atlante di glifi pre-renderizzato per mazzo (colori del tema), maschere di testo e set di glifi.
   Riutilizzabile da altri strati: atlasFor(deckId) dà un canvas con una riga per colore e una colonna per glifo,
   drawGlyph() lo copia (un drawImage per glifo, niente fillText a ogni fotogramma).
   I blocchi ░▒▓█ sono disegnati come celle piene (il font non li ha); i glifi greci arrivano dal sottoinsieme greco
   di JetBrains Mono (come in fx/EngineFX), quelli che il font non ha vengono sostituiti. */
import greekMono from '@fontsource/jetbrains-mono/files/jetbrains-mono-greek-500-normal.woff2?url'
import { themeOf } from '../cards'

export const CELL = 12                                  // griglia ASCII del tavolo (px css)
export const RAMP = ' .:-=+*#%@'
export const BLOCKS = '░▒▓█'
export const GEMS = ['#B44CFF', '#3D8BFF', '#FF3B3B', '#FF9A1F', '#3BEA6A', '#FFE23B']   // mente, spazio, realtà, anima, tempo, potere

export type AKey = 'arc' | 'arc2' | 'gold' | 'gold2' | 'red' | 'red2' | 'white' | 'ink' | 'gem0' | 'gem1' | 'gem2' | 'gem3' | 'gem4' | 'gem5'
export const AKEYS: AKey[] = ['arc', 'arc2', 'gold', 'gold2', 'red', 'red2', 'white', 'ink', 'gem0', 'gem1', 'gem2', 'gem3', 'gem4', 'gem5']
const ROW = new Map<string, number>(AKEYS.map((k, i) => [k, i]))
/** chiave di tavolozza (anche quelle di fx/attacks) -> riga dell'atlante */
export const rowOf = (k: string) => ROW.get(k) ?? (k === 'redDeep' ? ROW.get('red')! : k === 'bg' || k === 'surface2' ? ROW.get('ink')! : 0)

/** glifi di base presenti in ogni atlante (numeri, lettere, segni per le scritte e la rampa) */
const BASE = RAMP.slice(1) + '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ+-−×/\\|_<>[](){}!?^vx~°·◆' + BLOCKS

let fontsReady: Promise<unknown> | null = null
let fontGen = 0
/** carica JetBrains Mono (latino + greco) e Anton; quando arrivano gli atlanti vengono ricostruiti */
export function loadAsciiFonts(): Promise<unknown> {
  if (!fontsReady) {
    try {
      const f = new FontFace('JetBrains Mono', `url(${greekMono}) format('woff2')`, { weight: '500', unicodeRange: 'U+0370-03FF' })
      document.fonts.add(f)
      fontsReady = Promise.all([f.load(), document.fonts.load('500 20px "JetBrains Mono"'), document.fonts.load('400 40px Anton')]).catch(() => null)
        .then(() => { fontGen++; ATLAS.clear(); MASKS.clear(); safeCache.clear(); probe = null })
    } catch { fontsReady = Promise.resolve(null) }
  }
  return fontsReady
}
export const fontGeneration = () => fontGen

let probe: CanvasRenderingContext2D | null = null
/** il glifo esiste davvero nel font mono? (avanzamento 0.6 em); i blocchi sì per costruzione */
export function hasGlyph(ch: string) {
  if (BLOCKS.includes(ch) || ch === ' ') return true
  if (!probe) { probe = document.createElement('canvas').getContext('2d')!; probe.font = "500 100px 'JetBrains Mono', serif" }
  return Math.abs(probe.measureText(ch).width - 60) < 0.8
}
const SUB: Record<string, string> = { 'ϟ': 'Z', '§': 'S', '◆': '*', '°': 'o', '·': '.', '−': '-', '×': 'x', 'χ': 'x', 'ψ': 'Y', 'ξ': 'E', 'ζ': 'Z', 'λ': '^' }
/** sostituisce i glifi che il font non ha (una volta per stringa) */
const safeCache = new Map<string, string>()
export function safeChars(s: string) {
  let v = safeCache.get(s)
  if (v === undefined) {
    v = [...s].map(c => (hasGlyph(c) ? c : SUB[c] && hasGlyph(SUB[c]) ? SUB[c] : '#')).join('')
    safeCache.set(s, v)
  }
  return v
}

export type Atlas = { cv: HTMLCanvasElement; S: number; idx: Map<string, number>; gen: number }
const ATLAS = new Map<string, Atlas>()
const rgbOf = (hex: string) => { const n = parseInt(hex.slice(1), 16); return `${n >> 16},${(n >> 8) & 255},${n & 255}` }

/** atlante del mazzo: S px per cella, glifi con un alone tenue (shadowBlur) già cotto dentro */
export function atlasFor(deckId: string, extra = ''): Atlas {
  const key = deckId + '|' + extra
  let at = ATLAS.get(key)
  if (at && at.gen === fontGen) return at
  const th = themeOf(deckId) as unknown as Record<string, string>
  const hex: Record<AKey, string> = {
    arc: th.arc, arc2: th.arc2, gold: th.gold, gold2: th.gold2, red: th.red, red2: th.red2, white: '#ffffff', ink: th.bg ?? '#05070a',
    gem0: GEMS[0], gem1: GEMS[1], gem2: GEMS[2], gem3: GEMS[3], gem4: GEMS[4], gem5: GEMS[5],
  }
  const chars = [...new Set([...BASE, ...safeChars(extra)])].filter(c => c !== ' ')
  const S = 28
  const cv = document.createElement('canvas')
  cv.width = chars.length * S; cv.height = AKEYS.length * S
  const x = cv.getContext('2d')!
  x.textAlign = 'center'; x.textBaseline = 'middle'
  x.font = `500 ${Math.round(S * 0.62)}px 'JetBrains Mono', ui-monospace, monospace`
  AKEYS.forEach((k, row) => {
    const c = hex[k], glowA = k === 'ink' ? 0 : 0.85
    x.fillStyle = c
    x.shadowColor = `rgba(${rgbOf(c)},${glowA})`; x.shadowBlur = k === 'ink' ? 0 : S * 0.22
    chars.forEach((ch, i) => {
      const px = i * S, py = row * S
      const b = BLOCKS.indexOf(ch)
      if (b >= 0) { x.globalAlpha = (b + 1) / 4; x.fillRect(px + S * 0.2, py + S * 0.14, S * 0.6, S * 0.72); x.globalAlpha = 1 }
      else x.fillText(ch, px + S / 2, py + S / 2 + 1)
    })
  })
  x.shadowBlur = 0
  at = { cv, S, idx: new Map(chars.map((c, i) => [c, i])), gen: fontGen }
  if (ATLAS.size > 6) ATLAS.clear()
  ATLAS.set(key, at)
  return at
}

/** un glifo centrato in (px, py), lato sz (px css); alpha già impostata dal chiamante o qui */
export function drawGlyph(x: CanvasRenderingContext2D, at: Atlas, ch: string, row: number, px: number, py: number, sz: number) {
  const i = at.idx.get(ch)
  if (i === undefined) return false
  const d = sz * 1.5
  x.drawImage(at.cv, i * at.S, row * at.S, at.S, at.S, px - d / 2, py - d / 2, d, d)
  return true
}

/* ---------- maschere di testo: una parola nel font display, ridotta a una griglia di celle ---------- */
export type Mask = { cols: number; rows: number; cells: Int32Array; v: Float32Array; edge: Uint8Array }
const MASKS = new Map<string, Mask>()
/** testo -> celle piene di una griglia (rows righe); le celle sono 0.62 volte più strette che alte (terminale):
    squeeze ~1/0.62 allarga la maschera in colonne perché la scritta disegnata mantenga quasi le proporzioni del font */
export function textMask(text: string, rows: number, font = 'Anton, Impact, sans-serif', squeeze = 1.45): Mask {
  const key = text + '|' + rows + '|' + font + '|' + squeeze
  let m = MASKS.get(key)
  if (m) return m
  const SS = 3, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })!
  const fs = rows * SS * 1.22
  x.font = `400 ${fs}px ${font}`
  const tw = x.measureText(text).width
  const cols = Math.max(1, Math.ceil((tw * squeeze) / SS) + 2)
  c.width = cols * SS; c.height = rows * SS
  x.setTransform(squeeze, 0, 0, 1, SS, 0)
  x.font = `400 ${fs}px ${font}`; x.textBaseline = 'middle'; x.fillStyle = '#fff'
  x.fillText(text, 0, (rows * SS) / 2 + rows * SS * 0.05)
  const d = x.getImageData(0, 0, c.width, c.height).data
  const v = new Float32Array(cols * rows)
  for (let y = 0; y < rows; y++) for (let xx = 0; xx < cols; xx++) {
    let s = 0
    for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) s += d[((y * SS + j) * c.width + xx * SS + i) * 4 + 3]
    v[y * cols + xx] = s / (SS * SS * 255)
  }
  const list: number[] = []
  for (let i = 0; i < v.length; i++) if (v[i] > 0.3) list.push(i)
  const edge = new Uint8Array(cols * rows)
  for (const i of list) {
    const xx = i % cols, y = (i - xx) / cols
    const on = (a: number, b: number) => a >= 0 && b >= 0 && a < cols && b < rows && v[b * cols + a] > 0.3
    edge[i] = !on(xx - 1, y) || !on(xx + 1, y) || !on(xx, y - 1) || !on(xx, y + 1) ? 1 : 0
  }
  m = { cols, rows, cells: Int32Array.from(list), v, edge }
  if (MASKS.size > 80) MASKS.clear()
  MASKS.set(key, m)
  return m
}
