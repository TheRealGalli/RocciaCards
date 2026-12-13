/* Arena · sfondo a tema del mazzo dentro un riquadro: lo stesso movimento "ambient" delle cinque sezioni della pagina
   (fx/attacks.ts), che qui scorre da solo piano piano, reso in caratteri ASCII con i glifi e i colori del mazzo
   (eco come in fx/PlayFX.tsx: disegno in bassa risoluzione, una cella = un glifo) sopra un alone morbido dello stesso disegno.
   Costi: tela bassa di qualche migliaio di celle, atlante dei glifi condiviso per mazzo + cella, niente disegno a piena risoluzione.
   Tutti i riquadri condividono un solo ciclo di animazione a ~30 fps; si ferma fuori schermo, a scheda nascosta
   e con prefers-reduced-motion (allora un solo fotogramma fermo). */
import { useEffect, useRef } from 'react'
import { FXS, playStyle, type G, type PalKey } from '../../fx/attacks'
import { deckById } from '../data/decks'
import { themeOf } from './cards'
import { STYLES } from './moments/data'
import { atlasFor, beginLo, compose, freeEcho, makeEcho, picker, rgbOf, sizeEcho, stamp, type Echo } from './bdascii'
import { LOW, canvasDpr } from './quality'

// big: riquadro grande (le due metà del campo): ridisegnato a giri alterni (~15 fps), sfasato rispetto agli altri grandi
type Item = { cv: HTMLCanvasElement; draw: (t: number) => void; seen: boolean; w: number; h: number; big: boolean; phase: number }
const items = new Set<Item>()
let raf = 0, last = 0, tickNo = 0, bigs = 0
const reduce = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const find = (el: Element) => { for (const it of items) if (it.cv === el) return it }
const io = typeof IntersectionObserver !== 'undefined'
  ? new IntersectionObserver(es => { for (const e of es) { const it = find(e.target); if (it) it.seen = e.isIntersecting } kick() })
  : null
// misure dal ResizeObserver: nessuna lettura di layout dentro il ciclo di disegno
const ro = typeof ResizeObserver !== 'undefined'
  ? new ResizeObserver(es => { for (const e of es) { const it = find(e.target); if (it) { it.w = e.contentRect.width; it.h = e.contentRect.height; if (reduce() || !raf) it.draw(performance.now() / 1000) } } })
  : null
function tick(now: number) {
  raf = 0
  if (document.hidden) return
  if (now - last >= (LOW ? 66 : 50)) {   // ~20 fps: un moto lento non chiede di più   // telefono: ~20 fps (i grandi ~10)
    last = now
    const P = import.meta.env.DEV ? ((window as unknown as { __bdfx?: { avg: number; n: number; items: number } }).__bdfx ??= { avg: 0, n: 0, items: 0 }) : null
    const c0 = P ? performance.now() : 0
    let k = 0
    tickNo++
    for (const it of items) if (it.seen && (!it.big || (tickNo + it.phase) % 2 === 0)) { it.draw(now / 1000); k++ }
    if (P) { P.avg += (performance.now() - c0 - P.avg) * 0.05; P.n++; P.items = k }   // sonda di sviluppo: ms per giro, riquadri disegnati
  }
  for (const it of items) if (it.seen) { raf = requestAnimationFrame(tick); break }
}
// collaudo (solo sviluppo): costo CPU di un giro di disegno di tutti i riquadri visibili, senza dipendere da rAF
if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as { __bdBench?: (n?: number) => object }).__bdBench = (n = 60) => {
  const vis = [...items].filter(it => it.seen && it.w && it.h), t0 = performance.now() / 1000
  const c0 = performance.now()
  for (let k = 0; k < n; k++) for (const it of vis) it.draw(t0 + k / 30)
  const ms = (performance.now() - c0) / n
  return { items: vis.length, msAllEveryTick: +ms.toFixed(2), sizes: vis.map(it => `${Math.round(it.w)}x${Math.round(it.h)}${it.big ? ' (15fps)' : ''}`) }
}
function kick() { if (!raf && !reduce()) raf = requestAnimationFrame(tick) }
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', kick)

const rgbCache = new Map<string, [number, number, number]>()
const rgb = (hex: string) => { let v = rgbCache.get(hex); if (!v) { v = rgbOf(hex); rgbCache.set(hex, v) } return v }

