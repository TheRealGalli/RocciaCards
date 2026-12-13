/* Arena · eco ASCII condivisa da DeckBackdrop e dai momenti dei mazzi (stessa idea dell'eco di fx/PlayFX.tsx).
   Il disegno vettoriale viene fatto in bassa risoluzione (una cella = un pixel, colori veri del mazzo), letto in CPU,
   e per ogni cella accesa si stampa un glifo bianco da un atlante pre-renderizzato; poi i glifi prendono il colore
   della loro cella con un solo drawImage in 'source-in' (tela dei colori ingrandita senza smussatura).
   Atlante condiviso per insieme di glifi + dimensione della cella (in pixel del dispositivo). */

export const RAMP = ' .:-=+*#%@'
export const BLOCKS = '░▒▓█'
const LEVELS = [0.34, 0.58, 0.82, 1]          // righe dell'atlante: quattro intensità
const MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace'

export type Atlas = { cv: HTMLCanvasElement; s: number; idx: Map<string, number>; tmp: boolean }
const ATLAS = new Map<string, Atlas>()
let fontsHooked = false
const hookFonts = () => {
  if (fontsHooked || typeof document === 'undefined' || !document.fonts) return
  fontsHooked = true
  // un atlante costruito prima che il font mono fosse pronto viene rifatto alla prima occasione
  document.fonts.addEventListener?.('loadingdone', () => { for (const [k, a] of ATLAS) if (a.tmp) ATLAS.delete(k) })
}

export function atlasFor(chars: string, s: number): Atlas {
  const key = chars + '|' + s
  let a = ATLAS.get(key)
  if (a) return a
  hookFonts()
  const all = [...new Set([...RAMP.slice(1), ...BLOCKS, ...chars, '·'])]
  const cv = document.createElement('canvas')
  cv.width = all.length * s; cv.height = LEVELS.length * s
  const x = cv.getContext('2d', { willReadFrequently: true })!     // in CPU: sorgente veloce per le tele in software
  x.textAlign = 'center'; x.textBaseline = 'middle'
  x.font = `600 ${Math.max(5, Math.round(s * 0.92))}px ${MONO}`
  LEVELS.forEach((al, r) => {
    x.globalAlpha = al; x.fillStyle = '#fff'
    all.forEach((ch, i) => {
      const b = BLOCKS.indexOf(ch)
      if (b >= 0) { x.globalAlpha = al * (b + 1) / 4; x.fillRect(i * s + s * 0.08, r * s + s * 0.04, s * 0.84, s * 0.92); x.globalAlpha = al }
      else x.fillText(ch, i * s + s / 2, r * s + s / 2 + s * 0.04)
    })
  })
  const loaded = typeof document === 'undefined' || !document.fonts || document.fonts.check(`600 ${s}px ${MONO}`)
  a = { cv, s, idx: new Map(all.map((c, i) => [c, i])), tmp: !loaded }
  if (ATLAS.size > 40) { const k0 = ATLAS.keys().next().value; if (k0 !== undefined) { const o = ATLAS.get(k0); if (o) o.cv.width = 0; ATLAS.delete(k0) } }
  ATLAS.set(key, a)
  return a
}

export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }

/* tele di lavoro di un'eco: bassa risoluzione (disegno), colori per cella, glifi bianchi (tenuti tra un fotogramma e l'altro:
   si ridisegnano solo le celle che cambiano glifo o intensità, il grosso del costo sono i drawImage dei glifi) */
