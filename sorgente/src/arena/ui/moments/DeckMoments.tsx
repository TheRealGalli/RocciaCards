/* Arena · momenti firmati dei mazzi: entrate degli eroi chiave, magie simbolo, colpo finale.
   Guarda g.fx per conto suo (seq crescente, ignora quello che c'era prima del montaggio), al massimo un momento alla volta,
   uno per carta fisica. Livello fisso sopra il tavolo, pointer-events none; il ciclo rAF gira solo durante un momento.
   Con prefers-reduced-motion non parte nulla. */
import DeckBackdrop from '../DeckBackdrop'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { art, img, slug } from '../../../data'
import type { Game } from '../../engine/game'
import type { PlayerId } from '../../engine/types'
import { deckById } from '../../data/decks'
import { faceSlug, themeOf, themeVars } from '../cards'
import { DUR, ON_RESOLVE, STYLES, keyFor, styleOf } from './data'
import { PAINTERS, type Ctx, type PalKey } from './draw'
import './Moments.css'

type Kind = 'hero' | 'spell' | 'end'
type Moment = { id: number; kind: Kind; deck: string; style: string; art: string; full: string; title: string; sub: string; kick: string; word: string; dur: number; result?: 'win' | 'lose' | 'draw' }

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const rgbCache = new Map<string, [number, number, number]>()
const rgb = (hx: string) => { let v = rgbCache.get(hx); if (!v) { const n = parseInt(hx.slice(1), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; rgbCache.set(hx, v) } return v }
let nextId = 1

export default function DeckMoments({ g, version }: { g: Game; version: number }) {
  const seen = useRef(g.fx.length ? g.fx[g.fx.length - 1].seq : 0)
  const winner = useRef(g.winner)
  const done = useRef(new Set<string>())
  const casts = useRef(new Map<number, PlayerId>())
  const queue = useRef<Moment[]>([])
  const [cur, setCur] = useState<Moment | null>(null)
  const curRef = useRef<Moment | null>(null)
  curRef.current = cur
  const [off] = useState(reduced)

  /* eventi nuovi → momenti in coda */
  useEffect(() => {
    if (off) return
    const fresh = g.fx.filter(f => f.seq > seen.current)
    if (fresh.length) seen.current = fresh[fresh.length - 1].seq
    const add: Moment[] = []
    const mk = (p: PlayerId, kind: Kind, name: string, artSlug: string, once: string) => {
      if (done.current.has(once)) return
      const deck = g.players[p]?.deckId, k = deck && keyFor(deck, name)
      if (!deck || !k) return
      done.current.add(once)
      const d = deckById(deck), st = styleOf(deck), kd = k.kind ?? kind
      add.push({
        id: nextId++, kind: kd, deck, style: st, art: art(artSlug), full: img(artSlug), title: k.title, sub: k.sub,
        kick: `${p ? 'Avversario' : 'Tu'} · ${d?.name ?? deck} · ${kd === 'hero' ? 'entra in campo' : ON_RESOLVE.has(name) ? 'magia' : 'in campo'}`,
        word: STYLES[st].word, dur: kd === 'hero' ? DUR.hero : DUR.spell,
      })
    }
    for (const f of fresh) {
      if (f.t === 'cast') casts.current.set(f.item, f.player)
      else if (f.t === 'zone' && f.to === 'battlefield' && !ON_RESOLVE.has(f.name)) {
        const o = g.get(f.obj)
        mk(f.player, 'hero', f.name, o ? faceSlug(g, o) : slug(f.name), 'c' + f.card)
      } else if (f.t === 'buff' && f.text === 'si trasforma') {
        const o = g.get(f.obj)
        if (o && o.transformed) mk(o.controller, 'hero', g.def(o).name, faceSlug(g, o), 't' + o.cardId)
      } else if (f.t === 'resolve' && !f.countered && ON_RESOLVE.has(f.name)) {
        const p = casts.current.get(f.item)
        if (p !== undefined) mk(p, 'spell', f.name, slug(f.name), 's' + f.item)
      }
    }
    // fine partita: prende il posto di tutto
    if (g.winner !== null && winner.current === null) {
      const me = g.players[0].deckId, op = g.players[1].deckId
      const res = g.winner === 'draw' ? 'draw' : g.winner === 0 ? 'win' : 'lose'
      const wd = res === 'lose' ? op : me, st = styleOf(wd), d = deckById(wd)
      const end: Moment = {
        id: nextId++, kind: 'end', deck: wd, style: st, art: art(STYLES[st].hero), full: img(STYLES[st].hero),
        title: res === 'win' ? 'Vittoria' : res === 'lose' ? 'Sconfitta' : 'Pareggio',
        sub: res === 'draw' ? 'Nessuno resta in piedi' : `${d?.hero ?? ''} · ${d?.name ?? ''}`,
        kick: `Turno ${g.turnNo} · ${res === 'win' ? 'il colpo finale' : res === 'lose' ? `vince ${d?.hero ?? 'l’avversario'}` : 'fine partita'}`,
        word: STYLES[st].word, dur: DUR.end, result: res,
      }
      queue.current = []
      winner.current = g.winner
      setCur(end)
      return
    }
    winner.current = g.winner
    if (!add.length) return
    if (curRef.current?.kind === 'end') return
    queue.current.push(...add)
    if (queue.current.length > 2) queue.current = queue.current.slice(-2)
    if (!curRef.current) setCur(queue.current.shift() ?? null)
  }, [g, version, off])

  /* riproduzione: canvas + timer, solo mentre c'è un momento */
  const root = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!cur) return
    const c = cv.current, el = root.current
    const th = themeOf(cur.deck) as unknown as Record<string, string>
    const pal = (k: PalKey, a: number) => {
      const [r, gg, b] = k === 'white' ? [255, 255, 255] : rgb(th[k] ?? th.arc)
      return `rgba(${r},${gg},${b},${a < 0 ? 0 : a > 1 ? 1 : a})`
    }
    const paint = PAINTERS[cur.style] ?? PAINTERS.stark
    const t0 = performance.now(), dur = cur.dur / 1000
    let raf = 0
    const loop = (now: number) => {
      let t = (now - t0) / 1000, a = Math.min(1, t / dur)
      const fz = import.meta.env.DEV ? (window as unknown as { __moAt?: number }).__moAt : undefined   // collaudo: fotogramma fisso
      if (typeof fz === 'number') { a = fz; t = fz * dur }
      if (c) {
        const r = c.getBoundingClientRect(), dpr = Math.min(1.5, window.devicePixelRatio || 1)
        const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr)
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
        const x = c.getContext('2d')!
        x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h)
        x.setTransform(dpr, 0, 0, dpr, 0, 0); x.globalCompositeOperation = 'lighter'
        const bh = Math.max(180, Math.min(360, r.height * 0.34))
        const ctx: Ctx = { x, w: r.width, h: r.height, a, t, dur, c: pal, cx: r.width / 2, cy: r.height / 2, R: Math.min(r.width, r.height) * 0.26, bh, end: cur.kind === 'end', glyphs: STYLES[cur.style].glyphs }
        let shake = 0
        try { shake = paint(ctx) } catch { /* un effetto rotto non deve fermare la partita */ }
        if (el) el.style.translate = shake ? `${((Math.random() - 0.5) * shake).toFixed(1)}px ${((Math.random() - 0.5) * shake).toFixed(1)}px` : ''
      }
      if (a < 1 || fz !== undefined) raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const fin = () => { if (import.meta.env.DEV && (window as unknown as { __moAt?: number }).__moAt !== undefined) { tm = window.setTimeout(fin, 500); return } setCur(queue.current.shift() ?? null) }
    let tm = window.setTimeout(fin, cur.dur)
    return () => { cancelAnimationFrame(raf); clearTimeout(tm); if (el) el.style.translate = '' }
  }, [cur])

  if (!cur) return null
  const st = STYLES[cur.style]
  const vars = { ...themeVars(cur.deck), '--mo-dur': cur.dur + 'ms', '--mo-font': `'${st.font}'`, '--mo-case': st.upper ? 'uppercase' : 'none' } as CSSProperties
  return (
    <div key={cur.id} ref={root} className={`mo mo--${cur.style} mo--${cur.kind}${cur.result ? ' is-' + cur.result : ''}`} style={vars} aria-hidden="true">
      <div className="mo-dim" />
      <b className="mo-word">{cur.word}</b>
      <div className="mo-band has-bd">
        <DeckBackdrop deck={cur.style} scale={0.7} speed={1.6} />
        <img src={cur.art} alt="" onError={e => { const i = e.currentTarget; if (!i.src.endsWith(cur.full)) i.src = cur.full }} />
      </div>
      <canvas className="mo-cv" ref={cv} />
      <div className="mo-txt">
        <p className="mo-kick">{cur.kick}</p>
        <h2 className="mo-title">{cur.title}</h2>
        <p className="mo-sub">{cur.sub}</p>
      </div>
    </div>
  )
}
