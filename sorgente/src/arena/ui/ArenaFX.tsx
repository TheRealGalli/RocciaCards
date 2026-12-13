/* Arena · strato effetti: un canvas sopra il tavolo che disegna i colpi e le mosse "firmati" di ogni mazzo.
   hit(): gli attacchi di fx/attacks.ts (gli stessi di "Come gioca"), burst(g, a, r) da O a T, a = 0..1, senza stato.
   move(): le mosse della partita (lanci, ingressi, attacchi, morti, segnalini, vita, turno...) da ./moves, nello stile del mazzo.
   poke(): un piccolo movimento della carta vera nel DOM (Web Animations, proprietà translate/scale/filter: non tocca le classi).
   Il colore viene dal tema del mazzo. Il ciclo gira solo finché c'è qualcosa in corso. */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties } from 'react'
import { img } from '../../data'
import { FXS, playStyle, rnd, type Box, type G, type PalKey, type Pt } from '../../fx/attacks'
import { deckById } from '../data/decks'
import { hasArt, themeOf } from './cards'
import { DUR, PAINT, PRIORITY, moveShake, styleOf, type Move, type MoveKind } from './moves'
import './ArenaFX.css'

export type MoveOpts = { F?: Box; O?: Pt; T?: Pt; text?: string; dir?: number; delay?: number; scale?: number }
export type RevealCard = { slug: string; name: string; to?: { x: number; y: number; w: number } }
export type PokeKind = 'enter' | 'attack' | 'hit' | 'buff' | 'debuff'
export type FXApi = {
  hit: (deckId: string, O: Pt, T: Pt, F?: Box, power?: number) => void
  move: (kind: MoveKind, deckId: string, o: MoveOpts) => void
  poke: (el: Element | null | undefined, kind: PokeKind, deckId: string, dir?: number) => void
  /** carte rivelate / esiliate / prese: in grande al centro per ~1,2 s, poi volano verso la loro zona */
  reveal: (deckId: string, cards: RevealCard[], caption: string, sub?: string) => void
}
type RvCard = RevealCard & { x: number; y: number; w: number; rot: number; tx: number; ty: number; ts: number }
type Rv = { id: number; vars: CSSProperties; caption: string; sub?: string; cards: RvCard[]; more: number; capTop: number }
let RVID = 1
const RV_HOLD = 1200, RV_OUT = 450
type Col = (k: PalKey, a: number) => string
type Hit = { fx: (typeof FXS)[string]; col: Col; O: Pt; T: Pt; F: Box; t0: number; dur: number; seed: number; power: number }
type Mv = { m: Move; style: string; col: Col; t0: number; dur: number; seed: number; pri: number }

