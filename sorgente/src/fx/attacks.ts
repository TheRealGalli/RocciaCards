/* Effetti per "Una partita, passo per passo": un set per mazzo.
   ambient(g)      -> movimento continuo guidato dallo scroll (g.prog, g.lp)
   burst(g, a, r)  -> "attacco" firmato del personaggio a ogni cambio di passo (a = 0..1 sulla durata, r = random deterministico)
   Tutto è disegnato in 2D su un solo canvas; le stesse funzioni vengono richiamate in bassa risoluzione (g.lo) per l'eco ASCII.
   Colori solo da g.c(chiave, alpha): in g.lo diventano il canale verde della maschera ASCII. */

export type PalKey = 'bg' | 'surface2' | 'red' | 'red2' | 'redDeep' | 'gold' | 'gold2' | 'arc' | 'arc2'
export type Pt = { x: number; y: number }
export type Box = { x: number; y: number; w: number; h: number }
export type Rnd = (i: number) => number
export type G = {
  x: CanvasRenderingContext2D
  w: number; h: number; t: number
  prog: number; lp: number; idx: number; n: number
  O: Pt; T: Pt; F: Box; R: number
  lo: boolean
  c: (k: PalKey, a: number) => string
}
export type FX = {
  dur: number
  chars: string                       // glifi del numerale ASCII
  ambient: (g: G) => void
  burst: (g: G, a: number, r: Rnd) => void
  shake?: (a: number) => number       // px, solo il layer fx
  warp?: (a: number) => number        // 0..1, distorsione a bande del layer fx
  dust?: boolean                      // le carte si sbriciolano in polvere al cambio di passo (PlayFX)
}

const TAU = Math.PI * 2
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
export const rnd = (seed: number): Rnd => i => hash(seed * 17.13 + i * 3.71)
const ph = (a: number, s: number, e: number) => clamp01((a - s) / (e - s))
const eo = (t: number) => 1 - (1 - t) ** 3
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/* ---------- primitive ---------- */
function poly(x: CanvasRenderingContext2D, p: number[]) {
  x.beginPath(); x.moveTo(p[0], p[1])
  for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1])
}
/** Linea luminosa: alone largo + corpo + anima chiara. */
function glow(g: G, p: number[], k: PalKey, a: number, w: number, core: PalKey = 'arc2') {
  if (a <= 0.003 || p.length < 4) return
  const x = g.x
  x.lineCap = 'round'; x.lineJoin = 'round'
  poly(x, p)
  x.strokeStyle = g.c(k, a * 0.16); x.lineWidth = w * 4; x.stroke()
  x.strokeStyle = g.c(k, a * 0.5); x.lineWidth = w * 1.6; x.stroke()
  x.strokeStyle = g.c(core, a); x.lineWidth = Math.max(0.8, w * 0.45); x.stroke()
}
function ring(g: G, cx: number, cy: number, r: number, k: PalKey, a: number, w: number, a0 = 0, a1 = TAU) {
  if (a <= 0.003 || r <= 0) return
  const x = g.x
  x.beginPath(); x.arc(cx, cy, r, a0, a1)
  x.strokeStyle = g.c(k, a); x.lineWidth = w; x.stroke()
}
/* Bagliori: uno sprite radiale per colore, pre-renderizzato una volta e poi solo copiato (niente gradienti grandi a ogni frame). */
const SPRITES = new Map<string, HTMLCanvasElement>()
function sprite(color: string, clear: string) {
  let c = SPRITES.get(color)
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = 64
    const x = c.getContext('2d')!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, color); gr.addColorStop(0.45, color.replace(/,[\d.]+\)$/, ',0.45)')); gr.addColorStop(1, clear)
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
    if (SPRITES.size > 64) SPRITES.clear()
    SPRITES.set(color, c)
  }
  return c
}
function disc(g: G, cx: number, cy: number, r: number, k: PalKey, a: number) {
  if (a <= 0.003 || r <= 0) return
  const x = g.x
  if (g.lo) {
    // la tela ASCII è in CPU (120×72): lì un gradiente costa poco, mentre copiare uno sprite GPU forzerebbe una rilettura
    const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r)
    gr.addColorStop(0, g.c(k, a)); gr.addColorStop(1, g.c(k, 0))
    x.fillStyle = gr; x.fillRect(cx - r, cy - r, r * 2, r * 2)
    return
  }
  const ga = x.globalAlpha
  x.globalAlpha = ga * Math.min(1, a * 1.3)
  x.drawImage(sprite(g.c(k, 1 / 1.3), g.c(k, 0)), cx - r, cy - r, r * 2, r * 2)
  x.globalAlpha = ga
}
/* Geometrie già "ferme" (fulmini dopo l'impatto, crepe cresciute): disegnate una volta in uno sprite e poi solo copiate
   con l'alpha della dissolvenza. Evita di ri-tassellare a ogni frame decine di tratti larghi con giunti arrotondati. */
const BAKED = new Map<number, { c: HTMLCanvasElement; x: number; y: number; w: number; h: number }>()
function baked(g: G, key: number, bx: number, by: number, bw: number, bh: number, a: number, paint: (g2: G) => void, S = 1.5) {
  if (a <= 0.003) return
  let e = BAKED.get(key)
  if (!e) {
    const c = document.createElement('canvas')
    c.width = Math.ceil(bw * S); c.height = Math.ceil(bh * S)
    const cx = c.getContext('2d')!
    cx.scale(S, S); cx.translate(-bx, -by); cx.globalCompositeOperation = 'lighter'
    paint({ ...g, x: cx })
    e = { c, x: bx, y: by, w: bw, h: bh }
    BAKED.set(key, e)
    if (BAKED.size > 4) { const k0 = BAKED.keys().next().value; if (k0 !== undefined) { const old = BAKED.get(k0); if (old) old.c.width = 0; BAKED.delete(k0) } }
  }
  const x = g.x, ga = x.globalAlpha
  x.globalAlpha = ga * Math.min(1, a)
  x.drawImage(e.c, e.x, e.y, e.w, e.h)
  x.globalAlpha = ga
}

/** Percorso spezzato (fulmine) deterministico. */
function bolt(r: Rnd, k: number, x0: number, y0: number, x1: number, y1: number, n: number, amp: number) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L
  const p = [x0, y0]
  for (let i = 1; i < n; i++) {
    const s = i / n, off = (r(k + i) - 0.5) * 2 * amp * Math.sin(Math.PI * s)
    p.push(x0 + dx * s + nx * off, y0 + dy * s + ny * off)
  }
  p.push(x1, y1)
  return p
}
/** Primo tratto (0..1) di una spezzata. */
function part(p: number[], f: number) {
  const n = p.length / 2
  if (f >= 1) return p
  const m = Math.max(0, f) * (n - 1), i = Math.floor(m), fr = m - i
  const out = p.slice(0, (i + 1) * 2)
  if (i < n - 1) out.push(lerp(p[i * 2], p[i * 2 + 2], fr), lerp(p[i * 2 + 1], p[i * 2 + 3], fr))
  return out
}
function star(cx: number, cy: number, r: number, pts: number, step: number, rot: number) {
  const p: number[] = []
  for (let i = 0; i <= pts; i++) { const an = rot + ((i * step) % pts) / pts * TAU; p.push(cx + Math.cos(an) * r, cy + Math.sin(an) * r) }
  return p
}
function band(g: G, y: number, hh: number, k: PalKey, a: number) {
  const x = g.x, gr = x.createLinearGradient(0, y - hh, 0, y + hh)
  gr.addColorStop(0, g.c(k, 0)); gr.addColorStop(0.5, g.c(k, a)); gr.addColorStop(1, g.c(k, 0))
  x.fillStyle = gr; x.fillRect(0, y - hh, g.w, hh * 2)
}
function brackets(g: G, cx: number, cy: number, s: number, k: PalKey, a: number, w = 2, rot = 0) {
  const x = g.x, l = s * 0.32
  x.save(); x.translate(cx, cy); x.rotate(rot)
  x.beginPath()
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    x.moveTo(sx * s, sy * (s - l)); x.lineTo(sx * s, sy * s); x.lineTo(sx * (s - l), sy * s)
  }
  x.strokeStyle = g.c(k, a); x.lineWidth = w; x.stroke(); x.restore()
}
/* Assegnare ctx.font obbliga il browser a ricalcolare lo stile della pagina se è sporco: lo si fa solo quando il font è davvero un altro. */
const LABEL_FONT = '500 11px "JetBrains Mono", ui-monospace, monospace'
const labelFont = new WeakMap<CanvasRenderingContext2D, string>()   // font come lo riscrive il contesto dopo l'assegnazione
function label(g: G, s: string, x0: number, y0: number, k: PalKey, a: number) {
  if (g.lo || a <= 0.01) return
  const x = g.x
  if (x.font !== labelFont.get(x)) { x.font = LABEL_FONT; labelFont.set(x, x.font) }
  x.textAlign = 'left'; x.textBaseline = 'middle'
  x.fillStyle = g.c(k, a); x.fillText(s, x0, y0)
}

/* ---------- IRON MAN: reattore arc, HUD, repulsore ---------- */
const stark: FX = {
  dur: 1.5, chars: '01<>[]=+/',
  ambient(g) {
    const { x, T, R, t, prog } = g
    const rot = t * 0.12 + prog * TAU * 1.25
    for (let k = 0; k < 3; k++) {
      const rr = R * (0.6 + 0.22 * k), segs = [10, 24, 6][k], dir = k % 2 ? -1 : 1
      for (let i = 0; i < segs; i++) {
        const a0 = rot * dir * (1 + k * 0.35) + (i / segs) * TAU
        ring(g, T.x, T.y, rr, k === 1 ? 'arc' : 'red2', k === 1 ? 0.13 : 0.1, k === 1 ? 1 : 3, a0, a0 + (TAU / segs) * 0.6)
      }
    }
    x.beginPath()
    const r0 = R * 1.12
    for (let i = 0; i < 72; i++) {
      const an = (i / 72) * TAU - rot * 0.4, l = i % 6 === 0 ? 16 : 6
      x.moveTo(T.x + Math.cos(an) * r0, T.y + Math.sin(an) * r0); x.lineTo(T.x + Math.cos(an) * (r0 + l), T.y + Math.sin(an) * (r0 + l))
    }
    x.strokeStyle = g.c('arc', 0.16); x.lineWidth = 1; x.stroke()
    ring(g, T.x, T.y, R * 1.24, 'gold', 0.45, 2, -Math.PI / 2, -Math.PI / 2 + TAU * prog)
    disc(g, T.x, T.y, R * 0.75, 'arc', 0.07 + 0.025 * Math.sin(t * 2.2))
    band(g, ((t * 0.06 + prog * 0.6) % 1) * g.h, 40, 'arc', 0.05)
    label(g, `PWR ${(62 + prog * 38).toFixed(1)}%`, T.x + r0 + 24, T.y - 8, 'arc', 0.45)
    label(g, `SYS ${String(g.idx + 1).padStart(2, '0')}/${String(g.n).padStart(2, '0')}`, T.x + r0 + 24, T.y + 10, 'gold', 0.45)
  },
  burst(g, a, r) {
    const { O, T } = g
    const ch = ph(a, 0, 0.34), fire = ph(a, 0.3, 0.55), fade = 1 - ph(a, 0.6, 1)
    if (a < 0.42) {
      disc(g, O.x, O.y, 14 + 60 * ch, 'arc', 0.9 * ch)
      const x = g.x
      for (let i = 0; i < 22; i++) {
        const an = r(i) * TAU, d = (1 - eo(ch)) * (60 + r(i + 40) * 110) + 8
        x.fillStyle = g.c('arc2', 0.9 * ch); x.fillRect(O.x + Math.cos(an) * d - 1.5, O.y + Math.sin(an) * d - 1.5, 3, 3)
      }
    }
    if (a > 0.3) {
      const hx = lerp(O.x, T.x, eo(fire)), hy = lerp(O.y, T.y, eo(fire))
      glow(g, [O.x, O.y, hx, hy], 'arc', fade, 4 + 10 * fade, 'arc2')
      disc(g, hx, hy, 50 + 30 * fade, 'arc2', 0.7 * fade)
    }
    const im = ph(a, 0.5, 1)
    if (im > 0) {
      for (let k = 0; k < 3; k++) ring(g, T.x, T.y, eo(ph(im, k * 0.12, 1)) * (120 + k * 110), k ? 'arc' : 'gold', (1 - im) * 0.8, 3 - k)
      // iride del reattore: dieci segmenti che si stringono sul bersaglio ruotando (il mirino quadrato è di S.H.I.E.L.D.)
      const x = g.x, ir = 46 + 150 * (1 - eo(ph(im, 0, 0.5))), irot = im * 2.4
      x.beginPath()
      for (let i = 0; i < 10; i++) { const a0 = irot + (i / 10) * TAU; x.moveTo(T.x + Math.cos(a0) * ir, T.y + Math.sin(a0) * ir); x.arc(T.x, T.y, ir, a0, a0 + (TAU / 10) * 0.62) }
      x.lineCap = 'butt'; x.strokeStyle = g.c('gold', 0.9 * (1 - ph(im, 0.6, 1))); x.lineWidth = 5; x.stroke()
      x.beginPath()
      for (let i = 0; i < 3; i++) { const a0 = -irot * 1.5 + (i / 3) * TAU; x.moveTo(T.x + Math.cos(a0) * ir * 0.6, T.y + Math.sin(a0) * ir * 0.6); x.arc(T.x, T.y, ir * 0.6, a0, a0 + (TAU / 3) * 0.7) }
      x.strokeStyle = g.c('arc2', 0.8 * (1 - ph(im, 0.6, 1))); x.lineWidth = 2; x.stroke()
      x.beginPath()
      for (let i = 0; i < 26; i++) {
        const an = r(i + 90) * TAU, d0 = 30 + eo(im) * 80, d1 = d0 + 20 + r(i + 120) * 60 * (1 - im)
        x.moveTo(T.x + Math.cos(an) * d0, T.y + Math.sin(an) * d0); x.lineTo(T.x + Math.cos(an) * d1, T.y + Math.sin(an) * d1)
      }
      x.strokeStyle = g.c('arc2', 0.8 * (1 - im)); x.lineWidth = 1.5; x.stroke()
      label(g, 'REPULSORE // SCARICA 100%', T.x + 70, T.y - 130 * (1 - im * 0.2), 'gold', 0.8 * (1 - im))
    }
  },
}

