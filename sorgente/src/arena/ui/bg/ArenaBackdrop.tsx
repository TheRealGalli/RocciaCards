/* Arena · sfondo a tutta pagina a tema del mazzo, nello spirito delle pagine del sito:
   - sotto, i livelli dell'hero (bagliori a gradiente nei colori del mazzo, griglia di punti, velo) e, a richiesta, il DarkVeil WebGL
   - sopra, il movimento "ambient" del mazzo (fx/attacks.ts, lo stesso di "Una partita, passo per passo") reso in caratteri ASCII,
     con i glifi del mazzo e i colori campionati dal movimento stesso; scorre da solo, piano piano (nessuno scroll)
   - al cambio di mazzo i livelli si incrociano in dissolvenza (CSS per i gradienti, miscela nel disegno per l'ASCII)
   - con `opp` la pagina si divide: in alto il mazzo avversario, in basso il tuo (un solo canvas, due zone)
   Budget: un canvas ASCII a 1x (una cella = 12 px), maschera calcolata su una tela da una cella per pixel (~120×75),
   al massimo ~30 fps, qualità adattiva (cella più grande, poi 20 fps), ferma a scheda nascosta o fuori schermo,
   un solo fotogramma fermo con prefers-reduced-motion. Il DarkVeil rilascia il contesto WebGL allo smontaggio. */
import { memo, useEffect, useRef, useState, type CSSProperties } from 'react'
import DarkVeil from '../../../reactbits/DarkVeil'
import { FXS, hash, playStyle, type FX, type G, type PalKey } from '../../../fx/attacks'
import { ARENA_DECKS, deckById } from '../../data/decks'
import { themeOf, themeVars } from '../cards'
import './ArenaBackdrop.css'
import { LOW } from '../quality'

type Props = {
  deck: string                 // id del mazzo, oppure 'random' (gira piano tra tutti i mazzi)
  opp?: string                 // se c'è: metà alta per l'avversario, metà bassa per `deck`
  veil?: boolean               // DarkVeil WebGL sotto all'ASCII (solo a pagina intera)
  focus?: [number, number]     // centro del disegno a pagina intera, in frazioni della pagina
  strength?: number            // intensità dell'alone sotto ai glifi (0..1)
  fps?: number                 // tetto dei fotogrammi dell'ASCII (al massimo 30)
  className?: string
}

const RAMP = ' .:-=+*#%@'
const BLOCKS = '░▒▓█'          // celle piene: il font monospazio non sempre li ha, si disegnano come rettangoli
const LEVELS = [0.45, 0.65, 0.85, 1]
const TIERS = [{ cell: 12, fps: 30 }, { cell: 14, fps: 30 }, { cell: 16, fps: 20 }, { cell: 18, fps: 12 }, { cell: 22, fps: 8 }]
const MIX = 0.9                // secondi della dissolvenza tra due mazzi
const CYCLE = 6000             // 'random': ms per mazzo

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const hexRgb = (hex: string): [number, number, number] => { const v = parseInt((hex || '#ffffff').slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255] }

/* 'random': un mazzo alla volta, a rotazione */
function useCycled(id: string) {
  const [i, setI] = useState(() => Math.floor(Math.random() * ARENA_DECKS.length))
  useEffect(() => {
    if (id !== 'random' || reduceMotion()) return
    const h = window.setInterval(() => { if (!document.hidden) setI(v => (v + 1) % ARENA_DECKS.length) }, CYCLE)
    return () => window.clearInterval(h)
  }, [id])
  return id === 'random' || !deckById(id) ? ARENA_DECKS[i % ARENA_DECKS.length].id : id
}

/* livelli che si incrociano: il nuovo entra in dissolvenza sopra, il vecchio esce dal DOM a dissolvenza finita */
function useFadeStack(id: string) {
  const [stack, setStack] = useState<{ id: string; k: number }[]>(() => [{ id, k: 0 }])
  const seq = useRef(0)
  useEffect(() => {
    setStack(s => (s[s.length - 1]?.id === id ? s : [...s.slice(-1), { id, k: ++seq.current }]))
    const h = window.setTimeout(() => setStack(s => s.slice(-1)), MIX * 1000 + 150)
    return () => window.clearTimeout(h)
  }, [id])
  return stack
}

