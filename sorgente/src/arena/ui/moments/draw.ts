/* Arena · momenti: un pittore canvas per mazzo. Ogni fotogramma è funzione pura del tempo (a = 0..1 della durata):
   niente particelle accumulate, tutto da hash. Restituisce lo scuotimento (px) da applicare al livello.
   Effetti nuovi, non quelli di fx/attacks.ts: HUD del reattore, cerchio runico, onda gamma, fulmine, tentacoli, radar,
   gemme e schiocco, glitch, esagramma del caos, lancio dello scudo, artigli di vibranio, tunnel quantico, scansione rossa, senso radar. */

export type PalKey = 'bg' | 'red' | 'red2' | 'redDeep' | 'gold' | 'gold2' | 'arc' | 'arc2' | 'white'
export type Pal = (k: PalKey, a: number) => string
export type Ctx = {
  x: CanvasRenderingContext2D
  w: number; h: number
  a: number            // avanzamento 0..1
  t: number            // secondi dall'inizio
  dur: number          // durata in secondi
  c: Pal
  cx: number; cy: number; R: number
  bh: number           // altezza della fascia con l'arte (px)
  end: boolean         // momento di fine partita (più lungo, più pieno)
  glyphs: string
  lo?: boolean         // passata in bassa risoluzione per l'eco ASCII (DeckMoments): i bagliori pieni restano un velo
  cell?: number        // lato della cella dell'eco (px css), solo con lo
}
export type Painter = (g: Ctx) => number

const PI = Math.PI, TAU = PI * 2
const c01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const win = (a: number, s: number, e: number) => c01((a - s) / (e - s))
const eo = (t: number) => 1 - (1 - t) ** 3
const eio = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const hs = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
const fr = (v: number) => v - Math.floor(v)
const fadeOut = (a: number, s = 0.8) => 1 - win(a, s, 1)