/* ---------- DOCTOR DOOM: sigillo arcano, scansione Doombot, fulmine verde ---------- */
const doom: FX = {
  dur: 1.5, chars: '#=+|/\\:',
  ambient(g) {
    const { x, T, R, t, prog } = g
    const rot = t * 0.05 + prog * TAU * 0.5
    ring(g, T.x, T.y, R * 1.05, 'red', 0.16, 1.5)
    ring(g, T.x, T.y, R * 0.9, 'red', 0.1, 1)
    poly(x, star(T.x, T.y, R * 0.9, 6, 2, rot)); x.strokeStyle = g.c('red2', 0.09); x.lineWidth = 1.2; x.stroke()
    poly(x, star(T.x, T.y, R * 0.9, 6, 2, rot + Math.PI / 6)); x.stroke()
    poly(x, star(T.x, T.y, R * 0.52, 7, 3, -rot * 1.4)); x.strokeStyle = g.c('arc', 0.08); x.stroke()
    for (let i = 0; i < 36; i++) {
      const an = (i / 36) * TAU - rot, rr = R * 0.975
      x.save(); x.translate(T.x + Math.cos(an) * rr, T.y + Math.sin(an) * rr); x.rotate(an)
      x.fillStyle = g.c('red2', 0.14); x.fillRect(-2, -(i % 3 + 2) * 2, 4, (i % 3 + 2) * 4); x.restore()
    }
    const sy = ((t * 0.18) % 1.2) * g.h
    band(g, sy, 50, 'arc', 0.06)
    x.fillStyle = g.c('arc', 0.22); x.fillRect(0, sy, g.w, 1)
    disc(g, T.x, T.y, R * 0.6, 'red', 0.06 + 0.02 * Math.sin(t * 1.3))
  },
  burst(g, a, r) {
    const { x, O, T, R } = g
    const draw = ph(a, 0, 0.4), fade = 1 - ph(a, 0.55, 1)
    const sp = star(T.x, T.y, R * 0.72, 5, 2, -Math.PI / 2 + a * 0.6)
    glow(g, part(sp, draw), 'red2', fade, 2.5)
    ring(g, T.x, T.y, R * 0.72 * (0.6 + 0.4 * eo(draw)), 'arc', fade * 0.7, 2)
    const crack = Math.floor(a * 14)
    if (a > 0.12 && a < 0.85) {
      for (let i = 0; i < 4; i++) {
        if ((crack + i) % 3 === 0) continue
        const tx = T.x + (r(i) - 0.5) * 220, ty = T.y + (r(i + 7) - 0.5) * 220
        const p = bolt(r, crack * 31 + i * 11, O.x, O.y, tx, ty, 16, 60)
        glow(g, p, 'red2', 0.9 * fade, 2.2)
        const m = 2 * (6 + (crack % 5))
        glow(g, bolt(r, crack * 7 + i * 5, p[m], p[m + 1], p[m] + (r(i + 3) - 0.3) * 160, p[m + 1] + (r(i + 5) - 0.5) * 160, 7, 20), 'red2', 0.6 * fade, 1.2)
      }
    }
    for (let i = 0; i < 5; i++) {
      const y = r(i + 50) * g.h, on = ph(a, i * 0.06, i * 0.06 + 0.3)
      if (on > 0 && on < 1 && !g.lo) { x.fillStyle = g.c('arc', 0.25 * (1 - on)); x.fillRect(0, y, g.w, 2 + r(i + 60) * 6) }
    }
    disc(g, T.x, T.y, 90 + 160 * eo(draw), 'red2', 0.35 * fade)
    label(g, 'DOOMBOT//SCAN :: CONDANNATO', T.x - R * 0.7, T.y + R * 0.95, 'arc', 0.7 * fade)
  },
}

/* ---------- HULK: onda d'urto, crepe, detriti, scossa ---------- */
const hulk: FX = {
  dur: 1.4, chars: '#%@X&',
  shake: a => (a < 0.45 ? 16 * (1 - a / 0.45) ** 2 : 0),
  ambient(g) {
    const { x, w, h, t, prog, T, R } = g
    const gr = x.createLinearGradient(0, h, 0, h * 0.45)
    gr.addColorStop(0, g.c('red', 0.14 + 0.04 * Math.sin(t * 1.7))); gr.addColorStop(1, g.c('red', 0))
    x.fillStyle = gr; x.fillRect(0, h * 0.45, w, h * 0.55)
    const beat = (t % 1.6) / 1.6
    ring(g, T.x, T.y, R * (0.7 + beat * 0.5), 'arc', 0.12 * (1 - beat), 3)
    ring(g, T.x, T.y, R * (0.7 + ph(beat, 0.12, 1) * 0.5), 'arc', 0.08 * (1 - beat), 1.5)
    for (let k = 0; k < 2; k++) {
      x.beginPath()
      for (let i = k; i < 36; i += 2) {
        const sx = hash(i) * w + Math.sin(t * 0.5 + i) * 10, sp = 0.2 + hash(i + 9) * 0.6, s = 2 + hash(i + 3) * 6
        const y = h + 20 - (((t * sp * 40 + prog * h * (0.5 + sp)) + hash(i + 5) * h * 1.2) % (h * 1.2))
        const an = t * sp + i, ca = Math.cos(an) * s / 2, sa = Math.sin(an) * s / 2
        x.moveTo(sx + ca, y + sa); x.lineTo(sx - sa, y + ca); x.lineTo(sx - ca, y - sa); x.lineTo(sx + sa * 0.6, y - ca * 0.6); x.closePath()
      }
      x.fillStyle = g.c(k ? 'gold' : 'red2', 0.18); x.fill()
    }
  },
  burst(g, a, r) {
    const { x, T, w, h } = g
    disc(g, T.x, T.y, 260, 'arc2', 0.8 * (1 - ph(a, 0, 0.22)) ** 2)
    for (let k = 0; k < 3; k++) {
      const p = ph(a, k * 0.08, 0.75 + k * 0.08)
      ring(g, T.x, T.y, eo(p) * Math.max(w, h) * 0.62, k === 1 ? 'gold' : 'red2', (1 - p) * 0.7, 14 * (1 - p) + 1)
    }
    const grow = eo(ph(a, 0, 0.32)), fade = 1 - ph(a, 0.55, 1)
    const cracks = (gg: G, gr: number, k: number) => {
      for (let i = 0; i < 10; i++) {
        const an = (i / 10) * TAU + (r(i) - 0.5) * 0.5, L = 170 + r(i + 20) * 260
        const p = bolt(r, i * 13, T.x + Math.cos(an) * 30, T.y + Math.sin(an) * 30, T.x + Math.cos(an) * L, T.y + Math.sin(an) * L, 9, 40)
        glow(gg, part(p, gr), 'red2', k, 2.5, 'arc2')
        if (i % 2 === 0) {
          const m = 8
          glow(gg, part(bolt(r, i * 29, p[m], p[m + 1], p[m] + Math.cos(an + 0.7) * 120, p[m + 1] + Math.sin(an + 0.7) * 120, 5, 18), ph(gr, 0.4, 1)), 'red2', k * 0.7, 1.4, 'arc2')
        }
      }
    }
    if (g.lo || grow < 1) cracks(g, grow, fade)
    else baked(g, r(998), T.x - 560, T.y - 560, 1120, 1120, fade, gg => cracks(gg, 1, 1), 1)
    const tt = a * 1.4
    for (let i = 0; i < 34; i++) {
      const an = r(i + 200) * TAU, v = 260 + r(i + 230) * 520, s = 3 + r(i + 260) * 7
      const px = T.x + Math.cos(an) * v * tt, py = T.y + Math.sin(an) * v * tt * 0.8 + 600 * tt * tt
      x.fillStyle = g.c(i % 3 ? 'red2' : 'gold', 0.85 * (1 - a)); x.fillRect(px, py, s, s * 0.8)
    }
    label(g, `IMPATTO ${(4.2 + r(1) * 5).toFixed(1)} KT`, T.x + 40, T.y - 150, 'arc', 0.85 * fade)
  },
}

/* ---------- THOR: tempesta, pioggia, fulmine dall'alto, scia del martello ---------- */
const thor: FX = {
  dur: 1.35, chars: '/\\|^*',
  ambient(g) {
    const { x, w, h, t, prog } = g
    for (let i = 0; i < 6; i++) {
      const cx = ((hash(i) * w * 1.4 + t * (8 + i * 3) + prog * w * 0.3 * (i % 2 ? 1 : -1)) % (w * 1.4)) - w * 0.2
      disc(g, cx, h * (0.02 + hash(i + 4) * 0.16), 200 + hash(i + 8) * 220, 'redDeep', 0.28)
    }
    x.beginPath()
    for (let i = 0; i < 80; i++) {
      const sp = 0.6 + hash(i + 3) * 0.8
      const y = ((hash(i + 1) * h + t * 420 * sp + prog * h) % (h + 60)) - 30
      const sx = ((hash(i) * w + y * 0.25) % w)
      x.moveTo(sx, y); x.lineTo(sx - 6 * sp, y + 22 * sp)
    }
    x.strokeStyle = g.c('arc', 0.08); x.lineWidth = 1; x.stroke()
    const k = Math.floor(t * 0.8)
    if (hash(k * 3.3) > 0.72) {
      const f = (t * 0.8) % 1
      if (f < 0.25) disc(g, hash(k) * w, 0, 380, 'arc', 0.18 * (1 - f * 4))
    }
  },
  burst(g, a, r) {
    const { x, T, w, h } = g
    const fl = (1 - ph(a, 0, 0.16)) ** 2
    if (fl > 0 && !g.lo) { x.fillStyle = g.c('arc', 0.14 * fl); x.fillRect(0, 0, w, h) }
    const strike = eo(ph(a, 0, 0.12)), after = (1 - ph(a, 0.1, 1)) ** 1.4
    const flick = a < 0.35 && Math.floor(a * 30) % 4 === 0 ? 0.35 : 1
    const bolts = (gg: G, f: number, k: number) => {
      for (let i = 0; i < 3; i++) {
        const x0 = T.x + (r(i) - 0.5) * 380, tx = T.x + (r(i + 4) - 0.5) * 140, ty = T.y + (r(i + 9) - 0.5) * 80
        const p = bolt(r, i * 17, x0, -10, tx, ty, 22, 70)
        glow(gg, part(p, f), 'arc', k * (i ? 0.7 : 1), i ? 2.2 : 4.2, 'arc2')
        for (let b = 0; b < 2; b++) {
          const m = 2 * (5 + Math.floor(r(i * 5 + b) * 10))
          glow(gg, part(bolt(r, i * 41 + b * 7, p[m], p[m + 1], p[m] + (r(i + b + 30) - 0.5) * 260, p[m + 1] + 60 + r(i + b + 40) * 140, 8, 24), f), 'arc', k * 0.55, 1.3, 'arc2')
        }
      }
    }
    if (g.lo || strike < 1) bolts(g, strike, after * flick)
    else baked(g, r(997), T.x - 420, -40, 840, T.y + 220, after * flick, gg => bolts(gg, 1, 1))
    disc(g, T.x, T.y, 180, 'arc2', 0.6 * after)
    const sp = ph(a, 0.15, 1)
    if (sp > 0) {
      const head = -Math.PI / 2 + eo(sp) * TAU * 1.6, rr = 150 + 40 * sp
      for (let s = 0; s < 14; s++) {
        const a0 = head - (s + 1) * 0.07
        ring(g, T.x, T.y, rr, s < 2 ? 'arc2' : 'arc', (1 - sp) * (1 - s / 14) * 0.9, 6 * (1 - s / 14) + 1, a0, a0 + 0.075)
      }
    }
    label(g, 'TEMPESTA // ASGARD', T.x + 60, T.y + 170, 'arc', 0.8 * after)
  },
}

