/* Arena · momenti: entrata ASCII del titolo (come fx/HeroTitleFX.tsx). Le lettere si compongono con i glifi del mazzo
   dentro la sagoma del font vero, cella per cella diventano piene, poi un lampo e il testo vero del DOM prende il posto del canvas.
   Ogni fotogramma è funzione pura dell'avanzamento del momento (a = 0..1). Se qualcosa non torna (titolo a capo, misure nulle)
   create() restituisce null e il titolo usa la sua animazione CSS di sempre. */
import { BLOCKS, atlasFor, hash, type Atlas } from '../bdascii'

export const T_IN = 0.03      // primi glifi
export const T_SOLID = 0.3    // tutte le celle piene: lampo, poi il testo vero (CSS: .mo.has-tfx .mo-title)
const T_END = 0.42            // canvas spento

const c01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const win = (a: number, s: number, e: number) => c01((a - s) / (e - s))
const eo = (t: number) => 1 - (1 - t) ** 3
const PI = Math.PI, TAU = PI * 2

type Cell = { x: number; y: number; dx: number; dy: number; dw: number; dh: number; nx: number; ny: number; h: number; row: number; g: boolean; ta: number; tl: number; ts: number }
export type TitleFX = { draw: (a: number) => void; dispose: () => void }
type Opts = { style: string; glyphs: string; main: string; alt: string; hot: string }

const tint = (at: Atlas, color: string) => {
  const c = document.createElement('canvas'); c.width = at.cv.width; c.height = at.cv.height
  const x = c.getContext('2d')!
  x.drawImage(at.cv, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height)
  return c
}