export type Echo = {
  cols: number; rows: number
  lo: HTMLCanvasElement; lx: CanvasRenderingContext2D
  col: HTMLCanvasElement; cx: CanvasRenderingContext2D; img: ImageData | null
  gl: HTMLCanvasElement; gx: CanvasRenderingContext2D; keys: Int32Array; at: Atlas | null; cw: number
  minLw: number
  gradK: number
}
export function makeEcho(): Echo {
  const lo = document.createElement('canvas'), col = document.createElement('canvas'), gl = document.createElement('canvas')
  const lx = lo.getContext('2d', { willReadFrequently: true })!
  const e: Echo = {
    cols: 0, rows: 0, lo, lx, col, cx: col.getContext('2d')!, img: null,
    gl, gx: gl.getContext('2d', { willReadFrequently: true })!, keys: new Int32Array(0), at: null, cw: 0, minLw: 0, gradK: 1,
  }
  // le linee sottili (1-3 px) in una tela dove una cella è un pixel accenderebbero appena la cella:
  // ogni tratto viene ingrossato almeno a una cella, con la sua alpha. Così il disegno si legge in glifi.
  const st = lx.stroke.bind(lx) as (p?: Path2D) => void
  lx.stroke = ((p?: Path2D) => {
    const lw = lx.lineWidth
    if (lw < e.minLw) lx.lineWidth = e.minLw
    if (p) st(p); else st()
    lx.lineWidth = lw
  }) as typeof lx.stroke
  // i riempimenti a gradiente (bagliori, nebbie, bande) diventerebbero blocchi pieni di glifi: si attenuano di gradK
  const fr = lx.fillRect.bind(lx)
  lx.fillRect = ((x: number, y: number, w: number, h: number) => {
    if (e.gradK === 1 || typeof lx.fillStyle === 'string') { fr(x, y, w, h); return }
    const ga = lx.globalAlpha
    lx.globalAlpha = ga * e.gradK; fr(x, y, w, h); lx.globalAlpha = ga
  }) as typeof lx.fillRect
  return e
}
export function sizeEcho(e: Echo, cols: number, rows: number) {
  cols = Math.max(1, cols); rows = Math.max(1, rows)
  if (e.cols === cols && e.rows === rows) return
  e.cols = cols; e.rows = rows
  e.lo.width = e.col.width = cols; e.lo.height = e.col.height = rows
  e.img = e.cx.createImageData(cols, rows)
  e.at = null
}
/* prepara la tela bassa: pulita, 'lighter', scalata di 1/cell (si disegna in coordinate css); thick: spessore minimo dei tratti in celle */
export function beginLo(e: Echo, cell: number, thick = 0.8, gradK = 1) {
  const x = e.lx
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1
  x.clearRect(0, 0, e.cols, e.rows)
  x.globalCompositeOperation = 'lighter'
  x.setTransform(1 / cell, 0, 0, 1 / cell, 0, 0)
  e.minLw = cell * thick; e.gradK = gradK
  return x
}
export function freeEcho(e: Echo) {
  e.lo.width = e.lo.height = e.col.width = e.col.height = e.gl.width = e.gl.height = 0
  e.img = null; e.cols = e.rows = 0; e.at = null; e.keys = new Int32Array(0)
}

export type StampOpts = {
  gain: number                       // moltiplica l'intensità letta (i disegni del sito sono tenui)
  thr?: number                       // sotto questa intensità la cella resta vuota
  pick: (i: number, v: number) => string   // glifo per la cella i con intensità v (0..1)
  dots?: [number, number, number]    // trama di puntini tenui nelle celle spente (colore)
  dotRate?: number                   // frazione di celle con un puntino
  tick?: number                      // fa "respirare" la trama
  hot?: number                       // sopra questa intensità il colore schiarisce verso il bianco
  dither?: number                    // sotto questa intensità solo una parte delle celle si accende (trama, non muro)
  soft?: boolean                     // curva morbida (1 - e^-x): le grandi campiture restano tenui, le linee si accendono
}
/* legge la tela bassa e aggiorna glifi (e.gl) e colori (e.col). cw: lato della cella in pixel del dispositivo.
   Ritorna le celle accese. Poi compose() li porta su una tela. */