/* ---------- HYDRA: tentacoli, strisce di propaganda ---------- */
function tentacle(g: G, bx: number, by: number, dir: number, len: number, sway: number, ph0: number, k: PalKey, a: number, w0: number) {
  const x = g.x, n = 26
  let px = bx, py = by, an = dir
  x.lineCap = 'round'
  for (let i = 1; i <= n; i++) {
    const s = i / n
    an += Math.sin(g.t * 0.9 + ph0 + s * 5) * sway * 0.06
    const nx = px + Math.cos(an) * (len / n), ny = py + Math.sin(an) * (len / n)
    x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny)
    x.strokeStyle = g.c(k, a * (1 - s * 0.6)); x.lineWidth = w0 * (1 - s) + 1; x.stroke()
    px = nx; py = ny
  }
  return [px, py]
}
const hydra: FX = {
  dur: 1.6, chars: '~S$%=',
  ambient(g) {
    const { x, w, h, t, prog } = g
    const L = (0.35 + 0.65 * prog) * h * 0.85
    tentacle(g, w * 0.98, h + 10, -Math.PI * 0.62, L, 1.2, 0, 'red', 0.16, 22)
    tentacle(g, w * 0.78, h + 10, -Math.PI * 0.5, L * 0.8, 1.4, 2, 'red', 0.13, 16)
    tentacle(g, w + 10, h * 0.25, Math.PI * 0.92, L * 0.7, 1.1, 4, 'redDeep', 0.25, 18)
    tentacle(g, w * 0.55, h + 10, -Math.PI * 0.42, L * 0.55, 1.6, 6, 'red', 0.1, 12)
    tentacle(g, w * 0.3, -10, Math.PI * 0.4, L * 0.45, 1.4, 8, 'redDeep', 0.22, 12)
    x.save(); x.beginPath(); x.rect(0, 0, w, h * 0.16); x.clip()
    for (let i = -2; i < 26; i++) {
      const sx = ((i * 70 + prog * 420 + t * 12) % (w + 280)) - 140
      x.beginPath(); x.moveTo(sx, 0); x.lineTo(sx + 34, 0); x.lineTo(sx + 34 - 120, h * 0.16); x.lineTo(sx - 120, h * 0.16)
      x.fillStyle = g.c(i % 2 ? 'red' : 'redDeep', 0.06); x.fill()
    }
    x.restore()
  },
  burst(g, a, r) {
    const { x, w, h, T } = g
    for (let i = 0; i < 7 && !g.lo; i++) {
      const p = eo(ph(a, i * 0.04, 0.55 + i * 0.04)), out = ph(a, 0.6 + i * 0.03, 1)
      const bw = 50 + r(i) * 90, sx = lerp(-bw - 200, w + 200, p)
      x.beginPath(); x.moveTo(sx, 0); x.lineTo(sx + bw, 0); x.lineTo(sx + bw - h * 0.36, h); x.lineTo(sx - h * 0.36, h)
      x.fillStyle = g.c(i % 3 === 1 ? 'gold' : i % 2 ? 'redDeep' : 'red2', (i % 3 === 1 ? 0.12 : 0.22) * (1 - out)); x.fill()
    }
    const grow = eo(ph(a, 0, 0.45)), back = 1 - ph(a, 0.7, 1)
    const heads: [number, number][] = [[w + 20, h * 0.85], [w * 0.62, h + 20], [w + 20, h * 0.1]]
    heads.forEach(([bx, by], i) => {
      const dx = T.x + (r(i) - 0.5) * 160 - bx, dy = T.y + (r(i + 3) - 0.5) * 160 - by
      const end = tentacle(g, bx, by, Math.atan2(dy, dx), Math.hypot(dx, dy) * grow * back, 0.9, i * 2.1, 'red2', 0.75 * back, 20)
      if (grow > 0.9) disc(g, end[0], end[1], 40, 'gold', 0.5 * back)
    })
    const sb = ph(a, 0.42, 1)
    if (sb > 0) {
      poly(x, star(T.x, T.y, 60 + 180 * eo(sb), 8, 3, a)); x.strokeStyle = g.c('gold', 0.7 * (1 - sb)); x.lineWidth = 2; x.stroke()
      disc(g, T.x, T.y, 200 * eo(sb), 'red2', 0.4 * (1 - sb))
    }
    label(g, 'TAGLIA UNA TESTA...', g.F.x, g.F.y - 34, 'gold', 0.8 * (1 - ph(a, 0.5, 1)))
  },
}

const PATTERNS = new Map<string, CanvasPattern>()
function gridPattern(x: CanvasRenderingContext2D, color: string) {
  let p = PATTERNS.get(color)
  if (!p) {
    const c = document.createElement('canvas'); c.width = c.height = 40
    const cx = c.getContext('2d')!; cx.fillStyle = color; cx.fillRect(0, 0, 1.5, 1.5)
    p = x.createPattern(c, 'repeat')!
    PATTERNS.set(color, p)
  }
  return p
}

/* ---------- S.H.I.E.L.D.: radar, griglia dati, mirini che agganciano ---------- */
const shield: FX = {
  dur: 1.5, chars: '+.:#[]',
  ambient(g) {
    const { x, w, h, t, prog, T, R } = g
    if (!g.lo) {
      const off = (prog * 160) % 40
      x.save(); x.translate(20, -off); x.fillStyle = gridPattern(x, g.c('arc', 0.07)); x.fillRect(-20, 0, w, h + 40); x.restore()
    }
    for (let k = 1; k <= 4; k++) ring(g, T.x, T.y, R * 0.3 * k, 'arc', 0.1, 1)
    x.beginPath(); x.moveTo(T.x - R * 1.3, T.y); x.lineTo(T.x + R * 1.3, T.y); x.moveTo(T.x, T.y - R * 1.3); x.lineTo(T.x, T.y + R * 1.3)
    x.strokeStyle = g.c('arc', 0.07); x.lineWidth = 1; x.stroke()
    const sw = t * 1.1 + prog * TAU
    if (!g.lo && 'createConicGradient' in x) {
      const cg = x.createConicGradient(sw - 1.1, T.x, T.y)
      cg.addColorStop(0, g.c('red2', 0)); cg.addColorStop(0.175, g.c('red2', 0.16)); cg.addColorStop(0.176, g.c('red2', 0)); cg.addColorStop(1, g.c('red2', 0))
      x.fillStyle = cg; x.beginPath(); x.arc(T.x, T.y, R * 1.2, 0, TAU); x.fill()
    }
    x.beginPath(); x.moveTo(T.x, T.y); x.lineTo(T.x + Math.cos(sw) * R * 1.2, T.y + Math.sin(sw) * R * 1.2)
    x.strokeStyle = g.c('arc2', 0.35); x.lineWidth = 1.5; x.stroke()
    for (let i = 0; i < 7; i++) {
      const an = hash(i) * TAU, d = R * (0.25 + hash(i + 4) * 0.9)
      let diff = (sw - an) % TAU; if (diff < 0) diff += TAU
      const glowA = Math.max(0, 1 - diff / 2.2)
      disc(g, T.x + Math.cos(an) * d, T.y + Math.sin(an) * d, 10, 'arc2', 0.15 + 0.7 * glowA)
    }
  },
  burst(g, a, r) {
    const { x, O, T, F } = g
    const pts: [number, number][] = [[T.x, T.y]]
    for (let i = 1; i < 4; i++) pts.push([F.x + F.w * (0.1 + r(i) * 0.8), F.y + F.h * (0.05 + r(i + 5) * 0.9)])
    ring(g, T.x, T.y, eo(ph(a, 0, 0.8)) * 900, 'arc', 0.35 * (1 - ph(a, 0, 0.8)), 2)
    pts.forEach(([px, py], i) => {
      const p = eo(ph(a, i * 0.08, 0.38 + i * 0.08)), out = 1 - ph(a, 0.7, 1)
      if (p <= 0) return
      const locked = p >= 0.999
      brackets(g, px, py, lerp(150, i ? 26 : 46, p), locked ? 'gold' : 'arc', out * 0.95, locked ? 2.5 : 1.5, (1 - p) * Math.PI / 2)
      x.setLineDash([4, 6]); x.beginPath(); x.moveTo(O.x, O.y); x.lineTo(lerp(O.x, px, p), lerp(O.y, py, p))
      x.strokeStyle = g.c('arc', 0.3 * out); x.lineWidth = 1; x.stroke(); x.setLineDash([])
      if (locked) { disc(g, px, py, 50, 'gold', 0.4 * out); label(g, `LOCK ${String(i + 1).padStart(2, '0')}`, px + (i ? 32 : 54), py - (i ? 30 : 50), 'gold', out) }
    })
  },
}

/* ---------- THANOS: lo schiocco, metà del campo diventa polvere ---------- */
const thanos: FX = {
  dur: 2.1, chars: '*.:+·', dust: true,
  ambient(g) {
    const { x, w, h, t, prog, T, R } = g
    disc(g, w * 0.82 + Math.sin(t * 0.1) * 40, h * 0.18, 380, 'red', 0.12)
    disc(g, w * 0.4, h * 0.9 + Math.cos(t * 0.13) * 30, 420, 'redDeep', 0.18)
    const rot = t * 0.08 + prog * TAU * 0.6
    for (let k = 0; k < 2; k++) {
      x.beginPath()
      for (let i = k; i < 80; i += 2) {
        const an = hash(i) * TAU + rot * (0.6 + hash(i + 7) * 0.6), rr = R * (0.5 + hash(i + 3) * 0.9)
        const s = (1 + hash(i + 9) * 2.2) * (0.6 + 0.4 * Math.sin(t * 2 + i) ** 2)
        x.rect(T.x + Math.cos(an) * rr, T.y + Math.sin(an) * rr * 0.42, s, s)
      }
      x.fillStyle = g.c(k ? 'arc2' : 'gold', 0.35); x.fill()
    }
    ring(g, T.x, T.y, R * 1.15, 'gold', 0.07, 1)
  },
  burst(g, a, r) {
    const { x, F, T, w, h } = g
    const snap = 1 - ph(a, 0, 0.12)
    if (snap > 0) { ring(g, T.x, T.y, 40 + (1 - snap) * 340, 'gold', snap * 0.9, 3); disc(g, T.x, T.y, 220, 'gold', 0.45 * snap) }
    const bx = F.x - 60, by = F.y - 60, bw = F.w + 120, bh = F.h + 120
    for (let i = 0; i < 120; i++) {
      const hx = bx + r(i) * bw, hy = by + r(i + 500) * bh
      const s = 2 + r(i + 900) * 2.5
      const gone = r(i + 1300) < 0.5
      const ts = 0.12 + ((hx - bx) / bw) * 0.35 + r(i + 1700) * 0.08
      const k: PalKey = i % 4 === 0 ? 'arc2' : i % 3 === 0 ? 'red2' : 'gold'
      if (!gone) {
        const fa = 1 - ph(a, 0.55, 1)
        x.fillStyle = g.c(k, 0.55 * fa * ph(a, 0.02, 0.14)); x.fillRect(hx, hy, s, s)
        continue
      }
      const tt = clamp01((a - ts) / (1 - ts))
      if (a < ts) { x.fillStyle = g.c(k, 0.7 * ph(a, 0.02, 0.14)); x.fillRect(hx, hy, s, s); continue }
      const px = hx + tt * tt * w * (0.25 + r(i + 2100) * 0.35) + Math.sin(tt * 8 + i) * 16 * tt
      const py = hy - tt * h * (0.1 + r(i + 2500) * 0.3) + Math.cos(tt * 6 + i) * 10 * tt
      x.fillStyle = g.c(k, 0.8 * (1 - tt)); x.fillRect(px, py, s * (1 - tt * 0.5), s * (1 - tt * 0.5))
    }
    label(g, 'PERFETTAMENTE BILANCIATO', F.x, F.y + F.h + 40, 'gold', 0.8 * (1 - ph(a, 0.5, 1)))
  },
}