const MAX_MOVES = 26
const rgbCache = new Map<string, [number, number, number]>()
const rgb = (hex: string) => { let v = rgbCache.get(hex); if (!v) { const n = parseInt(hex.slice(1), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; rgbCache.set(hex, v) } return v }
const palette = new Map<string, { style: string; col: Col; th: Record<string, string> }>()
function paletteOf(deckId: string) {
  let p = palette.get(deckId)
  if (!p) {
    const th = themeOf(deckId) as unknown as Record<string, string>
    const col: Col = (k, a) => { const [rr, gg, bb] = rgb(th[k] ?? th.arc); return `rgba(${rr},${gg},${bb},${a < 0 ? 0 : a > 1 ? 1 : a})` }
    p = { style: playStyle(deckId, deckById(deckId)?.fx), col, th }
    palette.set(deckId, p)
  }
  return p
}

const ArenaFX = forwardRef<FXApi>(function ArenaFX(_, ref) {
  const cv = useRef<HTMLCanvasElement>(null)
  const hits = useRef<Hit[]>([])
  const moves = useRef<Mv[]>([])
  const raf = useRef(0)
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const asked = useRef(0)
  const [rvs, setRvs] = useState<Rv[]>([])
  useEffect(() => () => { cancelAnimationFrame(raf.current); raf.current = 0 }, [])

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
      moves.current = moves.current.filter(x => (now - x.t0) / 1000 < x.dur)
      if (!hits.current.length && !moves.current.length) return
      let shake = 0
      for (const x of hits.current) {
        const a = Math.max(0, (now - x.t0) / 1000 / x.dur)
        shake = Math.max(shake, (x.fx.shake?.(a) ?? 0) * x.power * 0.5)
      }
      for (const x of moves.current) {
        const a = (now - x.t0) / 1000 / x.dur
        if (a >= 0) shake = Math.max(shake, moveShake(x.style, x.m.kind, a))
      }
      ctx.setTransform(dpr, 0, 0, dpr, shake ? (Math.random() - 0.5) * shake * dpr : 0, shake ? (Math.random() - 0.5) * shake * dpr : 0)
      ctx.globalCompositeOperation = 'lighter'
      const base = { x: ctx, w: r.width, h: r.height, t: now / 1000, prog: 0.5, idx: 0, n: 1, R: Math.min(r.width, r.height) * 0.2, lo: false }
      // prima le mosse (sotto), poi i colpi
      for (const x of moves.current) {
        const a = (now - x.t0) / 1000 / x.dur
        if (a < 0) continue
        const g: G = { ...base, lp: a, O: x.m.O, T: x.m.T, F: x.m.F, c: x.col }
        ctx.save()
        try { PAINT[x.m.kind](g, Math.min(1, a), rnd(x.seed), x.m, styleOf(x.style)) } catch { /* una mossa rotta non deve fermare la partita */ }
        ctx.restore()
        ctx.globalCompositeOperation = 'lighter'
      }
      for (const x of hits.current) {
        const a = Math.min(1, Math.max(0, (now - x.t0) / 1000 / x.dur))
        const g: G = { ...base, lp: a, O: x.O, T: x.T, F: x.F, c: x.col }
        ctx.save()
        try { x.fx.burst(g, a, rnd(x.seed)) } catch { /* un effetto rotto non deve fermare la partita */ }
        ctx.restore()
        ctx.globalCompositeOperation = 'lighter'
      }
      asked.current = performance.now()
      raf.current = requestAnimationFrame(loop)
    }
    // un fotogramma chiesto e mai arrivato (annullato da uno smontaggio, scheda in background) non deve bloccare il ciclo
    const kick = () => {
      const now = performance.now()
      if (raf.current && now - asked.current < 400) return
      cancelAnimationFrame(raf.current)
      asked.current = now
      raf.current = requestAnimationFrame(loop)
    }
    const host = () => { const b = cv.current?.getBoundingClientRect(); return { ox: b?.left ?? 0, oy: b?.top ?? 0, w: b?.width ?? window.innerWidth, h: b?.height ?? window.innerHeight } }
    return {
      hit(deckId, O, T, F, power = 1) {
        if (reduce) return
        const { style, col } = paletteOf(deckId)
        const fx = FXS[style]
        const { ox, oy } = host()
        const o = { x: O.x - ox, y: O.y - oy }, t = { x: T.x - ox, y: T.y - oy }
        if (hits.current.length >= 8) hits.current.shift()
        hits.current.push({ fx, col, O: o, T: t, F: F ? { ...F, x: F.x - ox, y: F.y - oy } : { x: t.x - 60, y: t.y - 84, w: 120, h: 168 }, t0: performance.now(), dur: Math.min(1.35, fx.dur * 0.85), seed: Math.random() * 1000, power })
        kick()
      },
      move(kind, deckId, o) {
        if (reduce) return
        const { style, col } = paletteOf(deckId)
        const { ox, oy, w, h } = host()
        const F: Box = o.F ? { x: o.F.x - ox, y: o.F.y - oy, w: o.F.w, h: o.F.h } : { x: w / 2 - 50, y: h / 2 - 70, w: 100, h: 140 }
        const mid = { x: F.x + F.w / 2, y: F.y + F.h / 2 }
        const O = o.O ? { x: o.O.x - ox, y: o.O.y - oy } : mid
        const T = o.T ? { x: o.T.x - ox, y: o.T.y - oy } : mid
        const pri = PRIORITY[kind]
        if (moves.current.length >= MAX_MOVES) {
          // posto pieno: esce la mossa meno importante (la più vecchia a parità), se lo è meno di questa
          let worst = -1
          for (let i = 0; i < moves.current.length; i++) if (worst < 0 || moves.current[i].pri < moves.current[worst].pri) worst = i
          if (worst < 0 || moves.current[worst].pri > pri) return
          moves.current.splice(worst, 1)
        }
        moves.current.push({ m: { kind, F, O, T, text: o.text, dir: o.dir ?? -1, sc: o.scale ?? 1 }, style, col, t0: performance.now() + (o.delay ?? 0) * 1000, dur: DUR[kind] * (o.scale ?? 1), seed: Math.random() * 1000, pri })
        kick()
      },
      poke(el, kind, deckId, dir = -1) {
        if (reduce || !el || !(el as HTMLElement).animate) return
        const c = paletteOf(deckId).th
        const glowC = kind === 'debuff' || kind === 'hit' ? c.red2 : kind === 'buff' ? c.gold2 : c.arc
        const e = el as HTMLElement
        const opt: KeyframeAnimationOptions = { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)', composite: 'add' }
        try {
          switch (kind) {
            case 'enter':
              e.animate([{ scale: '1.16', filter: `brightness(1.9) drop-shadow(0 0 16px ${glowC})` }, { scale: '1', filter: 'brightness(1) drop-shadow(0 0 0 transparent)' }], { ...opt, duration: 620, composite: 'replace' })
              break
            case 'attack':
              e.animate([{ translate: '0 0' }, { translate: `0 ${dir * 34}px`, offset: 0.32 }, { translate: '0 0' }], { ...opt, duration: 560 })
              break
            case 'hit':
              e.animate([{ translate: '0 0' }, { translate: '-6px 2px', offset: 0.15 }, { translate: '5px -2px', offset: 0.35 }, { translate: '-3px 1px', offset: 0.6 }, { translate: '0 0' }], { ...opt, duration: 420, easing: 'linear' })
              e.animate([{ filter: `brightness(1.8) drop-shadow(0 0 14px ${glowC})` }, { filter: 'brightness(1) drop-shadow(0 0 0 transparent)' }], { duration: 420, easing: 'ease-out' })
              break
            case 'buff': case 'debuff':
              e.animate([{ filter: `brightness(1.6) drop-shadow(0 0 14px ${glowC})` }, { filter: 'brightness(1) drop-shadow(0 0 0 transparent)' }], { duration: 650, easing: 'ease-out' })
              break
          }
        } catch { /* proprietà non supportate: niente movimento, la partita va avanti */ }
      },
      reveal(deckId, list, caption, sub) {
        if (!list.length) return
        const { th } = paletteOf(deckId)
        const { ox, oy, w, h } = host()
        const shown = list.slice(0, 7), n = shown.length
        const cw = Math.round(Math.max(84, Math.min(170, (w * 0.62) / n, h * 0.3))), chh = cw * 680 / 488
        const gap = Math.min(cw * 0.86, (w * 0.7 - cw) / Math.max(1, n - 1))
        const cx = w / 2, cy = h * 0.46
        const cards: RvCard[] = shown.map((c, i) => {
          const u = n > 1 ? i / (n - 1) - 0.5 : 0
          const x = cx + u * gap * (n - 1) - cw / 2, y = cy - chh / 2 + Math.abs(u) * cw * 0.22
          const to = c.to ? { x: c.to.x - ox, y: c.to.y - oy, w: c.to.w } : { x: cx, y: h + 40, w: cw * 0.3 }
          return { ...c, x, y, w: cw, rot: u * 14, tx: to.x - (x + cw / 2), ty: to.y - (y + chh / 2), ts: Math.max(0.12, Math.min(1, to.w / cw)) }
        })
        const id = RVID++
        const vars = { '--rv-a': th.arc, '--rv-a2': th.arc2, '--rv-g': th.gold2, '--rv-r': th.red2, '--rv-hold': RV_HOLD + 'ms', '--rv-out': RV_OUT + 'ms' } as CSSProperties
        setRvs(v => [...v.slice(-1), { id, vars, caption, sub, cards, more: list.length - n, capTop: Math.min(h - 70, cy + chh / 2 + cw * 0.2 + 18) }])
        window.setTimeout(() => setRvs(v => v.filter(r => r.id !== id)), RV_HOLD + RV_OUT + 120)
        if (!reduce) {
          // il sigillo del mazzo dietro al ventaglio
          const p = paletteOf(deckId)
          const F: Box = { x: cx - cw, y: cy - chh / 2, w: cw * 2, h: chh }
          moves.current.push({ m: { kind: 'reveal', F, O: { x: cx, y: cy }, T: { x: cx, y: cy }, dir: -1, sc: 1.4 }, style: p.style, col: p.col, t0: performance.now(), dur: 1.3, seed: Math.random() * 1000, pri: PRIORITY.reveal })
          kick()
        }
      },
    }
  }, [reduce])

  return (
    <>
      <canvas className="ar-fx" ref={cv} aria-hidden="true" />
      {rvs.map(rv => (
        <div key={rv.id} className="ar-rv" style={rv.vars} role="status" aria-live="polite">
          {rv.cards.map((c, i) => (
            <div key={i} className="ar-rv-card" style={{ left: c.x, top: c.y, width: c.w, '--rot': c.rot + 'deg', '--tx': c.tx + 'px', '--ty': c.ty + 'px', '--ts': c.ts, '--i': i } as CSSProperties}>
              {hasArt(c.slug) ? <img src={img(c.slug)} alt={c.name} draggable={false} /> : <span className="ar-rv-tok">{c.name}</span>}
            </div>
          ))}
          <div className="ar-rv-cap" style={{ top: rv.capTop }}><b>{rv.caption}{rv.more > 0 ? ` (+${rv.more})` : ''}</b>{rv.sub && <small>{rv.sub}</small>}</div>
        </div>
      ))}
    </>
  )
})
export default ArenaFX