export function createTitleFX(h2: HTMLElement, root: HTMLElement, canvas: HTMLCanvasElement, o: Opts): TitleFX | null {
  const cs = getComputedStyle(h2)
  const fs = parseFloat(cs.fontSize) || 100
  const lh = parseFloat(cs.lineHeight) || fs
  const hr = h2.getBoundingClientRect(), rr = root.getBoundingClientRect()
  if (!hr.width || !hr.height || hr.height > lh * 1.5) return null          // a capo: niente maschera, solo CSS
  const word = cs.textTransform === 'uppercase' ? (h2.textContent ?? '').toUpperCase() : (h2.textContent ?? '')
  if (!word.trim()) return null
  const dpr = Math.min(1.5, window.devicePixelRatio || 1)
  const pad = Math.round(fs * 0.5)
  const CW = Math.ceil(hr.width + pad * 2), CH = Math.ceil(hr.height + pad * 2)
  Object.assign(canvas.style, { left: `${hr.left - rr.left - pad}px`, top: `${hr.top - rr.top - pad}px`, width: `${CW}px`, height: `${CH}px`, display: 'block' })
  canvas.width = Math.round(CW * dpr); canvas.height = Math.round(CH * dpr)
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const mk = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }

  // ---- testo pieno come bitmap: stesso font del DOM, larghezza adattata a quella vera, centrato come nel DOM ----
  const font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`
  const ls = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing
  const probe = mk(1, 1).getContext('2d')!
  probe.font = font
  try { (probe as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = ls } catch { /* opzionale */ }
  const m = probe.measureText(word)
  const tw = Math.min(hr.width, m.width || hr.width)
  const asc = m.actualBoundingBoxAscent || fs * 0.72, desc = m.actualBoundingBoxDescent || fs * 0.05
  const L = pad + (hr.width - tw) / 2
  const yb = pad + hr.height / 2 + (asc - desc) / 2
  const yt = yb - asc, th = asc + desc, cx = L + tw / 2, cy = yt + th / 2
  const paint = (c: CanvasRenderingContext2D, fill: string, k: number) => {
    c.font = font
    try { (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = ls } catch { /* opzionale */ }
    c.textBaseline = 'alphabetic'; c.textAlign = 'left'
    const sx = Math.min(1.1, Math.max(0.9, tw / (c.measureText(word).width || tw)))
    c.setTransform(k * sx, 0, 0, k, k * L, k * yb)
    c.fillStyle = fill; c.fillText(word, 0, 0)
    c.setTransform(1, 0, 0, 1, 0, 0)
  }
  const solid = mk(canvas.width, canvas.height), white = mk(canvas.width, canvas.height)
  paint(solid.getContext('2d')!, cs.color || '#fff', dpr)
  paint(white.getContext('2d')!, '#ffffff', dpr)

  // ---- maschera a celle ----
  const mcan = mk(CW, CH), mx = mcan.getContext('2d', { willReadFrequently: true })!
  paint(mx, '#fff', 1)
  const md = mx.getImageData(0, 0, CW, CH).data
  const chC = Math.max(7, Math.min(16, fs / 9))
  const dw = Math.max(4, Math.round(chC * 0.64 * dpr)), dh = Math.max(6, Math.round(chC * dpr))
  const ox = Math.floor((L - 4) * dpr), oy = Math.floor((yt - fs * 0.06) * dpr)
  const cols = Math.ceil((tw + 8) * dpr / dw), rows = Math.ceil((th + fs * 0.16) * dpr / dh)
  const cells: Cell[] = []
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const dx = ox + q * dw, dy = oy + r * dh
    let on = 0, n = 0
    for (let py = dy; py < dy + dh; py += 2 * dpr) for (let px = dx; px < dx + dw; px += 1.5 * dpr) {
      const X = Math.floor(px / dpr), Y = Math.floor(py / dpr)
      if (X >= 0 && Y >= 0 && X < CW && Y < CH && md[(Y * CW + X) * 4 + 3] > 60) on++
      n++
    }
    const cov = n ? on / n : 0
    if (cov < 0.04) continue
    const x = (dx + dw / 2) / dpr, y = (dy + dh / 2) / dpr
    cells.push({ x, y, dx, dy, dw, dh, nx: c01((x - L) / tw), ny: c01((y - yt) / th), h: hash(q * 7.31 + r * 13.7 + word.length), row: r, g: cov > 0.22, ta: 0, tl: 0, ts: 0 })
  }
  if (!cells.length) return null

  // ---- tempi per stile (frazioni del momento) ----
  const st = o.style, span = T_SOLID - T_IN
  for (const c of cells) {
    const { nx, ny, h } = c
    let ta: number, fl: number, hold: number          // in frazioni di span
    switch (st) {
      case 'stark': case 'ultron': case 'thor': ta = nx * 0.55 + h * 0.06; fl = 0.06; hold = 0.2 + h * 0.08; break
      case 'doom': case 'witch': ta = (1 - ny) * 0.4 + h * 0.18; fl = 0.18; hold = 0.16 + h * 0.08; break
      case 'hulk': ta = h * 0.42 + (1 - ny) * 0.1; fl = 0.24; hold = 0.06 + h * 0.08; break
      case 'hydra': case 'cap': ta = nx * 0.3 + h * 0.2; fl = 0.28; hold = 0.08 + h * 0.08; break
      case 'shield': case 'wakanda': { const an = Math.atan2((c.y - cy) * 1.6, c.x - cx); ta = (((an + PI / 2) % TAU + TAU) % TAU) / TAU * 0.6 + h * 0.04; fl = 0.06; hold = 0.16 + h * 0.06; break }
      case 'thanos': ta = h * 0.42 + nx * 0.12; fl = 0.3; hold = 0.06 + h * 0.08; break
      case 'quantum': ta = Math.hypot(c.x - cx, (c.y - cy) * 2) / (tw / 2) * 0.35 + h * 0.08; fl = 0.24; hold = 0.1 + h * 0.06; break
      default: ta = hash(c.row * 3.1 + 1) * 0.42 + h * 0.14; fl = 0.16; hold = 0.08 + h * 0.08   // thunderbolts, kitchen: righe glitch
    }
    c.ta = T_IN + ta * span; c.tl = Math.min(T_SOLID - 0.03, c.ta + fl * span); c.ts = Math.min(T_SOLID - 0.004 - h * 0.01, c.tl + hold * span)
    if (!c.g) c.ts = Math.min(T_SOLID - 0.004, Math.max(c.ts, c.tl + 0.02))
  }
  const gcells = cells.filter(c => c.g)
  const sparks = Array.from({ length: 34 }, (_, i) => gcells[Math.floor(hash(i * 5.3 + 2) * gcells.length)] ?? cells[0])

  // ---- glifi: atlante condiviso in bianco, tre tinte per questo momento ----
  const G = [...o.glyphs]
  const blocks = st === 'hulk' || st === 'thunderbolts'
  const s = Math.max(6, Math.round(dh * 1.15))
  const at = atlasFor(o.glyphs, s)
  const tints = { main: tint(at, o.main), alt: tint(at, o.alt), hot: tint(at, o.hot), white: at.cv }
  const glyph = (ch: string, k: keyof typeof tints, x: number, y: number, a: number, lv = 3) => {
    if (a <= 0.01) return
    const i = at.idx.get(ch); if (i === undefined) return
    ctx.globalAlpha = a > 1 ? 1 : a
    ctx.drawImage(tints[k], i * s, lv * s, s, s, Math.round(x * dpr - s / 2), Math.round(y * dpr - s / 2), s, s)
  }
  const pick = (h: number) => G[Math.floor(h * G.length) % G.length]

  const fly = (c: Cell, p: number, a: number): [number, number] => {
    const e = eo(p), q = 1 - e
    switch (st) {
      case 'hulk': { const d = (th * 1.2 + c.h * th * 0.8) * (1 - p * p); return [c.x, c.y - d] }
      case 'hydra': case 'cap': return [c.x - q * (fs * 1.2 + c.h * fs * 1.4), c.y + Math.sin(c.h * 9 + a * 60 + c.nx * 4) * fs * 0.2 * q]
      case 'thanos': return [c.x + q * (fs * 0.6 + c.h * fs * 1.4), c.y - q * (fs * 0.3 + hash(c.h * 9) * fs * 0.7)]
      case 'thunderbolts': case 'kitchen': return [c.x + (hash(c.row * 1.7 + Math.floor(a * 90)) - 0.5) * fs * 1.1 * q, c.y]
      case 'witch': return [c.x + Math.sin(c.ny * 7 + a * 50 + c.h * 3) * fs * 0.5 * q, c.y + Math.cos(c.nx * 9 + a * 40) * fs * 0.35 * q]
      case 'doom': return [c.x, c.y + q * fs * 0.25]
      case 'quantum': return [cx + (c.x - cx) * e, cy + (c.y - cy) * e]
      case 'shield': case 'wakanda': return [c.x + (c.x - cx) * q * 0.25, c.y + (c.y - cy) * q * 0.25]
      default: return [c.x, c.y]
    }
  }

  let lastA = -1
  const draw = (a: number) => {
    if (a === lastA) return
    lastA = a
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (a >= T_END || a < T_IN) return
    const fade = 1 - win(a, T_SOLID + 0.04, T_END)
    // celle piene: copia del testo vero, cella per cella
    if (a < T_SOLID) { for (const c of cells) if (a >= c.ts) ctx.drawImage(solid, c.dx, c.dy, c.dw, c.dh, c.dx, c.dy, c.dw, c.dh) }
    else {
      ctx.globalAlpha = fade; ctx.drawImage(solid, 0, 0)
      const fl = 1 - win(a, T_SOLID, T_SOLID + 0.06)
      if (fl > 0.01) { ctx.globalAlpha = fl * 0.9; ctx.drawImage(white, 0, 0) }
    }
    ctx.globalCompositeOperation = 'lighter'
    // glifi in volo, posati, lampo bianco quando la cella diventa piena
    const tk = Math.floor(a * 60)
    if (a < T_SOLID + 0.01) for (const c of gcells) {
      if (a < c.ta || a > c.ts + 0.02) continue
      if (a >= c.ts) { glyph('█', 'white', c.x, c.y, (1 - win(a, c.ts, c.ts + 0.02)) * 0.6); continue }
      const p = win(a, c.ta, c.tl), [x, y] = p < 1 ? fly(c, p, a) : [c.x, c.y]
      const fresh = p >= 1 && a - c.tl < 0.012
      const ch = blocks && c.h > 0.55 && p >= 1 ? BLOCKS[1 + Math.floor(c.h * 9) % 3] : pick(hash(c.h * 91 + Math.floor(tk + c.h * 5)))
      glyph(ch, fresh ? 'white' : c.h > 0.8 ? 'alt' : 'main', x, y, Math.min(1, win(a, c.ta, c.ta + 0.015) * 1.3) * (p < 1 ? 0.8 : 1))
    }
    // colpo: scintille di glifi che schizzano fuori dalla parola
    if (a >= T_SOLID - 0.01) {
      const k = win(a, T_SOLID - 0.01, T_END)
      for (let i = 0; i < sparks.length; i++) {
        const c = sparks[i], h = hash(i * 3.7 + 1), vx = (c.x - cx) / (tw / 2), vy = (c.y - cy) / (th / 2)
        const d = fs * (0.3 + h * 0.7) * eo(k), gv = st === 'hulk' ? fs * k * k : 0
        glyph(pick(hash(i + Math.floor(a * 40))), h > 0.7 ? 'hot' : 'main', c.x + vx * d + (h - 0.5) * fs * 0.3 * k, c.y + vy * d * 0.7 + gv, (1 - k) * 1.2)
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
  }
  return {
    draw,
    dispose: () => { canvas.width = canvas.height = 0; canvas.style.display = 'none'; solid.width = white.width = mcan.width = 0; tints.main.width = tints.alt.width = tints.hot.width = 0 },
  }
}