/* ---------- THUNDERBOLTS: il vuoto che inghiotte la luce, barre di censura ---------- */
function voidBlot(g: G, cx: number, cy: number, rr: number, t: number, seed: number) {
  const x = g.x
  x.beginPath()
  for (let i = 0; i <= 48; i++) {
    const an = (i / 48) * TAU
    const d = rr * (1 + 0.22 * Math.sin(an * 5 + t * 1.3 + seed) + 0.12 * Math.sin(an * 11 - t * 2 + seed * 2))
    if (i) x.lineTo(cx + Math.cos(an) * d, cy + Math.sin(an) * d); else x.moveTo(cx + Math.cos(an) * d, cy + Math.sin(an) * d)
  }
  x.fill()
}
const thunderbolts: FX = {
  dur: 1.6, chars: '█▓▒░#',
  ambient(g) {
    const { x, w, h, t, prog, T, R } = g
    disc(g, T.x, T.y, R * 1.4, 'arc', 0.1)
    for (let i = 0; i < 50; i++) {
      const y = h - (((hash(i) * h + t * (10 + hash(i + 2) * 20) + prog * h * 0.4)) % h)
      x.fillStyle = g.c('arc2', 0.18 + hash(i + 5) * 0.2); x.fillRect(hash(i + 1) * w, y, 2, 2)
    }
    x.globalCompositeOperation = 'destination-out'
    x.fillStyle = 'rgba(0,0,0,0.85)'
    const grow = 0.6 + prog * 0.8
    voidBlot(g, w * 1.02, h * 1.02, R * 0.55 * grow, t, 1)
    voidBlot(g, w * 0.55, -h * 0.05, R * 0.35 * grow, t, 3)
    voidBlot(g, T.x + Math.cos(t * 0.3) * R * 0.8, T.y + Math.sin(t * 0.4) * R * 0.6, R * 0.12 * grow, t, 5)
    x.globalCompositeOperation = 'lighter'
    if (!g.lo) {
      x.globalCompositeOperation = 'source-over'
      for (let i = 0; i < 3; i++) {
        const bw = w * (0.12 + 0.18 * hash(i + 11)) * (0.6 + 0.4 * Math.sin(prog * 6 + i))
        x.fillStyle = g.c('surface2', 0.7); x.fillRect(w * 0.52 + i * 40, h * (0.07 + i * 0.035), bw, 10)
      }
      x.globalCompositeOperation = 'lighter'
    }
  },
  burst(g, a, r) {
    const { x, T, w, h } = g
    if (!g.lo) disc(g, T.x, T.y, 120 + 280 * eo(ph(a, 0, 0.3)), 'arc', 0.55 * (1 - ph(a, 0.1, 0.5)))
    ring(g, T.x, T.y, 60 + 300 * eo(ph(a, 0, 0.35)), 'arc2', 0.6 * (1 - ph(a, 0, 0.35)), 2)
    const vv = ph(a, 0.2, 0.75), out = 1 - ph(a, 0.8, 1)
    x.globalCompositeOperation = 'destination-out'
    x.fillStyle = `rgba(0,0,0,${0.9 * out})`
    voidBlot(g, T.x, T.y, 30 + 260 * eo(vv), g.t * 3, r(1) * 9)
    x.globalCompositeOperation = 'lighter'
    ring(g, T.x, T.y, 30 + 270 * eo(vv), 'arc', 0.35 * out * vv, 1.5)
    const bars: [number, number][] = [[0.06, 0.05], [0.11, 0.42], [0.86, 0.1], [0.91, 0.5], [0.16, 0.6]]
    bars.forEach(([yy, xx], i) => {
      const p = eo(ph(a, 0.15 + i * 0.05, 0.4 + i * 0.05)), o = 1 - ph(a, 0.75, 1)
      if (p <= 0) return
      const bw = w * (0.18 + r(i + 20) * 0.2) * p, bx = w * xx, by = h * yy
      if (!g.lo) { x.globalCompositeOperation = 'source-over'; x.fillStyle = g.c('surface2', 0.95 * o); x.fillRect(bx, by, bw, 16); x.globalCompositeOperation = 'lighter' }
      x.fillStyle = g.c('arc', 0.8 * o); x.fillRect(bx + bw, by, 3, 16)
      if (i === 1) label(g, '[ OMISSIS ]', bx, by + 30, 'arc', o)
    })
  },
}

/* ---------- SCARLET WITCH & VISION: esagoni del caos, vortice, distorsione della realtà ---------- */
function wobble(g: G, cx: number, cy: number, rr: number, amp: number, f: number, ph0: number, k: PalKey, a: number, lw: number) {
  const x = g.x
  x.beginPath()
  for (let i = 0; i <= 90; i++) {
    const an = (i / 90) * TAU, d = rr + Math.sin(an * f + ph0) * amp
    if (i) x.lineTo(cx + Math.cos(an) * d, cy + Math.sin(an) * d); else x.moveTo(cx + Math.cos(an) * d, cy + Math.sin(an) * d)
  }
  x.strokeStyle = g.c(k, a); x.lineWidth = lw; x.stroke()
}
const witch: FX = {
  dur: 1.7, chars: '*+x%~',
  warp: a => (a > 0.25 && a < 0.75 ? Math.sin(((a - 0.25) / 0.5) * Math.PI) : 0),
  ambient(g) {
    const { x, t, prog, T, R } = g
    for (let k = 0; k < 3; k++) wobble(g, T.x, T.y, R * (0.55 + 0.27 * k), 6 + k * 4, 6, t * (0.6 + k * 0.2) + prog * 6, k === 1 ? 'gold' : 'red2', k === 1 ? 0.08 : 0.14, 1.2)
    const rot = t * 0.25 + prog * TAU
    // spirale a tre bracci: un riempimento per fascia di luminosità e per colore (8 in tutto, non uno per puntino)
    for (let b = 0; b < 4; b++) for (let c = 0; c < 2; c++) {
      x.beginPath()
      for (let i = Math.ceil(b * 27.5); i < (b + 1) * 27.5 && i < 110; i++) {
        const arm = i % 3
        if ((arm === 1) !== !!c) continue
        const s = i / 110, an = rot + arm * (TAU / 3) + s * 5.2, rr = R * (0.15 + s * 1.05)
        x.rect(T.x + Math.cos(an) * rr, T.y + Math.sin(an) * rr, 2.2, 2.2)
      }
      x.fillStyle = g.c(c ? 'gold' : 'red2', 0.35 * (1 - (b + 0.5) / 4) + 0.05); x.fill()
    }
    // tre sfere di caos in orbita stretta (i sigilli geometrici restano a Doom)
    for (let i = 0; i < 3; i++) {
      const an = -rot * 0.7 + i * (TAU / 3), rr = R * (0.34 + 0.06 * Math.sin(t * 1.3 + i * 2))
      disc(g, T.x + Math.cos(an) * rr, T.y + Math.sin(an) * rr * 0.8, 26 + 8 * Math.sin(t * 2.1 + i), i === 1 ? 'gold' : 'red2', 0.3)
    }
  },
  burst(g, a, r) {
    const { O, T } = g
    const grow = eo(ph(a, 0, 0.4)), fade = 1 - ph(a, 0.6, 1)
    const dx = T.x - O.x, dy = T.y - O.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L
    for (let s = 0; s < 3; s++) {
      const p: number[] = []
      for (let i = 0; i <= 40; i++) {
        const u = i / 40, amp = Math.sin(Math.PI * u) * (50 + s * 16)
        const off = Math.sin(u * 14 + a * 18 + s * 2.1) * amp
        p.push(O.x + dx * u + nx * off, O.y + dy * u + ny * off)
      }
      glow(g, part(p, grow), s === 1 ? 'gold' : 'red2', fade * (s === 1 ? 0.6 : 0.9), s === 1 ? 1.4 : 2.6, s === 1 ? 'gold2' : 'arc2')
    }
    const hx = ph(a, 0.3, 1)
    if (hx > 0) {
      const rr = 40 + 170 * eo(hx), rot = a * 3
      // la realtà va in pezzi: schegge taglienti che ruotano allontanandosi
      const x = g.x
      x.beginPath()
      for (let i = 0; i < 11; i++) {
        const an = (i / 11) * TAU + r(i + 10) * 0.5, d = rr * (0.7 + r(i + 20) * 0.9), s = 14 + r(i + 30) * 26, sp = rot * (r(i + 40) - 0.5) * 3 + i
        const cx = T.x + Math.cos(an) * d, cy = T.y + Math.sin(an) * d
        x.moveTo(cx + Math.cos(sp) * s, cy + Math.sin(sp) * s); x.lineTo(cx + Math.cos(sp + 2.2) * s * 0.5, cy + Math.sin(sp + 2.2) * s * 0.5); x.lineTo(cx + Math.cos(sp + 3.9) * s * 0.8, cy + Math.sin(sp + 3.9) * s * 0.8); x.closePath()
      }
      x.fillStyle = g.c('red2', 0.4 * (1 - hx)); x.fill()
      x.lineJoin = 'miter'; x.strokeStyle = g.c('gold2', 0.85 * (1 - hx)); x.lineWidth = 1.2; x.stroke()
      for (let k = 0; k < 3; k++) wobble(g, T.x, T.y, eo(ph(hx, k * 0.1, 1)) * (200 + k * 160), 16 * (1 - hx), 7 + k, a * 20 + r(k) * 6, k ? 'red2' : 'gold', 0.7 * (1 - hx), 2)
      if (!g.lo) disc(g, T.x, T.y, 240 * eo(hx), 'red2', 0.45 * (1 - hx))
    }
    label(g, 'NIENTE PIÙ REGOLE', T.x - 80, T.y - 210, 'gold', 0.8 * fade * grow)
  },
}

/* ======================================================================================================
   Stili propri dei cinque mazzi nuovi. Stesse regole degli altri: un solo canvas, percorsi raggruppati
   (un fill/stroke per gruppo), bagliori da sprite, nessuna struttura allocata a ogni frame oltre ai pochi
   punti delle scie. Solo forme astratte a tema.
   ====================================================================================================== */
/** Aggiunge al percorso corrente un poligono regolare chiuso. */
function ngon(x: CanvasRenderingContext2D, cx: number, cy: number, rr: number, n: number, rot: number) {
  for (let i = 0; i < n; i++) {
    const an = rot + (i / n) * TAU, px = cx + Math.cos(an) * rr, py = cy + Math.sin(an) * rr
    if (i) x.lineTo(px, py); else x.moveTo(px, py)
  }
  x.closePath()
}
/** Aggiunge al percorso corrente una stella a punte (k = rapporto del raggio interno). */
function spikes(x: CanvasRenderingContext2D, cx: number, cy: number, rr: number, pts: number, rot: number, k = 0.42) {
  for (let i = 0; i < pts * 2; i++) {
    const an = rot + (i / (pts * 2)) * TAU, d = i % 2 ? rr * k : rr, px = cx + Math.cos(an) * d, py = cy + Math.sin(an) * d
    if (i) x.lineTo(px, py); else x.moveTo(px, py)
  }
  x.closePath()
}