type Props = {
  deck: string                 // id del mazzo (o stile: stark, doom, …)
  focus?: 'center' | 'right' | 'left'   // dove sta il cuore del disegno
  scale?: number               // raggio rispetto al lato corto
  speed?: number
  boost?: number               // quanto si accendono i glifi: i colori del sito sono tenui per un riquadro piccolo
  className?: string
}
export default function DeckBackdrop({ deck, focus = 'center', scale = 0.46, speed = 1, boost = 2, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const style = playStyle(deck, deckById(deck)?.fx), fx = FXS[style]
    const glyphs = STYLES[deck]?.glyphs ?? STYLES[style]?.glyphs ?? fx.chars
    const pick = picker(glyphs, style === 'hulk' || style === 'thunderbolts')
    const th = themeOf(deck) as unknown as Record<string, string>
    // nella tela bassa i colori sono quelli veri, con l'alpha alzata: diventano intensità e tinta della cella
    const col = (k: PalKey, a: number) => { const [r, g, b] = rgb(th[k] ?? th.arc); const v = a * 1.3; return `rgba(${r},${g},${b},${v < 0 ? 0 : v > 1 ? 1 : v})` }
    const dots = rgb(th.arc)
    const seed = Math.random() * 100
    const e: Echo = makeEcho()
    const gain = 1.6 + boost * 0.8
    let lastT = -1
    const draw = (t0: number) => {
      const W = it.w, H = it.h
      if (!W || !H) return
      const dpr = canvasDpr(1.25, 1)
      const cell = Math.max(7, Math.min(W * H > 200000 ? 14 : 12, Math.round(Math.min(W, H) / 10)))   // riquadri grandi: celle più larghe, meno glifi
      const cw = Math.max(6, Math.round(cell * dpr)), cc = cw / dpr     // cella in pixel del dispositivo (intera) e in css
      const cols = Math.ceil(W / cc), rows = Math.ceil(H / cc)
      it.big = cols * rows > 1500
      const pw = Math.round(W * dpr), ph = Math.round(H * dpr)     // l'ultima riga e colonna di celle escono dal bordo
      if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph }
      sizeEcho(e, cols, rows)
      const t = (t0 + seed) * speed
      if (t === lastT) return
      lastT = t
      const R = Math.min(W, H) * scale
      const cx = focus === 'right' ? W - Math.min(W * 0.22, R * 1.1) : focus === 'left' ? Math.min(W * 0.22, R * 1.1) : W / 2
      const T = { x: cx, y: H / 2 }, O = { x: W - cx, y: H / 2 }
      const prog = 0.5 + 0.5 * Math.sin(t * 0.09)
      const lx = beginLo(e, cc, 0.85, 0.45)
      const g: G = { x: lx, w: W, h: H, t, prog, lp: 0.5 + 0.5 * Math.sin(t * 0.21), idx: 0, n: 5, O, T, F: { x: cx - R * 0.5, y: H / 2 - R * 0.7, w: R, h: R * 1.4 }, R, lo: true, c: col }
      try { lx.save(); fx.ambient(g); lx.restore() } catch { /* un disegno rotto non deve fermare la partita */ }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.clearRect(0, 0, pw, ph)
      const at = atlasFor(glyphs, cw)
      stamp(e, at, cw, { gain, soft: true, thr: 0.1, dither: 0.6, pick: pick(Math.floor(t * 4)), dots, dotRate: 0.035, tick: Math.floor(t * 2) })
      compose(e, ctx)
      // alone: la stessa tela bassa ingrandita e smussata, dietro ai glifi
      ctx.globalCompositeOperation = 'destination-over'
      ctx.globalAlpha = 0.5
      ctx.drawImage(e.lo, 0, 0, cols * cw, rows * cw)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
    const r0 = cv.getBoundingClientRect()
    const it: Item = { cv, draw, seen: true, w: r0.width, h: r0.height, big: false, phase: bigs++ % 2 }
    items.add(it)
    io?.observe(cv)
    ro?.observe(cv)
    draw(performance.now() / 1000)
    kick()
    return () => { items.delete(it); io?.unobserve(cv); ro?.unobserve(cv); freeEcho(e) }
  }, [deck, focus, scale, speed, boost])
  return <canvas ref={ref} className={'ar-bd' + (className ? ' ' + className : '')} aria-hidden="true" />
}