export function stamp(e: Echo, at: Atlas, cw: number, o: StampOpts) {
  const { cols, rows } = e
  if (!e.img || !cols) return 0
  const n = cols * rows
  if (e.at !== at || e.cw !== cw || e.keys.length !== n) {
    // atlante, cella o griglia nuovi: si riparte da zero
    e.at = at; e.cw = cw
    e.gl.width = cols * cw; e.gl.height = rows * cw
    e.keys = new Int32Array(n)
  }
  const d = e.lx.getImageData(0, 0, cols, rows).data, c = e.img.data, keys = e.keys, gx = e.gx
  const thr = o.thr ?? 0.07, hot = o.hot ?? 0.85, s = at.s, rate = o.dotRate ?? 0, tk = o.tick ?? 0
  let lit = 0
  for (let i = 0; i < n; i++) {
    const p = i * 4, al = d[p + 3]
    const v = al === 0 ? 0 : o.soft ? 1 - Math.exp(-(al / 255) * o.gain) : (al / 255) * o.gain
    let key = 0
    if (v >= thr && (!o.dither || v >= o.dither || hash(i * 0.737 + Math.floor((tk + hash(i * 3.3) * 5) / 5) * 1.9) < (v / o.dither) ** 1.5)) {
      const gi = at.idx.get(o.pick(i, v > 1 ? 1 : v))
      if (gi !== undefined) {
        key = gi * 4 + (v > 0.75 ? 3 : v > 0.45 ? 2 : v > 0.22 ? 1 : 0) + 1
        let r = d[p], g = d[p + 1], b = d[p + 2]
        const m = Math.max(r, g, b, 1), k = 255 / m
        r *= k; g *= k; b *= k
        if (v > hot) { const w = Math.min(1, (v - hot) / (1.6 - hot)); r += (255 - r) * w; g += (255 - g) * w; b += (255 - b) * w }
        c[p] = r; c[p + 1] = g; c[p + 2] = b; c[p + 3] = 255
        lit++
      }
    } else if (o.dots && rate && hash(i * 1.37 + Math.floor((tk + hash(i) * 9) / 9) * 3.1) < rate) {
      key = at.idx.get(hash(i * 2.9) > 0.6 ? ':' : '·')! * 4 + 1
      c[p] = o.dots[0]; c[p + 1] = o.dots[1]; c[p + 2] = o.dots[2]; c[p + 3] = 150
    }
    if (!key) c[p + 3] = 0
    if (key !== keys[i]) {
      const X = (i % cols) * cw, Y = ((i / cols) | 0) * cw
      if (keys[i]) gx.clearRect(X, Y, cw, cw)
      if (key) { const k = key - 1; gx.drawImage(at.cv, (k >> 2) * s, (k & 3) * s, s, s, X, Y, cw, cw) }
      keys[i] = key
    }
  }
  e.cx.putImageData(e.img, 0, 0)
  return lit
}
/* porta i glifi colorati su `out` (che deve essere vuota: la tinta passa in 'source-in'); ox, oy in pixel del dispositivo */
export function compose(e: Echo, out: CanvasRenderingContext2D, ox = 0, oy = 0) {
  if (!e.at || !e.cols) return
  out.setTransform(1, 0, 0, 1, 0, 0)
  out.globalAlpha = 1
  out.globalCompositeOperation = 'source-over'
  out.drawImage(e.gl, ox, oy)
  out.globalCompositeOperation = 'source-in'
  out.imageSmoothingEnabled = false
  out.drawImage(e.col, ox, oy, e.cols * e.cw, e.rows * e.cw)
  out.imageSmoothingEnabled = true
  out.globalCompositeOperation = 'source-over'
}

/* glifo per intensità: rampa per le celle tenui, glifi del mazzo per quelle piene (cambiano piano, sfasati) */
export function picker(deckGlyphs: string, blocks: boolean) {
  const G = [...deckGlyphs]
  return (tick: number) => (i: number, v: number) => {
    const h = hash(i * 1.31 + Math.floor((tick + hash(i) * 6) / 6) * 7.7)
    if (v < 0.3) return RAMP[1 + Math.floor(v * 10)]          // . : -
    if (v < 0.55) return h > 0.5 ? RAMP[4 + Math.floor(h * 3) % 3] : G[Math.floor(h * G.length) % G.length]
    if (blocks && v > 0.8 && h > 0.45) return BLOCKS[1 + Math.floor(h * 7) % 3]
    return h > 0.18 ? G[Math.floor(h * 97) % G.length] : RAMP[7 + Math.floor(h * 13) % 3]
  }
}

export const rgbOf = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] }