/* ---------- CAPTAIN AMERICA (Sam Wilson): disco che rimbalza, ali, stelle ---------- */
function capDisc(g: G, cx: number, cy: number, rr: number, rot: number, a: number) {
  if (a <= 0.003) return
  const x = g.x
  ring(g, cx, cy, rr, 'red2', a, Math.max(1.5, rr * 0.17))
  ring(g, cx, cy, rr * 0.64, 'gold', a * 0.9, Math.max(1, rr * 0.13))
  x.beginPath(); spikes(x, cx, cy, rr * 0.36, 5, rot); x.fillStyle = g.c('gold2', a); x.fill()
}
const CAP_CUT = [0, 0.26, 0.44, 0.62, 0.92]
const CAPX = [0, 0, 0, 0, 0], CAPY = [0, 0, 0, 0, 0], CAPP: Pt = { x: 0, y: 0 }, CAPT: number[] = []
function capAt(a: number) {
  let k = 0
  while (k < 3 && a > CAP_CUT[k + 1]) k++
  const u = clamp01((a - CAP_CUT[k]) / (CAP_CUT[k + 1] - CAP_CUT[k]))
  CAPP.x = lerp(CAPX[k], CAPX[k + 1], u); CAPP.y = lerp(CAPY[k], CAPY[k + 1], u)
}
const cap: FX = {
  dur: 1.6, chars: '*+=-/\\',
  ambient(g) {
    const { x, w, h, t, prog, T, R } = g
    // ali: due ventagli di penne che si aprono con l'avanzamento e battono piano
    const open = 0.55 + 0.45 * prog, flap = Math.sin(t * 0.9) * 0.07
    for (let s = -1; s <= 1; s += 2) {
      const bx = T.x + s * R * 0.2, by = T.y + R * 0.05
      x.beginPath()
      for (let i = 0; i < 9; i++) {
        const u = i / 8, an = (-0.9 + u * 1.5) * open + flap * (1.4 - u), L = R * (1.7 - 0.9 * u * u) * (0.75 + 0.25 * open)
        x.moveTo(bx, by)
        x.quadraticCurveTo(bx + s * Math.cos(an - 0.35) * L * 0.6, by + Math.sin(an - 0.35) * L * 0.6, bx + s * Math.cos(an) * L, by + Math.sin(an) * L)
      }
      x.lineCap = 'round'
      x.strokeStyle = g.c('red2', 0.09); x.lineWidth = 8; x.stroke()
      x.strokeStyle = g.c('arc', 0.2); x.lineWidth = 1.2; x.stroke()
    }
    // il disco, appena accennato, dietro al ventaglio: la stella gira con lo scroll
    ring(g, T.x, T.y, R * 0.98, 'red2', 0.1, 7)
    ring(g, T.x, T.y, R * 0.7, 'gold', 0.06, 5)
    ring(g, T.x, T.y, R * 0.44, 'red2', 0.08, 3)
    x.beginPath(); spikes(x, T.x, T.y, R * 0.3, 5, -Math.PI / 2 + prog * TAU * 0.4)
    x.strokeStyle = g.c('arc', 0.16); x.lineWidth = 1.2; x.stroke()
    disc(g, T.x, T.y, R * 0.7, 'arc', 0.05 + 0.02 * Math.sin(t * 1.6))
    // stelle che salgono
    x.beginPath()
    for (let i = 0; i < 14; i++) {
      const y = h + 20 - ((hash(i + 3) * h + t * (6 + hash(i + 5) * 10) + prog * h * 0.5) % (h + 40))
      spikes(x, hash(i) * w, y, 3 + hash(i + 7) * 5, 5, t * 0.3 + i)
    }
    x.fillStyle = g.c('gold', 0.3); x.fill()
  },
  burst(g, a, r) {
    const { x, O, T, F } = g
    // traiettoria: nodo -> bersaglio -> due rimbalzi ai lati del ventaglio -> ritorno in mano
    CAPX[0] = CAPX[4] = O.x; CAPY[0] = CAPY[4] = O.y; CAPX[1] = T.x; CAPY[1] = T.y
    CAPX[2] = F.x + F.w * (0.06 + r(1) * 0.2); CAPY[2] = F.y - 26 - r(2) * 40
    CAPX[3] = F.x + F.w * (0.76 + r(3) * 0.2); CAPY[3] = F.y + F.h + 8 + r(4) * 30
    for (let k = 1; k < 4; k++) {
      const q = ph(a, CAP_CUT[k], CAP_CUT[k] + 0.24)
      if (q <= 0 || q >= 1) continue
      const px = CAPX[k], py = CAPY[k], big = k === 1 ? 1 : 0.6
      ring(g, px, py, (30 + q * 190) * big, 'arc2', (1 - q * q) * 0.85, 5 * (1 - q) + 1.5)
      if (!g.lo) disc(g, px, py, 90 * big, 'arc2', 0.7 * (1 - q) ** 2)
      x.beginPath()
      for (let i = 0; i < 9; i++) {
        const an = r(i + k * 20) * TAU, d0 = 30 + eo(q) * 90 * big, d1 = d0 + (24 + r(i + k * 30) * 70) * (1 - q)
        x.moveTo(px + Math.cos(an) * d0, py + Math.sin(an) * d0); x.lineTo(px + Math.cos(an) * d1, py + Math.sin(an) * d1)
      }
      x.strokeStyle = g.c('gold2', 0.9 * (1 - q)); x.lineWidth = 2.4; x.stroke()
      x.beginPath(); spikes(x, px, py, (44 + 110 * eo(q)) * big, 5, -Math.PI / 2 + q * 0.8)
      x.strokeStyle = g.c(k === 1 ? 'red2' : 'gold', 0.9 * (1 - q * q)); x.lineWidth = 3; x.stroke()
    }
    if (a < CAP_CUT[4]) {
      CAPT.length = 0
      for (let j = 0; j < 8; j++) { capAt(Math.max(0, a - j * 0.016)); CAPT.push(CAPP.x, CAPP.y) }
      glow(g, CAPT, 'red2', 0.9, 9, 'gold2')
      capDisc(g, CAPT[0], CAPT[1], 36, a * 46, 1)
    } else disc(g, O.x, O.y, 70, 'arc2', 0.8 * (1 - ph(a, CAP_CUT[4], 1)))
    label(g, 'RIMBALZO ×3 // PRESA', T.x + 70, T.y - 150, 'gold', 0.8 * ph(a, 0.26, 0.4) * (1 - ph(a, 0.7, 1)))
  },
}

/* ---------- BLACK PANTHER: artigli, energia cinetica del vibranio, motivi geometrici ---------- */
/** Artigliata: lente affusolata lungo una curva, disegnata fino alla frazione f. */
function claw(g: G, x0: number, y0: number, x1: number, y1: number, bend: number, wd: number, f: number, k: PalKey, a: number) {
  if (a <= 0.003 || f <= 0) return
  const x = g.x, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, N = 10
  x.beginPath()
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * f, s = Math.sin(Math.PI * u), o = bend * s + wd * s * (0.35 + 0.65 * u)
    const px = x0 + dx * u + nx * o, py = y0 + dy * u + ny * o
    if (i) x.lineTo(px, py); else x.moveTo(px, py)
  }
  for (let i = N; i >= 0; i--) {
    const u = (i / N) * f, s = Math.sin(Math.PI * u), o = bend * s - wd * s * (0.35 + 0.65 * u)
    x.lineTo(x0 + dx * u + nx * o, y0 + dy * u + ny * o)
  }
  x.closePath(); x.fillStyle = g.c(k, a); x.fill()
}
const wakanda: FX = {
  dur: 1.45, chars: '^v<>/\\#',
  shake: a => (a > 0.24 && a < 0.5 ? 7 * (1 - (a - 0.24) / 0.26) ** 2 : 0),
  ambient(g) {
    const { x, w, h, t, prog, lp, T, R } = g
    // fasce a doppio zigzag, in alto e in basso, che scorrono in versi opposti
    x.beginPath()
    for (let b = 0; b < 2; b++) {
      const y0 = b ? h * 0.86 : h * 0.19, off = ((prog * 260 + t * 8) * (b ? -1 : 1)) % 44
      for (let d = 0; d < 2; d++) {
        const yy = y0 + d * 9
        x.moveTo(-66 + off, yy)
        for (let px = -44 + off, up = 1; px < w + 44; px += 22, up ^= 1) x.lineTo(px, yy + (up ? -12 : 0))
      }
    }
    x.lineJoin = 'miter'; x.strokeStyle = g.c('red2', 0.22); x.lineWidth = 1.2; x.stroke()
    // triangoli annidati, alternati, che ruotano con lo scroll
    x.beginPath()
    for (let k = 0; k < 4; k++) ngon(x, T.x, T.y, R * (1.02 - 0.24 * k), 3, (k % 2 ? Math.PI / 2 : -Math.PI / 2) + prog * (TAU / 3) * (k % 2 ? -1 : 1))
    x.strokeStyle = g.c('arc', 0.17); x.lineWidth = 1.4; x.stroke()
    // carica cinetica: le perle si accendono mentre la fase avanza, il colpo la scarica
    const NB = 40, lit = Math.round(lp * NB), r0 = R * 1.06
    for (let k = 0; k < 2; k++) {
      x.beginPath()
      for (let i = k ? 0 : lit; i < (k ? lit : NB); i++) {
        const an = -Math.PI / 2 + (i / NB) * TAU, s = k ? 4.4 + 1.4 * Math.sin(t * 5 + i * 0.7) : 2.4
        ngon(x, T.x + Math.cos(an) * r0, T.y + Math.sin(an) * r0, s, 4, an)
      }
      x.fillStyle = g.c(k ? 'red2' : 'arc', k ? 0.8 : 0.4); x.fill()
    }
    disc(g, T.x, T.y, R * (0.6 + 0.3 * lp), 'red', 0.05 + 0.1 * lp + 0.02 * Math.sin(t * 3))
  },
  burst(g, a, r) {
    const { x, T, F } = g
    const fade = 1 - ph(a, 0.38, 0.8), L = Math.max(F.w, 340) * 0.6
    if (!g.lo) disc(g, T.x, T.y, 200, 'arc2', 0.6 * (1 - ph(a, 0, 0.2)) ** 2)   // i bagliori pieni non entrano nell'eco ASCII: tante celle, nessuna forma
    // due artigliate incrociate, quattro artigli ciascuna
    for (let s = 0; s < 2; s++) {
      const f = eo(ph(a, s * 0.11, 0.15 + s * 0.11))
      if (f <= 0) continue
      const an = (s ? Math.PI - 0.95 : 0.95) + (r(s + 1) - 0.5) * 0.25, dx = Math.cos(an), dy = Math.sin(an)
      for (let i = 0; i < 4; i++) {
        const off = (i - 1.5) * 36, len = L * (i === 0 || i === 3 ? 0.78 : 1), bend = (s ? -1 : 1) * 30
        const x0 = T.x - dx * len - dy * off, y0 = T.y - dy * len + dx * off, x1 = T.x + dx * len - dy * off, y1 = T.y + dy * len + dx * off
        if (!g.lo) claw(g, x0, y0, x1, y1, bend, 15, f, 'red2', 0.3 * fade)
        claw(g, x0, y0, x1, y1, bend, 5, f, 'arc2', 0.95 * fade)
      }
    }
    // rilascio dell'energia cinetica: esagoni viola che si allargano, schegge a V
    const q = ph(a, 0.24, 1)
    if (q > 0) {
      for (let k = 0; k < (g.lo ? 2 : 3); k++) {
        x.beginPath(); ngon(x, T.x, T.y, eo(ph(q, k * 0.12, 1)) * (170 + k * 150), 6, Math.PI / 6 + k * 0.26 + q * 0.3)
        x.lineJoin = 'miter'
        if (!g.lo) { x.strokeStyle = g.c('red2', (1 - q) * 0.22); x.lineWidth = 16 - k * 3; x.stroke() }
        x.strokeStyle = g.c(k === 1 ? 'arc' : 'red2', (1 - q * q) * 0.9); x.lineWidth = 5 - k * 1.2; x.stroke()
      }
      if (!g.lo) disc(g, T.x, T.y, 240 * eo(q), 'red2', 0.5 * (1 - q))
      x.beginPath()
      for (let i = 0; i < 14; i++) {
        const an = (i / 14) * TAU + r(i + 30) * 0.3, d = 50 + eo(q) * (150 + r(i + 50) * 260), ca = Math.cos(an), sa = Math.sin(an), s = 14
        x.moveTo(d * ca - s * ca - s * sa + T.x, d * sa - s * sa + s * ca + T.y); x.lineTo(T.x + d * ca, T.y + d * sa); x.lineTo(d * ca - s * ca + s * sa + T.x, d * sa - s * sa - s * ca + T.y)
      }
      x.strokeStyle = g.c('arc2', 0.9 * (1 - q)); x.lineWidth = 2.4; x.stroke()
    }
    label(g, 'ENERGIA CINETICA // RILASCIO', T.x + 60, T.y - 170, 'red2', 0.85 * ph(a, 0.24, 0.34) * (1 - ph(a, 0.7, 1)))
  },
}