/* colore del DarkVeil: scivola verso quello nuovo invece di saltare */
function useLerpHex(target: string, ms = MIX * 1000) {
  const [hex, setHex] = useState(target)
  const cur = useRef(hexRgb(target))
  useEffect(() => {
    const from = cur.current, to = hexRgb(target)
    if (reduceMotion()) { cur.current = to; setHex(target); return }
    let raf = 0
    const t0 = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms), e = k * k * (3 - 2 * k)
      const c = from.map((v, j) => Math.round(v + (to[j] - v) * e)) as [number, number, number]
      cur.current = c
      setHex('#' + c.map(v => v.toString(16).padStart(2, '0')).join(''))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return hex
}

function Layers({ id, area }: { id: string; area: 'full' | 'top' | 'bottom' }) {
  const stack = useFadeStack(id)
  return <div className={'abg-zone abg-zone--' + area}>
    {stack.map((l, i) => (
      <div key={l.k} className={'abg-th' + (i === stack.length - 1 && stack.length > 1 ? ' is-in' : '')} style={themeVars(l.id) as CSSProperties}>
        <div className="abg-glow" /><div className="abg-grid" />
      </div>
    ))}
  </div>
}

function ArenaBackdrop({ deck, opp, veil = false, focus = [0.5, 0.52], strength = 1, fps = 30, className }: Props) {
  const me = useCycled(deck)
  const other = opp ? (deckById(opp) ? opp : me) : null
  const split = !!other
  const cv = useRef<HTMLCanvasElement>(null)
  const api = useRef<{ set: (zones: ZoneIn[]) => void } | null>(null)
  const veilHex = useLerpHex(themeOf(me).red)
  const zones: ZoneIn[] = other
    // nella partita i riquadri dei due campi hanno già il loro disegno (DeckBackdrop, a destra per l'avversario e a sinistra per te):
    // qui il cuore del disegno va dalla parte opposta, negli spazi liberi
    ? [{ deck: other, y0: 0, y1: 0.5, fx: 0.22, fy: 0.26 }, { deck: me, y0: 0.5, y1: 1, fx: 0.78, fy: 0.72 }]
    : [{ deck: me, y0: 0, y1: 1, fx: focus[0], fy: focus[1] }]
  const zkey = zones.map(z => `${z.deck}@${z.fx},${z.fy}`).join('|')

  useEffect(() => {
    const canvas = cv.current
    if (!canvas) return
    const eng = createAscii(canvas, strength, Math.min(LOW ? 20 : 30, fps), split || LOW ? 1 : 0)   // telefono: celle più larghe e al massimo 20 fps da subito
    api.current = eng
    return () => { eng.dispose(); api.current = null }
  }, [strength, fps, split])
  useEffect(() => { api.current?.set(zones) }, [zkey, strength, fps, split])   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={'abg' + (other ? ' abg--split' : '') + (className ? ' ' + className : '')} style={themeVars(me) as CSSProperties} aria-hidden="true">
      {other ? <><Layers id={other} area="top" /><Layers id={me} area="bottom" /></> : <Layers id={me} area="full" />}
      {veil && !other && <DarkVeil className="abg-veil" color={veilHex} speed={0.25} scale={1.1} glow={0.45} grain={0.035} brightness={0.85} opacity={0.85} quality={0.4} dpr={1} mouseStrength={0.4} />}
      <canvas ref={cv} className="abg-ascii" />
      <div className="abg-fade" />
    </div>
  )
}

// la partita si ridisegna a ogni mossa: lo sfondo solo quando cambiano i suoi mazzi
export default memo(ArenaBackdrop, (a, b) => a.deck === b.deck && a.opp === b.opp && a.veil === b.veil && a.strength === b.strength && a.fps === b.fps && a.className === b.className && a.focus?.[0] === b.focus?.[0] && a.focus?.[1] === b.focus?.[1])

/* ---------------- motore ASCII (fuori da React) ---------------- */
type ZoneIn = { deck: string; y0: number; y1: number; fx: number; fy: number }
type Look = { deck: string; fx: FX; chars: string; col: (k: PalKey, a: number) => string; seed: number }
type Zone = ZoneIn & { cur: Look; prev: Look | null; t0: number }

const lookCache = new Map<string, Omit<Look, 'col' | 'seed'> & { pal: Record<string, [number, number, number]> }>()
function look(deck: string, gain: { v: number }): Look {
  let L = lookCache.get(deck)
  if (!L) {
    const fx = FXS[playStyle(deck, deckById(deck)?.fx)] ?? FXS.stark
    const th = themeOf(deck) as unknown as Record<string, string>
    const pal: Record<string, [number, number, number]> = {}
    for (const k of ['bg', 'surface2', 'red', 'red2', 'redDeep', 'gold', 'gold2', 'arc', 'arc2']) pal[k] = hexRgb(th[k] ?? th.arc)
    L = { deck, fx, chars: [...fx.chars].filter(c => c.trim()).join('') || '+', pal }
    lookCache.set(deck, L)
  }
  const pal = L.pal
  // in maschera i colori sono spinti (gain): i tratti sottili, ridotti a una cella per carattere, restano leggibili
  const col = (k: PalKey, a: number) => { const p = pal[k] ?? pal.arc; const v = a * gain.v; return `rgba(${p[0]},${p[1]},${p[2]},${v < 0 ? 0 : v > 1 ? 1 : v})` }
  return { deck, fx: L.fx, chars: L.chars, col, seed: Math.random() * 100 }
}

