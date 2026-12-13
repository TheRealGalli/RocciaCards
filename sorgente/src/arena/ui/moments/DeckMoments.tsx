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
import { DUR, KEYS, ON_RESOLVE, STYLES, keyFor, styleOf } from './data'
import { PAINTERS, type Ctx, type PalKey } from './draw'
import { atlasFor, beginLo, compose, freeEcho, makeEcho, picker, sizeEcho, stamp } from '../bdascii'
import { createTitleFX, type TitleFX } from './title'
import './Moments.css'
import { canvasDpr } from '../quality'
import { preload, whenReady } from '../preload'
import { bigPlay } from '../bigrules'

const CELL = 13          // cella dell'eco ASCII a tutto schermo (px css)
/* velo: l'eco si attenua dietro al titolo (sprite pre-renderizzato una volta) */
let veil: HTMLCanvasElement | null = null
const veilOf = () => {
  if (veil) return veil
  veil = document.createElement('canvas'); veil.width = veil.height = 128
  const x = veil.getContext('2d')!, gr = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, 'rgba(0,0,0,.92)'); gr.addColorStop(0.55, 'rgba(0,0,0,.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)')
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128)
  return veil
}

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
  /* il prossimo momento parte solo con l'illustrazione già decodificata (al massimo 700 ms di attesa): niente fascia vuota che scatta */
  const waiting = useRef(false)
  const next = () => {
    const m = queue.current.shift()
    if (!m) { setCur(null); return }
    waiting.current = true
    void whenReady(m.art, 700).then(() => { waiting.current = false; if (curRef.current?.kind !== 'end') setCur(m) })
  }
  /* le illustrazioni dei momenti dei due mazzi si preparano subito, nei momenti liberi */
  useEffect(() => {
    if (off) return
    const urls: string[] = []
    for (const p of g.players) {
      const st = styleOf(p.deckId)
      urls.push(art(STYLES[st].hero), img(STYLES[st].hero))
      for (const name of Object.keys(KEYS[p.deckId] ?? {})) urls.push(art(slug(name)))
    }
    preload(urls)
  }, [off])   // eslint-disable-line react-hooks/exhaustive-deps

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
    // una creatura arrivata con una giocata grossa ha già la sua animazione (BigPlay): niente momento doppio
    const big = new Set<number>()
    for (const f of fresh) { const b = bigPlay(f); if (b?.star) big.add(b.star.obj) }
    for (const f of fresh) {
      if (f.t === 'cast') casts.current.set(f.item, f.player)
      else if (f.t === 'zone' && f.to === 'battlefield' && !ON_RESOLVE.has(f.name) && !big.has(f.obj)) {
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
    if (!curRef.current && !waiting.current) next()
  }, [g, version, off])

  /* i font dei titoli pronti prima del primo momento: la sagoma ASCII del titolo nasce dal font vero */
  useEffect(() => {
    if (off || !document.fonts) return
    for (const f of new Set(Object.values(STYLES).map(s => s.font))) document.fonts.load(`400 100px '${f}'`).catch(() => null)
  }, [off])

  /* collaudo (solo sviluppo): window.__moPlay('thor', 'hero' | 'spell' | 'end') fa partire il momento di un mazzo */
  useEffect(() => {
    if (!import.meta.env.DEV || off) return
    const w = window as unknown as { __moPlay?: (st: string, kind?: Kind) => void }
    w.__moPlay = (st0, kind = 'hero') => {
      const st = styleOf(st0), k = Object.values(KEYS[st] ?? {})[0], S0 = STYLES[st]
      setCur({ id: nextId++, kind, deck: st, style: st, art: art(S0.hero), full: img(S0.hero), title: kind === 'end' ? 'Vittoria' : k?.title ?? st, sub: k?.sub ?? '', kick: `Tu · ${st} · prova`, word: S0.word, dur: kind === 'end' ? DUR.end : kind === 'hero' ? DUR.hero : DUR.spell, result: kind === 'end' ? 'win' : undefined })
    }
    return () => { delete w.__moPlay }
  }, [off])

  /* riproduzione: canvas + timer, solo mentre c'è un momento */
  const root = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const asc = useRef<HTMLCanvasElement>(null)
  const tcv = useRef<HTMLCanvasElement>(null)
  const ttl = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!cur) return
    const c = cv.current, el = root.current, ac = asc.current
    const th = themeOf(cur.deck) as unknown as Record<string, string>
    const pal = (k: PalKey, a: number) => {
      const [r, gg, b] = k === 'white' ? [255, 255, 255] : rgb(th[k] ?? th.arc)
      return `rgba(${r},${gg},${b},${a < 0 ? 0 : a > 1 ? 1 : a})`
    }
    // nella tela bassa dell'eco l'alpha sale: le linee sottili accendono comunque la loro cella
    const loPal = (k: PalKey, a: number) => {
      const [r, gg, b] = k === 'white' ? [255, 255, 255] : rgb(th[k] ?? th.arc), v = a * 1.5
      return `rgba(${r},${gg},${b},${v < 0 ? 0 : v > 1 ? 1 : v})`
    }
    const paint = PAINTERS[cur.style] ?? PAINTERS.stark
    const sty = STYLES[cur.style]
    const pick = picker(sty.glyphs, cur.style === 'hulk' || cur.style === 'thunderbolts')
    const echo = makeEcho()
    // titolo ASCII: le lettere si compongono con i glifi del mazzo, poi il testo vero (se non si può, resta l'animazione CSS)
    let tfx: TitleFX | null = null
    if (el && ttl.current && tcv.current) {
      try { tfx = createTitleFX(ttl.current, el, tcv.current, { style: cur.style, glyphs: sty.glyphs, main: th.arc, alt: th.red2, hot: th.gold2 }) } catch { tfx = null }
      if (!tfx) el.classList.remove('has-tfx')
    }
    // posto del titolo (relativo al livello), letto una volta: niente letture di layout nel ciclo
    const rb = el?.getBoundingClientRect(), tb = ttl.current?.getBoundingClientRect()
    const tr = rb && tb && tb.width ? { x: tb.left - rb.left, y: tb.top - rb.top, w: tb.width, h: tb.height } : null
    const t0 = performance.now(), dur = cur.dur / 1000
    let raf = 0, frame = 0
    const loop = (now: number) => {
      let t = (now - t0) / 1000, a = Math.min(1, t / dur)
      const fz = import.meta.env.DEV ? (window as unknown as { __moAt?: number }).__moAt : undefined   // collaudo: fotogramma fisso
      if (typeof fz === 'number') { a = fz; t = fz * dur }
      const c0 = performance.now()
      if (c) {
        const r = c.getBoundingClientRect(), dpr = canvasDpr(1.5, 1.25)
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
        // eco ASCII dello stesso disegno nei glifi del mazzo, a fotogrammi alterni (i glifi scattano, non scorrono)
        if (ac && (frame % 2 === 0 || typeof fz === 'number')) {
          const ad = canvasDpr(1.5, 1), cw = Math.round(CELL * ad), cc = cw / ad
          const cols = Math.ceil(r.width / cc), rows = Math.ceil(r.height / cc)
          const aw = Math.round(r.width * ad), ah = Math.round(r.height * ad)
          if (ac.width !== aw || ac.height !== ah) { ac.width = aw; ac.height = ah }
          sizeEcho(echo, cols, rows)
          const lx = beginLo(echo, cc)
          try { lx.save(); paint({ ...ctx, x: lx, c: loPal, lo: true, cell: cc }); lx.restore() } catch { /* idem */ }
          const ax = ac.getContext('2d')!
          ax.setTransform(1, 0, 0, 1, 0, 0); ax.globalCompositeOperation = 'source-over'; ax.clearRect(0, 0, aw, ah)
          stamp(echo, atlasFor(sty.glyphs, cw), cw, { gain: cur.kind === 'end' ? 2.4 : 2.2, soft: true, dither: 0.55, thr: 0.1, pick: pick(Math.floor(t * 12)), hot: 0.82, tick: Math.floor(t * 10) })
          compose(echo, ax)
          // il titolo resta leggibile
          if (tr) {
            ax.setTransform(ad, 0, 0, ad, 0, 0)
            ax.globalCompositeOperation = 'destination-out'
            ax.drawImage(veilOf(), tr.x - tr.w * 0.3, tr.y - tr.h * 0.9, tr.w * 1.6, tr.h * 2.8)
            ax.globalCompositeOperation = 'source-over'; ax.setTransform(1, 0, 0, 1, 0, 0)
          }
        }
        frame++
      }
      tfx?.draw(a)
      if (import.meta.env.DEV) {   // sonda di sviluppo: ms di disegno per fotogramma (media, picco)
        const P = ((window as unknown as { __mofx?: { avg: number; max: number; n: number } }).__mofx ??= { avg: 0, max: 0, n: 0 }), d = performance.now() - c0
        P.avg += (d - P.avg) * 0.1; P.max = Math.max(P.max, d); P.n++
      }
      if (a < 1 || fz !== undefined) raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const fin = () => { if (import.meta.env.DEV && (window as unknown as { __moAt?: number }).__moAt !== undefined) { tm = window.setTimeout(fin, 500); return } setCur(null); next() }
    let tm = window.setTimeout(fin, cur.dur)
    return () => { cancelAnimationFrame(raf); clearTimeout(tm); if (el) el.style.translate = ''; tfx?.dispose(); freeEcho(echo); if (ac) ac.width = ac.height = 0 }
  }, [cur])

  if (!cur) return null
  const st = STYLES[cur.style]
  const vars = { ...themeVars(cur.deck), '--mo-dur': cur.dur + 'ms', '--mo-font': `'${st.font}'`, '--mo-case': st.upper ? 'uppercase' : 'none' } as CSSProperties
  return (
    <div key={cur.id} ref={root} className={`mo has-tfx mo--${cur.style} mo--${cur.kind}${cur.result ? ' is-' + cur.result : ''}`} style={vars} aria-hidden="true">
      <div className="mo-dim" />
      <b className="mo-word">{cur.word}</b>
      <div className="mo-band has-bd">
        <DeckBackdrop deck={cur.style} scale={0.7} speed={1.6} />
        <img src={cur.art} alt="" onError={e => { const i = e.currentTarget; if (!i.src.endsWith(cur.full)) i.src = cur.full }} />
      </div>
      <canvas className="mo-cv" ref={cv} />
      <canvas className="mo-as" ref={asc} />
      <div className="mo-txt">
        <p className="mo-kick">{cur.kick}</p>
        <h2 className="mo-title" ref={ttl}>{cur.title}</h2>
        <p className="mo-sub">{cur.sub}</p>
      </div>
      <canvas className="mo-tcv" ref={tcv} />
    </div>
  )
}
