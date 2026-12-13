/* Arena · strato effetti: un canvas sopra il tavolo che disegna i colpi e le mosse "firmati" di ogni mazzo.
   hit(): gli attacchi di fx/attacks.ts (gli stessi di "Come gioca"), burst(g, a, r) da O a T, a = 0..1, senza stato;
          con n, la cifra del danno in glifi sul bersaglio (mossa interna 'damage').
   move(): le mosse della partita (lanci, ingressi, attacchi, morti, segnalini, vita, turno...) da ./moves, nello stile del mazzo;
          una carta che entra in campo nasce prima in ASCII al centro del tavolo e vola al suo posto (mossa interna 'summon').
   Sopra il vettoriale, lo strato ASCII (./ascii): glifi del mazzo da un atlante pre-renderizzato (APAINT, una funzione per mossa)
   e l'"eco" ASCII come in fx/PlayFX: le stesse mosse ridisegnate a 1/CELL di risoluzione, lette in CPU e ristampate in glifi,
   una passata per mazzo (al più due), a frame alterni o più radi quando le mosse sono tante o il disegno costa troppo.
   poke(): un piccolo movimento della carta vera nel DOM (Web Animations, proprietà translate/scale/filter/opacity: non tocca le classi).
   Suoni: ogni effetto che parte manda window 'arena-sfx' { kind, deck, power } (il motore audio è altrove).
   Il colore viene dal tema del mazzo. Il ciclo gira solo finché c'è qualcosa in corso; prefers-reduced-motion: niente canvas. */
import { arenaAudio } from '../audio/engine'
import { styleOf as audioStyle } from '../audio/useArenaAudio'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties } from 'react'
import { img } from '../../data'
import { FXS, playStyle, rnd, type Box, type G, type PalKey, type Pt } from '../../fx/attacks'
import { deckById } from '../data/decks'
import { hasArt, themeOf } from './cards'
import { DUR, PAINT, PRIORITY, moveShake, styleOf, type Move, type MoveKind } from './moves'
import { CELL, atlasFor, loadAsciiFonts } from './ascii/atlas'
import { APAINT, astyleOf, atlasExtra, echoStamp, type AC } from './ascii/paint'
import './ArenaFX.css'
import { canvasDpr } from './quality'

export type MoveOpts = { F?: Box; O?: Pt; T?: Pt; text?: string; dir?: number; delay?: number; scale?: number }
export type RevealCard = { slug: string; name: string; to?: { x: number; y: number; w: number } }
export type PokeKind = 'enter' | 'attack' | 'hit' | 'buff' | 'debuff'
export type FXApi = {
  /** n = danni inflitti (la cifra in ASCII sul bersaglio) */
  hit: (deckId: string, O: Pt, T: Pt, F?: Box, power?: number, n?: number) => void
  move: (kind: MoveKind, deckId: string, o: MoveOpts) => void
  poke: (el: Element | null | undefined, kind: PokeKind, deckId: string, dir?: number) => void
  /** carte rivelate / esiliate / prese: in grande al centro per ~1,2 s, poi volano verso la loro zona */
  reveal: (deckId: string, cards: RevealCard[], caption: string, sub?: string) => void
}
/** evento per il motore audio */
export type SfxKind = 'cast' | 'resolve' | 'countered' | 'etb' | 'attack' | 'block' | 'damage' | 'die' | 'exile' | 'counter' | 'lifegain' | 'lifeloss' | 'reveal' | 'land' | 'token'
export type SfxDetail = { kind: SfxKind; deck: string; power: number }
const SFX: Partial<Record<MoveKind, [SfxKind, number]>> = {
  cast: ['cast', 0.7], ability: ['cast', 0.45], resolve: ['resolve', 0.4], countered: ['countered', 0.85],
  enter: ['etb', 0.7], land: ['land', 0.4], token: ['token', 0.6], attack: ['attack', 0.75], block: ['block', 0.7],
  die: ['die', 0.8], exile: ['exile', 0.85], bounce: ['exile', 0.4], discard: ['die', 0.35],
  counter: ['counter', 0.55], uncounter: ['counter', 0.45], gain: ['lifegain', 0.6], drain: ['lifeloss', 0.6],
}
function sfx(kind: SfxKind, deck: string, power: number, delay = 0) {
  const fire = () => { try { window.dispatchEvent(new CustomEvent<SfxDetail>('arena-sfx', { detail: { kind, deck, power: Math.max(0, Math.min(1, power)) } })) } catch { /* niente audio, niente problema */ } }
  if (delay > 0.01) window.setTimeout(fire, delay * 1000); else fire()
}

