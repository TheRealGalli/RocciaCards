/* Layer FX di "Una partita, passo per passo": un solo canvas 2D dietro al contenuto.
   - movimento ambientale continuo guidato dallo scroll (progRef, letto a ogni frame: React non ri-renderizza sullo scroll)
   - a ogni cambio di passo (idx) l'"attacco" del personaggio (attacks.ts)
   - scroll veloce in avanti su più fasi: UNA mossa combinata a tema (durata fissa 1.2 s, superMove) che colpisce tutto,
     poi la sezione si posa sulla fase d'arrivo; indietro veloce: solo un riavvolgimento pulito
   - sopra, un livello ASCII: il numero del passo in caratteri e l'eco dell'attacco (glifi da un atlante pre-renderizzato)
   - Thanos: le carte che escono si sbriciolano in polvere (colori campionati dalle carte), le nuove si ricompongono
   Budget: dpr al massimo 1.5 e qualità adattiva (scende se i frame superano ~20 ms), numerale ASCII ridisegnato solo quando cambia,
   eco ASCII a frame alterni e saltata con molti colpi in scena. Si ferma fuori schermo o a scheda nascosta;
   con prefers-reduced-motion disegna solo uno stato statico. */
import { useEffect, useRef, type RefObject } from 'react'
import { FXS, SUPER_HIT, playStyle, clamp01, hash, rnd, speedLines, superMove, superShake, type Box, type G, type PalKey, type Pt } from './attacks'
import type { Theme } from '../decks/types'

type Props = {
  deck: string; theme: Theme; progRef: RefObject<number>; idx: number; n: number
  host: RefObject<HTMLElement | null>; onCombo?: (n: number) => void
  onMove?: (m: Move | null) => void   // mossa combinata in corso (per il DOM): null quando la sezione si deve posare
}
export type Move = { from: number; to: number; n: number; at: number }   // at = secondi già trascorsi della mossa
type Burst = { t0: number; seed: number; rate: number; power: number; fin: number; gain: number }
type Mote = { hx: number; hy: number; dx: number; dy: number; t0: number; life: number; s: number; fill: string; dir: number }

const CELL = 12
const RAMP = ' .:-=+*#%@'
const KEYS: PalKey[] = ['bg', 'surface2', 'red', 'red2', 'redDeep', 'gold', 'gold2', 'arc', 'arc2']
const TIERS = [1.5, 1, 0.75]
const MOTES_MAX = 1100
const rgb = (hex: string) => { const v = parseInt(hex.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255] }