export const hex = (h: string, a: number) => {
  const n = parseInt(h.slice(1), 16)
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${c01(a)})`
}

function glow(g: Ctx, x: number, y: number, r: number, k: PalKey | string, a: number) {
  if (g.lo) a *= 0.3              // nell'eco un bagliore pieno sarebbe un muro di glifi: resta una trama rada
  if (a <= 0.004 || r <= 1) return
  const col = (al: number) => (k.startsWith('#') ? hex(k, al) : g.c(k as PalKey, al))
  const gr = g.x.createRadialGradient(x, y, 0, x, y, r)
  gr.addColorStop(0, col(a)); gr.addColorStop(0.35, col(a * 0.45)); gr.addColorStop(1, col(0))
  g.x.fillStyle = gr
  g.x.fillRect(x - r, y - r, r * 2, r * 2)
}
function ring(g: Ctx, x: number, y: number, r: number, lw: number, k: PalKey, a: number) {
  if (a <= 0.004 || r <= 0) return
  g.x.lineWidth = lw; g.x.strokeStyle = g.c(k, a)
  g.x.beginPath(); g.x.arc(x, y, r, 0, TAU); g.x.stroke()
}
function poly(g: Ctx, pts: number[][], close = false) {
  g.x.beginPath(); g.x.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) g.x.lineTo(pts[i][0], pts[i][1])
  if (close) g.x.closePath()
}
/* polilinea spezzata tra due punti (fulmini, crepe) */
function jag(seed: number, x0: number, y0: number, x1: number, y1: number, n: number, amp: number): number[][] {
  const out: number[][] = [[x0, y0]]
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L
  for (let i = 1; i < n; i++) {
    const u = i / n, o = (hs(seed + i * 7.3) - 0.5) * 2 * amp * Math.sin(PI * u) ** 0.6
    out.push([x0 + dx * u + nx * o, y0 + dy * u + ny * o])
  }
  out.push([x1, y1]); return out
}
function bolt(g: Ctx, pts: number[][], k1: PalKey, k2: PalKey, a: number, w = 1) {
  const x = g.x
  x.lineJoin = 'round'; x.lineCap = 'round'
  poly(g, pts); x.lineWidth = 9 * w; x.strokeStyle = g.c(k1, a * 0.22); x.stroke()
  x.lineWidth = 3.4 * w; x.strokeStyle = g.c(k1, a * 0.8); x.stroke()
  x.lineWidth = 1.3 * w; x.strokeStyle = g.c(k2, a); x.stroke()
}
function text(g: Ctx, s: string, x: number, y: number, size: number, k: PalKey, a: number, align: CanvasTextAlign = 'center') {
  if (a <= 0.01) return
  g.x.font = `500 ${size}px "JetBrains Mono", ui-monospace, monospace`
  g.x.textAlign = align; g.x.textBaseline = 'middle'
  g.x.fillStyle = g.c(k, a); g.x.fillText(s, x, y)
}
function corners(g: Ctx, x0: number, y0: number, x1: number, y1: number, len: number, lw: number, k: PalKey, a: number) {
  const x = g.x
  x.lineWidth = lw; x.strokeStyle = g.c(k, a); x.lineCap = 'square'
  x.beginPath()
  x.moveTo(x0, y0 + len); x.lineTo(x0, y0); x.lineTo(x0 + len, y0)
  x.moveTo(x1 - len, y0); x.lineTo(x1, y0); x.lineTo(x1, y0 + len)
  x.moveTo(x1, y1 - len); x.lineTo(x1, y1); x.lineTo(x1 - len, y1)
  x.moveTo(x0 + len, y1); x.lineTo(x0, y1); x.lineTo(x0, y1 - len)
  x.stroke()
}
/* lampo a tutto schermo: nell'eco solo una trama rada (un muro di glifi coprirebbe tutto) */
function flash(g: Ctx, k: PalKey, a: number) {
  if (a <= 0.004) return
  g.x.fillStyle = g.c(k, g.lo ? a * 0.22 : a); g.x.fillRect(0, 0, g.w, g.h)
}
/* lato di un granello: nell'eco almeno quasi una cella, così polvere e scintille diventano glifi */
const grain = (g: Ctx, s: number) => (g.lo && g.cell ? Math.max(s, g.cell * 0.85) : s)
const glyph = (g: Ctx, i: number) => { const s = Array.from(g.glyphs); return s[Math.floor(hs(i) * s.length) % s.length] }

/* ---------------------------------------------------------------- STARK · aggancio HUD del reattore */
const stark: Painter = g => {
  const { x, w, h, cx, cy, R, a, t } = g, o = fadeOut(a)
  // scansione che scende
  const sy = lerp(-40, h + 40, eio(win(a, 0.02, 0.42)))
  if (a < 0.45) { const gr = x.createLinearGradient(0, sy - 70, 0, sy + 6); gr.addColorStop(0, g.c('arc', 0)); gr.addColorStop(1, g.c('arc', 0.35)); x.fillStyle = gr; x.fillRect(0, sy - 70, w, 76); x.fillStyle = g.c('arc2', 0.9); x.fillRect(0, sy, w, 1.5) }
  // anelli tratteggiati che girano
  const open = eo(win(a, 0.04, 0.36))
  for (let i = 0; i < 3; i++) {
    const r = R * (0.62 + i * 0.24) * (0.55 + 0.45 * open), rot = t * (i % 2 ? -1.1 : 0.7) * (1 + i * 0.35), n = 6 + i * 4
    x.lineWidth = i === 1 ? 3 : 1.6; x.strokeStyle = g.c(i === 1 ? 'gold' : 'arc', (0.75 - i * 0.15) * o * open)
    for (let k = 0; k < n; k++) { const s = rot + (k * TAU) / n; x.beginPath(); x.arc(cx, cy, r, s, s + (TAU / n) * 0.62); x.stroke() }
  }
  // tacche
  const rt = R * 1.36 * (0.6 + 0.4 * open)
  x.strokeStyle = g.c('arc2', 0.45 * o * open); x.lineWidth = 1.2; x.beginPath()
  for (let k = 0; k < 90; k++) { const an = (k / 90) * TAU - t * 0.2, l = k % 15 === 0 ? 14 : 5; x.moveTo(cx + Math.cos(an) * rt, cy + Math.sin(an) * rt); x.lineTo(cx + Math.cos(an) * (rt + l), cy + Math.sin(an) * (rt + l)) }
  x.stroke()
  // mirino che si chiude dagli angoli dello schermo
  const lock = eo(win(a, 0.05, 0.38)), bw = lerp(w * 0.48, R * 1.05, lock), bhh = lerp(h * 0.47, g.bh * 0.62, lock)
  const blink = a > 0.38 && a < 0.6 ? (Math.floor(t * 14) % 2 ? 1 : 0.35) : 1
  corners(g, cx - bw, cy - bhh, cx + bw, cy + bhh, 30, 3, 'gold', 0.95 * o * blink)
  if (a > 0.38) text(g, 'BERSAGLIO AGGANCIATO', cx + bw, cy - bhh - 14, 12, 'gold', o * blink, 'right')
  // letture esadecimali ai lati
  const rows = 12, tick = Math.floor(t * 14)
  for (let s = 0; s < 2; s++) for (let i = 0; i < rows; i++) {
    let str = ''
    for (let k = 0; k < 10; k++) str += '0123456789ABCDEF'[Math.floor(hs(tick * 13 + i * 31 + k * 3 + s * 97) * 16)]
    text(g, (s ? '' : 'MK-') + str, s ? w - 28 : 28, h * 0.22 + i * 18, 11, i % 4 ? 'arc' : 'arc2', 0.55 * o * win(a, 0.02 + i * 0.01, 0.12 + i * 0.01), s ? 'right' : 'left')
  }
  // colpo del repulsore
  const p = win(a, 0.38, 0.66)
  if (p > 0 && p < 1) { glow(g, cx, cy, R * (0.6 + 1.6 * p), 'arc2', (1 - p) * 0.9); ring(g, cx, cy, R * 0.3 + w * 0.6 * eo(p), 10 * (1 - p), 'arc', (1 - p) * 0.9) }
  glow(g, cx, cy, R * 0.32, 'arc2', 0.5 * open * o * (0.8 + 0.2 * Math.sin(t * 20)))
  return a > 0.38 && a < 0.5 ? 7 * (1 - win(a, 0.38, 0.5)) : 0
}

/* ---------------------------------------------------------------- DOOM · cerchio runico e fuoco verde */
const doom: Painter = g => {
  const { x, h, w, cx, cy, R, a, t } = g, o = fadeOut(a)
  glow(g, cx, cy, R * 2.4, 'redDeep', 0.7 * o)
  const p = eo(win(a, 0, 0.34)), Rc = R * 1.15
  x.lineWidth = 3.5; x.strokeStyle = g.c('arc', 0.9 * o)
  x.beginPath(); x.arc(cx, cy, Rc, -PI / 2, -PI / 2 + TAU * p); x.stroke()
  x.lineWidth = 1.2; x.strokeStyle = g.c('gold2', 0.5 * o)
  x.beginPath(); x.arc(cx, cy, Rc * 0.86, PI / 2, PI / 2 - TAU * p, true); x.stroke()
  // ottagramma {8/3} disegnato tratto per tratto
  const q = win(a, 0.12, 0.42) * 8, pts: number[][] = []
  for (let i = 0; i <= 8; i++) { const an = -PI / 2 + ((i * 3) % 8) * (TAU / 8) + t * 0.15; pts.push([cx + Math.cos(an) * Rc * 0.86, cy + Math.sin(an) * Rc * 0.86]) }
  x.lineWidth = 2; x.strokeStyle = g.c('arc2', 0.8 * o); x.beginPath(); x.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i <= Math.min(8, Math.ceil(q)); i++) { const f = Math.min(1, q - (i - 1)); x.lineTo(lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)) }
  x.stroke()
  // rune che girano sul cerchio
  const n = 18
  for (let i = 0; i < n; i++) {
    const an = (i / n) * TAU - t * 0.35, on = win(a, 0.05 + (i / n) * 0.3, 0.12 + (i / n) * 0.3)
    const fl = 0.65 + 0.35 * Math.sin(t * 9 + i * 2.1)
    text(g, glyph(g, i * 3.1), cx + Math.cos(an) * Rc * 1.1, cy + Math.sin(an) * Rc * 1.1, 24, i % 3 ? 'arc' : 'gold2', on * o * fl)
  }
  // fiamme verdi che salgono dal fondo
  const N = g.end ? 110 : 80
  for (let i = 0; i < N; i++) {
    const sp = 0.35 + hs(i * 1.7) * 0.5, life = fr(hs(i) + t * sp), px = hs(i * 3.3) * w + Math.sin(t * 3 + i) * 14
    const py = h + 20 - life * h * (0.45 + hs(i * 5.1) * 0.4), s = (1 - life) * (6 + hs(i * 9.2) * 16)
    glow(g, px, py, s * 2.2, i % 3 ? 'arc' : 'red2', (1 - life) * 0.55 * o * win(a, 0, 0.15))
  }
  // colpo
  const k = win(a, 0.42, 0.7)
  if (k > 0 && k < 1) { glow(g, cx, cy, R * 2 * eo(k) + 20, 'arc2', (1 - k) * 0.8); ring(g, cx, cy, Rc + w * 0.5 * eo(k), 14 * (1 - k), 'arc', 1 - k) }
  return a > 0.42 && a < 0.56 ? 11 * (1 - win(a, 0.42, 0.56)) : 0
}

/* ---------------------------------------------------------------- HULK · impatto gamma: crepe, onde, detriti */
const hulk: Painter = g => {
  const { x, w, h, cx, cy, R, a, dur } = g, o = fadeOut(a), H0 = 0.1
  const px = cx, py = cy + g.bh * 0.42
  if (a < H0) glow(g, px, py, R * (0.3 + 2 * a / H0), 'arc', (a / H0) * 0.6)
  const f = win(a, H0, 0.34)
  if (a >= H0) {
    glow(g, px, py, R * 3.2, 'arc2', (1 - f) * 0.85)
    // crepe
    const L = eo(win(a, H0, H0 + 0.1))
    x.lineJoin = 'miter'
    x.save()   // le crepe non passano sopra il titolo
    x.beginPath(); x.rect(0, 0, w, h); x.rect(cx - w * 0.36, cy - g.bh * 0.12, w * 0.72, g.bh * 0.5); x.clip('evenodd')
    for (let i = 0; i < 16; i++) {
      const an = (i / 16) * TAU + (hs(i) - 0.5) * 0.4, len = R * (1.3 + hs(i * 2.7) * 2.2) * L
      const pts = jag(i * 11, px, py, px + Math.cos(an) * len, py + Math.sin(an) * len * 0.62, 7, 18)
      poly(g, pts); x.lineWidth = 6; x.strokeStyle = g.c('redDeep', 0.9 * o); x.stroke()
      x.lineWidth = 2.2; x.strokeStyle = g.c('arc', 0.9 * o); x.stroke()
      x.lineWidth = 0.8; x.strokeStyle = g.c('arc2', o); x.stroke()
    }
    x.restore()
    // onde d'urto
    for (let k = 0; k < 3; k++) {
      const q = win(a, H0 + k * 0.07, 0.62 + k * 0.08)
      if (q > 0 && q < 1) { x.save(); x.translate(px, py); x.scale(1, 0.55); ring(g, 0, 0, R * 0.2 + w * 0.75 * eo(q), 22 * (1 - q), k ? 'arc' : 'arc2', (1 - q) * 0.85); x.restore() }
    }
    // detriti
    const tt = (a - H0) * dur
    for (let i = 0; i < (g.end ? 64 : 46); i++) {
      const an = -PI * (0.05 + hs(i * 1.3) * 0.9), v = 380 + hs(i * 4.1) * 760
      const dx = px + Math.cos(an) * v * tt * (hs(i) > 0.5 ? 1 : -1), dy = py + Math.sin(an) * v * tt + 1100 * tt * tt
      if (dy > h + 30) continue
      const s = 5 + hs(i * 6.6) * 16
      x.save(); x.translate(dx, dy); x.rotate(tt * (4 + hs(i) * 8)); x.fillStyle = g.c(i % 4 ? 'red' : 'gold', 0.9 * o); x.fillRect(-s / 2, -s / 2, s, s * 0.7); x.restore()
    }
  }
  return a >= H0 && a < 0.5 ? 24 * (1 - win(a, H0, 0.5)) ** 2 : 0
}

/* ---------------------------------------------------------------- THOR · il fulmine cade dal cielo */
const thor: Painter = g => {
  const { x, w, h, cx, cy, R, a, t } = g, o = fadeOut(a)
  // pioggia
  x.strokeStyle = g.c('arc', 0.2 * o); x.lineWidth = 1; x.beginPath()
  for (let i = 0; i < 90; i++) { const yy = fr(hs(i) + t * (1.6 + hs(i * 2) * 0.8)) * (h + 80) - 40, xx = hs(i * 3.1) * (w + 200) - 100 - yy * 0.18; x.moveTo(xx, yy); x.lineTo(xx - 8, yy + 30) }
  x.stroke()
  const s = Math.floor(t / 0.065)
  // il colpo principale, ridisegnato a scatti
  if (a > 0.05 && a < 0.46) {
    const fl = hs(s * 3.3) > 0.22 ? 1 : 0.35, x0 = cx + (hs(Math.floor(a * 3)) - 0.5) * w * 0.25
    const main = jag(s * 5, x0, -30, cx, cy, 16, 46)
    bolt(g, main, 'arc', 'white', fl * (1 - win(a, 0.32, 0.46)), 1.6)
    for (let b = 0; b < 4; b++) {
      const m = main[3 + Math.floor(hs(s + b * 9) * 10)], an = PI / 2 + (hs(s * 2 + b) - 0.5) * 2.2, L = R * (0.4 + hs(b * 7 + s) * 0.9)
      bolt(g, jag(s * 7 + b, m[0], m[1], m[0] + Math.cos(an) * L, m[1] + Math.sin(an) * L, 7, 16), 'arc', 'arc2', fl * 0.7 * (1 - win(a, 0.3, 0.46)), 0.8)
    }
  }
  const fl = win(a, 0.07, 0.24)
  if (a > 0.07) flash(g, 'white', (1 - fl) * 0.5)
  // impatto e archi che girano attorno
  const k = win(a, 0.08, 0.5)
  if (k > 0 && k < 1) { glow(g, cx, cy, R * 2.2 * eo(k), 'arc2', (1 - k) * 0.9); ring(g, cx, cy, R * 0.4 + w * 0.5 * eo(k), 12 * (1 - k), 'arc', 1 - k) }
  if (a > 0.2) {
    const rr = R * 1.25
    for (let b = 0; b < 8; b++) {
      const a0 = hs(s * 1.9 + b) * TAU, a1 = a0 + 0.4 + hs(b + s) * 0.8
      bolt(g, jag(s * 3 + b * 5, cx + Math.cos(a0) * rr, cy + Math.sin(a0) * rr * 0.7, cx + Math.cos(a1) * rr, cy + Math.sin(a1) * rr * 0.7, 6, 22), 'arc', 'arc2', 0.7 * o * win(a, 0.2, 0.3), 0.6)
    }
    for (let i = 0; i < 12; i++) { const an = (i / 12) * TAU + t * 0.4; text(g, 'ϟ', cx + Math.cos(an) * rr * 1.18, cy + Math.sin(an) * rr * 0.82, 22, i % 2 ? 'arc2' : 'gold2', 0.7 * o * win(a, 0.22 + i * 0.015, 0.3 + i * 0.015)) }
  }
  return a > 0.07 && a < 0.32 ? 15 * (1 - win(a, 0.07, 0.32)) : 0
}

/* ---------------------------------------------------------------- HYDRA · tentacoli dai bordi e strisce di pericolo */
const hydra: Painter = g => {
  const { x, w, h, cx, cy, R, a, t } = g, o = fadeOut(a)
  // emblema: teschio e sei zampe, grande e trasparente (sta sopra l'arte: solo un'ombra di marchio)
  const e = eo(win(a, 0.02, 0.3)), ea = 0.42 * o * e
  x.save(); x.translate(cx, cy); x.scale(1.2 + 0.4 * e, 1.2 + 0.4 * e)
  x.globalCompositeOperation = 'source-over'
  x.lineCap = 'round'
  for (let i = 0; i < 6; i++) {
    const sd = i < 3 ? -1 : 1, k = i % 3, a0 = sd * (0.35 + k * 0.42)
    x.beginPath(); x.moveTo(Math.sin(a0) * R * 0.45, Math.cos(a0) * R * 0.45)
    x.quadraticCurveTo(sd * R * (0.9 + k * 0.25), R * (0.35 + k * 0.25), sd * R * (1.05 + k * 0.22) + Math.sin(t * 3 + i) * 8, R * (0.95 - k * 0.38))
    x.lineWidth = 3; x.strokeStyle = g.c('red2', ea); x.stroke()
  }
  x.beginPath(); x.arc(0, -R * 0.05, R * 0.55, 0, TAU); x.lineWidth = 3; x.strokeStyle = g.c('gold', ea); x.stroke()
  x.lineWidth = 2; x.beginPath(); x.ellipse(-R * 0.2, -R * 0.1, R * 0.12, R * 0.15, 0.3, 0, TAU); x.moveTo(R * 0.32, -R * 0.1); x.ellipse(R * 0.2, -R * 0.1, R * 0.12, R * 0.15, -0.3, 0, TAU); x.stroke()
  x.restore()
  // tentacoli dagli angoli
  x.globalCompositeOperation = 'source-over'
  const bases = [[-40, h * 0.15], [-40, h * 0.85], [w + 40, h * 0.2], [w + 40, h * 0.8], [w * 0.2, h + 40], [w * 0.8, h + 40], [w * 0.3, -40], [w * 0.7, -40]]
  const reach = eo(win(a, 0, 0.42)) * (1 - 0.35 * win(a, 0.7, 1))
  for (let i = 0; i < bases.length; i++) {
    const [bx, by] = bases[i], tx = lerp(bx, cx + (hs(i) - 0.5) * R, reach * 0.62), ty = lerp(by, cy + (hs(i * 3) - 0.5) * R * 0.6, reach * 0.62)
    const dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L
    const left: number[][] = [], right: number[][] = [], N = 14
    for (let k = 0; k <= N; k++) {
      const u = k / N, wv = Math.sin(u * 5 - t * 6 + i * 1.7) * 34 * u + Math.sin(u * 2 + t * 2 + i) * 20 * u
      const mx = bx + dx * u + nx * wv, my = by + dy * u + ny * wv, wd = lerp(30, 2, u)
      left.push([mx + nx * wd, my + ny * wd]); right.push([mx - nx * wd, my - ny * wd])
    }
    poly(g, [...left, ...right.reverse()], true)
    x.fillStyle = g.c('redDeep', 0.92 * o); x.fill()
    x.lineWidth = 2; x.strokeStyle = g.c('red2', 0.75 * o); x.stroke()
    x.fillStyle = g.c('gold', 0.55 * o)
    for (let k = 2; k < N; k += 2) { const p = right[N - k]; x.beginPath(); x.arc(p[0], p[1], lerp(6, 1.5, k / N), 0, TAU); x.fill() }
  }
  // strisce di pericolo sopra e sotto la fascia
  const sl = eo(win(a, 0.05, 0.3))
  for (const [yy, dir] of [[cy - g.bh / 2 - 34, 1], [cy + g.bh / 2 + 12, -1]] as const) {
    x.save(); x.beginPath(); x.rect(0, yy, w * sl, 22); x.clip()
    x.fillStyle = g.c('red2', 0.9 * o)
    const off = (t * 90 * dir) % 36
    x.beginPath()
    for (let xx = -40 + off; xx < w + 40; xx += 36) { x.moveTo(xx, yy + 22); x.lineTo(xx + 18, yy + 22); x.lineTo(xx + 32, yy); x.lineTo(xx + 14, yy) }
    x.fill(); x.restore()
  }
  x.globalCompositeOperation = 'lighter'
  // il colpo: i tentacoli stringono, onda rossa e dorata dal marchio
  const k = win(a, 0.42, 0.74)
  if (k > 0 && k < 1) {
    glow(g, cx, cy, R * 2.6 * eo(k), 'red2', (1 - k) * 0.9)
    ring(g, cx, cy, R * 0.5 + w * 0.6 * eo(k), 14 * (1 - k), 'red2', 1 - k); ring(g, cx, cy, R * 0.3 + w * 0.42 * eo(k), 5 * (1 - k), 'gold', 1 - k)
    for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU + PI / 6; text(g, '§', cx + Math.cos(an) * R * (1.2 + 1.4 * eo(k)), cy + Math.sin(an) * R * (0.8 + 0.9 * eo(k)), 30, 'gold2', (1 - k) * 1.1) }
  }
  return a > 0.42 && a < 0.54 ? 10 * (1 - win(a, 0.42, 0.54)) : 0
}

/* ---------------------------------------------------------------- S.H.I.E.L.D. · radar tattico e accesso */
const shield: Painter = g => {
  const { x, w, h, cx, cy, R, a, t } = g, o = fadeOut(a)
  const rv = eo(win(a, 0, 0.35)) * Math.hypot(w, h) * 0.6
  // griglia rivelata dal centro
  x.save(); x.beginPath(); x.arc(cx, cy, rv, 0, TAU); x.clip()
  x.strokeStyle = g.c('arc', 0.1 * o); x.lineWidth = 1; x.beginPath()
  for (let xx = (cx % 48); xx < w; xx += 48) { x.moveTo(xx, 0); x.lineTo(xx, h) }
  for (let yy = (cy % 48); yy < h; yy += 48) { x.moveTo(0, yy); x.lineTo(w, yy) }
  x.stroke(); x.restore()
  ring(g, cx, cy, rv, 2, 'arc2', 0.5 * o * (1 - win(a, 0.3, 0.4)))
  // radar
  const Rr = R * 1.6, on = win(a, 0.04, 0.2) * o
  for (let i = 1; i <= 4; i++) ring(g, cx, cy, (Rr * i) / 4, i === 4 ? 3 : 1.5, 'arc', 0.7 * on)
  x.strokeStyle = g.c('arc', 0.3 * on); x.beginPath(); x.moveTo(0, cy); x.lineTo(w, cy); x.moveTo(cx, 0); x.lineTo(cx, h); x.stroke()
  const sw = t * TAU * 0.95
  for (let i = 0; i < 22; i++) { const a0 = sw - i * 0.045; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, Rr, a0 - 0.045, a0); x.closePath(); x.fillStyle = g.c('arc', 0.5 * (1 - i / 22) * on); x.fill() }
  x.strokeStyle = g.c('arc2', on); x.lineWidth = 3; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(sw) * Rr, cy + Math.sin(sw) * Rr); x.stroke()
  for (let i = 0; i < 10; i++) {
    const an = hs(i * 2.2) * TAU, rr = Rr * (0.25 + hs(i * 5.5) * 0.7), d = fr((sw - an) / TAU)
    glow(g, cx + Math.cos(an) * rr, cy + Math.sin(an) * rr, 22, i === 3 ? 'gold2' : 'arc2', (1 - d) ** 2 * on)
    if (d < 0.25) text(g, i === 3 ? '[!]' : '+', cx + Math.cos(an) * rr, cy + Math.sin(an) * rr - 20, 14, i === 3 ? 'gold2' : 'arc2', (1 - d / 0.25) * on)
  }
  // bersaglio che si chiude sul centro
  const lk = eo(win(a, 0.3, 0.55)), bs = lerp(R * 1.8, R * 0.55, lk)
  corners(g, cx - bs, cy - bs * 0.62, cx + bs, cy + bs * 0.62, 30, 4, 'gold2', o * win(a, 0.28, 0.34))
  // aggancio: impulso dorato e onda sul radar
  const p = win(a, 0.55, 0.85)
  if (p > 0 && p < 1) {
    glow(g, cx, cy, R * 2 * eo(p), 'gold2', (1 - p) * 0.8)
    ring(g, cx, cy, R * 0.4 + w * 0.55 * eo(p), 12 * (1 - p), 'arc2', 1 - p); ring(g, cx, cy, R * 0.2 + w * 0.35 * eo(p), 4 * (1 - p), 'gold2', 1 - p)
    text(g, 'BERSAGLIO ACQUISITO', cx, cy - bs * 0.62 - 22, 14, 'gold2', (1 - p) * 1.2)
  }
  // cornici dello schermo e testo battuto a macchina
  corners(g, 18, 18, w - 18, h - 18, 46, 2, 'arc2', 0.7 * o)
  const msg = 'S.H.I.E.L.D. · LIVELLO 10 · ACCESSO CONSENTITO', n = Math.floor(win(a, 0.08, 0.5) * msg.length)
  text(g, msg.slice(0, n) + (Math.floor(t * 6) % 2 ? '_' : ''), 34, 40, 13, 'arc2', o, 'left')
  text(g, `LAT ${(40.7 + hs(Math.floor(t * 10)) * 0.01).toFixed(4)}  LON ${(-74.0 - hs(Math.floor(t * 10) + 3) * 0.01).toFixed(4)}`, w - 34, h - 40, 11, 'arc', 0.6 * o, 'right')
  return a > 0.55 && a < 0.66 ? 7 * (1 - win(a, 0.55, 0.66)) : 0
}

/* ---------------------------------------------------------------- THANOS · sei gemme, schiocco, polvere */
const GEMS = ['#B44CFF', '#3D8BFF', '#FF3B3B', '#FF9A1F', '#3BEA6A', '#FFE23B']
const thanos: Painter = g => {
  const { x, w, h, cx, cy, R, a, t, dur } = g, o = fadeOut(a)
  for (let i = 0; i < 110; i++) { const tw = 0.5 + 0.5 * Math.sin(t * (2 + hs(i) * 4) + i), d = grain(g, 1.6); x.fillStyle = g.c('gold2', 0.5 * tw * o * hs(i * 7)); x.fillRect(hs(i * 3.3) * w, hs(i * 4.4) * h, d, d) }
  // arco dorato del guanto
  const ay = cy - g.bh / 2 - R * 0.15, Ra = Math.min(w * 0.38, R * 1.7)
  const sn = 0.5
  x.lineWidth = 5; x.strokeStyle = g.c('gold', 0.8 * o * win(a, 0, 0.1)); x.beginPath(); x.arc(cx, ay + Ra * 0.55, Ra, -PI * 0.84, -PI * 0.16); x.stroke()
  for (let i = 0; i < 6; i++) {
    const an = -PI * 0.8 + (i / 5) * PI * 0.6, gx = cx + Math.cos(an) * Ra, gy = ay + Ra * 0.55 + Math.sin(an) * Ra
    const on = win(a, 0.04 + i * 0.065, 0.1 + i * 0.065), pulse = a > sn - 0.02 && a < sn + 0.08 ? 1.8 : 1
    glow(g, gx, gy, 34 * pulse * on, GEMS[i], 0.95 * on * o)
    x.save(); x.translate(gx, gy); x.rotate(PI / 4); x.fillStyle = hex(GEMS[i], on * o); x.fillRect(-7, -7, 14, 14); x.fillStyle = `rgba(255,255,255,${0.8 * on * o})`; x.fillRect(-3, -3, 5, 5); x.restore()
  }
  // schiocco
  const k = win(a, sn, sn + 0.25)
  if (k > 0 && k < 1) { flash(g, 'gold2', (1 - k) * 0.45); ring(g, cx, cy, R * 0.3 + w * 0.7 * eo(k), 16 * (1 - k), 'gold', 1 - k); glow(g, cx, ay, R * 2 * (1 - k * 0.5), 'gold2', (1 - k) * 0.9) }
  // polvere che vola via (dalla fascia)
  if (a > sn) {
    const tt = (a - sn) * dur
    for (let i = 0; i < (g.end ? 440 : 360); i++) {
      const d0 = hs(i * 1.9) * 0.35 * dur, q = tt - d0
      if (q <= 0) continue
      const px = cx + (hs(i) - 0.5) * w * 0.8 + q * (60 + hs(i * 2.3) * 220), py = cy + (hs(i * 3.1) - 0.5) * g.bh - q * (30 + hs(i * 4.7) * 90) + Math.sin(q * 4 + i) * 8
      const al = c01(1 - q / 1.1) * o
      x.fillStyle = i % 3 === 0 ? g.c('red2', al) : i % 3 === 1 ? g.c('gold', al) : g.c('gold2', al * 0.7)
      const s = grain(g, 2 + hs(i * 8) * 3.5); x.fillRect(px, py, s, s)
    }
  }
  return a > sn && a < sn + 0.12 ? 9 * (1 - win(a, sn, sn + 0.12)) : 0
}

/* ---------------------------------------------------------------- THUNDERBOLTS · glitch e saetta */
const BOLT = [[0.1, -1], [0.62, -1], [0.22, -0.12], [0.58, -0.12], [-0.28, 1], [-0.02, 0.12], [-0.38, 0.12]]
const thunderbolts: Painter = g => {
  const { x, w, h, cx, cy, R, a, t } = g, o = fadeOut(a), f = Math.floor(t * 24)
  for (let i = 0; i < 12; i++) {
    const yy = hs(f * 7 + i) * h, hh = 2 + hs(f * 3 + i * 5) * 18, off = (hs(f + i * 11) - 0.5) * 80
    x.fillStyle = g.c(i % 2 ? 'arc' : 'red2', (i % 2 ? 0.22 : 0.16) * o); x.fillRect(off, yy, w, hh)
  }
  for (let i = 0; i < 70; i++) { x.fillStyle = g.c('gold2', 0.35 * o * hs(f + i * 1.3)); x.fillRect(hs(f * 1.7 + i) * w, hs(f * 2.9 + i) * h, 2 + hs(i + f) * 10, grain(g, 2)) }
  // saetta che si pianta
  const p = eo(win(a, 0.12, 0.26)), sc = lerp(2.6, 1, p) * R * 1.05, on = win(a, 0.12, 0.16)
  if (on > 0) {
    const jit = a < 0.5 ? (hs(f) - 0.5) * 8 : 0
    for (const [k, dx, al] of [['red2', 7, 0.55], ['arc2', -7, 0.55], ['arc', 0, 0.9]] as const) {
      poly(g, BOLT.map(([u, v]) => [cx + dx + jit + u * sc - 0.12 * sc * v, cy + v * sc]), true)
      x.fillStyle = g.c(k, al * on * o * (k === 'arc' ? lerp(1, 0.45, win(a, 0.3, 0.6)) : 1)); x.fill()
    }
    poly(g, BOLT.map(([u, v]) => [cx + jit + u * sc - 0.12 * sc * v, cy + v * sc]), true)
    x.lineWidth = 3; x.strokeStyle = g.c('gold2', 0.9 * on * o); x.stroke()
  }
  const k = win(a, 0.24, 0.5)
  if (k > 0 && k < 1) { glow(g, cx, cy, R * 2.2 * eo(k), 'arc', (1 - k) * 0.8); flash(g, 'white', (1 - k) * 0.25) }
  // riga di tracking che sale
  const ty = h - fr(t * 0.7) * (h + 60)
  x.fillStyle = g.c('gold2', 0.12 * o); x.fillRect(0, ty, w, 26)
  return (a > 0.24 && a < 0.4 ? 12 * (1 - win(a, 0.24, 0.4)) : 0) + (hs(f * 9) > 0.8 ? 3 : 0)
}

/* ---------------------------------------------------------------- WITCH · esagramma del caos e nebbia a spirale */
const witch: Painter = g => {
  const { x, cx, cy, R, a, t } = g, o = fadeOut(a)
  const N = g.end ? 200 : 150
  for (let i = 0; i < N; i++) {
    const life = fr(hs(i) + t * (0.3 + hs(i * 2) * 0.25)), r = R * 2.4 * (1 - life) + 10
    const an = hs(i * 3.7) * TAU + life * 5 + t * 0.6
    glow(g, cx + Math.cos(an) * r, cy + Math.sin(an) * r * 0.72, 5 + hs(i * 5) * 12, i % 3 ? 'red2' : 'arc', life * 0.55 * o * win(a, 0, 0.12))
  }
  const Rh = R * 1.05, p = win(a, 0.06, 0.4)
  ring(g, cx, cy, Rh * eo(win(a, 0, 0.25)), 2.5, 'red2', 0.9 * o)
  ring(g, cx, cy, Rh * 1.22 * eo(win(a, 0.04, 0.3)), 1.2, 'gold2', 0.5 * o)
  for (let tri = 0; tri < 2; tri++) {
    const q = c01(p * 2 - tri * 0.6) * 3, pts: number[][] = []
    for (let i = 0; i <= 3; i++) { const an = -PI / 2 + tri * PI + (i * TAU) / 3 - t * 0.25 * (tri ? -1 : 1); pts.push([cx + Math.cos(an) * Rh, cy + Math.sin(an) * Rh]) }
    x.lineWidth = 2.4; x.strokeStyle = g.c(tri ? 'arc' : 'red2', 0.9 * o); x.beginPath(); x.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i <= Math.min(3, Math.ceil(q)); i++) { const f = Math.min(1, q - (i - 1)); x.lineTo(lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)) }
    x.stroke()
  }
  for (let i = 0; i < 14; i++) { const an = (i / 14) * TAU + t * 0.5; text(g, glyph(g, i * 1.9), cx + Math.cos(an) * Rh * 1.32, cy + Math.sin(an) * Rh * 1.32, 22, i % 2 ? 'gold2' : 'red2', 0.8 * o * win(a, 0.1 + i * 0.012, 0.2 + i * 0.012)) }
  // tentacoli di caos
  x.lineCap = 'round'
  for (let i = 0; i < 6; i++) {
    const an = (i / 6) * TAU + t * 0.8, L = R * (1.6 + 0.4 * Math.sin(t * 3 + i)) * eo(win(a, 0.1, 0.45))
    x.beginPath(); x.moveTo(cx, cy)
    x.bezierCurveTo(cx + Math.cos(an + 1) * L * 0.4, cy + Math.sin(an + 1) * L * 0.4, cx + Math.cos(an - 0.8) * L * 0.8, cy + Math.sin(an - 0.8) * L * 0.8, cx + Math.cos(an) * L, cy + Math.sin(an) * L)
    x.lineWidth = 5; x.strokeStyle = g.c('red', 0.35 * o); x.stroke(); x.lineWidth = 1.6; x.strokeStyle = g.c('red2', 0.8 * o); x.stroke()
  }
  const k = win(a, 0.42, 0.7)
  if (k > 0 && k < 1) { glow(g, cx, cy, R * 2.6 * eo(k), 'red2', (1 - k) * 0.85); ring(g, cx, cy, Rh + R * 2 * eo(k), 10 * (1 - k), 'gold2', 1 - k) }
  return a > 0.42 && a < 0.52 ? 6 * (1 - win(a, 0.42, 0.52)) : 0
}

/* ---------------------------------------------------------------- CAP · lancio dello scudo, rimbalzo, CLANG */
function capShield(g: Ctx, px: number, py: number, r: number, sx: number, al: number) {
  const x = g.x
  x.save(); x.translate(px, py); x.scale(Math.max(0.12, sx), 1)
  x.globalCompositeOperation = 'source-over'
  const disc = (rr: number, col: string) => { x.beginPath(); x.arc(0, 0, rr, 0, TAU); x.fillStyle = col; x.fill() }
  disc(r, g.c('red', al)); disc(r * 0.8, g.c('gold2', al)); disc(r * 0.6, g.c('red', al)); disc(r * 0.4, hex('#2443B8', al))
  x.beginPath()
  for (let i = 0; i < 10; i++) { const an = -PI / 2 + (i * PI) / 5, rr = i % 2 ? r * 0.15 : r * 0.38; x.lineTo(Math.cos(an) * rr, Math.sin(an) * rr) }
  x.closePath(); x.fillStyle = g.c('gold2', al); x.fill()
  x.lineWidth = 2; x.strokeStyle = g.c('arc2', al * 0.7); x.beginPath(); x.arc(0, 0, r, PI * 1.1, PI * 1.6); x.stroke()
  x.restore()
}
const cap: Painter = g => {
  const { x, w, h, cx, cy, R, a, t } = g, o = fadeOut(a)
  // linee di velocità
  x.strokeStyle = g.c('gold2', 0.4 * o * (1 - win(a, 0.4, 0.7))); x.lineWidth = 2; x.beginPath()
  for (let i = 0; i < 44; i++) { const yy = hs(i) * h, xx = w - fr(hs(i * 2) + t * (1.5 + hs(i * 3))) * (w + 300), L = 80 + hs(i * 5) * 220; x.moveTo(xx, yy); x.lineTo(xx + L, yy) }
  x.stroke()
  const r = R * 0.68
  const P = (s: number): [number, number] => {
    if (s < 0.5) { const u = eio(s / 0.5); return [lerp(-r * 2, cx, u), lerp(cy + R * 0.9, cy, u) - Math.sin(u * PI) * R * 0.5] }
    const u = (s - 0.5) / 0.5; return [lerp(cx, w + r * 2, u * u), lerp(cy, -r * 2, u)]
  }
  const s = win(a, 0, 0.62), hit = 0.31
  if (s > 0 && s < 1) {
    for (let k = 8; k >= 1; k--) { const [gx, gy] = P(Math.max(0, s - k * 0.022)); ring(g, gx, gy, r * 0.95, 4, k % 2 ? 'red2' : 'gold2', (0.5 - k * 0.055) * o) }
    const [px, py] = P(s)
    glow(g, px, py, r * 1.8, 'arc2', 0.35)
    capShield(g, px, py, r, Math.cos(t * 16), 1)
  }
  // CLANG
  const k = win(a, hit, hit + 0.3)
  if (k > 0 && k < 1) {
    glow(g, cx, cy, R * 2.2 * eo(k), 'gold2', (1 - k) * 0.95); ring(g, cx, cy, R * 0.4 + w * 0.6 * eo(k), 12 * (1 - k), 'red2', 1 - k)
    x.strokeStyle = g.c('gold2', (1 - k) * 0.95); x.lineWidth = 2.5; x.beginPath()
    for (let i = 0; i < 26; i++) { const an = hs(i * 3.3) * TAU, r0 = R * 0.3 + eo(k) * R * (0.8 + hs(i) * 1.4); x.moveTo(cx + Math.cos(an) * r0, cy + Math.sin(an) * r0); x.lineTo(cx + Math.cos(an) * (r0 + 26 * (1 - k)), cy + Math.sin(an) * (r0 + 26 * (1 - k))) }
    x.stroke()
    // stella a cinque punte che si apre dal punto d'impatto
    x.save(); x.translate(cx, cy); x.rotate(k * 0.6); x.beginPath()
    for (let i = 0; i <= 10; i++) { const an = -PI / 2 + (i * PI) / 5, rr = (i % 2 ? 0.38 : 1) * R * (0.4 + 1.6 * eo(k)); i ? x.lineTo(Math.cos(an) * rr, Math.sin(an) * rr) : x.moveTo(Math.cos(an) * rr, Math.sin(an) * rr) }
    x.closePath(); x.lineWidth = 4 * (1 - k) + 1; x.strokeStyle = g.c('arc2', (1 - k) * 0.9); x.stroke(); x.restore()
  }
  // stella che brilla dopo il colpo
  const st = win(a, hit + 0.05, 0.9)
  if (st > 0) for (let i = 0; i < 5; i++) { const an = -PI / 2 + (i * TAU) / 5 + t * 0.3; glow(g, cx + Math.cos(an) * R * 1.3, cy + Math.sin(an) * R * 0.9, 18, 'gold2', 0.6 * o * Math.sin(PI * st)) }
  return a > hit && a < hit + 0.12 ? 16 * (1 - win(a, hit, hit + 0.12)) : 0
}

/* ---------------------------------------------------------------- WAKANDA · artigli di vibranio ed energia cinetica */
const wakanda: Painter = g => {
  const { x, w, h, cx, cy, R, a, t } = g, o = fadeOut(a)
  // onde cinetiche
  const amp = 8 + 26 * win(a, 0, 0.5)
  x.lineWidth = 1.4
  for (let l = 0; l < 8; l++) {
    x.strokeStyle = g.c(l % 2 ? 'red2' : 'arc', 0.35 * o); x.beginPath()
    for (let xx = 0; xx <= w; xx += 16) { const yy = cy + (l - 3.5) * g.bh * 0.32 + Math.sin(xx * 0.012 + t * 4 + l) * amp * Math.sin(PI * xx / w); if (xx) x.lineTo(xx, yy); else x.moveTo(xx, yy) }
    x.stroke()
  }
  // fregio di triangoli sopra e sotto
  const n = Math.ceil(w / 28)
  for (const [yy, up] of [[cy - g.bh / 2 - 22, 1], [cy + g.bh / 2 + 22, -1]] as const) {
    for (let i = 0; i < n; i++) {
      const xx = i * 28 + 14, d = Math.abs(xx - cx) / (w / 2), on = win(a, 0.05 + d * 0.3, 0.12 + d * 0.3)
      if (on <= 0) continue
      x.beginPath(); x.moveTo(xx - 10, yy + 8 * up); x.lineTo(xx + 10, yy + 8 * up); x.lineTo(xx, yy - 8 * up); x.closePath()
      x.fillStyle = g.c(i % 3 ? 'red2' : 'arc', on * o * (0.55 + 0.45 * Math.sin(t * 6 - i * 0.5))); x.fill()
    }
  }
  // tre artigli
  for (let i = 0; i < 3; i++) {
    const p = eo(win(a, 0.12 + i * 0.04, 0.24 + i * 0.04)), fade = 1 - win(a, 0.4, 0.75)
    if (p <= 0) continue
    const ox = (i - 1) * R * 0.38, x0 = cx + R * 1.3 + ox, y0 = cy - R * 1.3, x1 = cx - R * 1.3 + ox, y1 = cy + R * 1.3
    const ex = lerp(x0, x1, p), ey = lerp(y0, y1, p), dx = ex - x0, dy = ey - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, wd = 10
    poly(g, [[x0, y0], [x0 + dx / 2 + nx * wd, y0 + dy / 2 + ny * wd], [ex, ey], [x0 + dx / 2 - nx * wd, y0 + dy / 2 - ny * wd]], true)
    x.fillStyle = g.c('red2', 0.9 * fade); x.fill()
    poly(g, [[x0, y0], [x0 + dx / 2 + nx * 3, y0 + dy / 2 + ny * 3], [ex, ey], [x0 + dx / 2 - nx * 3, y0 + dy / 2 - ny * 3]], true)
    x.fillStyle = g.c('gold2', fade); x.fill()
  }
  // rilascio cinetico
  const k = win(a, 0.46, 0.78)
  if (k > 0 && k < 1) {
    glow(g, cx, cy, R * 2.4 * eo(k), 'red2', (1 - k) * 0.9); ring(g, cx, cy, R * 0.4 + w * 0.6 * eo(k), 14 * (1 - k), 'red2', 1 - k); ring(g, cx, cy, R * 0.2 + w * 0.45 * eo(k), 4 * (1 - k), 'arc', 1 - k)
    for (let i = 0; i < 70; i++) { const an = hs(i * 1.1) * TAU, rr = R * 0.3 + eo(k) * R * (1 + hs(i * 2.2) * 2.2); glow(g, cx + Math.cos(an) * rr, cy + Math.sin(an) * rr * 0.75, 6 + hs(i) * 6, i % 2 ? 'red2' : 'arc2', (1 - k) * 0.8) }
  }
  return a > 0.46 && a < 0.58 ? 10 * (1 - win(a, 0.46, 0.58)) : 0
}

/* ---------------------------------------------------------------- QUANTUM · tunnel che rimpicciolisce, poi GROW */
const quantum: Painter = g => {
  const { x, w, h, cx, cy, R, a, t } = g, o = fadeOut(a), sw = 0.46
  const outward = a > sw, M = Math.hypot(w, h) * 0.6
  const vel = outward ? -1.6 : 0.9
  for (let i = 0; i < 16; i++) {
    const s = fr(i / 16 + (outward ? (a - sw) * 3.2 : 0) - (outward ? 0 : t * vel * 0.5)), sc = s ** 1.6
    const rw = M * sc * 1.25, rh = M * sc * 0.75, rot = (i % 2 ? 1 : -1) * 0.12 * (1 - s) + t * 0.15
    x.save(); x.translate(cx, cy); x.rotate(rot)
    x.lineWidth = 1 + sc * 4; x.strokeStyle = g.c(i % 2 ? 'red2' : 'arc', (0.15 + 0.6 * s) * o * (outward ? 1 - win(a, sw, 0.85) : 1))
    x.beginPath(); x.roundRect(-rw, -rh, rw * 2, rh * 2, Math.min(rw, rh) * 0.35); x.stroke()
    x.restore()
  }
  // particelle risucchiate verso il centro, poi sparate fuori
  x.lineWidth = 1.6; x.lineCap = 'round'
  for (let i = 0; i < 120; i++) {
    const an = hs(i * 1.3) * TAU, sp = 0.6 + hs(i * 2.1) * 0.8
    const life = outward ? c01((a - sw) * 3 * sp + hs(i) * 0.15) : fr(hs(i) + t * sp * 0.8)
    const r = outward ? R * 0.2 + eo(life) * M : M * (1 - life), r2 = outward ? r - 40 * (1 - life) : r + 30
    x.strokeStyle = g.c(i % 3 ? 'arc2' : 'red2', (outward ? 1 - life : life) * 0.8 * o)
    x.beginPath(); x.moveTo(cx + Math.cos(an) * r, cy + Math.sin(an) * r * 0.65); x.lineTo(cx + Math.cos(an) * r2, cy + Math.sin(an) * r2 * 0.65); x.stroke()
  }
  if (!outward) glow(g, cx, cy, R * (0.2 + win(a, 0, sw) * 0.5), 'arc2', 0.8 * win(a, 0.05, sw))
  const k = win(a, sw, sw + 0.3)
  if (k > 0 && k < 1) { glow(g, cx, cy, R * 2.6 * eo(k), 'red2', (1 - k) * 0.9); ring(g, cx, cy, R * 0.3 + M * eo(k), 16 * (1 - k), 'arc2', 1 - k) }
  // scala che corre: misure in particelle Pym
  const sz = outward ? lerp(0.001, 18, eo(win(a, sw, sw + 0.2))) : lerp(1.8, 0.001, eo(win(a, 0, sw)))
  text(g, `SCALA ${sz < 0.01 ? sz.toExponential(1) : sz.toFixed(2)} m`, w - 34, 40, 12, 'red2', 0.8 * o, 'right')
  return a > sw && a < sw + 0.12 ? 10 * (1 - win(a, sw, sw + 0.12)) : 0
}

/* ---------------------------------------------------------------- ULTRON · scansione rossa, occhi, pioggia binaria */
const ultron: Painter = g => {
  const { x, w, h, cx, cy, R, a, t } = g, o = fadeOut(a)
  if (!g.lo) {   // velo rosso e righe di scansione: nell'eco sarebbero un muro uniforme
    x.fillStyle = g.c('redDeep', 0.22 * o); x.fillRect(0, 0, w, h)
    x.fillStyle = g.c('red', 0.07 * o)
    for (let yy = 0; yy < h; yy += 4) x.fillRect(0, yy, w, 1)
  }
  // pioggia binaria
  const cols = Math.min(26, Math.floor(w / 46))
  for (let c = 0; c < cols; c++) {
    const xx = (c + 0.5) * (w / cols), sp = 0.5 + hs(c) * 0.7, head = fr(hs(c * 3) + t * sp) * (h + 200) - 100
    for (let k = 0; k < 8; k++) { const yy = head - k * 18; if (yy < -10 || yy > h + 10) continue; text(g, hs(c * 31 + k + Math.floor(t * 10)) > 0.5 ? '1' : '0', xx, yy, 14, k ? 'red' : 'red2', (1 - k / 8) * 0.7 * o * win(a, 0, 0.1)) }
  }
  // barra che scansiona giù e su
  const sy = a < 0.4 ? lerp(-30, h + 30, eio(win(a, 0, 0.4))) : lerp(h + 30, cy, eio(win(a, 0.4, 0.62)))
  const gr = x.createLinearGradient(0, sy - 60, 0, sy + 60); gr.addColorStop(0, g.c('red', 0)); gr.addColorStop(0.5, g.c('red2', 0.5 * o)); gr.addColorStop(1, g.c('red', 0))
  x.fillStyle = gr; x.fillRect(0, sy - 60, w, 120); x.fillStyle = g.c('white', 0.7 * o); x.fillRect(0, sy - 1, w, 2)
  // occhi
  const on = win(a, 0.16, 0.2) * (hs(Math.floor(t * 20)) > 0.1 ? 1 : 0.3) * o, ey = cy - g.bh / 2 - R * 0.35
  for (const sd of [-1, 1]) {
    const ex = cx + sd * R * 0.6
    poly(g, [[ex - sd * R * 0.42, ey - 10], [ex + sd * R * 0.3, ey + 6], [ex + sd * R * 0.36, ey + 22], [ex - sd * R * 0.38, ey + 12]], true)
    x.fillStyle = g.c('red2', on); x.fill()
    glow(g, ex, ey + 8, R * 0.7, 'red2', 0.6 * on)
  }
  // anello esagonale di bersaglio
  const hx = eo(win(a, 0.3, 0.6))
  if (hx > 0) { x.save(); x.translate(cx, cy); x.rotate(t * 0.6); x.lineWidth = 2; x.strokeStyle = g.c('red2', 0.8 * o); x.beginPath(); for (let i = 0; i <= 6; i++) { const an = (i * TAU) / 6, rr = R * 1.25 * hx; i ? x.lineTo(Math.cos(an) * rr, Math.sin(an) * rr) : x.moveTo(rr, 0) } x.stroke(); x.restore() }
  text(g, 'ULTRON · PROTOCOLLO DI EPURAZIONE · ' + Math.floor(win(a, 0.05, 0.6) * 100) + '%', 34, 40, 12, 'red2', o, 'left')
  // epurazione: la barra arriva al centro e l'onda rossa spazza tutto
  const k = win(a, 0.6, 0.86)
  if (k > 0 && k < 1) {
    glow(g, cx, cy, R * 2.4 * eo(k), 'red2', (1 - k) * 0.9)
    for (let j = 0; j < 2; j++) { const q = win(k, j * 0.12, 1); x.save(); x.translate(cx, cy); x.scale(1.6, 1); ring(g, 0, 0, R * 0.3 + w * 0.4 * eo(q), 12 * (1 - q), j ? 'red' : 'red2', (1 - q) * 0.9); x.restore() }
    x.fillStyle = g.c('red2', (1 - k) * 0.85); x.fillRect(0, cy - 2 - 30 * (1 - k), w, 4 + 60 * (1 - k))
  }
  return (a > 0.6 && a < 0.72 ? 10 * (1 - win(a, 0.6, 0.72)) : 0) + (hs(Math.floor(t * 30)) > 0.88 ? 4 : 0)
}

/* ---------------------------------------------------------------- HELL'S KITCHEN · senso radar, battito, pioggia */
const kitchen: Painter = g => {
  const { x, w, h, cx, cy, R, a, t } = g, o = fadeOut(a)
  x.strokeStyle = g.c('gold', 0.16 * o); x.lineWidth = 1; x.beginPath()
  for (let i = 0; i < 140; i++) { const yy = fr(hs(i) + t * (1.3 + hs(i * 2) * 0.6)) * (h + 80) - 40, xx = hs(i * 3.1) * (w + 200) - 100 + yy * 0.25; x.moveTo(xx, yy); x.lineTo(xx + 7, yy + 26) }
  x.stroke()
  // battiti del cuore
  for (const b of [0.14, 0.26]) { const k = win(a, b, b + 0.16); if (k > 0 && k < 1) glow(g, cx, cy, R * (0.8 + 1.2 * eo(k)), 'red', (1 - k) * 0.8) }
  // onde del senso radar: dal centro e da tre punti attorno
  const srcs = [[cx, cy, 1], [w * 0.18, h * 0.3, 0.6], [w * 0.82, h * 0.34, 0.6], [w * 0.5, h * 0.88, 0.5]]
  for (let s = 0; s < srcs.length; s++) {
    const [sx, sy, m] = srcs[s]
    for (let k = 0; k < 5; k++) {
      const age = fr(t * 1.2 - k / 5 + s * 0.13), st = win(a, 0.05 + s * 0.06, 0.12 + s * 0.06)
      ring(g, sx, sy, R * 0.15 + age * R * 3.2 * m, 2 * (1 - age) + 0.5, k % 2 ? 'red2' : 'arc', (1 - age) * 0.7 * st * o)
    }
  }
  // sagome: tacche radiali che si accendono quando passa l'onda
  x.lineWidth = 2
  for (let i = 0; i < 48; i++) {
    const an = (i / 48) * TAU, rr = R * (1.3 + hs(i) * 0.9), age = fr(t * 1.2), hit = Math.abs(rr - (R * 0.15 + age * R * 3.2)) < 40 ? 1 : 0.15
    x.strokeStyle = g.c('red2', hit * 0.8 * o * win(a, 0.1, 0.2)); x.beginPath(); x.moveTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr * 0.7); x.lineTo(cx + Math.cos(an) * (rr + 14), cy + Math.sin(an) * (rr + 14) * 0.7); x.stroke()
  }
  // CRACK: il bastone colpisce, due tagli incrociati e l'onda rossa
  const k = win(a, 0.44, 0.74)
  if (k > 0 && k < 1) {
    const L = R * 2.2 * eo(win(k, 0, 0.25)), f = 1 - k
    x.lineCap = 'round'
    for (const [dx, dy] of [[1, -0.55], [1, 0.55]]) {
      x.beginPath(); x.moveTo(cx - dx * L, cy - dy * L); x.lineTo(cx + dx * L, cy + dy * L)
      x.lineWidth = 16 * f; x.strokeStyle = g.c('red', 0.5 * f); x.stroke()
      x.lineWidth = 4 * f + 1; x.strokeStyle = g.c('red2', f); x.stroke()
      x.lineWidth = 1.5; x.strokeStyle = g.c('white', f); x.stroke()
    }
    glow(g, cx, cy, R * 2.2 * eo(k), 'red2', f * 0.9)
    ring(g, cx, cy, R * 0.4 + w * 0.55 * eo(k), 12 * f, 'red2', f)
    for (let i = 0; i < 18; i++) { const an = hs(i * 4.4) * TAU, rr = R * 0.3 + eo(k) * R * (1 + hs(i) * 1.6); text(g, '/\\|'[i % 3], cx + Math.cos(an) * rr, cy + Math.sin(an) * rr * 0.7, 22, i % 2 ? 'gold' : 'red2', f) }
  }
  return a > 0.14 && a < 0.2 ? 4 : a > 0.26 && a < 0.32 ? 5 : a > 0.44 && a < 0.56 ? 11 * (1 - win(a, 0.44, 0.56)) : 0
}

export const PAINTERS: Record<string, Painter> = { stark, doom, hulk, thor, hydra, shield, thanos, thunderbolts, witch, cap, wakanda, quantum, ultron, kitchen }
