/* Arena · strato effetti: un canvas sopra il tavolo che disegna i colpi "firmati" di ogni mazzo.
   Riusa gli attacchi di fx/attacks.ts (gli stessi di "Come gioca"): burst(g, a, r) da O a T, a = 0..1, senza stato.
   Il colore viene dal tema del mazzo che colpisce. Il ciclo gira solo finché c'è un colpo in corso. */
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { FXS, playStyle, rnd, type Box, type G, type PalKey, type Pt } from '../../fx/attacks'
import { deckById } from '../data/decks'
import { themeOf } from './cards'

export type FXApi = { hit: (deckId: string, O: Pt, T: Pt, F?: Box, power?: number) => void }
type Hit = { fx: (typeof FXS)[string]; col: (k: PalKey, a: number) => string; O: Pt; T: Pt; F: Box; t0: number; dur: number; seed: number; power: number }

const rgbCache = new Map<string, [number, number, number]>()
const rgb = (hex: string) => { let v = rgbCache.get(hex); if (!v) { const n = parseInt(hex.slice(1), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; rgbCache.set(hex, v) } return v }

const ArenaFX = forwardRef<FXApi>(function ArenaFX(_, ref) {
  const cv = useRef<HTMLCanvasElement>(null)
  const hits = useRef<Hit[]>([])
  const raf = useRef(0)
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  useImperativeHandle(ref, () => {
    const loop = (now: number) => {
      raf.current = 0
      const c = cv.current
      if (!c) return
      const ctx = c.getContext('2d')!
      const r = c.getBoundingClientRect(), dpr = Math.min(1.5, window.devicePixelRatio || 1)
      const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr)
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.clearRect(0, 0, w, h)
      hits.current = hits.current.filter(x => (now - x.t0) / 1000 < x.dur)
      if (!hits.current.length) return
      let shake = 0
      for (const x of hits.current) {
        const a = Math.max(0, (now - x.t0) / 1000 / x.dur)
        shake = Math.max(shake, (x.fx.shake?.(a) ?? 0) * x.power * 0.5)
      }
      ctx.setTransform(dpr, 0, 0, dpr, shake ? (Math.random() - 0.5) * shake * dpr : 0, shake ? (Math.random() - 0.5) * shake * dpr : 0)
      ctx.globalCompositeOperation = 'lighter'
      for (const x of hits.current) {
        const a = Math.min(1, Math.max(0, (now - x.t0) / 1000 / x.dur))
        const g: G = { x: ctx, w: r.width, h: r.height, t: now / 1000, prog: 0.5, lp: a, idx: 0, n: 1, O: x.O, T: x.T, F: x.F, R: Math.min(r.width, r.height) * 0.2, lo: false, c: x.col }
        ctx.save()
        try { x.fx.burst(g, a, rnd(x.seed)) } catch { /* un effetto rotto non deve fermare la partita */ }
        ctx.restore()
      }
      raf.current = requestAnimationFrame(loop)
    }
    return {
      hit(deckId, O, T, F, power = 1) {
        if (reduce) return
        const d = deckById(deckId)
        const style = playStyle(deckId, d?.fx)
        const fx = FXS[style]
        const th = themeOf(deckId) as unknown as Record<string, string>
        const col = (k: PalKey, a: number) => { const [rr, gg, bb] = rgb(th[k] ?? th.arc); return `rgba(${rr},${gg},${bb},${a < 0 ? 0 : a > 1 ? 1 : a})` }
        const host = cv.current?.getBoundingClientRect()
        const ox = host?.left ?? 0, oy = host?.top ?? 0
        const o = { x: O.x - ox, y: O.y - oy }, t = { x: T.x - ox, y: T.y - oy }
        hits.current.push({ fx, col, O: o, T: t, F: F ? { ...F, x: F.x - ox, y: F.y - oy } : { x: t.x - 60, y: t.y - 84, w: 120, h: 168 }, t0: performance.now(), dur: Math.min(1.35, fx.dur * 0.85), seed: Math.random() * 1000, power })
        if (!raf.current) raf.current = requestAnimationFrame(loop)
      },
    }
  }, [reduce])

  return <canvas className="ar-fx" ref={cv} aria-hidden="true" />
})
export default ArenaFX