export default function PlayFX({ deck, theme, progRef, idx, n, host, onCombo, onMove }: Props) {
  const cv = useRef<HTMLCanvasElement>(null)
  const idxRef = useRef(idx)
  const kick = useRef<() => void>(() => {})
  const comboCb = useRef(onCombo)
  useEffect(() => { comboCb.current = onCombo }, [onCombo])
  const moveCb = useRef(onMove)
  useEffect(() => { moveCb.current = onMove }, [onMove])
  useEffect(() => { idxRef.current = idx; kick.current() }, [idx])

  useEffect(() => {
    const canvas = cv.current
    const ctx = canvas?.getContext('2d')
    const root0 = host.current
    if (!canvas || !ctx || !root0) return
    const style = playStyle(deck), fx = FXS[style]
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const pal = {} as Record<PalKey, number[]>
    KEYS.forEach(k => { pal[k] = rgb((theme as Record<string, string>)[k] ?? '#ffffff') })
    const col = (k: PalKey, a: number) => { const p = pal[k]; return `rgba(${p[0]},${p[1]},${p[2]},${Math.min(1, a * 1.3)})` }
    const loCol = (_k: PalKey, a: number) => `rgba(0,255,0,${a * 0.85})`
    const css = getComputedStyle(document.documentElement)
    const display = css.getPropertyValue('--display').trim() || 'Impact, sans-serif'
    const mono = css.getPropertyValue('--mono').trim() || 'monospace'
    const prog = () => progRef.current ?? 0

    // bassa risoluzione (una cella = un carattere): letta in CPU, quindi willReadFrequently
    const lo = document.createElement('canvas')
    const lx = lo.getContext('2d', { willReadFrequently: true })!
    const numC = document.createElement('canvas'), nx2 = numC.getContext('2d')!   // numerale ASCII (cache)
    const echoC = document.createElement('canvas'), ex = echoC.getContext('2d')!  // eco ASCII dei colpi
    const atlas = document.createElement('canvas'), ax = atlas.getContext('2d')!  // glifi pre-renderizzati
    const samp = document.createElement('canvas'), sx = samp.getContext('2d', { willReadFrequently: true })!
    // velo di leggibilità dietro al testo: gradiente pre-renderizzato una volta
    const veil = document.createElement('canvas')
    veil.width = veil.height = 128
    { const vx = veil.getContext('2d')!, gr = vx.createRadialGradient(64, 64, 0, 64, 64, 64)
      gr.addColorStop(0, 'rgba(0,0,0,.86)'); gr.addColorStop(0.7, 'rgba(0,0,0,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)')
      vx.fillStyle = gr; vx.fillRect(0, 0, 128, 128) }

    const GLY = [...new Set(RAMP.slice(1) + fx.chars + '|!:')]
    const GI = new Map(GLY.map((c, i) => [c, i]))
    // righe dell'atlante: 0 bordo numerale, 1 interno numerale, 2-4 eco (tre intensità)
    const ROWS: [PalKey, number][] = [['arc', 0.3], ['arc', 0.13], ['arc2', 0.22], ['arc2', 0.47], ['gold2', 0.72]]

    let w = 0, h = 0, dpr = 1, cols = 0, rows = 0, cw = CELL, tier = 0
    let O: Pt = { x: 0, y: 0 }, T: Pt = { x: 0, y: 0 }, F: Box = { x: 0, y: 0, w: 1, h: 1 }, TX: Box = { x: 0, y: 0, w: 0, h: 0 }

    const buildAtlas = () => {
      atlas.width = GLY.length * cw; atlas.height = ROWS.length * cw
      ax.clearRect(0, 0, atlas.width, atlas.height)
      ax.font = `600 ${((CELL - 1) * cw) / CELL}px ${mono}`
      ax.textAlign = 'center'; ax.textBaseline = 'middle'
      ROWS.forEach(([k, a], r) => { ax.fillStyle = col(k, a); GLY.forEach((c, i) => ax.fillText(c, i * cw + cw / 2, r * cw + cw / 2)) })
    }
    const glyph = (g2: CanvasRenderingContext2D, c: string, row: number, x: number, y: number) => {
      const i = GI.get(c)
      if (i !== undefined) g2.drawImage(atlas, i * cw, row * cw, cw, cw, x * cw, y * cw, cw, cw)
    }

    const anchors = () => {
      const root = host.current
      if (!root || !w) return
      const base = canvas.getBoundingClientRect()
      const i = idxRef.current
      const nd = root.querySelectorAll<HTMLElement>('.hp-node')[i]
      if (nd) { const b = nd.getBoundingClientRect(); O = { x: b.left - base.left + b.width / 2, y: b.top - base.top + b.height / 2 } }
      const right = root.querySelector<HTMLElement>('.hp-right')
      if (right) { const b = right.getBoundingClientRect(); T = { x: b.left - base.left + b.width / 2, y: b.top - base.top + b.height / 2 } }
      const fan = root.querySelectorAll<HTMLElement>('.hp-stage .hp-fan')[i]
      if (fan) F = { x: T.x - fan.offsetWidth / 2, y: T.y - fan.offsetHeight / 2, w: fan.offsetWidth, h: fan.offsetHeight }
      const tx = root.querySelector<HTMLElement>('.hp-texts')
      if (tx) { const b = tx.getBoundingClientRect(); TX = { x: b.left - base.left, y: b.top - base.top, w: b.width, h: b.height } }
    }
    const measure = () => {
      const r = canvas.getBoundingClientRect()
      w = r.width; h = r.height
      if (!w || !h) return
      dpr = Math.min(window.devicePixelRatio || 1, TIERS[tier])
      cw = Math.max(6, Math.round(CELL * Math.min(dpr, 1)))   // tele ASCII a 1x: meno pixel da comporre, i glifi sono tenui
      cols = Math.ceil(w / CELL); rows = Math.ceil(h / CELL)
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
      numC.width = echoC.width = cols * cw; numC.height = echoC.height = rows * cw
      lo.width = cols; lo.height = rows
      buildAtlas()
      numKey = ''; echoDirty = true
      anchors()
    }

    /* Thanos: maschere di dissolvenza per le carte (10 fotogrammi, rumore + fronte da sinistra a destra), come variabili CSS */
    if (fx.dust && !reduce) {
      const mc = document.createElement('canvas'), mx = mc.getContext('2d')!
      const MW = 40, MH = 56
      mc.width = MW; mc.height = MH
      const nz = new Float32Array(MW * MH)
      for (let i = 0; i < nz.length; i++) nz[i] = 0.62 * Math.random() + 0.38 * ((i % MW) / MW)
      for (let k = 0; k < 10; k++) {
        const th = k / 9, im = mx.createImageData(MW, MH)
        for (let i = 0; i < nz.length; i++) im.data[i * 4 + 3] = nz[i] >= th && k < 9 ? 255 : 0
        mx.putImageData(im, 0, 0)
        root0.style.setProperty(`--dz${k}`, `url(${mc.toDataURL()})`)
      }
    }

    const bursts: Burst[] = []
    const motes: Mote[] = []
    let raf = 0, vis = false, sp = prog(), lastIdx = -1, numT = -9, frame = 0, pinned = false
    let prevProg = prog(), lastT = 0, vel = 0, spd = 0, rawSpd = 0, acc = 0, fast = false
    let lastChange = -9, shown = 0
    // mossa combinata: una sola alla volta (al più una in coda), durata fissa
    const MV = 1.2
    let mv: { t0: number; from: number; to: number; n: number; seed: number; revealed: boolean; hit: boolean } | null = null
    let queued: { from: number; to: number } | null = null, pendStep: { prev: number; t: number } | null = null, rewindEnd = 0
    let numKey = '', numFrame = -9, echoDirty = false, echoOn = false
    let ivEma = 16, drawEma = 2, lastNow = 0, evalAt = 90
    const t0 = performance.now()
    const age = (b: Burst, t: number) => ((t - b.t0) * b.rate) / fx.dur
    const showCombo = (v: number) => { if (v !== shown) { shown = v; comboCb.current?.(v) } }

    const drawBursts = (g: G, live: Burst[], t: number) => {
      for (const b of live) {
        const a = age(b, t)
        if (a < 0 || a > 1) continue
        // i colpi in catena sono più brevi e più tenui: sovrapposti non devono coprire testo e carte
        g.x.save(); g.x.globalAlpha = b.gain
        if (b.power !== 1) { g.x.translate(T.x, T.y); g.x.scale(b.power, b.power); g.x.translate(-T.x, -T.y) }
        fx.burst(g, a, rnd(b.seed))
        g.x.restore()
      }
    }

    /* polvere delle carte (Thanos): colori campionati dalle immagini delle carte, una volta per cambio di passo */
    const spawnDust = (stage: number, dir: number, t: number) => {
      const root = host.current
      if (!root) return
      const base = canvas.getBoundingClientRect()
      const imgs = root.querySelectorAll<HTMLElement>('.hp-stage')[stage]?.querySelectorAll<HTMLImageElement>('img') ?? []
      const SW = 10, SH = 14
      samp.width = SW; samp.height = SH
      imgs.forEach((im, ci) => {
        const b = im.getBoundingClientRect()
        if (!b.width) return
        let d: Uint8ClampedArray | null = null
        if (im.complete && im.naturalWidth) { try { sx.drawImage(im, 0, 0, SW, SH); d = sx.getImageData(0, 0, SW, SH).data } catch { d = null } }
        const gold = pal.gold
        for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
          if (motes.length >= MOTES_MAX) return
          const i = y * SW + x, u = (x + 0.5) / SW
          const r = d ? d[i * 4] : gold[0], gg = d ? d[i * 4 + 1] : gold[1], bb = d ? d[i * 4 + 2] : gold[2]
          const delay = dir > 0 ? (0.38 * u + 0.62 * Math.random()) * 0.8 : 0.3 + ci * 0.06 + (0.38 * u + 0.62 * Math.random()) * 0.6
          motes.push({
            hx: b.left - base.left + (u + (Math.random() - 0.5) / SW) * b.width,
            hy: b.top - base.top + ((y + 0.5 + (Math.random() - 0.5)) / SH) * b.height,
            dx: (60 + Math.random() * 200) * (dir > 0 ? 1 : -1), dy: -(40 + Math.random() * 140) * (dir > 0 ? 1 : -1),
            t0: t + delay, life: 0.8 + Math.random() * 0.6, s: 2 + Math.random() * 2.5,
            fill: `rgb(${Math.min(255, r + 30)},${Math.min(255, gg + 20)},${bb})`, dir,
          })
        }
      })
    }
    const drawMotes = (t: number) => {
      if (!motes.length) return
      ctx.globalCompositeOperation = 'source-over'
      let k = 0
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i], tt = (t - m.t0) / m.life
        if (tt > 1) continue
        motes[k++] = m
        if (tt < 0) continue
        let px: number, py: number, a: number
        if (m.dir > 0) { const e = tt * tt; px = m.hx + m.dx * tt + e * w * 0.1; py = m.hy + m.dy * tt + Math.sin(tt * 7 + i) * 8 * tt; a = 1 - tt }
        else { const e = 1 - (1 - tt) ** 3, r = 1 - e; px = m.hx + m.dx * r; py = m.hy + m.dy * r; a = Math.min(1, tt * 3) * (1 - tt * tt) }
        ctx.globalAlpha = a * 0.9
        ctx.fillStyle = m.fill
        ctx.fillRect(px, py, m.s, m.s)
      }
      motes.length = k
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'lighter'
    }

    /* numerale ASCII: ridisegnato solo quando cambia (passo, posizione, velocità, scatto dei glifi) */
    const numeral = (t: number, lp: number) => {
      const s = idxRef.current
      const nt = reduce ? 1 : clamp01((t - numT) / 0.8), ne = 1 - (1 - nt) ** 3
      const scr = nt < 1, tick = Math.floor(t * 3), tk = Math.floor(t * 8)
      const lab = String(s + 1).padStart(2, '0')
      const ny = rows * 0.47 + (0.5 - lp) * rows * 0.16 + (1 - ne) * rows * 0.25
      const nxp = T.x / CELL + (1 - ne) * cols * 0.04
      const key = `${lab}|${Math.round(ny * 2)}|${Math.round(nxp * 2)}|${Math.round(spd * 8)}|${scr ? tk : tick}|${Math.round(ne * 10)}|${cols}`
      if (key === numKey || (frame - numFrame < 4 && !reduce)) return
      numKey = key; numFrame = frame
      lx.setTransform(1, 0, 0, 1, 0, 0)
      lx.globalCompositeOperation = 'source-over'
      lx.clearRect(0, 0, cols, rows)
      lx.font = `${Math.round(rows * 0.86)}px ${display}`
      lx.textAlign = 'center'; lx.textBaseline = 'middle'; lx.lineJoin = 'round'
      // con lo scroll veloce il numerale si allunga nella direzione del movimento
      const dy = -Math.sign(vel) * spd * rows * 0.06
      lx.save(); lx.translate(nxp, ny); lx.scale(1 - spd * 0.18, 1 + spd * 0.8)
      lx.fillStyle = `rgba(255,0,0,${0.42 * ne})`; lx.fillText(lab, 0, dy)
      lx.strokeStyle = `rgba(255,0,0,${ne})`; lx.lineWidth = 0.9; lx.strokeText(lab, 0, dy)
      lx.restore()
      const d = lx.getImageData(0, 0, cols, rows).data
      nx2.clearRect(0, 0, numC.width, numC.height)
      const ch = fx.chars
      for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
        const R = d[i * 4]
        if (R < 60) continue
        if (R > 150) {
          // ogni cella cambia glifo ogni ~2.7 s, sfasata: il bordo "respira" senza ridisegni continui
          const hv = hash(i * 1.3 + Math.floor((tick + hash(i) * 8) / 8) * 7.7 + (scr ? tk * 3.1 : 0))
          const c = spd > 0.25 ? '|!:'[Math.floor(hv * 3)] : scr && hv > 0.5 ? RAMP[Math.floor(hv * 9) + 1] : ch[Math.floor(hv * ch.length)]
          glyph(nx2, c, 0, x, y)
        } else if (hash(i * 1.7) > 0.7) glyph(nx2, RAMP[1 + Math.floor(hash(i + tick * 0.37) * 3)], 1, x, y)
      }
    }

    /* eco ASCII dei colpi: a frame alterni (ogni 3 con molti colpi), disattivata al livello di qualità più basso */
    const echo = (t: number, g: G, live: Burst[]) => {
      const active = !!mv || live.some(b => { const a = age(b, t); return a >= 0 && a <= 1 })
      if (!active || tier >= 2 || (import.meta.env.DEV && (window as unknown as { __hpfxNoEcho?: boolean }).__hpfxNoEcho)) {
        if (echoDirty) { ex.clearRect(0, 0, echoC.width, echoC.height); echoDirty = false }
        echoOn = false
        return
      }
      echoOn = true
      if (frame % (live.length > 1 || tier > 0 ? 5 : 4) !== 0) return
      lx.setTransform(1, 0, 0, 1, 0, 0)
      lx.globalCompositeOperation = 'source-over'
      lx.clearRect(0, 0, cols, rows)
      lx.globalCompositeOperation = 'lighter'
      lx.save(); lx.scale(1 / CELL, 1 / CELL)
      const lg: G = { ...g, x: lx, lo: true, c: loCol }
      drawBursts(lg, live, t)
      if (mv) superMove(lg, style, (t - mv.t0) / MV, mv.n, rnd(mv.seed))
      lx.restore()
      const d = lx.getImageData(0, 0, cols, rows).data
      ex.clearRect(0, 0, echoC.width, echoC.height)
      echoDirty = true
      const tk = Math.floor(t * 5)
      for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
        const v = d[i * 4 + 1] / 255
        if (v < 0.2) continue
        glyph(ex, RAMP[Math.min(9, 2 + Math.floor(v * 8 * (0.7 + 0.3 * hash(i + tk))))], 2 + Math.min(2, Math.floor(v * 3)), x, y)
      }
    }

    const draw = (t: number) => {
      if (!w || !h) return
      const s = idxRef.current, p = prog()
      sp += (p - sp) * (reduce ? 1 : 0.14)
      const lp = clamp01(sp * n - s)
      for (let i = bursts.length - 1; i >= 0; i--) if (age(bursts[i], t) > 1) bursts.splice(i, 1)
      const live = reduce ? [] : bursts
      const g: G = { x: ctx, w, h, t: reduce ? 0 : t, prog: sp, lp, idx: s, n, O, T, F, R: h * 0.36, lo: false, c: col }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'
      let shk = 0, wv = 0
      live.forEach(b => { const a = age(b, t); if (a < 0 || a > 1) return; shk = Math.max(shk, (fx.shake?.(a) ?? 0) * b.power); wv = Math.max(wv, fx.warp?.(a) ?? 0) })
      if (mv && !reduce) shk = Math.max(shk, superShake((t - mv.t0) / MV))
      if (shk) ctx.translate((hash(frame) - 0.5) * 2 * shk, (hash(frame + 0.5) - 0.5) * 2 * shk)
      const P = import.meta.env.DEV ? ((window as unknown as { __hpph?: Record<string, number> }).__hpph ??= {}) : null
      let q = performance.now()
      const lap = (k: string) => { if (P) { const z = performance.now(); P[k] = (P[k] ?? 0) + (z - q); q = z } }
      fx.ambient(g); lap('amb')
      if (!reduce) speedLines(g, vel, spd, acc)
      drawBursts(g, live, t)
      if (mv && !reduce) superMove(g, style, (t - mv.t0) / MV, mv.n, rnd(mv.seed))
      // riavvolgimento (indietro veloce): poche bande che risalgono, niente colpi
      if (rewindEnd && !reduce) {
        const q = clamp01((rewindEnd - t) / 0.5)
        for (let i = 0; i < 3; i++) {
          const y = h - ((t * 1400 + i * h * 0.37) % (h + 80))
          ctx.fillStyle = col('arc', 0.1 * q); ctx.fillRect(0, y, w, 2 + i * 2)
        }
      }
      lap('burst')
      drawMotes(t)

      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      if (wv > 0.01) {
        const W = canvas.width, H = canvas.height, nb = 8
        ctx.globalAlpha = 0.55
        for (let i = 0; i < nb; i++) {
          const y0 = Math.floor((i * H) / nb), bh = Math.floor(((i + 1) * H) / nb) - y0
          ctx.drawImage(canvas, 0, y0, W, bh, Math.sin(t * 34 + i * 1.9) * wv * 26 * dpr, y0, W, bh)
        }
        ctx.globalAlpha = 1
      }
      // scia: il layer si "trascina" nella direzione dello scroll
      if (spd > 0.08) {
        ctx.globalAlpha = 0.3 * spd
        ctx.drawImage(canvas, 0, -Math.sign(vel) * spd * 38 * dpr)
        ctx.globalAlpha = 1
      }
      lap('post')
      numeral(t, lp); lap('num')
      if (!reduce) echo(t, g, live)
      lap('echo')
      // le tele ASCII sono in pixel-cella: scala alla risoluzione del canvas
      const k = (CELL * dpr) / cw
      ctx.setTransform(k, 0, 0, k, 0, 0)
      ctx.drawImage(numC, 0, 0)
      if (echoOn) ctx.drawImage(echoC, 0, 0)

      // il testo resta leggibile: il layer si attenua dietro la colonna del testo
      if (TX.w) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.globalCompositeOperation = 'destination-out'
        ctx.drawImage(veil, TX.x + TX.w / 2 - TX.w * 0.75, TX.y + TX.h / 2 - TX.h * 0.8, TX.w * 1.5, TX.h * 1.6)
        ctx.globalCompositeOperation = 'source-over'
      }
      lap('comp')
      frame++
    }

    const motion = (t: number) => {
      const p = prog()
      const dt = Math.min(0.05, Math.max(0.008, t - lastT))
      lastT = t
      const raw = (p - prevProg) / dt
      rawSpd = clamp01(Math.abs(raw) / 1.4)
      vel += (raw - vel) * 0.3
      prevProg = p
      if (Math.abs(vel) < 0.002) vel = 0
      spd = clamp01(Math.abs(vel) / 1.4)
      acc += vel * dt * h * 2.2
      const root = host.current
      if (!root) return
      const f = fast ? spd > 0.1 : spd > 0.26
      if (f !== fast) { fast = f; root.classList.toggle('is-fast', f) }
    }

    const normalHit = (t: number, prev: number, s: number) => {
      bursts.push({ t0: t, seed: Math.random() * 1000, rate: 1, power: 1, fin: 0, gain: 1 })
      if (fx.dust && prev >= 0) { spawnDust(prev, 1, t); spawnDust(s, -1, t) }
    }
    const setRewind = (on: boolean) => { host.current?.classList.toggle('is-rewind', on) }
    const startMove = (from: number, to: number, t: number) => {
      const nn = Math.max(1, Math.abs(to - from))
      mv = { t0: t, from, to, n: nn, seed: Math.random() * 1000, revealed: false, hit: false }
      bursts.length = 0; motes.length = 0; pendStep = null
      anchors()
      moveCb.current?.({ from, to, n: nn, at: 0 })
      showCombo(nn >= 2 ? nn : 0)
    }

    const step = (t: number) => {
      const s = idxRef.current
      if (s !== lastIdx) {
        const prev = lastIdx, first = prev === -1, crossed = first ? 0 : Math.abs(s - prev), dir = Math.sign(s - prev)
        lastIdx = s; numT = t
        anchors()
        if (crossed) {
          const sp2 = Math.max(spd, rawSpd), quick = sp2 > 0.26 || crossed > 1 || t - lastChange < 0.35
          lastChange = t
          const hostEl = host.current
          if (hostEl?.dataset.jump && !mv) {
            // tasto di fase: si va dritti a quella fase, con la sua mossa e basta
            delete hostEl.dataset.jump; pendStep = null; normalHit(t, prev, s)
          } else if (mv) {
            // mossa in corso: si aggiorna solo la destinazione (nessuna seconda mossa sovrapposta)
            if (!mv.revealed) { mv.to = s; mv.n = Math.max(1, Math.abs(s - mv.from)); moveCb.current?.({ from: mv.from, to: s, n: mv.n, at: t - mv.t0 }); showCombo(mv.n >= 2 ? mv.n : 0) }
            else if (s !== mv.to) queued = { from: mv.to, to: s }
          } else if (dir < 0 && quick) {
            // indietro veloce: riavvolgimento pulito, niente raggio
            rewindEnd = t + 0.5; pendStep = null; setRewind(true)
          } else if (dir > 0 && (crossed > 1 || (pendStep && t - pendStep.t < 0.35))) {
            // solo un vero salto di più fasi (in un frame o due passi ravvicinati) fa partire la mossa
            startMove(pendStep ? pendStep.prev : prev, s, t)
          } else if (dir > 0 && quick) {
            pendStep = { prev, t }     // forse sta saltando: si decide entro 0.3 s
          } else normalHit(t, prev, s)
        }
      }
      if (pendStep && !mv && t - pendStep.t > 0.3) { const ps = pendStep; pendStep = null; normalHit(t, ps.prev, s) }
      if (mv) {
        const a = (t - mv.t0) / MV
        if (!mv.hit && a >= SUPER_HIT) { mv.hit = true; bursts.push({ t0: t, seed: mv.seed + 1, rate: 1.25, power: 1.15, fin: 0, gain: 0.85 }) }
        // la sezione si posa sulla fase d'arrivo mentre l'impatto sfuma
        if (!mv.revealed && a >= 0.8) { mv.revealed = true; numT = t; moveCb.current?.(null) }
        if (a >= 1) {
          mv = null; showCombo(0)
          if (queued) { const q = queued; queued = null; if (q.to > q.from) startMove(q.from, q.to, t) }
        }
      }
      if (rewindEnd && t > rewindEnd && spd < 0.15) { rewindEnd = 0; setRewind(false) }
      const p = prog()
      if (!pinned && p > 0.004) { pinned = true; if (!bursts.length && !mv) bursts.push({ t0: t, seed: Math.random() * 1000, rate: 1, power: 1, fin: 0, gain: 1 }) }
      if (p <= 0) pinned = false
      if (bursts.length > 4) bursts.splice(0, bursts.length - 4)
    }

    /* qualità adattiva: se i frame superano ~20 ms (o il disegno costa troppo) scende di risoluzione */
    const adapt = (now: number, cost: number) => {
      if (lastNow) ivEma += (Math.min(100, now - lastNow) - ivEma) * 0.05
      lastNow = now
      drawEma += (cost - drawEma) * 0.05
      if (frame < evalAt) return
      if (import.meta.env.DEV && (window as unknown as { __hpfxFixed?: boolean }).__hpfxFixed) return
      evalAt = frame + 90
      if ((ivEma > 20 || drawEma > 9) && tier < TIERS.length - 1) { tier++; measure() }
    }

    const tick = (now: number) => {
      raf = 0
      if (!vis || document.hidden) return
      const t = (now - t0) / 1000
      if (t - lastT > 0.25) { lastT = t; prevProg = prog() }
      motion(t)
      step(t)
      const c0 = performance.now()
      draw(t)
      const cost = performance.now() - c0
      adapt(now, cost)
      if (import.meta.env.DEV) {
        // sonda di sviluppo: tempo CPU di disegno (media e picco) per misurare le ottimizzazioni
        const pr = ((window as unknown as { __hpfx?: { avg: number; max: number; n: number; tier: number } }).__hpfx ??= { avg: 0, max: 0, n: 0, tier: 0 })
        pr.avg += (cost - pr.avg) * 0.05; pr.max = Math.max(pr.max, cost); pr.n++; pr.tier = tier
      }
      raf = requestAnimationFrame(tick)
    }
    const start = () => { if (!reduce && vis && !document.hidden && !raf) { lastNow = 0; raf = requestAnimationFrame(tick) } }
    const stop = () => {
      if (raf) cancelAnimationFrame(raf)
      raf = 0; vel = 0; spd = 0
      const root = host.current
      if (root) root.classList.remove('is-fast')
      fast = false
      if (root) root.classList.remove('is-rewind')
      if (mv && !mv.revealed) moveCb.current?.(null)
      mv = null; queued = null; pendStep = null; rewindEnd = 0; showCombo(0)
      motes.length = 0
    }
    let sraf = 0
    const still = () => { sraf = 0; if (!vis) return; if (idxRef.current !== lastIdx) { lastIdx = idxRef.current; anchors() } numKey = ''; draw(0) }
    const onScrollStill = () => { if (!sraf) sraf = requestAnimationFrame(still) }
    kick.current = reduce ? still : start
    if (reduce) window.addEventListener('scroll', onScrollStill, { passive: true })

    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) { measure(); if (reduce) still(); else start() } else stop() })
    io.observe(canvas)
    const ro = new ResizeObserver(() => { measure(); if (reduce) still() })
    ro.observe(canvas)
    const onVis = () => (document.hidden ? stop() : start())
    document.addEventListener('visibilitychange', onVis)

    return () => {
      stop()
      if (sraf) cancelAnimationFrame(sraf)
      kick.current = () => {}
      io.disconnect(); ro.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('scroll', onScrollStill)
      for (let k = 0; k < 10; k++) root0.style.removeProperty(`--dz${k}`)
      for (const c of [lo, numC, echoC, atlas, samp, veil, canvas]) { c.width = 0; c.height = 0 }
    }
  }, [deck, theme, n, host, progRef])


  return <canvas ref={cv} className="hp-fx" aria-hidden="true" />
}
