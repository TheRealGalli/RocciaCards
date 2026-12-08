/* Seconda riga del titolo della hero: entrata ASCII a tema, una variante per mazzo.
   Il testo vero è sempre nel DOM (stato finale e ripiego). Sopra, un canvas compone le lettere con i glifi del mazzo
   dentro la sagoma del font (maschera Anton), le "solidifica" cella per cella, dà il colpo finale e poi sparisce.
   Robustezza: durata fissa sul tempo reale (performance.now), una sola corsa per montaggio, font atteso al massimo 300 ms,
   scheda nascosta / ridimensionamento / smontaggio = stato finale subito; un'animazione CSS di sicurezza mostra comunque
   il testo e nasconde il canvas anche se il JavaScript si ferma. Glifi, colori e idee da EngineFX. */
import { useEffect, useRef, useState } from 'react'
import { THEME } from '../data'
import { BLOCKS, GEMS, deckFX, bump, c01, eo, hash, loadFonts, win, type Col } from './EngineFX'
import './HeroTitleFX.css'

const DUR = 1300          // ms, durata fissa dell'entrata
const START = 100         // ms, come il delay di SplitText della riga 1: le due righe partono insieme
const FONT_WAIT = 300     // ms, attesa massima del font
const S = 0.74            // colpo finale (frazione della durata)
const SHOW = 0.88         // il testo vero torna visibile (dissolvenza CSS), il canvas sfuma fino a 1
const PI = Math.PI, TAU = PI * 2
const MOBILE = '(max-width: 760px)'

const COLS: Col[] = ['arc', 'arc2', 'gold', 'gold2', 'red', 'red2', 'white', 'gem0', 'gem1', 'gem2', 'gem3', 'gem4', 'gem5']