/* ---------- ANT-MAN: rimpicciolire e ingrandire, particelle Pym, formiche, zoom frattale ---------- */
const quantum: FX = {
  dur: 1.7, chars: '·.oO()<>',
  shake: a => (a > 0.38 && a < 0.62 ? 10 * (1 - (a - 0.38) / 0.24) ** 2 : 0),
  ambient(g) {
    const { x, w, h, t, prog, T, R } = g
    // zoom senza fine: esagoni che raddoppiano, ognuno con i suoi sei nodi (ogni livello è la copia in scala del precedente)
    const z = (t * 0.07 + prog * 2.5) % 1
    for (let k = 0; k < 6; k++) {
      const rr = R * 1.6 * Math.pow(2, z - k), rot = (k - z) * (Math.PI / 6)
      const al = (k === 0 ? 1 - z : k === 5 ? z : 1) * 0.2
      x.beginPath(); ngon(x, T.x, T.y, rr, 6, rot)
      for (let i = 0; i < 6; i++) { const an = rot + (i / 6) * TAU; ngon(x, T.x + Math.cos(an) * rr, T.y + Math.sin(an) * rr, rr * 0.09, 6, rot) }
      x.strokeStyle = g.c(k % 2 ? 'arc' : 'red2', al); x.lineWidth = 1.2; x.stroke()
    }
    // particelle Pym: orbitano e cambiano taglia
    for (let k = 0; k < 2; k++) {
      x.beginPath()
      for (let i = k; i < 36; i += 2) {
        const an = hash(i) * TAU + t * (0.2 + hash(i + 2) * 0.5) * (i % 4 < 2 ? 1 : -1) + prog * 4, rr = R * (0.3 + hash(i + 4) * 1.0)
        const s = 1 + 3.2 * (0.5 + 0.5 * Math.sin(t * 1.5 + i * 1.7)) ** 2
        const px = T.x + Math.cos(an) * rr, py = T.y + Math.sin(an) * rr * 0.6
        x.moveTo(px + s, py); x.arc(px, py, s, 0, TAU)
      }
      x.fillStyle = g.c(k ? 'arc' : 'red2', 0.4); x.fill()
    }
    // la colonna di formiche in marcia lungo il bordo basso
    x.beginPath()
    for (let i = 0; i < 13; i++) {
      const ax = ((i * 97 + t * 22 + prog * 900) % (w + 80)) - 40, ay = h * 0.9 + Math.sin(ax * 0.012 + 1) * 14, lg = Math.sin(t * 10 + i) * 1.2
      x.rect(ax - 6, ay - 2, 5, 4); x.rect(ax, ay - 1.2, 2.6, 2.4); x.rect(ax + 3.6, ay - 1.5, 3, 3)
      x.rect(ax - 1 + lg, ay - 4.5, 0.9, 9); x.rect(ax + 1.2 - lg, ay - 4.5, 0.9, 9); x.rect(ax + 3.2 + lg, ay - 4, 0.9, 8)
    }
    x.fillStyle = g.c('gold', 0.4); x.fill()
    disc(g, T.x, T.y, R * 0.6, 'red', 0.07)
  },
  burst(g, a, r) {
    const { x, T, R } = g
    const sh = ph(a, 0, 0.38), pop = ph(a, 0.38, 1)
    if (a < 0.42) {
      // rimpicciolisce: tutto collassa in un punto
      const e = sh * sh, out = 1 - ph(a, 0.38, 0.42)
      x.beginPath()
      for (let k = 0; k < (g.lo ? 2 : 4); k++) ngon(x, T.x, T.y, R * 1.2 * (1 - e) * (1 - k * 0.22) + 2, 6, k * (Math.PI / 6) + e * 3)
      x.lineJoin = 'miter'; x.strokeStyle = g.c('arc', 0.9 * sh * out); x.lineWidth = 3.5; x.stroke()
      x.beginPath()
      for (let i = 0; i < (g.lo ? 0 : 22); i++) {
        const an = r(i) * TAU + e * 2.5, d = (1 - e) * (110 + r(i + 40) * 280) + 3, s = 1.5 + 6 * (1 - e)
        x.rect(T.x + Math.cos(an) * d - s / 2, T.y + Math.sin(an) * d - s / 2, s, s)
      }
      x.fillStyle = g.c('red2', 0.9 * sh * out); x.fill()
      if (!g.lo) disc(g, T.x, T.y, 14 + 220 * (1 - e), 'arc', 0.5 * sh * out)
      label(g, `PYM // ×${(1 - 0.99 * e).toFixed(2)}`, T.x + 70, T.y - 150, 'arc2', 0.85 * sh * out)
    }
    if (pop > 0) {
      // ingrandisce: ogni esagono è il doppio del precedente, fino a uscire dallo schermo
      if (!g.lo) disc(g, T.x, T.y, 40 + 520 * eo(pop), 'arc2', 0.75 * (1 - pop) ** 2)
      for (let k = g.lo ? 1 : 0; k < (g.lo ? 4 : 5); k++) {
        const rr = eo(ph(pop, k * 0.07, 1)) * 60 * (1 << k), rot = k * (Math.PI / 6) + pop * 0.5
        x.beginPath(); ngon(x, T.x, T.y, rr, 6, rot)
        for (let i = 0; i < 6 && !g.lo; i++) { const an = rot + (i / 6) * TAU; ngon(x, T.x + Math.cos(an) * rr, T.y + Math.sin(an) * rr, rr * 0.1, 6, rot) }
        x.strokeStyle = g.c(k % 2 ? 'red2' : 'arc', (1 - pop * pop) * 0.9); x.lineWidth = 2 + k * 1.2; x.stroke()
      }
      x.beginPath()
      for (let i = 0; i < (g.lo ? 0 : 18); i++) {
        const an = r(i + 80) * TAU, d = 20 + eo(pop) * (160 + r(i + 100) * 420), s = 2 + pop * 12 * r(i + 120)
        ngon(x, T.x + Math.cos(an) * d, T.y + Math.sin(an) * d, s, 6, an)
      }
      x.fillStyle = g.c('red2', 0.6 * (1 - pop)); x.fill()
      label(g, `PYM // ×${Math.round(1 + 99 * eo(pop))}`, T.x + 70, T.y - 150, 'gold', 0.85 * (1 - ph(pop, 0.5, 1)))
    }
  },
}

/* ---------- ULTRON: occhi rossi, scansione, sciame di droni, glitch ---------- */
/** Aggiunge al percorso un occhio a fessura, inclinato verso l'esterno (dir = -1 sinistro, 1 destro). */
function eyeSlit(x: CanvasRenderingContext2D, cx: number, cy: number, s: number, dir: number, open: number) {
  x.moveTo(cx - s * dir, cy + s * 0.08)
  x.lineTo(cx - s * dir * 0.15, cy - s * 0.3 * open)
  x.lineTo(cx + s * dir, cy - s * 0.52 * open)
  x.lineTo(cx + s * dir * 0.4, cy + s * 0.16 * open)
  x.closePath()
}
const ultron: FX = {
  dur: 1.55, chars: '01#!?<>_',
  ambient(g) {
    const { x, w, h, t, prog, T, R } = g
    // due occhi rossi che fissano da dietro le carte, ogni tanto battono
    const bl = t % 5.3, open = bl < 0.16 ? Math.abs(bl - 0.08) / 0.08 : 1, ey = T.y - R * 0.12, gap = R * 0.5, es = R * 0.36
    disc(g, T.x - gap, ey - es * 0.15, es * 1.2, 'red', 0.1 * open)
    disc(g, T.x + gap, ey - es * 0.15, es * 1.2, 'red', 0.1 * open)
    x.beginPath(); eyeSlit(x, T.x - gap, ey, es, -1, open); eyeSlit(x, T.x + gap, ey, es, 1, open)
    x.fillStyle = g.c('red2', 0.15 + 0.04 * Math.sin(t * 2.4)); x.fill()
    // scansione: una lama verticale che attraversa lo schermo, con le tacche di lettura
    const sx = ((t * 0.11 + prog * 1.3) % 1.15) * w
    const gr = x.createLinearGradient(sx - 90, 0, sx, 0)
    gr.addColorStop(0, g.c('arc', 0)); gr.addColorStop(1, g.c('arc', 0.09))
    x.fillStyle = gr; x.fillRect(sx - 90, 0, 90, h)
    x.fillStyle = g.c('arc2', 0.3); x.fillRect(sx, 0, 1.5, h)
    x.beginPath()
    for (let i = 0; i < 18; i++) { const y = hash(i + 20) * h; x.rect(sx + 4, y, 6 + hash(i + 40) * 30, 1) }
    x.fillStyle = g.c('arc', 0.3); x.fill()
    // lo sciame: droni a freccia in formazione, ognuno col suo occhio rosso
    for (let k = 0; k < 2; k++) {
      x.beginPath()
      for (let i = 0; i < 28; i++) {
        const px = ((hash(i) * w + t * (14 + hash(i + 5) * 22) + prog * w * 0.5) % (w + 60)) - 30
        const py = hash(i + 3) * h * 0.92 + Math.sin(t * 0.8 + i) * 18, s = 5 + hash(i + 8) * 5
        if (k) x.rect(px - 1, py - 1, 2.4, 2.4)
        else { x.moveTo(px + s, py); x.lineTo(px - s, py - s * 0.7); x.lineTo(px - s * 0.4, py); x.lineTo(px - s, py + s * 0.7); x.closePath() }
      }
      x.fillStyle = g.c(k ? 'red2' : 'gold', k ? 0.75 : 0.16); x.fill()
    }
    // disturbo digitale: poche barre che saltano
    const tk = Math.floor(t * 7)
    x.beginPath()
    for (let i = 0; i < 5; i++) {
      if (hash(tk * 1.7 + i) < 0.55) continue
      x.rect(hash(tk + i * 3.3) * w, hash(tk * 2.1 + i) * h, 40 + hash(tk + i) * 180, 2 + hash(i + tk * 0.3) * 6)
    }
    x.fillStyle = g.c('arc', 0.13); x.fill()
  },
  burst(g, a, r) {
    const { x, T, F, w, h } = g
    const op = eo(ph(a, 0, 0.14)), fade = 1 - ph(a, 0.6, 1)
    const flick = a > 0.44 && a < 0.62 && Math.floor(a * 40) % 3 === 0 ? 0.3 : 1
    // gli occhi si spalancano sul bersaglio
    const es = Math.max(96, F.w * 0.24) + 26 * op, gap = Math.max(es * 1.25, F.w * 0.36)
    if (!g.lo) {
      disc(g, T.x - gap, T.y - 14, es * 1.5, 'red2', 0.5 * fade * op)
      disc(g, T.x + gap, T.y - 14, es * 1.5, 'red2', 0.5 * fade * op)
    }
    x.beginPath(); eyeSlit(x, T.x - gap, T.y, es, -1, op); eyeSlit(x, T.x + gap, T.y, es, 1, op)
    x.fillStyle = g.c('red2', 0.8 * fade * flick); x.fill()
    x.strokeStyle = g.c('arc2', 0.9 * fade * flick); x.lineWidth = 1.5; x.stroke()
    // lo sciame si getta sul bersaglio dai bordi
    const dv = ph(a, 0.08, 0.52), out = 1 - ph(a, 0.5, 0.8)
    if (dv > 0 && out > 0) {
      for (let k = 0; k < 2; k++) {
        x.beginPath()
        for (let i = 0; i < 16; i++) {
          const an = r(i) * TAU, sx = T.x + Math.cos(an) * w * 0.7, sy = T.y + Math.sin(an) * h * 0.8
          const tx = T.x + (r(i + 20) - 0.5) * F.w * 0.8, ty = T.y + (r(i + 40) - 0.5) * F.h * 0.7
          const d0 = r(i + 60) * 0.4, di = eo(ph(dv, d0, d0 + 0.6)), tl = Math.max(0, di - 0.16)
          if (di <= 0) continue
          if (k) x.rect(lerp(sx, tx, di) - 2.5, lerp(sy, ty, di) - 2.5, 5, 5)
          else { x.moveTo(lerp(sx, tx, tl), lerp(sy, ty, tl)); x.lineTo(lerp(sx, tx, di), lerp(sy, ty, di)) }
        }
        if (k) { x.fillStyle = g.c('gold2', out); x.fill() }
        else { x.lineCap = 'butt'; x.strokeStyle = g.c('red2', 0.75 * out); x.lineWidth = 2.4; x.stroke() }
      }
    }
    // lama di scansione sul ventaglio
    const sc = ph(a, 0.08, 0.46)
    if (sc > 0 && sc < 1) {
      const sx = lerp(F.x - 60, F.x + F.w + 60, sc)
      glow(g, [sx, F.y - 50, sx, F.y + F.h + 50], 'arc', 0.9, 2.2)
    }
    // glitch: fette orizzontali che saltano
    const gl = ph(a, 0.42, 0.9)
    if (gl > 0 && gl < 1) {
      const tk = Math.floor(a * 24)
      for (let k = 0; k < 2; k++) {
        x.beginPath()
        for (let i = k; i < 12; i += 2) {   // il disturbo è fatto di sole barre: niente copie del canvas su se stesso (costano in GPU)
          const ww = 80 + r(tk * 5 + i) * 380
          x.rect(T.x - ww / 2 + (r(tk * 7 + i) - 0.5) * 260, T.y + (r(tk * 3 + i) - 0.5) * F.h * 1.3, ww, 3 + r(i + tk) * 14)
        }
        x.fillStyle = g.c(k ? 'arc' : 'red2', 0.4 * (1 - gl)); x.fill()
      }
    }
    label(g, `ASSIMILAZIONE ${String(Math.round(ph(a, 0.08, 0.6) * 100)).padStart(3, '0')}%`, T.x - 90, T.y + 150, 'arc2', 0.85 * fade)
  },
}

