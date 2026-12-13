/* Arena · sfondo a tema del mazzo dentro un riquadro: lo stesso movimento "ambient" delle cinque sezioni della pagina
   (fx/attacks.ts), che qui scorre da solo piano piano invece di seguire lo scroll.
   Tutti i riquadri condividono un solo ciclo di animazione a ~30 fps; si ferma fuori schermo, a scheda nascosta
   e con prefers-reduced-motion (allora un solo fotogramma fermo). */
import { useEffect, useRef } from 'react'
import { FXS, playStyle, type G, type PalKey } from '../../fx/attacks'
import { deckById } from '../data/decks'
import { themeOf } from './cards'

type Item = { cv: HTMLCanvasElement; draw: (t: number) => void; seen: boolean }
const items = new Set<Item>()
let raf = 0, last = 0
const reduce = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const io = typeof IntersectionObserver !== 'undefined'
  ? new IntersectionObserver(es => { for (const e of es) for (const it of items) if (it.cv === e.target) it.seen = e.isIntersecting; kick() })
  : null
function tick(now: number) {
  raf = 0
  if (document.hidden) return
  if (now - last >= 33) { last = now; for (const it of items) if (it.seen) it.draw(now / 1000) }
  if ([...items].some(it => it.seen)) raf = requestAnimationFrame(tick)
}
function kick() { if (!raf && !reduce()) raf = requestAnimationFrame(tick) }
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', kick)

const rgbCache = new Map<string, [number, number, number]>()
const rgb = (hex: string) => { let v = rgbCache.get(hex); if (!v) { const n = parseInt(hex.slice(1), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; rgbCache.set(hex, v) } return v }

type Props = {
  deck: string                 // id del mazzo (o stile: stark, doom, …)
  focus?: 'center' | 'right' | 'left'   // dove sta il cuore del disegno
  scale?: number               // raggio rispetto al lato corto
  speed?: number
  boost?: number               // ripassate del disegno su se stesso: i colori del sito sono tenui per un riquadro piccolo
  className?: string
}
export default function DeckBackdrop({ deck, focus = 'center', scale = 0.46, speed = 1, boost = 2, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const fx = FXS[playStyle(deck, deckById(deck)?.fx)]
    const th = themeOf(deck) as unknown as Record<string, string>
    const col = (k: PalKey, a: number) => { const [r, g, b] = rgb(th[k] ?? th.arc); return `rgba(${r},${g},${b},${a < 0 ? 0 : a > 1 ? 1 : a})` }
    const seed = Math.random() * 100
    const draw = (t0: number) => {
      const r = cv.getBoundingClientRect()
      if (!r.width || !r.height) return
      const dpr = Math.min(1.25, window.devicePixelRatio || 1)
      const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr)
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
      const t = (t0 + seed) * speed
      const W = r.width, H = r.height
      const R = Math.min(W, H) * scale
      const cx = focus === 'right' ? W - Math.min(W * 0.22, R * 1.1) : focus === 'left' ? Math.min(W * 0.22, R * 1.1) : W / 2
      const T = { x: cx, y: H / 2 }, O = { x: W - cx, y: H / 2 }
      const prog = 0.5 + 0.5 * Math.sin(t * 0.09)
      const g: G = { x: ctx, w: W, h: H, t, prog, lp: 0.5 + 0.5 * Math.sin(t * 0.21), idx: 0, n: 5, O, T, F: { x: cx - R * 0.5, y: H / 2 - R * 0.7, w: R, h: R * 1.4 }, R, lo: false, c: col }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.clearRect(0, 0, W, H)
      ctx.globalCompositeOperation = 'lighter'
      try { ctx.save(); fx.ambient(g); ctx.restore() } catch { /* un disegno rotto non deve fermare la partita */ }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      for (let i = 0; i < boost; i++) ctx.drawImage(cv, 0, 0)
    }
    const it: Item = { cv, draw, seen: true }
    items.add(it)
    io?.observe(cv)
    draw(performance.now() / 1000)
    kick()
    return () => { items.delete(it); io?.unobserve(cv) }
  }, [deck, focus, scale, speed, boost])
  return <canvas ref={ref} className={'ar-bd' + (className ? ' ' + className : '')} aria-hidden="true" />
}