function createAscii(canvas: HTMLCanvasElement, strength: number, maxFps: number, tier0: number) {
  const ctx = canvas.getContext('2d')
  const reduce = reduceMotion()
  const lo = document.createElement('canvas'), lx = lo.getContext('2d', { willReadFrequently: true })!
  const norm = document.createElement('canvas'), nx = norm.getContext('2d')!
  const atlas = document.createElement('canvas'), ax = atlas.getContext('2d')!
  // glifi bianchi, persistenti: a ogni fotogramma si riscrivono solo le celle che cambiano (le chiamate drawImage sono il costo vero)
  const gc = document.createElement('canvas'), gx = gc.getContext('2d')!
  let keys = new Int32Array(0)
  const GLY = [...new Set((RAMP.slice(1) + BLOCKS + Object.values(FXS).map(f => f.chars).join('')).replace(/\s/g, ''))]
  const GI = new Map(GLY.map((c, i) => [c, i]))
  let zones: Zone[] = []
  let w = 0, h = 0, cols = 0, rows = 0, cw = 12, tier = tier0, raf = 0, last = 0, frame = 0, seen = true, alive = true
  let costEma = 2, evalAt = 60, img: ImageData | null = null
  // la composizione a schermo intero non si vede nel costo JS: si guarda il ritmo vero della pagina (senza GPU crolla)
  let prevRaf = 0, dtEma = 16, rafN = 0
  const gain = { v: 4.5 }
  const SUB = 2        // la maschera ha 2×2 campioni per cella: per cella si prende il più luminoso, così i tratti sottili restano
  const t0 = performance.now()

  const buildAtlas = () => {
    const mono = getComputedStyle(document.documentElement).getPropertyValue('--mono').trim() || 'ui-monospace, monospace'
    atlas.width = GLY.length * cw; atlas.height = LEVELS.length * cw
    ax.clearRect(0, 0, atlas.width, atlas.height)
    ax.font = `600 ${Math.round(cw * 0.92)}px ${mono}`
    ax.textAlign = 'center'; ax.textBaseline = 'middle'
    LEVELS.forEach((a, r) => {
      ax.fillStyle = `rgba(255,255,255,${a})`
      GLY.forEach((c, i) => {
        const b = BLOCKS.indexOf(c)
        if (b >= 0) { ax.globalAlpha = 0.25 + b * 0.25; ax.fillRect(i * cw + 1, r * cw + 1, cw - 2, cw - 2); ax.globalAlpha = 1 }
        else ax.fillText(c, i * cw + cw / 2, r * cw + cw / 2 + 0.5)
      })
    })
  }
  const measure = () => {
    const r = canvas.parentElement?.getBoundingClientRect()
    if (!r) return
    const cell = TIERS[tier].cell
    w = r.width; h = r.height
    cols = Math.max(1, Math.ceil(w / cell)); rows = Math.max(1, Math.ceil(h / cell))
    cw = cell     // 1 px di canvas per px CSS: sono glifi tenui di sfondo, sul retina basta e costa un quarto
    canvas.width = cols * cw; canvas.height = rows * cw
    canvas.style.width = cols * cell + 'px'; canvas.style.height = rows * cell + 'px'
    norm.width = cols; norm.height = rows
    lo.width = cols * SUB; lo.height = rows * SUB
    img = nx.createImageData(cols, rows)
    gc.width = canvas.width; gc.height = canvas.height
    keys = new Int32Array(cols * rows)
    buildAtlas()
  }

  const paint = (L: Look, z: Zone, t: number, mix: number) => {
    if (mix <= 0.01) return
    const cell = TIERS[tier].cell
    const W = w, H = h
    const zy0 = z.y0 * H, zh = (z.y1 - z.y0) * H
    const R = Math.min(W, zh) * (zones.length > 1 ? 0.46 : 0.4)
    const cx = z.fx * W, cy = z.fy * H
    const tt = (t + L.seed) * 0.8
    const base = L.col
    const g: G = {
      x: lx, w: W, h: H, t: tt, prog: 0.5 + 0.5 * Math.sin(tt * 0.07), lp: 0.5 + 0.5 * Math.sin(tt * 0.17), idx: 0, n: 5,
      O: { x: W - cx, y: cy }, T: { x: cx, y: cy }, F: { x: cx - R * 0.5, y: cy - R * 0.7, w: R, h: R * 1.4 }, R, lo: true,
      c: mix >= 0.99 ? base : (k, a) => base(k, a * mix),
    }
    lx.save()
    lx.scale(SUB / cell, SUB / cell)
    lx.beginPath(); lx.rect(0, zy0, W, zh); lx.clip()
    try { L.fx.ambient(g) } catch { /* un disegno rotto non deve fermare la pagina */ }
    lx.restore()
  }

  const draw = (now: number) => {
    if (!ctx || !w || !h || !img) return
    const t = reduce ? 12 : (now - t0) / 1000
    const P = import.meta.env.DEV ? ((window as unknown as { __abgph?: Record<string, number> }).__abgph ??= {}) : null
    let q = performance.now()
    const lap = (k: string) => { if (P) { const z = performance.now(); P[k] = (P[k] ?? 0) * 0.95 + (z - q) * 0.05; q = z } }
    lx.setTransform(1, 0, 0, 1, 0, 0)
    lx.globalCompositeOperation = 'source-over'
    lx.clearRect(0, 0, lo.width, lo.height)
    lx.globalCompositeOperation = 'lighter'
    for (const z of zones) {
      const k = reduce ? 1 : Math.min(1, (t - z.t0) / MIX), e = k * k * (3 - 2 * k)
      if (z.prev && k >= 1) z.prev = null
      if (z.prev) paint(z.prev, z, t, 1 - e)
      paint(z.cur, z, t, z.prev ? e : 1)
    }
    lap('amb')
    const d = lx.getImageData(0, 0, lo.width, lo.height).data
    const LW = lo.width
    lap('read')
    const o = img.data
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    const slow = Math.floor(t * 1.6), fast = Math.floor(t * 3)
    const NG = GLY.length
    for (let y = 0, i = 0; y < rows; y++) {
      const fy = (y + 0.5) / rows
      let z = zones[0]
      for (const zz of zones) if (fy >= zz.y0 && fy < zz.y1) z = zz
      const L = z.prev && (t - z.t0) / MIX < 0.5 ? z.prev : z.cur
      const ch = L.chars
      for (let x = 0; x < cols; x++, i++) {
        const p = i * 4
        let best = 0, q0 = 0
        for (let sy = 0; sy < SUB; sy++) {
          let q = ((y * SUB + sy) * LW + x * SUB) * 4
          for (let sx = 0; sx < SUB; sx++, q += 4) {
            const a = d[q + 3]
            if (a < 6) continue
            const m = (d[q] > d[q + 1] ? (d[q] > d[q + 2] ? d[q] : d[q + 2]) : (d[q + 1] > d[q + 2] ? d[q + 1] : d[q + 2])) * a
            if (m > best) { best = m; q0 = q }
          }
        }
        const A = best ? d[q0 + 3] : 0
        if (A < 10) { o[p + 3] = 0; if (keys[i]) { gx.clearRect(x * cw, y * cw, cw, cw); keys[i] = 0 } continue }
        const r = d[q0], gg = d[q0 + 1], b = d[q0 + 2]
        const mx = Math.max(r, gg, b)
        const v = Math.sqrt((mx / 255) * (A / 255))   // curva: i tratti tenui del sito diventano caratteri leggibili
        if (v < 0.3) { o[p + 3] = 0; if (keys[i]) { gx.clearRect(x * cw, y * cw, cw, cw); keys[i] = 0 } continue }
        // colore della cella: la tinta del movimento, portata a piena luce (la luminosità la decide il glifo)
        const s = 255 / Math.max(1, mx)
        o[p] = Math.min(255, r * s + 20); o[p + 1] = Math.min(255, gg * s + 20); o[p + 2] = Math.min(255, b * s + 20); o[p + 3] = 255
        const hv = hash(i * 1.37 + Math.floor(slow + hash(i) * 5) * 3.1)
        let c: string
        const u = (v - 0.3) / 0.7
        if (u > 0.55) c = ch[Math.floor(hv * ch.length)]
        else if (u > 0.25 && hv > 0.8) c = ch[Math.floor(hash(i + fast) * ch.length)]
        else c = RAMP[Math.min(9, 1 + Math.floor(u * 9 * (0.75 + 0.25 * hv)))]
        const gi = GI.get(c) ?? 0
        const lv = u > 0.7 ? 3 : u > 0.45 ? 2 : u > 0.2 ? 1 : 0
        const key = 1 + gi + lv * NG
        if (key === keys[i]) continue
        if (keys[i]) gx.clearRect(x * cw, y * cw, cw, cw)
        keys[i] = key
        gx.drawImage(atlas, gi * cw, lv * cw, cw, cw, x * cw, y * cw, cw, cw)
      }
    }
    lap('cells')
    nx.putImageData(img, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(gc, 0, 0)
    // i glifi bianchi prendono il colore della loro cella
    ctx.globalCompositeOperation = 'source-in'
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(norm, 0, 0, cols * cw, rows * cw)
    // sotto i glifi, un alone morbido dello stesso movimento
    ctx.globalCompositeOperation = 'destination-over'
    ctx.imageSmoothingEnabled = true
    ctx.globalAlpha = 0.22 * strength
    ctx.drawImage(lo, 0, 0, cols * cw, rows * cw)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    lap('comp')
    frame++
  }

  const tick = (now: number) => {
    raf = 0
    if (!alive || !seen || document.hidden) return
    const dt = prevRaf ? now - prevRaf : 16; prevRaf = now
    if (dt < 250) { dtEma += (dt - dtEma) * 0.05; rafN++ }
    if (rafN >= 90) { rafN = 0; if (dtEma > 24 && tier < TIERS.length - 1) { tier++; measure(); dtEma = 16 } }   // pagina sotto ~40 fps: lo sfondo si alleggerisce
    const fps = Math.min(maxFps, TIERS[tier].fps)
    if (now - last >= 1000 / fps - 2) {
      last = now
      const c0 = performance.now()
      draw(now)
      const cost = performance.now() - c0
      costEma += (cost - costEma) * 0.08
      if (import.meta.env.DEV) {
        const pr = ((window as unknown as { __abg?: { avg: number; max: number; n: number; tier: number } }).__abg ??= { avg: 0, max: 0, n: 0, tier: 0 })
        pr.avg = costEma; pr.max = Math.max(pr.max, cost); pr.n++; pr.tier = tier
      }
      if (frame >= evalAt) {
        evalAt = frame + 60
        if (costEma > 5 && tier < 2) { tier++; measure() }
      }
    }
    raf = requestAnimationFrame(tick)
  }
  const start = () => { if (!reduce && alive && seen && !document.hidden && !raf) raf = requestAnimationFrame(tick) }
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0 }
  const still = () => draw(performance.now())

  const ro = new ResizeObserver(() => { measure(); still() })
  if (canvas.parentElement) ro.observe(canvas.parentElement)
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) start(); else stop() })
  io.observe(canvas)
  const onVis = () => (document.hidden ? stop() : start())
  document.addEventListener('visibilitychange', onVis)
  // il font monospazio può arrivare dopo: l'atlante si rifà una volta
  document.fonts?.ready.then(() => { if (alive) { buildAtlas(); keys.fill(0); gx.clearRect(0, 0, gc.width, gc.height); if (reduce) still() } }).catch(() => {})

  if (import.meta.env.DEV) {
    // sonda di sviluppo: n disegni di fila (funziona anche a pannello nascosto, dove requestAnimationFrame è fermo)
    (window as unknown as { __abgBench?: (n?: number, tr?: number) => unknown }).__abgBench = (n = 60, tr?: number) => {
      if (tr !== undefined && tr !== tier) { tier = tr; measure() }
      const ts: number[] = []
      for (let i = 0; i < n; i++) { const c0 = performance.now(); draw(performance.now() + i * 33); ts.push(performance.now() - c0) }
      ts.sort((a, b) => a - b)
      return { tier, cols, rows, avg: ts.reduce((a, b) => a + b, 0) / n, p50: ts[n >> 1], max: ts[n - 1], ph: (window as unknown as { __abgph?: unknown }).__abgph }
    }
  }
  return {
    set(next: ZoneIn[]) {
      const t = (performance.now() - t0) / 1000
      const same = next.length === zones.length
      zones = next.map((n, i) => {
        const old = same ? zones[i] : undefined
        if (old && old.cur.deck === n.deck) return { ...old, ...n, cur: old.cur, prev: old.prev, t0: old.t0 }
        const k = old ? Math.min(1, (t - old.t0) / MIX) : 1
        const prev = old ? (k < 0.5 && old.prev ? old.prev : old.cur) : null
        return { ...n, cur: look(n.deck, gain), prev, t0: old ? t : -MIX }
      })
      if (!w) measure()
      if (reduce) still(); else start()
    },
    dispose() {
      alive = false
      stop(); ro.disconnect(); io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      for (const c of [lo, norm, atlas, gc, canvas]) { c.width = 0; c.height = 0 }
    },
  }
}