/* ---------- DAREDEVIL: senso radar, bastone, pioggia sui tetti ---------- */
/** Bastone: un segmento corto e spesso che ruota attorno al suo centro. */
function baton(g: G, cx: number, cy: number, rot: number, len: number, a: number) {
  const dx = Math.cos(rot) * len / 2, dy = Math.sin(rot) * len / 2
  glow(g, [cx - dx, cy - dy, cx + dx, cy + dy], 'red2', a, 4.5, 'gold2')
}
const kitchen: FX = {
  dur: 1.5, chars: '()|/\\:.',
  ambient(g) {
    const { x, w, h, t, prog, T, R } = g
    // senso radar: onde concentriche che si allargano di continuo dal bersaglio
    const M = Math.hypot(w, h) * 0.62, base = t * 0.2 + prog * 3
    const r0 = ((base) % 1) * M, r1 = ((base + 0.25) % 1) * M, r2 = ((base + 0.5) % 1) * M, r3 = ((base + 0.75) % 1) * M
    ring(g, T.x, T.y, r0, 'red2', 0.24 * (1 - r0 / M), 1.6); ring(g, T.x, T.y, r1, 'red2', 0.24 * (1 - r1 / M), 1.6)
    ring(g, T.x, T.y, r2, 'red2', 0.24 * (1 - r2 / M), 1.6); ring(g, T.x, T.y, r3, 'red2', 0.24 * (1 - r3 / M), 1.6)
    disc(g, T.x, T.y, R * 0.5, 'red', 0.08)
    // pioggia fitta e quasi verticale: le gocce toccate da un'onda si accendono (è così che "vede")
    for (let k = 0; k < 2; k++) {
      x.beginPath()
      for (let i = 0; i < 72; i++) {
        const sp = 0.6 + hash(i + 3) * 0.8, y = ((hash(i + 1) * h + t * 520 * sp + prog * h * 1.5) % (h + 60)) - 30
        const sx = hash(i) * w - y * 0.05, d = Math.hypot(sx - T.x, y - T.y)
        const lit = Math.abs(d - r0) < 24 || Math.abs(d - r1) < 24 || Math.abs(d - r2) < 24 || Math.abs(d - r3) < 24
        if (lit !== !!k) continue
        x.moveTo(sx, y); x.lineTo(sx - 1.4 * sp, y + 26 * sp)
      }
      x.strokeStyle = g.c(k ? 'arc2' : 'arc', k ? 0.5 : 0.07); x.lineWidth = k ? 1.5 : 1; x.stroke()
    }
    // i tetti del quartiere, solo il contorno, con qualche finestra accesa
    for (let k = 0; k < 2; k++) {
      let bx = -130 - prog * 80
      x.beginPath()
      if (!k) x.moveTo(bx, h)
      for (let i = 0; bx < w + 20 && i < 40; i++) {
        const bw = 60 + hash(i * 1.9 + 2) * 90, top = h - h * (0.07 + hash(i * 2.3 + 1) * 0.17)
        if (k) { x.rect(bx + bw * (0.18 + 0.5 * hash(i + 7)), top + 14 + hash(i + 9) * 30, 5, 7); if (i % 3 === 0) x.rect(bx + bw * 0.5, top - 16, 1.5, 16) }
        else { x.lineTo(bx, top); x.lineTo(bx + bw, top) }
        bx += bw
      }
      if (k) { x.fillStyle = g.c('gold', 0.22); x.fill() }
      else { x.lineTo(bx, h); x.lineJoin = 'miter'; x.strokeStyle = g.c('red2', 0.26); x.lineWidth = 1.2; x.stroke() }
    }
  },
  burst(g, a, r) {
    const { x, O, T, F } = g
    // ping del radar: onde fitte e spezzate dal bersaglio
    for (let k = 0; k < (g.lo ? 2 : 5); k++) {
      const q = ph(a, k * 0.07, 0.55 + k * 0.07)
      if (q <= 0 || q >= 1) continue
      const rr = eo(q) * (150 + k * 95), a0 = r(k) * TAU + q * 0.6 * (k % 2 ? 1 : -1), al = (1 - q * q) * 0.9, lw = 3.6 - k * 0.4
      for (let j = 0; j < 3; j++) ring(g, T.x, T.y, rr, k ? 'red2' : 'arc2', al, lw, a0 + j * (TAU / 3), a0 + j * (TAU / 3) + (TAU / 3) * 0.76)
    }
    // il bastone parte dal nodo col suo cavo, ruotando
    const fly = eo(ph(a, 0.06, 0.34))
    if (a < 0.34 && fly > 0) {
      const hx = lerp(O.x, T.x, fly), hy = lerp(O.y, T.y, fly) - Math.sin(Math.PI * fly) * 70
      x.beginPath(); x.moveTo(O.x, O.y); x.quadraticCurveTo(lerp(O.x, hx, 0.5), Math.max(O.y, hy) + 46 * (1 - fly), hx, hy)
      x.strokeStyle = g.c('arc', 0.55); x.lineWidth = 1; x.stroke()
      baton(g, hx, hy, a * 60, 54, 1)
    }
    // impatto: stella a punte irregolari, poi il bastone schizza via
    const im = ph(a, 0.34, 0.8)
    if (im > 0 && im < 1) {
      const rr = F.h * (0.42 + 0.5 * eo(im)) + 40
      if (!g.lo) disc(g, T.x, T.y, 190, 'arc2', 0.75 * (1 - im) ** 2)
      x.beginPath(); spikes(x, T.x, T.y, rr, 9, r(5) * TAU, 0.52)
      if (!g.lo) { x.fillStyle = g.c('red2', 0.22 * (1 - im)); x.fill() }
      x.lineJoin = 'miter'; x.strokeStyle = g.c('gold', 0.9 * (1 - im * im)); x.lineWidth = 3; x.stroke()
      if (!g.lo) {
        x.beginPath(); spikes(x, T.x, T.y, rr * 1.25, 7, r(6) * TAU, 0.62)
        x.strokeStyle = g.c('red2', 0.85 * (1 - im)); x.lineWidth = 2; x.stroke()
      }
      const an = -0.9 - r(7) * 0.7, d = eo(im) * 430
      baton(g, T.x + Math.cos(an) * d, T.y + Math.sin(an) * d, a * 60, 54, 1 - im)
    }
    label(g, 'SENSO RADAR // BERSAGLIO', T.x + 60, T.y + 160, 'arc', 0.85 * (1 - ph(a, 0.6, 1)))
  },
}

export const FXS: Record<string, FX> = { stark, doom, hulk, thor, hydra, shield, thanos, thunderbolts, witch, cap, wakanda, quantum, ultron, kitchen }
/** Stile delle cinque fasi: prima quello proprio del mazzo, poi quello ereditato (campo `fx`), poi Stark. */
export const playStyle = (deckId: string, fx?: string) => (FXS[deckId] ? deckId : fx && FXS[fx] ? fx : 'stark')

/* ---------- scroll veloce (comune a tutti i mazzi, colori del mazzo) ---------- */

/** Linee di velocità verticali in parallasse: scorrono con lo scroll, la coda segue la direzione. */
export function speedLines(g: G, vel: number, spd: number, acc: number) {
  if (spd < 0.03) return
  const { x, w, h } = g
  const H = h * 1.4, dir = vel >= 0 ? 1 : -1
  const keys: PalKey[] = ['arc', 'red2', 'gold']
  for (let k = 0; k < 3; k++) {
    x.beginPath()
    for (let i = k; i < 60; i += 3) {
      const par = 0.4 + hash(i + 2) * 1.2
      const y = (((hash(i + 1) * H - acc * par) % H) + H) % H - h * 0.2
      const L = 30 + hash(i + 3) * 60 + spd * 340 * par
      const sx = hash(i) * w
      x.moveTo(sx, y); x.lineTo(sx, y + L * dir)
    }
    x.strokeStyle = g.c(keys[k], spd * (k === 2 ? 0.22 : 0.38)); x.lineWidth = k === 0 ? 1.6 : 1; x.stroke()
  }
}

/** Finale della combo: raggiera, doppio anello e "×N" grande sopra il ventaglio (anche nell'eco ASCII). */
export function comboFX(g: G, a: number, n: number, r: Rnd) {
  const { x, T, F, R } = g
  const p = eo(ph(a, 0, 0.5)), out = 1 - ph(a, 0.45, 1)
  if (out <= 0) return
  x.beginPath()
  for (let i = 0; i < 48; i++) {
    const an = (i / 48) * TAU + r(i) * 0.1, d0 = 70 + p * R * 0.7, d1 = d0 + 30 + r(i + 50) * 170 * (1 - p * 0.6)
    x.moveTo(T.x + Math.cos(an) * d0, T.y + Math.sin(an) * d0); x.lineTo(T.x + Math.cos(an) * d1, T.y + Math.sin(an) * d1)
  }
  x.strokeStyle = g.c('gold', 0.55 * out); x.lineWidth = 2; x.stroke()
  ring(g, T.x, T.y, p * R * 1.6, 'gold', 0.8 * out, 3)
  ring(g, T.x, T.y, p * R * 1.15, 'arc', 0.6 * out, 1.5)
  const s = 1 + (1 - eo(ph(a, 0, 0.35))) * 0.9
  x.save(); x.translate(T.x, Math.max(80, F.y - 72)); x.scale(s, s)
  x.textAlign = 'center'; x.textBaseline = 'middle'
  x.font = '900 96px Anton, "Arial Narrow", Impact, sans-serif'
  const txt = 'COMBO ×' + n
  if (g.lo) { x.fillStyle = g.c('gold', out); x.fillText(txt, 0, 0) }
  else {
    x.fillStyle = g.c('gold', 0.14 * out); x.fillText(txt, 0, 0)
    x.lineWidth = 2; x.strokeStyle = g.c('gold2', 0.9 * out); x.strokeText(txt, 0, 0)
  }
  x.restore()
}

/* ---------- MOSSA COMBINATA (scroll veloce in avanti): un colpo unico a tema che attraversa lo schermo ----------
   a = 0..1 sulla durata fissa della mossa: 0-0.42 carica, 0.4-0.58 colpo, 0.56 impatto, poi si posa. */