type RvCard = RevealCard & { x: number; y: number; w: number; rot: number; tx: number; ty: number; ts: number }
type Rv = { id: number; vars: CSSProperties; caption: string; sub?: string; cards: RvCard[]; more: number; capTop: number }
let RVID = 1
const RV_HOLD = 1200, RV_OUT = 450
type Col = (k: PalKey, a: number) => string
type Hit = { fx: (typeof FXS)[string]; col: Col; O: Pt; T: Pt; F: Box; t0: number; dur: number; seed: number; power: number; deck: string; style: string }
type Mv = { m: Move; style: string; deck: string; col: Col; t0: number; dur: number; seed: number; pri: number }

const MAX_MOVES = 26
const MAX_SUMMONS = 3
const STAMPED = new Set<MoveKind>(['die', 'counter', 'uncounter', 'gain', 'drain', 'countered', 'damage'])   // mosse con una scritta in glifi
const GLYPH_BUDGET = 1900       // glifi per fotogramma (strato ASCII delle mosse), scalato dalla qualità
const ECHO_GLYPHS = 1200        // glifi dell'eco per passata
const ECHO_MOVES = 6, ECHO_HITS = 3   // quante mosse / colpi entrano nell'eco
const rgbCache = new Map<string, [number, number, number]>()
const rgb = (hex: string) => { let v = rgbCache.get(hex); if (!v) { const n = parseInt(hex.slice(1), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; rgbCache.set(hex, v) } return v }
const palette = new Map<string, { style: string; col: Col; th: Record<string, string>; extra: string }>()
function paletteOf(deckId: string) {
  let p = palette.get(deckId)
  if (!p) {
    const th = themeOf(deckId) as unknown as Record<string, string>
    const col: Col = (k, a) => { const [rr, gg, bb] = rgb(th[k] ?? th.arc); return `rgba(${rr},${gg},${bb},${a < 0 ? 0 : a > 1 ? 1 : a})` }
    const style = playStyle(deckId, deckById(deckId)?.fx)
    p = { style, col, th, extra: atlasExtra(style) }
    palette.set(deckId, p)
  }
  return p
}
/** colore della maschera dell'eco: canale verde = intensità; i "vuoti" (bg) la spengono */
const loCol: Col = (k, a) => {
  if (k === 'bg' || k === 'surface2') return `rgba(0,0,0,${a < 0 ? 0 : a > 1 ? 1 : a})`
  if (k === 'arc2') a *= 0.35          // arc2 è soprattutto bagliori (dischi): nell'eco diventerebbero campi di puntini
  return `rgba(0,255,0,${a <= 0 ? 0 : a > 1 ? 1 : a})`
}
/** mosse senza eco: grandi e già fatte di glifi (il volo, la lama del turno, la vittoria) */
const NOECHO = new Set<MoveKind>(['summon', 'turn', 'win'])

const ArenaFX = forwardRef<FXApi>(function ArenaFX(_, ref) {
  const cv = useRef<HTMLCanvasElement>(null)
  const hits = useRef<Hit[]>([])
  const moves = useRef<Mv[]>([])
  const raf = useRef(0)
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const asked = useRef(0)
  const [rvs, setRvs] = useState<Rv[]>([])
  useEffect(() => { if (!reduce) loadAsciiFonts() }, [reduce])
  useEffect(() => () => { cancelAnimationFrame(raf.current); raf.current = 0 }, [])

  useImperativeHandle(ref, () => {
    // tele dell'eco: lo (una cella = un pixel, letta in CPU) ed echo (i glifi, in px css, composta a ogni fotogramma)
    const lo = document.createElement('canvas'), lx = lo.getContext('2d', { willReadFrequently: true })!
    let frame = 0, echoOn = false, costEma = 4, echoMs = 0
    // misura della tela tenuta da parte: chiederla a ogni fotogramma forza il layout
    let rc: DOMRect | null = null, prevT = 0, dtEma = 16
    // il prossimo poke('enter') aspetta che la carta in ASCII sia arrivata (s); -1 = nessuno
    let enterWait = -1, lastSummon = 0, summonIdx = 0

    // una tela di eco per mazzo (al più due in partita): a ogni giro di eco se ne aggiorna una sola, a rotazione,
    // così il costo (soprattutto i drawImage dei glifi) non si somma nello stesso fotogramma
    const echoes = new Map<string, { c: HTMLCanvasElement; x: CanvasRenderingContext2D }>()
    let echoTurn = 0
    const echo = (now: number, w: number, h: number, base: Omit<G, 'lp' | 'O' | 'T' | 'F' | 'c'>) => {
      const cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL)
      if (lo.width !== cols || lo.height !== rows) { lo.width = cols; lo.height = rows }
      // l'eco ridisegna in CPU: solo le mosse più importanti (le più recenti a parità) e gli ultimi colpi
      const em = moves.current.filter(x => now >= x.t0 && !NOECHO.has(x.m.kind)).sort((p, q) => q.pri - p.pri || q.t0 - p.t0).slice(0, ECHO_MOVES)
      const eh = hits.current.slice(-ECHO_HITS)
      const decks: string[] = []
      for (const x of em) if (!decks.includes(x.deck)) decks.push(x.deck)
      for (const x of eh) if (!decks.includes(x.deck)) decks.push(x.deck)
      for (const k of [...echoes.keys()]) if (!decks.includes(k)) { const e = echoes.get(k)!; e.c.width = e.c.height = 0; echoes.delete(k) }
      if (!decks.length) return
      decks.sort()
      const deck = decks[echoTurn++ % decks.length]
      let E = echoes.get(deck)
      if (!E) { const c = document.createElement('canvas'); E = { c, x: c.getContext('2d')! }; echoes.set(deck, E) }
      const ex = E.x
      if (E.c.width !== cols * CELL || E.c.height !== rows * CELL) { E.c.width = cols * CELL; E.c.height = rows * CELL }
      ex.setTransform(1, 0, 0, 1, 0, 0)
      ex.globalCompositeOperation = 'source-over'
      ex.globalAlpha = 1
      ex.clearRect(0, 0, E.c.width, E.c.height)
      ex.globalCompositeOperation = 'lighter'
      lx.setTransform(1, 0, 0, 1, 0, 0)
      lx.globalCompositeOperation = 'source-over'
      lx.clearRect(0, 0, cols, rows)
      lx.setTransform(1 / CELL, 0, 0, 1 / CELL, 0, 0)
      lx.globalCompositeOperation = 'lighter'
      const lb = { ...base, x: lx, lo: true }
      let style = ''
      for (const x of em) {
        if (x.deck !== deck) continue
        const a = (now - x.t0) / 1000 / x.dur
        style = x.style
        lx.save()
        try { PAINT[x.m.kind]({ ...lb, lp: a, O: x.m.O, T: x.m.T, F: x.m.F, c: loCol }, Math.min(1, a), rnd(x.seed), x.m, styleOf(x.style)) } catch { /* mossa rotta: niente eco */ }
        lx.restore(); lx.globalCompositeOperation = 'lighter'
      }
      for (const x of eh) {
        if (x.deck !== deck) continue
        style = x.style
        const a = Math.min(1, Math.max(0, (now - x.t0) / 1000 / x.dur))
        lx.save()
        try { x.fx.burst({ ...lb, lp: a, O: x.O, T: x.T, F: x.F, c: loCol }, a, rnd(x.seed)) } catch { /* idem */ }
        lx.restore(); lx.globalCompositeOperation = 'lighter'
      }
      if (!style) return
      const d = lx.getImageData(0, 0, cols, rows).data
      const A: AC = { x: ex, at: atlasFor(deck, paletteOf(deck).extra), t: now / 1000, n: ECHO_GLYPHS, q: 1, w, h, alpha: 1 }
      echoStamp(A, astyleOf(style), d, cols, rows, CELL)
      ex.globalAlpha = 1
    }

    const loop = (now: number) => {
      raf.current = 0
      const c = cv.current
      if (!c) return
      const c0 = performance.now()
      const ctx = c.getContext('2d')!
      if (frame % 45 === 0) rc = null   // ogni ~1,5 s si rimisura (ridimensionamenti, rotazione del telefono)
      const r = rc ??= c.getBoundingClientRect(), dpr = canvasDpr(1.25, 1)
      // ritmo vero della pagina: se scende sotto ~45 fps gli effetti si alleggeriscono come se il disegno costasse di più
      const dt = prevT ? now - prevT : 16; prevT = now
      if (dt < 200) dtEma += (dt - dtEma) * 0.1
      const slow = dtEma > 22 ? 6 : 0
      const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr)
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.clearRect(0, 0, w, h)
      // collaudo (solo sviluppo): window.__arenaFxFreeze = a (0..1) ferma tutte le mosse a quel punto
      const fz = import.meta.env.DEV ? (window as unknown as { __arenaFxFreeze?: number }).__arenaFxFreeze : undefined
      if (fz !== undefined) { for (const x of moves.current) x.t0 = now - fz * x.dur * 1000; for (const x of hits.current) x.t0 = now - fz * x.dur * 1000 }
      hits.current = hits.current.filter(x => (now - x.t0) / 1000 < x.dur)
      moves.current = moves.current.filter(x => (now - x.t0) / 1000 < x.dur)
      if (!hits.current.length && !moves.current.length) { prevT = 0; echoOn = false; for (const e of echoes.values()) { e.c.width = e.c.height = 0 } echoes.clear(); return }
      frame++
      let shake = 0
      for (const x of hits.current) {
        const a = Math.max(0, (now - x.t0) / 1000 / x.dur)
        shake = Math.max(shake, (x.fx.shake?.(a) ?? 0) * x.power * 0.5)
      }
      for (const x of moves.current) {
        const a = (now - x.t0) / 1000 / x.dur
        if (a >= 0) shake = Math.max(shake, moveShake(x.style, x.m.kind, a))
      }
      const sx = shake ? (Math.random() - 0.5) * shake : 0, sy = shake ? (Math.random() - 0.5) * shake : 0
      ctx.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr)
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
      // eco ASCII: a frame alterni, più rada con tante mosse o se il disegno costa; spenta se costa davvero troppo
      const tVec = performance.now()
      const live = moves.current.length + hits.current.length
      const every = (live <= 4 ? 2 : live <= 12 ? 3 : 4) + (costEma + slow > 8 ? 1 : 0)   // l'eco è una scia: a mezzo ritmo non si nota, costa la metà   // per tela: con due mazzi ogni tela si rinnova a metà ritmo
      const dbg = import.meta.env.DEV ? (window as unknown as { __arenaFxOff?: string }).__arenaFxOff ?? '' : ''
      if (costEma + slow > 12 || dbg.includes('echo')) echoOn = false
      else if (!echoOn || frame % every === 0) { const e0 = performance.now(); echo(now, r.width, r.height, base); echoOn = true; echoMs += (performance.now() - e0 - echoMs) * 0.2 }
      if (echoOn) { ctx.globalAlpha = 0.75; for (const e of echoes.values()) ctx.drawImage(e.c, 0, 0); ctx.globalAlpha = 1 }
      const tEcho = performance.now()
      // strato ASCII delle mosse: glifi del mazzo sopra il vettoriale
      const q = costEma + slow > 13 ? 0.5 : costEma + slow > 9 ? 0.72 : 1
      const A: AC = { x: ctx, at: atlasFor('stark'), t: now / 1000, n: GLYPH_BUDGET * q, q, w: r.width, h: r.height, alpha: 1 }
      // due passate: prima i glifi, poi le scritte (danni, +1/+1, vita, KO) sopra a tutto
      for (let pass = 0; pass < 2; pass++) {
        A.top = pass === 1
        if (pass) A.n += 500
        for (const x of moves.current) {
          const a = (now - x.t0) / 1000 / x.dur
          if (dbg.includes('ascii') || a < 0 || A.n <= 0 || (pass && !STAMPED.has(x.m.kind))) continue
          A.at = atlasFor(x.deck, paletteOf(x.deck).extra)
          ctx.globalAlpha = 1; A.alpha = 1
          ctx.globalCompositeOperation = 'lighter'
          try { APAINT[x.m.kind](A, Math.min(1, a), rnd(x.seed), x.m, astyleOf(x.style)) } catch { A.stamp = false }
        }
      }
      ctx.globalAlpha = 1
      const cost = performance.now() - c0
      costEma += (cost - costEma) * 0.08
      if (import.meta.env.DEV) {
        const pr = ((window as unknown as { __arenafx?: { avg: number; max: number; n: number; glyphs: number; live: number; q: number; vec: number; echo: number; ascii: number; echoRun: number } }).__arenafx ??= { avg: 0, max: 0, n: 0, glyphs: 0, live: 0, q: 1, vec: 0, echo: 0, ascii: 0, echoRun: 0 })
        pr.vec += (tVec - c0 - pr.vec) * 0.08; pr.echo += (tEcho - tVec - pr.echo) * 0.08; pr.ascii += (c0 + cost - tEcho - pr.ascii) * 0.08
        pr.echoRun = echoMs; pr.avg = costEma; pr.max = Math.max(pr.max, cost); pr.n++; pr.glyphs = Math.round(GLYPH_BUDGET * q + 500 - A.n); pr.live = live; pr.q = q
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
    /** entra una mossa; a posto pieno esce la meno importante (la più vecchia a parità), se lo è meno di questa */
    const push = (mv: Mv) => {
      if (moves.current.length >= MAX_MOVES) {
        let worst = -1
        for (let i = 0; i < moves.current.length; i++) if (worst < 0 || moves.current[i].pri < moves.current[worst].pri) worst = i
        if (worst < 0 || moves.current[worst].pri > mv.pri) return false
        moves.current.splice(worst, 1)
      }
      moves.current.push(mv)
      return true
    }
    const api: FXApi = {
      hit(deckId, O, T, F, power = 1, n) {
        const { style, col } = paletteOf(deckId)
        sfx('damage', style, power * 0.55 + (n ? Math.min(0.45, n / 12) : 0.2))
        if (reduce) return
        const fx = FXS[style]
        const { ox, oy } = host()
        const o = { x: O.x - ox, y: O.y - oy }, t = { x: T.x - ox, y: T.y - oy }
        const FF = F ? { ...F, x: F.x - ox, y: F.y - oy } : { x: t.x - 60, y: t.y - 84, w: 120, h: 168 }
        if (hits.current.length >= 8) hits.current.shift()
        const now = performance.now()
        hits.current.push({ fx, col, O: o, T: t, F: FF, t0: now, dur: Math.min(1.35, fx.dur * 0.85), seed: Math.random() * 1000, power, deck: deckId, style })
        // la cifra arriva quando il colpo tocca il bersaglio (circa a un terzo del colpo)
        push({ m: { kind: 'damage', F: FF, O: o, T: t, text: n ? String(n) : undefined, dir: -1, sc: power }, style, deck: deckId, col, t0: now + 160, dur: DUR.damage, seed: Math.random() * 1000, pri: PRIORITY.damage })
        kick()
      },
      move(kind, deckId, o) {
        const { style, col } = paletteOf(deckId)
        const delay = o.delay ?? 0
        const sf = SFX[kind]
        if (reduce) { if (sf) sfx(sf[0], style, sf[1], delay); return }
        const { ox, oy, w, h } = host()
        const F: Box = o.F ? { x: o.F.x - ox, y: o.F.y - oy, w: o.F.w, h: o.F.h } : { x: w / 2 - 50, y: h / 2 - 70, w: 100, h: 140 }
        const mid = { x: F.x + F.w / 2, y: F.y + F.h / 2 }
        const O = o.O ? { x: o.O.x - ox, y: o.O.y - oy } : mid
        const T = o.T ? { x: o.T.x - ox, y: o.T.y - oy } : mid
        const now = performance.now()
        let wait = 0
        if (kind === 'enter' || kind === 'token' || kind === 'land') {
          // la carta giocata nasce in ASCII al centro del tavolo e vola al suo posto; poi l'ingresso vero e proprio
          const flying = moves.current.filter(x => x.m.kind === 'summon' && now < x.t0 + x.dur * 1000).length
          if (flying < MAX_SUMMONS && o.F) {
            summonIdx = now - lastSummon < 40 ? summonIdx + 1 : 0
            lastSummon = now
            const stagger = summonIdx * 0.16, dur = DUR.summon * (kind === 'land' ? 0.8 : 1)
            const ok = push({ m: { kind: 'summon', F, O: { x: w / 2, y: h * 0.47 }, T: mid, text: o.text, dir: -1, sc: 1, alt: kind === 'land' }, style, deck: deckId, col, t0: now + (delay + stagger) * 1000, dur, seed: Math.random() * 1000, pri: PRIORITY.summon })
            if (ok) { wait = stagger + dur * 0.72; if (kind !== 'land') setTimeout(() => arenaAudio.ui('flight', audioStyle(deckId)), (delay + stagger) * 1000) }   // soffio che atterra con la carta (picco a FLIGHT_LAND_S)
          }
          enterWait = kind === 'land' ? -1 : wait
        }
        if (sf) sfx(sf[0], style, sf[1], delay + wait)
        push({ m: { kind, F, O, T, text: o.text, dir: o.dir ?? -1, sc: o.scale ?? 1 }, style, deck: deckId, col, t0: now + (delay + wait) * 1000, dur: DUR[kind] * (o.scale ?? 1), seed: Math.random() * 1000, pri: PRIORITY[kind] })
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
            case 'enter': {
              // se la carta sta arrivando in volo (summon) resta nascosta finché il volo non tocca terra, poi il lampo
              const wait = enterWait > 0 ? Math.round(enterWait * 1000) : 0
              enterWait = -1
              if (wait) e.animate([{ opacity: 0 }, { opacity: 0 }], { duration: wait, easing: 'linear' })
              e.animate([{ scale: '1.16', filter: `brightness(1.9) drop-shadow(0 0 16px ${glowC})` }, { scale: '1', filter: 'brightness(1) drop-shadow(0 0 0 transparent)' }], { ...opt, duration: 620, composite: 'replace', delay: wait, fill: 'backwards' })
              break
            }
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
        const p = paletteOf(deckId)
        sfx('reveal', p.style, Math.min(1, 0.4 + list.length * 0.08))
        if (!reduce) {
          // il sigillo del mazzo dietro al ventaglio
          const F: Box = { x: cx - cw, y: cy - chh / 2, w: cw * 2, h: chh }
          push({ m: { kind: 'reveal', F, O: { x: cx, y: cy }, T: { x: cx, y: cy }, dir: -1, sc: 1.4 }, style: p.style, deck: deckId, col: p.col, t0: performance.now(), dur: 1.3, seed: Math.random() * 1000, pri: PRIORITY.reveal })
          kick()
        }
      },
    }
    if (import.meta.env.DEV) (window as unknown as { __arenaFx?: FXApi & { kick: () => void; clear: () => void } }).__arenaFx = { ...api, kick, clear: () => { moves.current = []; hits.current = [] } }
    return api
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