type Cell = {
  x: number; y: number                    // centro (px css nel canvas)
  dx: number; dy: number; dw: number; dh: number  // rettangolo in pixel del dispositivo (interi: niente cuciture)
  nx: number; ny: number; h: number; row: number
  g: boolean                              // cella abbastanza piena da ospitare un glifo
  ta: number; tl: number; ts: number      // compare, arriva al suo posto, diventa pieno
}

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function HeroTitleFX({ text, deck, color = THEME.red2 }: { text: string; deck: string; color?: string }) {
  const rootRef = useRef<HTMLSpanElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)
  const baseRef = useRef<HTMLSpanElement>(null)
  const canRef = useRef<HTMLCanvasElement>(null)
  const [live] = useState(() => !reduced())            // deciso una volta al montaggio
  const [shown, setShown] = useState<'' | 'fade' | 'now'>('')   // testo vero di nuovo visibile: in dissolvenza o di colpo

  useEffect(() => {
    const root = rootRef.current, txt = textRef.current, baseEl = baseRef.current, canvas = canRef.current
    if (!live || !root || !txt || !baseEl || !canvas) return
    const mount = performance.now()
    let dead = false, raf = 0, shown = false
    const timers: number[] = []
    const W0 = window.innerWidth

    const stop = () => {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      timers.forEach(clearTimeout)
      timers.length = 0
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVis)
    }
    // stato finale: testo vero visibile, canvas svuotato e nascosto, nessun lavoro residuo
    const finish = () => {
      if (dead) return
      dead = true
      stop()
      canvas.width = canvas.height = 0
      canvas.style.display = 'none'
      setShown('now')     // stato finale garantito: opacità 1 senza dipendere da transizioni CSS (che a rAF fermo non avanzano)
    }
    const onResize = () => { if (window.innerWidth !== W0) finish() }
    const onVis = () => { if (document.visibilityState === 'hidden') finish() }
    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', onVis)
    if (document.visibilityState === 'hidden') { finish(); return () => { dead = true; stop() } }
    // scadenza dura sul tempo reale: anche se rAF rallenta o si ferma, a tempo scaduto arriva lo stato finale
    timers.push(window.setTimeout(finish, FONT_WAIT + START + DUR + 120))

    const fontsOk = Promise.race([
      Promise.all([document.fonts?.load('400 100px Anton'), loadFonts()]).then(() => true, () => false),
      new Promise<boolean>(r => timers.push(window.setTimeout(() => r(false), FONT_WAIT))),
    ])
    fontsOk.then(() => {
      if (dead) return
      if (document.fonts && !document.fonts.check('400 100px Anton')) return finish()   // font non pronto: solo testo
      try { begin() } catch { finish() }
    })

    const begin = () => {
      const light = !!window.matchMedia?.(MOBILE).matches
      const dpr = light ? 1 : Math.min(1.5, window.devicePixelRatio || 1)
      const cs = getComputedStyle(txt)
      const fs = parseFloat(cs.fontSize) || 100
      const wr = root.getBoundingClientRect(), tr = txt.getBoundingClientRect()
      const lineH = wr.height, tw = tr.width
      const base = baseEl.getBoundingClientRect().bottom - wr.top
      if (!tw || !lineH) return finish()
      const word = cs.textTransform === 'uppercase' ? text.toUpperCase() : text
      const padX = Math.round(fs * 0.32), padT = Math.round(fs * 0.55), padB = Math.round(fs * 0.3)
      const CW = Math.ceil(tw + padX * 2), CH = Math.ceil(lineH + padT + padB)
      const left = tr.left - wr.left - padX
      Object.assign(canvas.style, { left: `${left}px`, top: `${-padT}px`, width: `${CW}px`, height: `${CH}px` })
      canvas.width = Math.round(CW * dpr); canvas.height = Math.round(CH * dpr)
      const ctx = canvas.getContext('2d')
      if (!ctx) return finish()

      // ---- testo pieno (stato "solido") come bitmap: stesso font del DOM, larghezza adattata a quella vera ----
      const font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`
      const L = padX, yb = padT + base
      const paint = (c: CanvasRenderingContext2D, fill: string, k: number) => {
        c.font = font
        try { (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing } catch { /* opzionale */ }
        c.textBaseline = 'alphabetic'; c.textAlign = 'left'
        const mw = c.measureText(word).width || tw
        const sx = Math.min(1.12, Math.max(0.88, tw / mw))
        c.setTransform(k * sx, 0, 0, k, k * L, k * yb)
        c.fillStyle = fill; c.fillText(word, 0, 0)
        c.setTransform(1, 0, 0, 1, 0, 0)
      }
      const mk = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
      const solid = mk(canvas.width, canvas.height), white = mk(canvas.width, canvas.height)
      paint(solid.getContext('2d')!, color, dpr)
      paint(white.getContext('2d')!, '#ffffff', dpr)
      const probeCtx = solid.getContext('2d')!
      probeCtx.font = font
      const asc = probeCtx.measureText(word).actualBoundingBoxAscent || fs * 0.72
      const yt = yb - asc, cx = L + tw / 2, cy = (yt + yb) / 2, th = yb - yt
      const RX = tw / 2 + padX * 0.8          // raggio massimo orizzontale: niente dentro il canvas tocca il bordo

      // ---- maschera a celle (1 px = 1 px css) ----
      const mcan = mk(CW, CH), mx = mcan.getContext('2d', { willReadFrequently: true })!
      paint(mx, '#fff', 1)
      const md = mx.getImageData(0, 0, CW, CH).data
      const chC = Math.max(7, Math.min(light ? 18 : 15, fs / (light ? 9.5 : 14.5)))
      const dw = Math.max(4, Math.round(chC * 0.62 * dpr)), dh = Math.max(6, Math.round(chC * dpr))
      const ox = Math.floor((L - 2) * dpr), oy = Math.floor((yt - fs * 0.06) * dpr)
      const cols = Math.ceil((tw + 4) * dpr / dw), rows = Math.ceil((th + fs * 0.14) * dpr / dh)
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
        cells.push({ x, y, dx, dy, dw, dh, nx: c01((x - L) / tw), ny: c01((y - yt) / th), h: hash(q * 7.31 + r * 13.7 + text.length), row: r, g: cov > 0.45, ta: 0, tl: 0, ts: 0 })
      }
      if (!cells.length) return finish()

      // ---- tempi per mazzo ----
      const cfg = deckFX(deck)
      for (const c of cells) {
        const { nx, ny, h } = c
        let ta: number, tr2: number, hold: number
        switch (deck) {
          case 'stark': ta = 0.04 + nx * 0.4 + h * 0.04; tr2 = 0.04; hold = 0.16 + h * 0.05; break
          case 'doom': ta = 0.04 + (1 - ny) * 0.36 + h * 0.08; tr2 = 0.07; hold = 0.14 + h * 0.06; break
          case 'hulk': ta = h * 0.3 + (1 - ny) * 0.12 + nx * 0.04; tr2 = 0.17; hold = 0.05 + h * 0.07; break
          case 'thor': ta = 0.06 + nx * 0.38 + Math.abs(ny - 0.5) * 0.05 + h * 0.03; tr2 = 0.03; hold = 0.12 + h * 0.06; break
          case 'hydra': ta = h * 0.22 + nx * 0.22; tr2 = 0.2; hold = 0.06 + h * 0.06; break
          case 'shield': {
            const a = Math.atan2((c.y - cy) * 1.6, c.x - cx)            // angolo dal centro, a partire da "ore 12" in senso orario
            ta = 0.04 + (((a + PI / 2) % TAU + TAU) % TAU) / TAU * 0.5 + h * 0.02; tr2 = 0.03; hold = 0.12 + h * 0.05; break
          }
          case 'thanos': ta = h * 0.28 + nx * 0.1; tr2 = 0.26; hold = 0.04 + h * 0.06; break
          case 'thunderbolts': ta = hash(c.row * 3.1 + 1) * 0.34 + h * 0.1; tr2 = 0.12; hold = 0.07 + h * 0.06; break
          case 'witch': ta = h * 0.16 + nx * 0.08; tr2 = 0.36; hold = 0.04 + h * 0.06; break
          default: ta = nx * 0.4; tr2 = 0.05; hold = 0.15
        }
        c.ta = ta; c.tl = Math.min(0.66, ta + tr2); c.ts = Math.min(S - 0.02 - h * 0.03, c.tl + hold)
        if (!c.g) c.ts = Math.min(S - 0.02, Math.max(c.ts, c.tl + 0.05))
      }
      const gcells = cells.filter(c => c.g)
      const sparks = Array.from({ length: light ? 14 : 28 }, (_, i) => gcells[Math.floor(hash(i * 5.3 + 2) * gcells.length)] ?? cells[0])

      // ---- atlas dei glifi: solo quelli che esistono davvero nel font mono (come EngineFX) ----
      const probe = mk(1, 1).getContext('2d')!
      probe.font = "500 100px 'JetBrains Mono', serif"
      const has = (ch: string) => BLOCKS.includes(ch) || Math.abs(probe.measureText(ch).width - 60) < 0.6
      let glyphs = [...cfg.glyphs].filter(has)
      if (glyphs.length < 3) glyphs = [...'#*+=:']
      const extra = [...new Set([...'0123456789ABCDEFx+-=|/\\*#.:', ...cfg.sigil, ...BLOCKS])].filter(has)
      const all = [...new Set([...glyphs, ...extra])]
      const gi = new Map(all.map((ch, i) => [ch, i]))
      const s = Math.ceil(dh * 1.25)
      const theme = THEME as unknown as Record<string, string>
      const hex: Record<Col, string> = { arc: theme.arc, arc2: theme.arc2, gold: theme.gold, gold2: theme.gold2, red: theme.red, red2: theme.red2, white: '#ffffff', gem0: GEMS[0], gem1: GEMS[1], gem2: GEMS[2], gem3: GEMS[3], gem4: GEMS[4], gem5: GEMS[5] }
      const atlas = mk(all.length * s, COLS.length * s), ax = atlas.getContext('2d')!
      ax.textAlign = 'center'; ax.textBaseline = 'middle'; ax.font = `500 ${Math.round(dh * 0.86)}px 'JetBrains Mono', monospace`
      COLS.forEach((k, r) => {
        ax.fillStyle = hex[k]
        all.forEach((ch, i) => {
          const b = BLOCKS.indexOf(ch)
          if (b >= 0) { ax.globalAlpha = (b + 1) / 4; ax.fillRect(i * s + (s - dw) / 2, r * s + (s - dh) / 2, dw, dh); ax.globalAlpha = 1 }
          else ax.fillText(ch, i * s + s / 2, r * s + s / 2 + 1)
        })
      })
      const glowOf = (k: Col) => {
        const g = mk(64, 64), x = g.getContext('2d')!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
        gr.addColorStop(0, hex[k]); gr.addColorStop(0.35, hex[k] + '66'); gr.addColorStop(1, hex[k] + '00')
        x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return g
      }
      const glows: Partial<Record<Col, HTMLCanvasElement>> = {}

      // ---- primitive (coordinate css nel canvas) ----
      let shX = 0, shY = 0
      const css = () => ctx.setTransform(dpr, 0, 0, dpr, Math.round(shX * dpr), Math.round(shY * dpr))
      const G = (ch: string, k: Col, x: number, y: number, a: number) => {
        if (a <= 0.01) return
        const i = gi.get(ch); if (i == null) return
        ctx.globalAlpha = a > 1 ? 1 : a
        ctx.drawImage(atlas, i * s, COLS.indexOf(k) * s, s, s, x - s / dpr / 2, y - s / dpr / 2, s / dpr, s / dpr)
      }
      const GL = (x: number, y: number, rx: number, ry: number, k: Col, a: number) => {
        if (a <= 0.01) return
        const g = glows[k] ?? (glows[k] = glowOf(k))
        ctx.globalAlpha = a > 1 ? 1 : a; ctx.drawImage(g, x - rx, y - ry, rx * 2, ry * 2)
      }
      const line = (p: number[], k: Col, a: number, lw: number) => {
        if (a <= 0.01 || p.length < 4) return
        ctx.globalAlpha = a > 1 ? 1 : a; ctx.strokeStyle = hex[k]; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.stroke()
      }
      const ell = (x: number, y: number, rx: number, ry: number, k: Col, a: number, lw: number, wob = 0, ph = 0) => {
        if (a <= 0.01 || rx <= 0) return
        ctx.globalAlpha = a > 1 ? 1 : a; ctx.strokeStyle = hex[k]; ctx.lineWidth = lw
        ctx.beginPath()
        for (let j = 0; j <= 40; j++) { const t = (j / 40) * TAU, w = 1 + wob * Math.sin(t * 5 + ph); const X = x + Math.cos(t) * rx * w, Y = y + Math.sin(t) * ry * w; if (j) ctx.lineTo(X, Y); else ctx.moveTo(X, Y) }
        ctx.stroke()
      }
      const pick = (h: number) => glyphs[Math.floor(h * glyphs.length) % glyphs.length]
      const bolt = (p: number[], a: number) => { line(p, cfg.main, a * 0.3, Math.max(6, fs * 0.05)); line(p, cfg.hot, a, Math.max(1.5, fs * 0.012)) }

      // ---- posizione in volo prima di arrivare (varianti con traiettoria) ----
      const fly = (c: Cell, p: number, t: number): [number, number] => {
        const e = eo(p)
        switch (deck) {
          case 'hulk': { const d = (th * 1.1 + c.h * th * 0.6) * (1 - p * p); return [c.x, c.y - d] }                // cade (accelera)
          case 'hydra': { const d = (1 - e) * (fs * 0.9 + c.h * fs); return [c.x - d, c.y + Math.sin(c.h * 9 + t * 16 + c.nx * 4) * fs * 0.22 * (1 - e)] }
          case 'thanos': return [c.x + (1 - e) * (fs * 0.5 + c.h * fs * 1.1), c.y - (1 - e) * (fs * 0.3 + hash(c.h * 9) * fs * 0.6)]
          case 'thunderbolts': return [c.x + (hash(c.row * 1.7 + Math.floor(t * 26)) - 0.5) * fs * 0.9 * (1 - e), c.y]
          case 'witch': return [c.x + Math.sin(c.ny * 7 + t * 18 + c.h * 3) * fs * 0.38 * (1 - e), c.y + Math.cos(c.nx * 9 + t * 14) * fs * 0.25 * (1 - e)]
          case 'doom': return [c.x, c.y + (1 - e) * fs * 0.08]
          default: return [c.x, c.y]
        }
      }
      const glyphCol = (c: Cell): Col => {
        if (deck === 'thanos' && c.h > 0.9) return COLS[7 + Math.floor(c.h * 60) % 6]
        return c.h > 0.82 ? cfg.alt : cfg.main
      }

      // ---- fondo per mazzo (prima e durante la composizione) ----
      const pre = (t: number) => {
        switch (deck) {
          case 'stark': { // scansione HUD da sinistra a destra con reticolo e lettura esadecimale
            const f = L - 8 + (tw + 16) * win(t, 0.04, 0.46), a = bump(t, 0.02, 0.62)
            line([f, yt - fs * 0.16, f, yb + fs * 0.14], 'arc', a * 0.25, fs * 0.05); line([f, yt - fs * 0.16, f, yb + fs * 0.14], 'arc2', a, 1.5)
            const hx = '0x' + Math.floor(hash(Math.floor(t * 30)) * 65535).toString(16).toUpperCase().padStart(4, '0')
            ;[...hx].forEach((ch, i) => G(ch, 'arc2', f + 8 + i * dw / dpr, yt - fs * 0.22, a))
            const d = fs * 0.28 * (1 - eo(win(t, 0, S))), arm = fs * 0.12, ra = t < S ? 0.85 : 0.85 * (1 - win(t, S + 0.06, 0.95))
            const x0 = L - fs * 0.08 - d, x1 = L + tw + fs * 0.08 + d, y0 = yt - fs * 0.08 - d * 0.6, y1 = yb + fs * 0.08 + d * 0.6
            const k: Col = t > S && t < S + 0.06 ? 'white' : 'arc'
            line([x0, y0 + arm, x0, y0, x0 + arm, y0], k, ra, 2); line([x1 - arm, y0, x1, y0, x1, y0 + arm], k, ra, 2)
            line([x0, y1 - arm, x0, y1, x0 + arm, y1], k, ra, 2); line([x1 - arm, y1, x1, y1, x1, y1 - arm], k, ra, 2)
            break
          }
          case 'doom': { // sigillo di rune che ruota, fronte che sale dal basso
            const a = bump(t, 0, 0.96) * 0.8, n = light ? 22 : 34, rx = RX * (0.72 + 0.12 * eo(t)) * (1 + 0.16 * eo(win(t, S, 1))), ry = th * 0.78 * (1 + 0.5 * eo(win(t, S, 1)))
            for (let i = 0; i < n; i++) { const g = (i / n) * TAU + t * 2.2; G(cfg.sigil[i % cfg.sigil.length], i % 6 ? cfg.main : 'white', cx + Math.cos(g) * rx, cy + Math.sin(g) * ry, a * (t > S ? 1 - win(t, S, 1) : 1)) }
            const fy = yb - th * win(t, 0.04, 0.46)
            line([L - fs * 0.1, fy, L + tw + fs * 0.1, fy], cfg.main, bump(t, 0.03, 0.5) * 0.7, 1.5)
            break
          }
          case 'thor': { // fulmine orizzontale che attraversa e accende le lettere
            const a = bump(t, 0.05, 0.56), hx = L - fs * 0.15 + (tw + fs * 0.3) * win(t, 0.06, 0.46), fl = Math.floor(t * 40)
            if (a > 0.01) {
              const p: number[] = [], N = 12
              for (let i = 0; i <= N; i++) { const x = L - fs * 0.15 + (hx - L + fs * 0.15) * (i / N); p.push(x, cy + (i && i < N ? (hash(fl * 3 + i) - 0.5) * th * 0.5 : 0)) }
              bolt(p, a)
              GL(hx, cy, fs * 0.35, fs * 0.35, cfg.main, a * 0.35)
            }
            break
          }
          case 'hydra': { // raffica di traccianti
            for (let k = 0; k < 5; k++) {
              const u = win(t, 0.04 + k * 0.08, 0.3 + k * 0.08); if (u <= 0 || u >= 1) continue
              const x = L - fs * 0.3 + (tw + fs * 0.6) * u, y = yt + th * (0.15 + hash(k * 3.3) * 0.7)
              GL(x, y, fs * 0.16, fs * 0.1, 'gold', 0.7)
              for (let j = 0; j < 4; j++) G('=', j ? 'gold' : 'gold2', x - j * dw / dpr, y, 1 - j * 0.22)
            }
            break
          }
          case 'shield': { // radar che spazza e rivela
            const a = bump(t, 0, 0.92), R = RX, sw = -PI / 2 + TAU * win(t, 0.04, 0.54)
            for (let k = 1; k <= 3; k++) ell(cx, cy, (R * k) / 3, (R * k) / 3 * 0.55, 'arc', a * 0.3, 1)
            if (t < 0.56) line([cx, cy, cx + Math.cos(sw) * R, cy + Math.sin(sw) * R * 0.55], 'arc2', a * 0.9, 2)
            const step = fs * 0.22
            for (let gx = -4; gx <= 4; gx++) for (let gy = -2; gy <= 2; gy++) {
              const px = cx + gx * step * 1.4, py = cy + gy * step
              const ang = Math.atan2((py - cy) / 0.55, px - cx), dd = ((sw - ang) % TAU + TAU) % TAU
              G('+', 'arc', px, py, (0.12 + 0.6 * Math.max(0, 1 - dd / 1.2)) * a * (t < 0.56 ? 1 : 0.5))
            }
            break
          }
          case 'thanos': { // sei gemme in orbita, che al colpo si chiudono a pugno
            const a = bump(t, 0, 0.86), close = eo(win(t, 0.5, S))
            for (let k = 0; k < 6; k++) {
              const g = (k / 6) * TAU + t * 5, rx = tw * 0.55 * (1 - close * 0.85), ry = th * 0.6 * (1 - close * 0.85)
              const x = cx + Math.cos(g) * rx, y = cy + Math.sin(g) * ry, kc = COLS[7 + k]
              GL(x, y, fs * 0.12, fs * 0.12, kc, a); G('*', kc, x, y, a)
            }
            break
          }
          case 'thunderbolts': { // fette glitch nero/giallo
            const a = bump(t, 0, 0.7)
            if (a > 0.01) for (let k = 0; k < (light ? 5 : 9); k++) {
              const f = Math.floor(t * 22), y = yt - fs * 0.05 + hash(k + f * 1.3) * (th + fs * 0.1), w = fs * (0.3 + hash(k * 3 + f) * 1.4), x = L - fs * 0.2 + hash(k * 7 + f * 2.1) * (tw + fs * 0.4) - w / 2
              ctx.globalAlpha = a * 0.8; ctx.fillStyle = k % 2 ? hex.arc : '#000'; ctx.fillRect(x, y, w, Math.max(2, fs * (0.015 + hash(k + f) * 0.05)))
            }
            break
          }
          case 'witch': { // anelli del caos che si raddrizzano
            const e = eo(win(t, 0, S))
            for (let k = 0; k < 3; k++) {
              const r = (RX - k * fs * 0.1) * (0.86 - 0.3 * e)
              ell(cx, cy, r, r * 0.42, k ? 'red2' : 'gold2', bump(t, 0, 0.8) * 0.6, 1.5, 0.15 * (1 - e), t * 14 + k * 2)
            }
            break
          }
        }
      }

      // ---- colpo finale ----
      const strike = (t: number) => {
        const k = win(t, S, 1), fa = 1 - win(t, S, S + 0.11)
        GL(cx, cy, RX, th / 2 + Math.min(padT, padB) * 0.85, cfg.hot, (1 - k) * (cfg.hot === 'white' ? 0.18 : 0.3))
        for (let i = 0; i < sparks.length; i++) {
          const c = sparks[i], h = hash(i * 3.7 + 1), vx = (c.x - cx) / (tw / 2), vy = (c.y - cy) / (th / 2)
          const d = fs * (0.25 + h * 0.55) * eo(k), g = deck === 'hulk' ? fs * 0.9 * k * k : 0
          const ch = deck === 'hulk' || deck === 'thunderbolts' ? (h > 0.5 ? BLOCKS[Math.floor(h * 8) % 4] : pick(h)) : pick(hash(i + Math.floor(t * 12)))
          G(ch, h > 0.75 ? 'white' : cfg.main, c.x + vx * d + (h - 0.5) * fs * 0.2 * k, c.y + vy * d * 0.7 + g, (1 - k) * 1.2)
        }
        switch (deck) {
          case 'hulk': { // onda d'urto e crepe
            for (let j = 0; j < 2; j++) ell(cx, yb, RX * (0.45 + 0.5 * eo(win(k, j * 0.08, 0.6))), fs * (0.06 + 0.12 * eo(k)), j ? 'arc' : 'arc2', (1 - win(k, 0, 0.6)) * 0.8, 3 - j)
            for (let c = 0; c < 6; c++) {
              const x0 = L + tw * (0.1 + c * 0.16), p = [x0, yb]; let x = x0, y = yb
              const len = fs * (0.15 + hash(c * 5) * 0.2) * eo(win(k, 0, 0.25))
              for (let s2 = 1; s2 <= 4; s2++) { x += (hash(c * 11 + s2) - 0.5) * len * 0.7; y += len / 4; p.push(x, y) }
              line(p, cfg.main, (1 - win(k, 0.4, 1)) * 0.85, 2)
            }
            break
          }
          case 'thor': { // fulmine dal cielo sulla parola
            const a = bump(t, S - 0.05, S + 0.12)
            if (a > 0.01) {
              const fl = Math.floor(t * 40), tx = cx + (hash(3) - 0.5) * tw * 0.4, p: number[] = []
              for (let i = 0; i <= 8; i++) p.push(tx + (i && i < 8 ? (hash(fl * 5 + i) - 0.5) * fs * 0.3 : 0), (yt + fs * 0.1) * (i / 8))
              bolt(p, a)
            }
            break
          }
          case 'shield': { // mirino che aggancia il centro
            const s2 = fs * (0.5 - 0.3 * eo(win(t, S - 0.08, S))), a = 1 - win(t, S + 0.05, 1), g = fs * 0.06
            line([cx - s2 - fs * 0.25, cy, cx - g, cy], 'gold2', a, 2); line([cx + g, cy, cx + s2 + fs * 0.25, cy], 'gold2', a, 2)
            line([cx, cy - s2, cx, cy - g], 'gold2', a, 2); line([cx, cy + g, cx, cy + s2], 'gold2', a, 2)
            break
          }
          case 'thanos': // schiocco: le gemme lampeggiano sulla parola
            for (let j = 0; j < 6; j++) GL(L + tw * (j + 0.5) / 6, cy, fs * 0.3, fs * 0.3, COLS[7 + j], (1 - k) * 0.45)
            break
          case 'thunderbolts':
            for (let j = 0; j < 4; j++) { ctx.globalAlpha = (1 - win(k, 0, 0.4)) * 0.85; ctx.fillStyle = j % 2 ? hex.arc : '#000'; ctx.fillRect(L - fs * 0.3, yt + th * hash(j * 9 + Math.floor(t * 30)), tw + fs * 0.6, fs * 0.03) }
            break
          case 'witch':
            for (let j = 0; j < 3; j++) { const r = RX * (0.55 + 0.32 * eo(win(k, j * 0.1, 1))); ell(cx, cy, r, r * 0.42, j ? 'red2' : 'gold2', (1 - k) * 0.8, 2, 0.15, t * 12 + j) }
            break
          case 'doom':
            GL(cx, cy, RX, th * 0.7, cfg.main, (1 - k) * 0.4)
            break
        }
        return fa
      }

      // ---- un fotogramma: funzione pura di t ----
      const draw = (t: number) => {
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        // scossa: Hulk al colpo (forte), Thor e Thunderbolts leggera
        const amp = deck === 'hulk' ? fs * 0.05 : deck === 'thor' || deck === 'thunderbolts' ? fs * 0.02 : 0
        const sk = t > S ? (1 - win(t, S, S + 0.12)) ** 2 : 0
        shX = amp ? Math.sin(t * 190) * amp * sk : 0; shY = amp ? Math.cos(t * 150) * amp * sk * 0.6 : 0
        css(); ctx.globalCompositeOperation = 'lighter'
        pre(t)
        // celle piene: copia del testo vero, cella per cella (rettangoli interi in pixel del dispositivo)
        ctx.globalCompositeOperation = 'source-over'
        const sx = Math.round(shX * dpr), sy = Math.round(shY * dpr)
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1
        if (t < S) { for (const c of cells) if (t >= c.ts) ctx.drawImage(solid, c.dx, c.dy, c.dw, c.dh, c.dx + sx, c.dy + sy, c.dw, c.dh) }
        else {
          ctx.globalAlpha = 1 - win(t, 0.9, 1); ctx.drawImage(solid, sx, sy)
          const fa = 1 - win(t, S, S + 0.11)
          if (fa > 0.01) { ctx.globalAlpha = fa * 0.85; ctx.drawImage(white, sx, sy) }
        }
        css(); ctx.globalCompositeOperation = 'lighter'
        // glifi: compaiono, viaggiano, si posano, lampeggiano quando diventano pieni
        const fl = Math.floor(t * DUR / 70)
        if (t < S + 0.05) for (const c of gcells) {
          if (t < c.ta || t > c.ts + 0.06) continue
          const p = win(t, c.ta, c.tl)
          const [x, y] = p < 1 ? fly(c, p, t) : [c.x, c.y]
          if (t >= c.ts) { G('█', 'white', c.x, c.y, (1 - win(t, c.ts, c.ts + 0.06)) * 0.7); continue }
          const fresh = t - c.tl < 0.03 && p >= 1
          const ch = cfg.blocks && c.h > 0.55 && p >= 1 ? BLOCKS[1 + Math.floor(c.h * 9) % 3] : pick(hash(c.h * 91 + Math.floor(fl + c.h * 5)))
          G(ch, fresh ? 'white' : glyphCol(c), x, y, Math.min(1, win(t, c.ta, c.ta + 0.04) * 1.2) * (p < 1 ? 0.75 : 1))
        }
        if (t >= S - 0.06) strike(t)
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
      }

      const T0 = mount + START
      const frame = (now: number) => {
        raf = 0
        if (dead) return
        const t = (now - T0) / DUR
        if (t >= 1) return finish()
        if (t >= SHOW && !shown) { shown = true; setShown('fade') }
        if (t >= 0) draw(t)
        raf = requestAnimationFrame(frame)
      }
      raf = requestAnimationFrame(frame)
    }

    return () => { dead = true; stop() }
  }, [live, text, deck, color])

  return (
    <span ref={rootRef} className={'hfx' + (live && !shown ? ' is-run' : shown === 'now' ? ' is-now' : '')} style={{ color }}>
      <span ref={textRef} className="hfx-text">{text}</span>
      <span ref={baseRef} className="hfx-base" aria-hidden="true" />
      <canvas ref={canRef} className="hfx-canvas" aria-hidden="true" />
    </span>
  )
}