export const SUPER_HIT = 0.56
export function superMove(g: G, kind: string, a: number, n: number, r: Rnd) {
  const { x, O, T, F, w, h } = g
  const ch = ph(a, 0, 0.42), f = eo(ph(a, 0.4, 0.58)), hit = ph(a, SUPER_HIT, 1), k = 1 - ph(a, 0.6, 0.95)
  const C: Pt = kind === 'thor' ? { x: T.x, y: -30 }
    : kind === 'hulk' ? { x: T.x, y: lerp(-90, T.y, eo(ph(a, 0.25, SUPER_HIT))) }
    : kind === 'shield' ? { x: w * 0.14, y: h * 0.1 }
    : kind === 'thanos' ? T : O
  // carica: il colpo si concentra nel punto di partenza
  if (a < 0.6) {
    const q = a < 0.42 ? ch : 1 - ph(a, 0.42, 0.6)
    disc(g, C.x, C.y, 24 + 120 * q, kind === 'thanos' ? 'gold' : 'arc', 0.9 * q)
    ring(g, C.x, C.y, 20 + 150 * (1 - ch), 'gold', 0.8 * q, 2)
    x.beginPath()
    for (let i = 0; i < 18; i++) {
      const an = r(i + 300) * TAU, d = (1 - eo(ch)) * (90 + r(i + 330) * 160) + 14
      x.moveTo(C.x + Math.cos(an) * d, C.y + Math.sin(an) * d); x.lineTo(C.x + Math.cos(an) * (d + 18), C.y + Math.sin(an) * (d + 18))
    }
    x.strokeStyle = g.c('arc2', 0.7 * q); x.lineWidth = 2; x.stroke()
  }
  // il colpo: attraversa lo schermo e prende tutto
  if (a > 0.4 && k > 0) {
    switch (kind) {
      case 'stark': {
        const dx = T.x - O.x, dy = T.y - O.y, L = Math.hypot(dx, dy) || 1, ex = O.x + (dx / L) * w * 1.6, ey = O.y + (dy / L) * w * 1.6
        glow(g, [O.x, O.y, lerp(O.x, ex, f), lerp(O.y, ey, f)], 'arc', k, 8 + 18 * k, 'arc2')
        glow(g, [O.x, O.y - 18, lerp(O.x, ex, f), lerp(O.y, ey, f) - 18], 'gold', 0.5 * k, 2)
        glow(g, [O.x, O.y + 18, lerp(O.x, ex, f), lerp(O.y, ey, f) + 18], 'gold', 0.5 * k, 2)
        break
      }
      case 'doom': {
        const cr = Math.floor(a * 16)
        for (let i = 0; i < 5; i++) glow(g, part(bolt(r, cr * 31 + i * 7, O.x, O.y, w + 30, T.y + (i - 2) * 110, 18, 70), f), 'red2', 0.9 * k, 2.6)
        break
      }
      case 'hulk': {
        const y = Math.min(h - 20, F.y + F.h + 24), sp = eo(hit) * w
        if (hit > 0) { glow(g, [T.x - sp, y, T.x + sp, y], 'red2', k, 6, 'arc2'); glow(g, [T.x - sp * 0.8, y + 14, T.x + sp * 0.8, y + 14], 'gold', 0.6 * k, 2) }
        break
      }
      case 'thor': {
        const p = bolt(r, 11, T.x + (r(1) - 0.5) * 120, -20, T.x, T.y, 26, 90)
        const fk = a < 0.75 && Math.floor(a * 30) % 4 === 0 ? 0.4 : 1
        glow(g, part(p, f), 'arc', k * fk, 9, 'arc2')
        for (let b = 0; b < 4; b++) {
          const m = 2 * (6 + b * 4)
          glow(g, part(bolt(r, 50 + b * 9, p[m], p[m + 1], p[m] + (r(b + 60) - 0.5) * 420, p[m + 1] + 80 + r(b + 70) * 200, 9, 30), f), 'arc', 0.6 * k * fk, 2, 'arc2')
        }
        break
      }
      case 'hydra': {
        for (let i = 0; i < 12; i++) {
          const side = i % 3, bx = side === 0 ? -20 : side === 1 ? w + 20 : r(i) * w, by = side === 2 ? h + 20 : r(i + 20) * h
          const mx = lerp(bx, T.x, 0.5) + (r(i + 40) - 0.5) * 300, my = lerp(by, T.y, 0.5) + (r(i + 60) - 0.5) * 300
          const p: number[] = []
          for (let j = 0; j <= 12; j++) { const u = j / 12, v = 1 - u; p.push(v * v * bx + 2 * v * u * mx + u * u * T.x, v * v * by + 2 * v * u * my + u * u * T.y) }
          glow(g, part(p, f), i % 4 ? 'red2' : 'gold', 0.85 * k, 2.4)
        }
        break
      }
      case 'shield': {
        for (let i = 0; i < 5; i++) {
          const tx = T.x + (i - 2) * 95, ty = T.y + (r(i) - 0.5) * 40
          glow(g, [C.x, C.y, lerp(C.x, tx, f), lerp(C.y, ty, f)], 'arc', k, 3.5, 'arc2')
          if (f >= 1) brackets(g, tx, ty, 26, 'gold', k, 2)
        }
        break
      }
      case 'thanos': {
        const fx0 = lerp(-60, w + 60, f)
        for (let i = 0; i < 150; i++) {
          const px = fx0 - r(i) * 220, py = r(i + 200) * h
          x.fillStyle = g.c(i % 3 ? 'gold' : 'arc2', 0.8 * k * (1 - r(i) * 0.7)); x.fillRect(px, py, 3, 3)
        }
        glow(g, [fx0, 0, fx0, h], 'gold', 0.5 * k, 3, 'gold2')
        break
      }
      case 'thunderbolts': {
        const ex = lerp(O.x, w + 40, f), ey = lerp(O.y, T.y, f), bw = 22 + 30 * k
        const dx = ex - O.x, dy = ey - O.y, L = Math.hypot(dx, dy) || 1, nx = (-dy / L) * bw, ny = (dx / L) * bw
        if (!g.lo) {
          x.globalCompositeOperation = 'destination-out'
          x.beginPath(); x.moveTo(O.x + nx, O.y + ny); x.lineTo(ex + nx, ey + ny); x.lineTo(ex - nx, ey - ny); x.lineTo(O.x - nx, O.y - ny); x.closePath()
          x.fillStyle = `rgba(0,0,0,${0.9 * k})`; x.fill()
          x.globalCompositeOperation = 'lighter'
        }
        glow(g, [O.x + nx, O.y + ny, ex + nx, ey + ny], 'arc', k, 2.5, 'arc2')
        glow(g, [O.x - nx, O.y - ny, ex - nx, ey - ny], 'arc', k, 2.5, 'arc2')
        break
      }
      case 'cap': {
        // il disco attraversa lo schermo rimbalzando sui bordi
        const pp = part([O.x, O.y, lerp(O.x, T.x, 0.4), 16, lerp(O.x, T.x, 0.75), h - 16, T.x, T.y, w + 60, T.y - 220], f)
        glow(g, pp, 'red2', 0.9 * k, 6, 'gold2')
        capDisc(g, pp[pp.length - 2], pp[pp.length - 1], 36, a * 50, k)
        break
      }
      case 'wakanda': {
        // il balzo: cinque artigli che spazzano tutto lo schermo
        for (let i = 0; i < 5; i++) {
          const y1 = T.y + (i - 2) * 74
          claw(g, O.x, O.y + (i - 2) * 6, w + 60, y1, -70, 22, f, 'red2', 0.3 * k)
          claw(g, O.x, O.y + (i - 2) * 6, w + 60, y1, -70, 7, f, 'arc2', 0.95 * k)
        }
        break
      }
      case 'quantum': {
        // parte grande e si rimpicciolisce in volo: all'impatto torna gigante
        glow(g, [O.x, O.y, lerp(O.x, T.x, f), lerp(O.y, T.y, f)], 'arc', 0.6 * k, 1.6)
        x.beginPath()
        for (let j = 0; j <= 9; j++) {
          const u = j / 9
          if (u > f) break
          ngon(x, lerp(O.x, T.x, u), lerp(O.y, T.y, u), 3 + 52 * (1 - u) ** 2, 6, u * 5 + a * 4)
        }
        x.strokeStyle = g.c('red2', 0.85 * k); x.lineWidth = 2; x.stroke()
        break
      }
      case 'ultron': {
        // lo sciame attraversa lo schermo in formazione e converge sul bersaglio
        for (let q = 0; q < 2; q++) {
          x.beginPath()
          for (let i = 0; i < 14; i++) {
            const u = f * (0.7 + r(i + 9) * 0.3), hx = lerp(-20, w + 40, u), c2 = Math.min(1, u * 1.5)
            const hy = lerp(h * (0.08 + r(i) * 0.84), T.y + (i - 6.5) * 16, c2)
            if (q) x.rect(hx - 3, hy - 3, 6, 6)
            else { x.moveTo(hx - 190, lerp(h * (0.08 + r(i) * 0.84), T.y + (i - 6.5) * 16, Math.max(0, c2 - 0.2))); x.lineTo(hx, hy) }
          }
          if (q) { x.fillStyle = g.c('gold2', k); x.fill() }
          else { x.lineCap = 'butt'; x.strokeStyle = g.c('red2', 0.8 * k); x.lineWidth = 3; x.stroke(); x.strokeStyle = g.c('arc2', 0.7 * k); x.lineWidth = 1; x.stroke() }
        }
        break
      }
      case 'kitchen': {
        // il cavo si aggancia in alto e il colpo arriva in pendolo
        const ax = lerp(O.x, T.x, 0.62), ay = -20, rr = Math.hypot(T.x - ax, T.y - ay)
        const a0 = Math.atan2(O.y - ay, O.x - ax), a1 = Math.atan2(T.y - ay, T.x - ax) - 0.5, ah = lerp(a0, a1, f)
        const hx = ax + Math.cos(ah) * rr, hy = ay + Math.sin(ah) * rr
        ring(g, ax, ay, rr, 'red2', 0.5 * k, 7, ah, a0)
        ring(g, ax, ay, rr, 'arc2', 0.9 * k, 2, ah, a0)
        glow(g, [ax, ay, hx, hy], 'arc', 0.7 * k, 1.2)
        baton(g, hx, hy, a * 50, 70, k)
        break
      }
      case 'witch': {
        for (let s2 = 0; s2 < 3; s2++) {
          const p: number[] = []
          for (let j = 0; j <= 48; j++) {
            const u = j / 48, xx = lerp(O.x, w + 30, u)
            p.push(xx, lerp(O.y, T.y, Math.min(1, u * 1.6)) + Math.sin(u * 16 + a * 24 + s2 * 2.1) * (40 + s2 * 22) * Math.sin(Math.PI * Math.min(1, u * 1.2)))
          }
          glow(g, part(p, f), s2 === 1 ? 'gold' : 'red2', 0.85 * k, s2 === 1 ? 1.6 : 3, s2 === 1 ? 'gold2' : 'arc2')
        }
        break
      }
    }
  }
  // impatto: lampo, onde, scritta della combo
  if (a >= SUPER_HIT) {
    const fl = (1 - ph(a, SUPER_HIT, 0.72)) ** 2
    if (fl > 0 && !g.lo) { x.fillStyle = g.c('arc2', 0.2 * fl); x.fillRect(0, 0, w, h) }
    disc(g, T.x, T.y, 140 + 260 * eo(hit), 'arc2', 0.75 * (1 - hit))
    ring(g, T.x, T.y, eo(hit) * Math.max(w, h) * 0.75, 'gold', 0.8 * (1 - hit), 4 * (1 - hit) + 1)
    ring(g, T.x, T.y, eo(ph(hit, 0.1, 1)) * Math.max(w, h) * 0.55, 'arc', 0.6 * (1 - hit), 2)
    if (n >= 2) comboFX(g, ph(a, 0.5, 1), n, r)
  }
}
export const superShake = (a: number) => (a >= SUPER_HIT ? 18 * (1 - ph(a, SUPER_HIT, 0.85)) ** 2 : 0)

/* Primitive condivise con l'Arena (src/arena/ui/moves.ts): solo esportate, nessun cambio di comportamento. */
export { ph, eo, lerp, poly, glow, ring, disc, bolt, part, star, brackets, label, tentacle, voidBlot, wobble, ngon, spikes, capDisc, claw, eyeSlit, baton }
