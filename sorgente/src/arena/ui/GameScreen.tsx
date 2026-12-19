/* Arena · schermata di gioco. Tavolo inclinato come quello del "motore" (stesso feltro), avversario in alto, noi in basso.
   Lo stato vero è nel Game: qui si legge e si disegna a ogni versione del controllore. */
import type React from 'react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useZoom } from '../../lib/zoom'
import { mana } from '../../lib/mana'
import { img, slug } from '../../data'
import { isReady, preload } from './preload'
import { stepName, type FxEntry, type Game } from '../engine/game'
import type { Action, Obj, Option, PlayerId, StackItem, Target } from '../engine/types'
import { deckById } from '../data/decks'
import { defaultAssign } from '../engine/defaults'
import { responses, useArenaGame, who, type Setup } from './useArenaGame'
import { spellKind } from './spellKind'
import ArenaFX, { type FXApi } from './ArenaFX'
import Narrator from './Narrator'
import DeckBackdrop from './DeckBackdrop'
import DeckMoments from './moments/DeckMoments'
import BigPlay from './BigPlay'
import { bigPlay } from './bigrules'
import ArenaAudioButton from '../audio/AudioButton'
import ArenaBackdrop from './bg/ArenaBackdrop'
import { BACK, PHASES, counterLabel, faceSlug, hasArt, themeVars, zoomFaces, round } from './cards'

type Props = { setup: Setup; onRematch: () => void; onNewOpp?: () => void; onChange: () => void; onExit: () => void }   // onNewOpp: l'avversario era «Casuale», se ne estrae un altro
type Float = { id: number; kind: 'num' | 'ghost' | 'tag'; x: number; y: number; w?: number; h?: number; text?: string; slug?: string; tone?: string }
type Menu = { obj: number; x: number; y: number; items: { label: string; act?: Action; zoom?: boolean }[] }

let FID = 1
// tocco (dito/penna) o mouse: sul telefono una carta in mano si gioca anche toccandola (menu), non solo trascinandola
let lastPointer = 'mouse'
let draggedAt = 0      // ultimo movimento di un trascinamento: la pressione lunga (ingrandisci) non scatta mentre si trascina
const isTouch = () => lastPointer !== 'mouse' || (typeof window !== 'undefined' && window.matchMedia('(hover: none) and (pointer: coarse)').matches)
const center = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 })


export default function GameScreen({ setup, onRematch, onNewOpp, onChange, onExit }: Props) {
  const { ctl, g, version } = useArenaGame(setup)
  const zoomRaw = useZoom()
  // aprendo l'ingrandimento la carta della mano torna giù: alla chiusura non resta alzata se il mouse non è più lì
  const zoom = (...a: Parameters<typeof zoomRaw>) => { setHov(null); return zoomRaw(...a) }
  const fxRef = useRef<FXApi>(null)
  const root = useRef<HTMLDivElement>(null)
  const arrows = useRef<SVGSVGElement>(null)
  const [floats, setFloats] = useState<Float[]>([])
  const [banner, setBanner] = useState<{ k: number; text: string; sub: string; opp: boolean } | null>(null)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [view, setView] = useState<{ p: PlayerId; zone: 'graveyard' | 'exile' } | null>(null)
  /* mano: la carta da alzare la sceglie la colonna del mouse sulle carte a riposo (dal loro bordo alto in giù),
     non il :hover della carta che si muove: così alzandosi non scappa da sotto il mouse e non fa su e giù */
  const handEl = useRef<HTMLDivElement>(null)
  const [hov, setHov] = useState<number | null>(null)
  const onHandMove = (e: React.PointerEvent) => {
    const host = handEl.current
    if (e.pointerType === 'touch' || !host) return
    // posizione a riposo dalla disposizione (offset*, che ignorano le trasformazioni) + lo scivolo in giù della carta a ventaglio
    const hr = host.getBoundingClientRect(), slots = [...host.querySelectorAll<HTMLElement>(':scope > .ar-hslot')]
    const cs = getComputedStyle(host), cw = parseFloat(cs.getPropertyValue('--cw')) || slots[0]?.offsetWidth || 0
    const calm = slots.find(el => !el.classList.contains('is-hov'))
    const fanned = !!calm && getComputedStyle(calm).transform !== 'none'   // ventaglio da computer; su telefono le carte stanno dritte
    let best = -1, bd = Infinity
    slots.forEach((el, i) => {
      const k = i - (slots.length - 1) / 2
      const left = hr.left + el.offsetLeft - host.scrollLeft, top = hr.top + el.offsetTop + (fanned ? cw * 0.3 + k * k * 2.5 : 0)
      // un filo di margine: le carte ai lati del ventaglio sono ruotate e sporgono oltre la loro casella
      const dd = Math.abs(e.clientX - (left + el.offsetWidth / 2))
      if (dd > el.offsetWidth * 0.62 || e.clientY < top - 6) return
      if (dd < bd) { bd = dd; best = i }
    })
    const id = best >= 0 ? Number(slots[best].dataset.id) : null
    if (id !== hov) setHov(id)
  }
  const onHandLeave = () => setHov(null)
  const [sel, setSel] = useState<number[]>([])                       // scelte in corso (bersagli, attaccanti, carte)
  const [blocks, setBlocks] = useState<[number, number][]>([])       // [bloccante, attaccante]
  const [blocker, setBlocker] = useState<number | null>(null)
  const [num, setNum] = useState(0)
  const [split, setSplit] = useState<number[]>([])                   // ripartizione del danno in corso
  const [errOpen, setErrOpen] = useState(false)
  const [logOpen, setLogOpen] = useState(false)                      // registro: pannello sovrapposto, non restringe il tavolo
  const logEl = useRef<HTMLOListElement>(null)

  /* tutte le carte dei due mazzi pronte in anticipo: prima quelle in mano e in campo, poi il resto del mazzo */
  useEffect(() => {
    const now: string[] = [], later: string[] = []
    for (const o of g.objs.values()) {
      if (o.zone === 'gone') continue
      const faces = zoomFaces(o).filter(hasArt).map(img)
      ;(o.zone === 'library' ? later : now).push(...faces)
    }
    preload(now, true); preload(later)
  }, [g])
  useEffect(() => { preload([...g.objs.values()].filter(o => o.zone === 'hand' || o.zone === 'battlefield' || o.zone === 'stack').map(o => img(faceSlug(g, o))).filter(u => !isReady(u)), true) }, [g, version])

  const d = ctl.pending && who(ctl.pending) === 0 ? ctl.pending : null
  const meDeck = deckById(setup.me)!, oppDeck = deckById(setup.opp)!

  // nuova decisione: azzera le scelte
  const dKey = d ? `${version}:${d.kind}` : ''
  useEffect(() => {
    setMenu(null); setBlocker(null); setBlocks([])
    if (!d) { setSel([]); return }
    if (d.kind === 'attackers') setSel([...d.mustAttack])
    else setSel([])
    if (d.kind === 'number') setNum(d.min)
    if (d.kind === 'assignDamage') setSplit(defaultAssign(d))
  }, [dKey])   // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- effetti dal flusso g.fx ---------- */
  const rects = useRef(new Map<string, DOMRect>())
  const seen = useRef(0)
  const deckOf = (p: PlayerId) => g.players[p].deckId
  const rectOf = useCallback((key: string): DOMRect | undefined => {
    const el = root.current?.querySelector(`[data-k="${key}"]`)
    if (el) { const r = el.getBoundingClientRect(); if (r.width) return r }
    return rects.current.get(key)
  }, [])
  const keyOfObj = (id: number | undefined) => { const o = g.get(id); return o ? 'c' + o.cardId : undefined }
  const targetRect = (t: Target): DOMRect | undefined => t.kind === 'player' ? rectOf('p' + t.p) : t.kind === 'stack' ? rectOf('s' + t.id) : (keyOfObj(t.id) ? rectOf(keyOfObj(t.id)!) : undefined)

  useLayoutEffect(() => {
    const fresh: FxEntry[] = g.fx.filter(f => f.seq > seen.current)
    if (fresh.length) seen.current = fresh[fresh.length - 1].seq
    const add: Float[] = []
    const fl = (r: DOMRect | undefined, text: string, tone: string, dy = 0) => { if (r) add.push({ id: FID++, kind: 'num', x: r.left + r.width / 2, y: r.top + r.height / 2 + dy, text, tone }) }
    // mosse firmate: ogni azione nello stile del mazzo di chi la compie (./moves.ts, disegnate da ArenaFX)
    const fx = fxRef.current
    const box = (r: DOMRect) => ({ x: r.left, y: r.top, w: r.width, h: r.height })
    const elOf = (key: string) => root.current?.querySelector(`[data-k="${key}"]`)
    const bigCards = new Set<number>()   // carte arrivate con una giocata grossa: niente rivelazione doppia
    for (const f of fresh) { const b = bigPlay(f); if (b?.star) bigCards.add(b.star.card) }
    const itemPlayer = (id: number): PlayerId | undefined => { for (let i = g.fx.length - 1; i >= 0; i--) { const e = g.fx[i]; if ((e.t === 'cast' || e.t === 'ability') && e.item === id) return e.player } return undefined }
    const short = (s: string) => s.split(',')[0].split(' // ')[0]
    const hurt = new Set<string>()            // giocatori/carte già colpiti in questo giro (niente doppio effetto per la vita persa)
    const killer = new Map<number, PlayerId>() // carta -> chi l'ha colpita in questo giro
    let actor: PlayerId | undefined           // ultimo a far risolvere qualcosa
    let dmgBatch = 0, nDraw = 0, nTarget = 0, nZone = 0
    for (const f of fresh) {
      switch (f.t) {
        case 'damage': {
          const src = g.get(f.from)
          const A = src ? rectOf('c' + src.cardId) : undefined
          const B = targetRect(f.to)
          if (A && B && dmgBatch < 6) { fx?.hit(deckOf(src!.controller), center(A), center(B), { x: B.left, y: B.top, w: B.width, h: B.height }, f.combat ? 0.7 : 1, f.n); dmgBatch++ }
          if (src) actor = src.controller
          if (f.to.kind === 'player') hurt.add('p' + f.to.p)
          else {
            const t = g.get(f.to.id)
            if (t) { if (src) killer.set(t.cardId, src.controller); fx?.poke(elOf('c' + t.cardId), 'hit', deckOf(src?.controller ?? t.controller)) }
          }
          if (f.to.kind === 'obj') fl(B, '−' + f.n, 'dmg', -10)
          break
        }
        case 'life': {
          fl(rectOf('p' + f.player), (f.n > 0 ? '+' : '−') + Math.abs(f.n), f.n > 0 ? 'gain' : 'dmg')
          const r = rectOf('p' + f.player)
          if (!r) break
          if (f.n > 0) fx?.move('gain', deckOf(f.player), { F: box(r), text: String(f.n) })
          else if (!hurt.has('p' + f.player)) fx?.move('drain', deckOf((actor ?? (1 - f.player)) as PlayerId), { F: box(r), text: String(-f.n) })
          break
        }
        case 'counter': {
          const o = g.get(f.obj), key = 'c' + (o?.cardId ?? -1), r = rectOf(key)
          fl(r, `${f.n > 0 ? '+' : ''}${f.n} ${counterLabel(f.kind)}`, 'buff', -30)
          if (o && r) {
            const up = f.n > 0 && f.kind !== '-1/-1'
            fx?.move(up ? 'counter' : 'uncounter', deckOf(o.controller), { F: box(r), text: f.kind === '+1/+1' ? '' : counterLabel(f.kind) })
            fx?.poke(elOf(key), up ? 'buff' : 'debuff', deckOf(o.controller))
          }
          break
        }
        case 'buff': {
          const o = g.get(f.obj), key = 'c' + (o?.cardId ?? -1), r = rectOf(key)
          fl(r, f.text, 'buff', -30)
          if (o && r) { const down = /^[−-]/.test(f.text); fx?.move(down ? 'uncounter' : 'counter', deckOf(down ? (actor ?? o.controller) : o.controller), { F: box(r), text: f.text }); fx?.poke(elOf(key), down ? 'debuff' : 'buff', deckOf(o.controller)) }
          break
        }
        case 'cast': case 'ability': {
          const S = rectOf('s' + f.item)
          const from = f.t === 'cast' ? (f.player === 0 ? rects.current.get('c' + f.card) ?? rectOf('p0') : rectOf('p1')) : rectOf(keyOfObj(f.source) ?? '') ?? rectOf('p' + f.player)
          if (S && from) fx?.move(f.t, deckOf(f.player), { O: center(from), T: center(S), F: box(S), text: f.t === 'cast' ? short(f.name) : '' })
          break
        }
        case 'target': {
          const p = itemPlayer(f.item), r = targetRect(f.target)
          if (p !== undefined && r && nTarget++ < 4) fx?.move('target', deckOf(p), { F: box(r), delay: 0.35 })
          break
        }
        case 'resolve': {
          const p = itemPlayer(f.item), r = rects.current.get('s' + f.item) ?? rectOf('s' + f.item)
          if (p !== undefined) actor = p
          if (p === undefined || !r) break
          if (f.countered) fx?.move('countered', deckOf((1 - p) as PlayerId), { F: box(r) })
          else fx?.move('resolve', deckOf(p), { F: box(r) })
          break
        }
        case 'attack': {
          f.attackers.forEach((id, i) => {
            const key = keyOfObj(id), r = key ? rectOf(key) : undefined
            if (!r || i > 7) return
            fx?.move('attack', deckOf(f.player), { F: box(r), dir: f.player === 0 ? -1 : 1, text: i === 0 ? 'x' : undefined, delay: i * 0.07 })
            fx?.poke(elOf(key!), 'attack', deckOf(f.player), f.player === 0 ? -1 : 1)
          })
          break
        }
        case 'block': {
          const b = g.get(f.blocker), A = rectOf(keyOfObj(f.attacker) ?? ''), B = rectOf(keyOfObj(f.blocker) ?? '')
          if (b && A && B) fx?.move('block', deckOf(b.controller), { O: center(B), T: center(A), F: box(B) })
          break
        }
        case 'zone': {
          if (f.from === 'battlefield' && f.to !== 'battlefield') {
            const r = rects.current.get('c' + f.card)
            const o = g.get(f.obj)
            if (r && o) add.push({ id: FID++, kind: 'ghost', x: r.left, y: r.top, w: r.width, h: r.height, slug: faceSlug(g, o), tone: f.to })
            if (r && nZone++ < 8) {
              if (f.to === 'exile') fx?.move('exile', deckOf((killer.get(f.card) ?? actor ?? (1 - f.player)) as PlayerId), { F: box(r) })
              else if (f.to === 'hand' || f.to === 'library') { const h = rectOf('p' + f.player); fx?.move('bounce', deckOf((actor ?? f.player) as PlayerId), { F: box(r), T: h ? center(h) : undefined }) }
              else fx?.move('die', deckOf((killer.get(f.card) ?? actor ?? f.player) as PlayerId), { F: box(r) })
            }
          } else if (f.to === 'battlefield') {
            const o = g.get(f.obj), key = 'c' + f.card, r = rectOf(key)
            if (o && r && nZone++ < 8) {
              const land = g.isType(o, 'Land')
              fx?.move(f.from === 'gone' ? 'token' : land ? 'land' : 'enter', deckOf(o.controller), { F: box(r), text: short(f.name) })
              if (!land) fx?.poke(elOf(key), 'enter', deckOf(o.controller))
            }
          } else if (f.from === 'library' && f.to === 'hand') {
            const r = f.player === 0 ? rectOf('c' + f.card) : rectOf('p1')
            if (r && nDraw++ < 3) fx?.move('draw', deckOf(f.player), { F: box(r), delay: nDraw * 0.08 })
          } else if (f.from === 'hand' && f.to === 'graveyard') {
            const r = f.player === 0 ? rects.current.get('c' + f.card) : rectOf('p1')
            if (r && nZone++ < 8) fx?.move('discard', deckOf(f.player), { F: box(r) })
          }
          break
        }
        case 'step':
          if (f.step === 'untap') {
            setBanner({ k: f.seq, text: `Turno ${f.turn}`, sub: f.active === 0 ? 'tocca a te' : `tocca a ${g.players[1].name}`, opp: f.active !== 0 })
            const R = root.current?.getBoundingClientRect()
            if (R) fx?.move('turn', deckOf(f.active), { T: { x: R.left + R.width / 2, y: R.top + R.height * 0.44 + 34 } })
          }
          break
        case 'reveal': {
          // le carte in grande al centro, poi verso la zona dove sono finite (campo/mano: la carta; altrove: il riquadro del proprietario)
          const objOf = (cid: number) => { let best: Obj | undefined; for (const o of g.objs.values()) if (o.cardId === cid && (!best || o.id > best.id)) best = o; return best }
          if (f.cards.every(cid => bigCards.has(cid))) break   // la mostra già la giocata grossa (BigPlay)
          const cards = f.cards.flatMap(cid => {
            const o = objOf(cid)
            if (!o) return []
            const visible = o.zone === 'battlefield' || (o.zone === 'hand' && o.owner === 0)
            const to = (visible ? rectOf('c' + cid) : undefined) ?? rectOf('p' + o.owner)
            return [{ slug: faceSlug(g, o), name: g.def(o).name, to: to ? { x: to.left + to.width / 2, y: to.top + to.height / 2, w: to.width } : undefined }]
          })
          const cap = f.text === 'cercata' ? 'Cercata nel mazzo' : f.text.charAt(0).toUpperCase() + f.text.slice(1)
          const whose = f.player === 0 ? 'carte tue' : `carte di ${g.players[1].name}`
          if (cards.length) fx?.reveal(deckOf((actor ?? f.player) as PlayerId), cards, cap, whose)
          else fl(rectOf('p' + f.player), cap, 'buff', 40)
          break
        }
        case 'end': {
          if (f.winner === 'draw') break
          const R = root.current?.getBoundingClientRect(), W = rectOf('p' + f.winner), L = rectOf('p' + (1 - f.winner))
          if (W && L) fx?.hit(deckOf(f.winner), center(W), center(L), box(L), 1.3)
          if (R) fx?.move('win', deckOf(f.winner), { T: { x: R.left + R.width / 2, y: R.top + R.height / 2 }, delay: 0.4 })
          break
        }
      }
    }
    if (add.length) setFloats(fs => [...fs.slice(-24), ...add])
    // memoria delle posizioni (per animare ciò che sparisce al prossimo giro)
    const m = new Map<string, DOMRect>()
    root.current?.querySelectorAll<HTMLElement>('[data-k]').forEach(el => { const r = el.getBoundingClientRect(); if (r.width) m.set(el.dataset.k!, r) })
    rects.current = m
  }, [version])   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!floats.length) return
    const t = setTimeout(() => setFloats(fs => fs.slice(Math.max(0, fs.length - 3))), 1500)
    return () => clearTimeout(t)
  }, [floats])
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 1300); return () => clearTimeout(t) }, [banner])

  /* ---------- che cosa si può cliccare ---------- */
  const acts = useMemo(() => {
    const m = new Map<number, Action[]>()
    if (d?.kind === 'priority') for (const a of d.actions) if (a.a !== 'pass' && a.a !== 'concede') { const l = m.get(a.obj) ?? []; l.push(a); m.set(a.obj, l) }
    return m
  }, [d])
  const optByObj = useMemo(() => {
    const m = new Map<number, Option>()
    if (d && (d.kind === 'targets' || d.kind === 'choose')) for (const o of d.options) if (!o.disabled) { const id = o.obj ?? (o.target?.kind === 'obj' ? o.target.id : undefined); if (id !== undefined) m.set(id, o) }
    return m
  }, [d])
  const optByPlayer = useMemo(() => {
    const m = new Map<PlayerId, Option>()
    if (d && (d.kind === 'targets' || d.kind === 'choose')) for (const o of d.options) if (o.target?.kind === 'player') m.set(o.target.p, o)
    return m
  }, [d])

  const actLabel = (o: Obj, a: Action): string => {
    if (a.a === 'land') return 'Gioca la terra'
    if (a.a === 'cast') return a.alt === 'sneak' ? 'Lancia con Sneak' : o.zone === 'hand' ? 'Lancia' : `Lancia da ${o.zone === 'exile' ? 'esilio' : 'cimitero'}`
    if (a.a === 'activate') return g.abilitiesOf(o)[a.ability]?.label ?? 'Attiva'
    return ''
  }

  const toggle = (id: number, max: number) => setSel(s => s.includes(id) ? s.filter(x => x !== id) : max === 1 ? [id] : s.length >= max ? s : [...s, id])

  const pickOption = (o: Option) => {
    if (!d || (d.kind !== 'targets' && d.kind !== 'choose')) return
    if (d.min === 1 && d.max === 1) { ctl.answer([o.id]); return }
    toggle(o.id, d.max)
  }

  /* trascinamento dalla mano al campo */
  const [drag, setDrag] = useState<{ id: number; x: number; y: number; w: number; h: number; slug: string; zone: string; over: boolean } | null>(null)
  const justDragged = useRef(false)
  const zoneFor = (o: Obj) => g.isType(o, 'Land') ? 'lands' : g.isCreature(o) ? 'crea' : (g.isType(o, 'Instant') || g.isType(o, 'Sorcery')) ? 'stack' : 'others'
  const startDrag = (o: Obj, e: React.PointerEvent) => {
    if (o.zone !== 'hand' || o.owner !== 0 || e.button !== 0) return
    const el = e.currentTarget as HTMLElement
    const r = el.getBoundingClientRect()
    const x0 = e.clientX, y0 = e.clientY
    let active = false
    const overAt = (x: number, y: number) => { const t = document.elementFromPoint(x, y); return !!t?.closest('.ar-side--me, .ar-mid, [data-drop]') }
    const move = (ev: PointerEvent) => {
      if (!active && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return
      if (!active) { active = true; el.classList.add('is-lifted') }
      ev.preventDefault()
      draggedAt = Date.now()
      setDrag({ id: o.id, x: ev.clientX, y: ev.clientY, w: r.width, h: r.height, slug: faceSlug(g, o), zone: zoneFor(o), over: overAt(ev.clientX, ev.clientY) })
    }
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up)
      el.classList.remove('is-lifted')
      if (!active) return
      justDragged.current = true; window.setTimeout(() => { justDragged.current = false }, 0)
      setDrag(null)
      if (!overAt(ev.clientX, ev.clientY)) return
      const cur = ctl.pending
      const all = cur && cur.kind === 'priority' && who(cur) === 0 ? cur.actions.filter(a => a.a !== 'pass' && a.a !== 'concede' && a.obj === o.id) : []
      // trascinare in campo vuol dire giocarla: le abilità dalla mano (scartala per…, ciclo) si usano solo dalla nuvoletta col tocco
      const l = all.filter(a => a.a === 'land' || a.a === 'cast')
      if (!l.length) { deny(el, cur?.kind === 'priority' ? (all.length ? 'Non puoi lanciarla ora · toccala per le sue abilità' : whyNot(o) ?? 'Non puoi giocarla ora') : 'Aspetta il tuo momento'); return }
      if (l.length === 1) { ctl.answer(l[0]); return }
      setMenu({ obj: o.id, x: ev.clientX, y: ev.clientY, items: [...l.map(a => ({ label: actLabel(o, a), act: a })), { label: 'Ingrandisci', zoom: true }] })
    }
    window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up)
  }
  /* mossa non possibile: la carta vibra e compare il motivo */
  const deny = (el: Element, why: string) => {
    el.classList.remove('is-deny'); void (el as HTMLElement).offsetWidth; el.classList.add('is-deny')
    window.setTimeout(() => el.classList.remove('is-deny'), 450)
    const r = el.getBoundingClientRect()
    setFloats(fs => [...fs.slice(-24), { id: FID++, kind: 'num', x: r.left + r.width / 2, y: r.top - 8, text: why, tone: 'deny' }])
  }
  // un aiuto gentile (non un errore): stesso fumetto di deny ma senza scossone
  const hint = (el: Element, why: string) => {
    const r = el.getBoundingClientRect()
    setFloats(fs => [...fs.slice(-24), { id: FID++, kind: 'num', x: r.left + r.width / 2, y: r.top - 8, text: why, tone: 'deny' }])
  }
  // perché un attaccante non si può bloccare (dalla creatura scelta, o da nessuna): la regola più comune è il volo
  const whyNoBlock = (a: Obj, b?: Obj): string | null => {
    if (g.has(a, 'flying') && (!b || (!g.has(b, 'flying') && !g.has(b, 'reach')))) return 'vola, la bloccano solo creature che volano o con raggiungere'
    return null
  }
  // il motivo esatto viene dal motore (stesse regole che decidono le mosse legali); il vecchio calcolo resta come ripiego
  const whyNot = (o: Obj): string | null => g.whyNot(0, o) ?? whyNotUi(o)
  const whyNotUi = (o: Obj): string | null => {
    const mine = (o.zone === 'hand' && o.owner === 0) || (o.zone === 'battlefield' && o.controller === 0)
    if (!mine) return null
    const myMain = g.active === 0 && g.isMain() && g.stack.length === 0
    if (o.zone === 'battlefield') return 'Nessuna abilità da usare ora'
    if (g.isType(o, 'Land')) return myMain ? 'Hai già giocato una terra' : 'Le terre solo nella tua fase principale'
    if (!myMain && !g.isType(o, 'Instant') && !g.has(o, 'flash')) return 'Solo nella tua fase principale'
    const avail = g.manaSources(0, g.spendCtxSpell(o), false).reduce((n, x) => n + x.amount, 0)
    return g.def(o).cmc > avail ? 'Mana insufficiente' : 'Nessun bersaglio valido ora'
  }
  const onCard = (o: Obj, ev: { currentTarget: Element }) => {
    if (justDragged.current) return
    if (!d) { zoom(zoomFaces(o)); return }
    if (d.kind === 'priority') {
      const l = acts.get(o.id)
      if (o.zone === 'hand') {
        // in mano: col mouse il clic ingrandisce (si gioca trascinando), a meno che la carta abbia un'abilità da usare dalla mano:
        // allora si apre la nuvoletta. Col dito, se si può fare qualcosa, la nuvoletta con tutte le mosse
        const handAbility = !!l?.some(a => a.a === 'activate')
        if ((!isTouch() && !handAbility) || !l?.length) { zoom(zoomFaces(o)); return }
        const r = ev.currentTarget.getBoundingClientRect()
        setMenu({ obj: o.id, x: r.right, y: r.top + r.height / 2, items: [...l.map(a => ({ label: actLabel(o, a), act: a })), { label: 'Ingrandisci', zoom: true }] })
        return
      }
      if (!l?.length) { zoom(zoomFaces(o)); return }   // niente da fare con questa carta adesso: la mostra grande
      if (l.length === 1 && o.zone !== 'battlefield') { ctl.answer(l[0]); return }
      const r = ev.currentTarget.getBoundingClientRect()
      setMenu({ obj: o.id, x: r.right, y: r.top + r.height / 2, items: [...l.map(a => ({ label: actLabel(o, a), act: a })), { label: 'Ingrandisci', zoom: true }] })
      return
    }
    if (d.kind === 'targets' || d.kind === 'choose') { const op = optByObj.get(o.id); if (op) pickOption(op); else deny(ev.currentTarget, 'Non è un bersaglio valido'); return }
    if (d.kind === 'attackers') {
      if (!d.options.includes(o.id)) { if (o.controller === 0 && g.isCreature(o)) deny(ev.currentTarget, g.summoningSick(o) ? 'Appena entrata: non può attaccare' : 'Non può attaccare'); else zoom(zoomFaces(o)); return }
      if (d.mustAttack.includes(o.id)) return
      toggle(o.id, 99); return
    }
    if (d.kind === 'blockers') {
      const mine = d.options.find(x => x.blocker === o.id)
      if (mine) {
        if (blocks.some(b => b[0] === o.id)) { setBlocks(bs => bs.filter(b => b[0] !== o.id)); setBlocker(null); return }
        if (mine.canBlock.length === 1) {
          setBlocks(bs => [...bs, [o.id, mine.canBlock[0]]]); setBlocker(null)
          // se gli attaccanti sono più di uno, si dice perché è andata da sola su quello: le altre volano, ecc.
          const only = g.get(mine.canBlock[0])
          if (d.attackers.length > 1 && only) hint(ev.currentTarget, `Può bloccare solo ${g.def(only).name}` + (d.attackers.some(a => { const x = g.get(a); return x && g.has(x, 'flying') }) && !g.has(o, 'flying') && !g.has(o, 'reach') ? ': le altre volano' : ''))
          return
        }
        setBlocker(o.id); return
      }
      if (d.attackers.includes(o.id)) {
        if (blocker === null) {
          const who = d.options.filter(x => x.canBlock.includes(o.id))
          // si può sempre leggerla ingrandita; se nessuna tua creatura può fermarla, prima si dice perché
          if (!who.length) deny(ev.currentTarget, 'Nessuna tua creatura può bloccarla' + (whyNoBlock(o) ? ': ' + whyNoBlock(o) : ''))
          else zoom(zoomFaces(o))
          return
        }
        const opt = d.options.find(x => x.blocker === blocker)
        if (opt?.canBlock.includes(o.id)) { setBlocks(bs => [...bs.filter(b => b[0] !== blocker), [blocker, o.id]]); setBlocker(null) }
        else { const b = g.get(blocker); deny(ev.currentTarget, (b ? g.def(b).name + ' non può bloccarla' : 'Non può bloccarla') + (whyNoBlock(o, b) ? ': ' + whyNoBlock(o, b) : '')) }
        return
      }
      zoom(zoomFaces(o)); return
    }
    zoom(zoomFaces(o))
  }

  const stateOf = (o: Obj): string => {
    const c: string[] = []
    if (d?.kind === 'priority' && acts.has(o.id)) c.push('is-play')
    if ((d?.kind === 'targets' || d?.kind === 'choose') && optByObj.has(o.id)) c.push(sel.includes(optByObj.get(o.id)!.id) ? 'is-picked' : 'is-pick')
    if (d?.kind === 'attackers' && d.options.includes(o.id)) c.push(sel.includes(o.id) ? 'is-picked is-atk' : 'is-pick')
    if (d?.kind === 'blockers') {
      if (d.options.some(x => x.blocker === o.id)) c.push(blocks.some(b => b[0] === o.id) || blocker === o.id ? 'is-picked' : 'is-pick')
      if (blocker !== null && d.options.find(x => x.blocker === blocker)?.canBlock.includes(o.id)) c.push('is-pick')
    }
    if (g.isAttacking(o)) c.push('is-atk')
    if (g.isBlocking(o)) c.push('is-blk')
    return c.join(' ')
  }

  /* ---------- frecce: pila → bersagli, bloccanti → attaccanti ---------- */
  useLayoutEffect(() => {
    const svg = arrows.current, host = root.current
    if (!svg || !host) return
    const base = host.getBoundingClientRect()
    const P = (r: DOMRect) => ({ x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2 })
    let out = ''
    const arrow = (a: DOMRect | undefined, b: DOMRect | undefined, cls: string) => {
      if (!a || !b) return
      const A = P(a), B = P(b), mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2 - Math.min(120, Math.abs(B.x - A.x) * 0.25 + 30)
      out += `<path class="${cls}" d="M${A.x.toFixed(1)} ${A.y.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${B.x.toFixed(1)} ${B.y.toFixed(1)}" marker-end="url(#ar-head)"/>`
    }
    for (const it of g.stack) for (const grp of it.targets) for (const t of grp) arrow(rectOf('s' + it.id), targetRect(t), 'ar-arr' + (it.controller === 0 ? '' : ' is-opp'))
    if (d?.kind === 'blockers') for (const [b, a] of blocks) arrow(rectOf(keyOfObj(b) ?? ''), rectOf(keyOfObj(a) ?? ''), 'ar-arr is-blk')
    else if (g.combat) for (const [a, bl] of g.combat.blocks) for (const b of bl) arrow(rectOf(keyOfObj(b) ?? ''), rectOf(keyOfObj(a) ?? ''), 'ar-arr is-blk')
    svg.innerHTML = `<defs><marker id="ar-head" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>` + out
  })

  /* ---------- pezzi ---------- */
  const zoneBtn = (p: PlayerId, zone: 'graveyard' | 'exile', label: string) => {
    const n = g.players[p][zone].length
    const playable = p === 0 && g.players[p][zone].some(id => acts.has(id))
    return <button type="button" className={'ar-zbtn' + (playable ? ' is-play' : '')} onClick={() => setView({ p, zone })} disabled={!n} title={label}><small>{label}</small><b>{n}</b></button>
  }
  const hud = (p: PlayerId) => {
    const pl = g.players[p], deck = p === 0 ? meDeck : oppDeck
    const op = optByPlayer.get(p)
    const pickCls = op ? (sel.includes(op.id) ? ' is-picked' : ' is-pick') : ''
    return (
      <div className={`ar-hud ar-hud--${p ? 'opp' : 'me'}${g.active === p ? ' is-active' : ''}`} style={themeVars(deck.id)}>
        <button type="button" className={'ar-life has-bd' + pickCls} data-k={'p' + p} onClick={() => op && pickOption(op)} disabled={!op} aria-label={`${pl.name}: ${pl.life} punti vita`}>
          <DeckBackdrop deck={deck.id} scale={0.36} speed={1.3} boost={3} />
          <small>{p ? deck.hero : 'Tu'}</small><b key={pl.life} className={pl.life <= 5 ? 'is-low' : ''}>{pl.life}</b>
          <i className="ar-life-bar" style={{ '--v': Math.max(0, Math.min(1, pl.life / 20)) } as CSSProperties} aria-hidden="true" />
        </button>
        <div className="ar-hud-info">
          <span className="ar-hud-name">{deck.name}<i>{deck.colors}</i></span>
          <span className="ar-hud-z">
            <span className="ar-zbtn is-static" title="Grimorio"><small>Mazzo</small><b>{pl.library.length}</b></span>
            <span className="ar-zbtn is-static" title="Mano"><small>Mano</small><b>{pl.hand.length}</b></span>
            {zoneBtn(p, 'graveyard', 'Cimitero')}
            {zoneBtn(p, 'exile', 'Esilio')}
            {g.pool[p].length > 0 && <span className="ar-zbtn is-static" title="Mana in riserva (si svuota alla fine del passo)"><small>Riserva</small><b>{mana(g.pool[p].map(c => `{${c}}`).join(''))}</b></span>}
            {p === 0 && g.canSeeTop(0) && pl.library.length > 0 && (() => { const t = g.get(pl.library[0])!; return <button type="button" className="ar-zbtn" title="Prima carta del tuo grimorio" onClick={() => zoom(zoomFaces(t))}><small>In cima</small><b>{g.def(t).name.split(',')[0]}</b></button> })()}
          </span>
        </div>
        {p === 1 && <div className="ar-ohand" aria-hidden="true">{Array.from({ length: Math.min(9, pl.hand.length) }, (_, i) => <img key={i} src={BACK} alt="" style={{ '--i': i - (Math.min(9, pl.hand.length) - 1) / 2 } as CSSProperties} />)}</div>}
      </div>
    )
  }

  const card = (o: Obj, extra = '', badge?: ReactNode) => (
    <CardView key={o.id} g={g} o={o} cls={stateOf(o) + extra} onClick={onCard} onZoom={() => zoom(zoomFaces(o))} badge={badge} onDown={o.zone === 'hand' && o.owner === 0 ? startDrag : undefined} />
  )

  const side = (p: PlayerId) => {
    const bf = g.battlefield(p)
    const onBf = new Set(bf.map(o => o.id))
    const attachedTo = (o: Obj) => o.attachedTo !== undefined && g.get(o.attachedTo)?.zone === 'battlefield'
    const att = new Map<number, Obj[]>()
    for (const o of g.battlefield()) if (attachedTo(o)) { const l = att.get(o.attachedTo!) ?? []; l.push(o); att.set(o.attachedTo!, l) }
    const free = bf.filter(o => !attachedTo(o))
    const crea = free.filter(o => g.isCreature(o))
    const lands = free.filter(o => !g.isCreature(o) && g.isType(o, 'Land'))
    const other = free.filter(o => !g.isCreature(o) && !g.isType(o, 'Land'))
    // terre raggruppate per nome e stato
    const groups = new Map<string, Obj[]>()
    for (const o of lands) { const k = faceSlug(g, o) + (o.tapped ? ':t' : ':u') + (acts.has(o.id) || optByObj.has(o.id) ? ':' + o.id : ''); const l = groups.get(k) ?? []; l.push(o); groups.set(k, l) }
    const withAtt = (o: Obj) => {
      const a = (att.get(o.id) ?? []).filter(x => !onBf.has(x.id) || x.controller === p || true)
      return (
        <div key={o.id} className={'ar-slot' + (o.tapped ? ' is-tapped' : '') + (a.length ? ' has-att' : '')} style={{ '--att': a.length } as CSSProperties}>
          {a.map((x, i) => <div key={x.id} className="ar-att" style={{ '--j': i } as CSSProperties}>{card(x)}</div>)}
          {card(o)}
        </div>
      )
    }
    const creaRow = <div data-drop={p === 0 ? 'crea' : undefined} className="ar-row ar-row--crea" style={{ '--n': Math.max(4, crea.length) } as CSSProperties}>{crea.map(withAtt)}{!crea.length && <span className="ar-empty">{p ? 'Nessuna creatura' : 'Le tue creature'}</span>}</div>
    const landRow = (
      <div className="ar-row ar-row--lands" style={{ '--n': Math.max(7, groups.size + other.length), '--k': groups.size + other.length } as CSSProperties}>
        <div className="ar-lands" data-drop={p === 0 ? 'lands' : undefined}>
          {[...groups.values()].map(l => (
            <div key={l[0].id} className={'ar-slot ar-lgrp' + (l[0].tapped ? ' is-tapped' : '')} style={{ '--k': Math.min(3, l.length) } as CSSProperties}>
              {l.slice(1, 3).reverse().map((x, i) => <img key={x.id} className="ar-lshadow" src={img(faceSlug(g, x))} alt="" style={{ '--i': i + 1 } as CSSProperties} />)}
              {card(l[0], '', l.length > 1 ? <span className="ar-count">×{l.length}</span> : undefined)}
            </div>
          ))}
        </div>
        <div className="ar-others" data-drop={p === 0 ? 'others' : undefined}>{other.map(withAtt)}</div>
      </div>
    )
    return (
      <div className={`ar-side ar-side--${p ? 'opp' : 'me'}`} style={themeVars(g.players[p].deckId, ['red', 'red2', 'redDeep', 'gold', 'gold2', 'arc', 'arc2'])}>
        {p ? <>{landRow}{creaRow}</> : <>{creaRow}{landRow}</>}
      </div>
    )
  }

  const stackView = (
    <div className="ar-stack" aria-label="Pila">
      {g.stack.map((it, i) => <StackCard key={it.id} g={g} it={it} top={i === g.stack.length - 1} onZoom={zoom} />)}
    </div>
  )

  const hand = g.zoneObjs(0, 'hand')
  const fan = (
    <div ref={handEl} className="ar-hand" style={{ '--n': hand.length } as CSSProperties} onPointerMove={onHandMove} onPointerLeave={onHandLeave}>
      {hand.map((o, i) => (
        <div key={o.id} data-id={o.id} className={'ar-hslot' + (hov === o.id ? ' is-hov' : '')} style={{ '--i': i - (hand.length - 1) / 2 } as CSSProperties}>{card(o)}</div>
      ))}
    </div>
  )

  /* ---------- pannello delle decisioni ---------- */
  const srcObj = d && 'source' in d && d.source !== undefined ? g.get(d.source) : undefined
  let prompt: ReactNode = null
  let buttons: ReactNode = null
  let chooser: ReactNode = null
  const top = g.stack[g.stack.length - 1]
  if (!d) {
    prompt = g.winner !== null ? 'Partita finita' : <span className="ar-think">{g.priorityPlayer === 1 || g.active === 1 ? `${oppDeck.hero} sta giocando` : 'Un attimo'}<i /><i /><i /></span>
  } else if (d.kind === 'priority') {
    // nel turno dell'avversario: se ci siamo fermati è perché puoi giocare qualcosa a velocità istantanea (lampo, istantanei): lo diciamo
    const quick = g.active === 1 && !top ? [...new Set(d.actions.filter(a => a.a === 'cast').map(a => g.def(g.get(a.obj)!).name.split(',')[0]))] : []
    // con cosa puoi rispondere: se ci siamo fermati è per questo, lo si dice
    const resp = top && top.controller !== 0 ? [...new Set(responses(g, d).map(a => 'obj' in a ? g.def(g.get(a.obj)!).name.split(',')[0] : '').filter(Boolean))] : []
    prompt = top ? (top.controller === 0 ? <>In pila: <b>{top.sourceName}</b></> : <>{oppDeck.hero} gioca <b>{top.sourceName}</b>{resp.length ? <> · puoi rispondere con <b>{resp.slice(0, 2).join(', ')}{resp.length > 2 ? '…' : ''}</b></> : '. Rispondi?'}</>)
      : quick.length ? <>{stepName(g.step)} di {oppDeck.hero} · puoi giocare <b>{quick.slice(0, 2).join(', ')}{quick.length > 2 ? '…' : ''}</b> adesso <small>{isTouch() ? 'tocca o trascina, o passa' : 'trascinala sul campo o passa'}</small></>
      : <>{stepName(g.step)}{g.active === 0 && g.isMain() ? (isTouch() ? ' · tocca o trascina una carta' : ' · trascina una carta sul campo o passa') : ''}</>
    buttons = <>
      {top
        ? <button type="button" className="ar-btn is-hot" onClick={() => ctl.pass()}>Lascia risolvere</button>
        : <>
            {/* un solo pulsante: avanti di un passo. A fine turno, se non c'è niente da fare, il gioco passa da solo */}
            <button type="button" className="ar-btn ar-btn--step is-hot" onClick={() => ctl.pass()} title="Avanti: vai al passo successivo" aria-label="Avanti al passo successivo">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 5l7 7-7 7M13 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </>}
    </>
  } else if (d.kind === 'attackers') {
    prompt = <>Scegli gli attaccanti <small>tocca le creature</small></>
    buttons = <>
      <button type="button" className="ar-btn is-hot" onClick={() => ctl.answer(sel)}>{sel.length ? `Attacca con ${sel.length}` : 'Nessun attacco'}</button>
      {d.options.length > 1 && <button type="button" className="ar-btn" onClick={() => setSel(sel.length === d.options.length ? [...d.mustAttack] : [...d.options])}>{sel.length === d.options.length ? 'Nessuno' : 'Tutti'}</button>}
    </>
  } else if (d.kind === 'blockers') {
    prompt = blocker !== null ? <>Ora tocca l'attaccante da bloccare</> : <>Blocchi: tocca una tua creatura, poi l'attaccante</>
    buttons = <>
      <button type="button" className="ar-btn is-hot" onClick={() => ctl.answer(blocks)}>{blocks.length ? `Conferma ${blocks.length} ${blocks.length > 1 ? 'blocchi' : 'blocco'}` : 'Nessun blocco'}</button>
      {blocks.length > 0 && <button type="button" className="ar-btn" onClick={() => { setBlocks([]); setBlocker(null) }}>Annulla</button>}
    </>
  } else if (d.kind === 'yesno') {
    prompt = <>{srcObj && <b>{g.def(srcObj).name}: </b>}{mana(d.prompt)}</>
    buttons = <><button type="button" className="ar-btn is-hot" onClick={() => ctl.answer(true)}>Sì</button><button type="button" className="ar-btn" onClick={() => ctl.answer(false)}>No</button></>
  } else if (d.kind === 'number') {
    prompt = <>{srcObj && <b>{g.def(srcObj).name}: </b>}{mana(d.prompt)}</>
    buttons = <>
      <span className="ar-num">
        <button type="button" className="ar-btn ar-btn--sq" onClick={() => setNum(n => Math.max(d.min, n - 1))} aria-label="Meno">−</button>
        <b>{num}</b>
        <button type="button" className="ar-btn ar-btn--sq" onClick={() => setNum(n => Math.min(d.max, n + 1))} aria-label="Più">+</button>
      </span>
      <button type="button" className="ar-btn is-hot" onClick={() => ctl.answer(num)}>Conferma</button>
    </>
  } else if (d.kind === 'targets' || d.kind === 'choose') {
    const one = d.min === 1 && d.max === 1
    prompt = <>{srcObj && <b>{g.def(srcObj).name}: </b>}{mana(d.prompt)} <small>{d.max === 0 ? '' : one ? 'scegline una' : d.min === d.max ? `scegline ${d.min}` : d.min === 0 ? `fino a ${d.max}` : `da ${d.min} a ${d.max}`}</small></>
    if (!one) buttons = <button type="button" className="ar-btn is-hot" disabled={sel.length < d.min || sel.length > d.max} onClick={() => ctl.answer(sel)}>{d.max === 0 ? 'Continua' : sel.length || d.min > 0 ? `Conferma${sel.length ? ` (${sel.length})` : ''}` : 'Nessuna'}</button>
    // le opzioni che non sono sul tavolo (mano, cimitero, grimorio, pila, modi) si scelgono qui
    const offBoard = d.options.filter(o => { const id = o.obj ?? (o.target?.kind === 'obj' ? o.target.id : undefined); const ob = g.get(id); return !(ob && (ob.zone === 'battlefield' || (ob.zone === 'hand' && ob.owner === 0))) && o.target?.kind !== 'player' })
    if (offBoard.length) chooser = (
      <div className="ar-chooser">
        {offBoard.map(o => {
          const id = o.obj ?? (o.target?.kind === 'obj' ? o.target.id : undefined)
          const ob = g.get(id)
          const picked = sel.includes(o.id)
          if (ob) return <button key={o.id} type="button" className={'ar-ctile' + (picked ? ' is-picked' : '') + (o.disabled ? ' is-off' : '')} onClick={() => { if (!o.disabled) pickOption(o); else zoom(zoomFaces(ob)) }} onContextMenu={e => { e.preventDefault(); zoom(zoomFaces(ob)) }}><img src={img(faceSlug(g, ob))} alt={o.label} /><span>{o.label}</span></button>
          return <button key={o.id} type="button" className={'ar-btn ar-opt' + (picked ? ' is-picked' : '')} onClick={() => pickOption(o)}>{mana(o.label)}{o.detail && <small>{o.detail}</small>}</button>
        })}
      </div>
    )
  }

  /* ---------- mulligan e carte in fondo ---------- */
  let modal: ReactNode = null
  if (d?.kind === 'mulligan') {
    modal = (
      <div key="mull" className="ar-modal ar-modal--mull has-bd" role="dialog" aria-label="Mano iniziale">
        <DeckBackdrop deck={setup.me} focus="right" scale={0.5} />
        <p className="ar-modal-k">{d.taken ? `Mulligan ${d.taken}` : 'Mano iniziale'} · {g.starting === 0 ? 'cominci tu' : `comincia ${oppDeck.hero}`}</p>
        <h2 className="ar-modal-t">Tieni queste sette?</h2>
        <p className="ar-modal-s">{d.taken > 0 ? `Se tieni, metterai ${d.taken} ${d.taken > 1 ? 'carte' : 'carta'} in fondo al mazzo e giocherai con ${7 - d.taken}.` : 'Con il mulligan rimescoli e peschi altre sette; per ogni mulligan, una carta torna in fondo.'}</p>
        <div className="ar-mhand" style={{ '--n': d.hand.length } as CSSProperties}>{d.hand.map(id => { const o = g.get(id)!; return <button key={id} type="button" className="ar-ctile" onClick={() => zoom(zoomFaces(o))}><img src={img(faceSlug(g, o))} alt={g.def(o).name} /></button> })}</div>
        <div className="ar-modal-b">
          <button type="button" className="ar-btn ar-btn--big is-hot" onClick={() => ctl.answer(true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7" /></svg>Tieni</button>
          <button type="button" className="ar-btn ar-btn--big" onClick={() => ctl.answer(false)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h11l-3-3M20 17H9l3 3" /></svg>Mulligan</button>
        </div>
      </div>
    )
  } else if (d?.kind === 'bottom') {
    modal = (
      <div key="mull" className="ar-modal ar-modal--mull has-bd" role="dialog" aria-label="Carte in fondo">
        <DeckBackdrop deck={setup.me} focus="right" scale={0.5} />
        <p className="ar-modal-k">Mulligan {d.n} · {g.starting === 0 ? 'cominci tu' : `comincia ${oppDeck.hero}`}</p>
        <h2 className="ar-modal-t">Metti {d.n} {d.n > 1 ? 'carte' : 'carta'} in fondo</h2>
        <p className="ar-modal-s">Tocca le carte da mettere in fondo al mazzo · {sel.length} di {d.n}</p>
        <div className="ar-mhand" style={{ '--n': d.hand.length } as CSSProperties}>{d.hand.map(id => { const o = g.get(id)!; const on = sel.includes(id); return <button key={id} type="button" className={'ar-ctile' + (on ? ' is-picked' : '')} onClick={() => toggle(id, d.n)} onContextMenu={e => { e.preventDefault(); zoom(zoomFaces(o)) }}><img src={img(faceSlug(g, o))} alt={g.def(o).name} />{on && <span>In fondo</span>}</button> })}</div>
        <div className="ar-modal-b"><button type="button" className="ar-btn ar-btn--big is-hot" disabled={sel.length !== d.n} onClick={() => ctl.answer(sel)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7" /></svg>Conferma</button></div>
      </div>
    )
  }

  if (d?.kind === 'order') {
    // si toccano le carte nell'ordine voluto: la prima toccata è la prima della lista
    const rest = d.options.filter(o => !sel.includes(o.id))
    modal = (
      <div className="ar-modal has-bd" role="dialog" aria-label="Scegli l'ordine">
        <DeckBackdrop deck={setup.me} focus="right" scale={0.5} />
        <p className="ar-modal-k">{srcObj ? g.def(srcObj).name : 'Ordine'}</p>
        <h2 className="ar-modal-t">{d.prompt.split(':')[0]}</h2>
        <p className="ar-modal-s">{d.prompt.includes(':') ? d.prompt.slice(d.prompt.indexOf(':') + 1).trim().replace(/^./, c => c.toUpperCase()) + '. ' : ''}Tocca nell'ordine che vuoi. {sel.length ? `${sel.length} di ${d.options.length}` : ''}</p>
        <div className="ar-mhand ar-mhand--wrap">{[...sel.map(id => d.options.find(o => o.id === id)!), ...rest].map(o => {
          const ob = o.obj !== undefined ? g.get(o.obj) : undefined
          const n = sel.indexOf(o.id)
          const tap = () => setSel(n >= 0 ? sel.slice(0, n) : [...sel, o.id])
          return ob && /Profetizza|Sorveglia/.test(d.prompt)
            ? <button key={o.id} type="button" className={'ar-ctile' + (n >= 0 ? ' is-picked' : '')} onClick={tap} onContextMenu={e => { e.preventDefault(); zoom(zoomFaces(ob)) }}><img src={img(faceSlug(g, ob))} alt={o.label} />{n >= 0 && <span>{n + 1}°</span>}</button>
            : <button key={o.id} type="button" className={'ar-btn ar-opt' + (n >= 0 ? ' is-picked' : '')} onClick={tap}>{n >= 0 ? `${n + 1}° · ` : ''}{mana(o.label)}</button>
        })}</div>
        <div className="ar-modal-b">
          <button type="button" className="ar-btn is-hot" onClick={() => ctl.answer([...sel, ...rest.map(o => o.id)])}>{sel.length ? 'Conferma' : 'Lascia così'}</button>
          {sel.length > 0 && <button type="button" className="ar-btn" onClick={() => setSel([])}>Ricomincia</button>}
        </div>
      </div>
    )
  } else if (d?.kind === 'assignDamage') {
    const atk = g.get(d.attacker)
    const used = split.reduce((a, b) => a + b, 0)
    const left = d.amount - used
    const lethalAll = d.blockers.every((b, i) => (split[i] ?? 0) >= b.lethal)
    const valid = left === 0 && (!d.trample || (split[d.blockers.length] ?? 0) === 0 || lethalAll)
    const row = (i: number, label: ReactNode, key: string, ob?: Obj, lethal?: number) => (
      <div key={key} className="ar-split-row">
        {ob ? <button type="button" className="ar-ctile ar-split-card" onClick={() => zoom(zoomFaces(ob))}><img src={img(faceSlug(g, ob))} alt="" /></button> : <span className="ar-split-card ar-split-player">{oppDeck.hero}</span>}
        <span className="ar-split-l">{label}{lethal !== undefined && <small>letale: {lethal}</small>}</span>
        <span className="ar-num">
          <button type="button" className="ar-btn ar-btn--sq" disabled={(split[i] ?? 0) <= 0} onClick={() => setSplit(v => v.map((n, j) => j === i ? n - 1 : n))} aria-label="Meno">−</button>
          <b>{split[i] ?? 0}</b>
          <button type="button" className="ar-btn ar-btn--sq" disabled={left <= 0} onClick={() => setSplit(v => v.map((n, j) => j === i ? n + 1 : n))} aria-label="Più">+</button>
        </span>
      </div>
    )
    modal = (
      <div className="ar-modal has-bd" role="dialog" aria-label="Ripartisci il danno">
        <DeckBackdrop deck={setup.me} focus="right" scale={0.5} />
        <p className="ar-modal-k">Danno da combattimento</p>
        <h2 className="ar-modal-t">{atk ? g.def(atk).name : 'Attaccante'}: ripartisci {d.amount} danni</h2>
        <p className="ar-modal-s">{left > 0 ? `Ancora ${left} da assegnare.` : left < 0 ? 'Troppi danni.' : 'Tutto assegnato.'}{d.trample ? ' Al giocatore va danno solo se ogni bloccante riceve almeno il letale.' : ''}</p>
        <div className="ar-split">
          {d.blockers.map((b, i) => { const ob = g.get(b.id); return row(i, ob ? g.def(ob).name : 'Bloccante', 'b' + b.id, ob, b.lethal) })}
          {d.trample && row(d.blockers.length, 'Al giocatore (travolgere)', 'pl')}
        </div>
        <div className="ar-modal-b">
          <button type="button" className="ar-btn is-hot" disabled={!valid} onClick={() => ctl.answer(split)}>Conferma</button>
          <button type="button" className="ar-btn" onClick={() => setSplit(defaultAssign(d))}>Proposta automatica</button>
        </div>
      </div>
    )
  }

  const end = ctl.done
  const won = g.winner === 0, draw = g.winner === 'draw'
  useEffect(() => { const el = logEl.current; if (el && logOpen) el.scrollTop = el.scrollHeight }, [version, logOpen])
  const mustAct = !!d && d.kind !== 'mulligan' && d.kind !== 'bottom' && d.kind !== 'order' && d.kind !== 'assignDamage'

  return (
    <div className={'ar-game' + (mustAct ? ' is-turn' : '') + (drag ? ` is-drag drag-${drag.zone}${drag.over ? ' is-over' : ''}` : '')} ref={root} style={themeVars(setup.me)} onClick={() => menu && setMenu(null)}>
      <ArenaBackdrop deck={setup.me} opp={setup.opp} fps={15} />
      <header className="ar-top">
        <button type="button" className="ar-btn ar-btn--ghost" onClick={onExit} aria-label="Esci dall'Arena">‹ Esci</button>
        <div className="ar-phase" aria-label={`Turno ${round(g.turnNo)}, ${stepName(g.step)}`}>
          <span className={'ar-turn' + (g.active ? ' is-opp' : '')}><b>T{round(g.turnNo)}</b><span>{g.active === 0 ? 'Il tuo turno' : `Turno di ${oppDeck.hero}`}</span></span>
          <ol>{PHASES.map(ph => <li key={ph.k} className={ph.steps.includes(g.step) ? 'is-on' : ''}>{ph.label}</li>)}</ol>
        </div>
        <button type="button" className={'ar-btn ar-btn--ghost ar-logbtn' + (logOpen ? ' is-on' : '')} onClick={e => { e.stopPropagation(); setLogOpen(v => !v) }} aria-expanded={logOpen}>Registro</button>
        <ArenaAudioButton game={{ g, version, me: setup.me }} />
      </header>

      <div className="ar-oppbar">{hud(1)}</div>
      <Narrator g={g} version={version} />

      <div className="ar-table">
        <div className="ar-plane">
          <div className="eg-felt ar-felt" aria-hidden="true" />
          {side(1)}
          <div className="ar-mid" data-drop="stack">{stackView}</div>
          {side(0)}
        </div>
      </div>

      <div className="ar-mebar">
        {hud(0)}
        <div className={'ar-prompt has-bd' + (mustAct ? ' is-on' : '')} aria-live="polite">
          <DeckBackdrop deck={setup.me} focus="right" scale={0.55} boost={3} />
          <p>{prompt}</p>
          {chooser}
          <div className="ar-prompt-b">{buttons}</div>
        </div>
      </div>
      {fan}

      <aside className={'ar-log2' + (logOpen ? ' is-open' : '')} aria-label="Registro della partita" aria-hidden={!logOpen}>
        <header><h3>Registro</h3><button type="button" className="ar-log2-x" onClick={() => setLogOpen(false)} aria-label="Chiudi il registro">×</button></header>
        <ol ref={logEl}>{g.log.slice(-80).map((l, i) => <li key={i} className={l.startsWith('—') ? 'is-turn' : ''}>{mana(l.replace(/^—\s*|\s*—$/g, ''))}</li>)}</ol>
      </aside>

      {drag && <img className={'ar-dragghost' + (drag.over ? ' is-over' : '')} src={img(drag.slug)} alt="" style={{ left: drag.x, top: drag.y, width: drag.w * 1.15, height: drag.h * 1.15 }} />}
      <svg className="ar-arrows" ref={arrows} aria-hidden="true" />
      <ArenaFX ref={fxRef} />
      <DeckMoments g={g} version={version} />
      <BigPlay g={g} version={version} root={root} fx={fxRef} speed={ctl.speed} onDone={() => ctl.hurry()} />
      <div className="ar-floats" aria-hidden="true">
        {floats.map(f => f.kind === 'ghost'
          ? <img key={f.id} className={'ar-ghost is-' + f.tone} src={img(f.slug!)} alt="" style={{ left: f.x, top: f.y, width: f.w, height: f.h }} />
          : <b key={f.id} className={'ar-float is-' + f.tone} style={{ left: f.x, top: f.y }}>{f.text}</b>)}
      </div>
      {banner && <div key={banner.k} className={'ar-banner' + (banner.opp ? ' is-opp' : '')} aria-hidden="true"><b>{banner.text}</b><small>{banner.sub}</small></div>}

      {menu && (() => {
        const mo = g.get(menu.obj)
        const flip = typeof window !== 'undefined' && menu.x > window.innerWidth - 340
        return (
          <div className={'ar-menu2 has-bd' + (flip ? ' is-flip' : '')} style={{ left: menu.x, top: menu.y, ...(mo ? themeVars(g.players[mo.controller].deckId) : {}) } as CSSProperties} role="menu" onClick={e => e.stopPropagation()}>
            {mo && <DeckBackdrop deck={g.players[mo.controller].deckId} focus={flip ? 'left' : 'right'} scale={0.55} />}
            {mo && <button type="button" className="ar-menu2-card" onClick={() => { setMenu(null); zoom(zoomFaces(mo)) }} aria-label="Ingrandisci"><img src={img(faceSlug(g, mo))} alt="" /></button>}
            <div className="ar-menu2-body">
              {mo && <p className="ar-menu2-k">{g.def(mo).name}</p>}
              {menu.items.map((it, i) => <button key={i} type="button" role="menuitem" className={'ar-menu-i' + (it.zoom ? ' is-zoom' : '')} onClick={() => { setMenu(null); const o = g.get(menu.obj); if (it.zoom) { if (o) zoom(zoomFaces(o)) } else if (it.act) ctl.answer(it.act) }}>{it.zoom ? <><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5 5M10.5 8v5M8 10.5h5" /></svg>Ingrandisci</> : <><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3L5 14h6l-1 7 8-11h-6z" /></svg><span>{mana(it.label)}</span></>}</button>)}
            </div>
          </div>
        )
      })()}

      {view && (
        <div className="ar-veil" onClick={() => setView(null)}>
          <div className="ar-modal ar-modal--zone" role="dialog" aria-label="Carte" onClick={e => e.stopPropagation()}>
            <p className="ar-modal-k">{view.p === 0 ? 'Tuo' : oppDeck.hero} · {view.zone === 'graveyard' ? 'cimitero' : 'esilio'}</p>
            <div className="ar-mhand ar-mhand--wrap">
              {g.zoneObjs(view.p, view.zone).slice().reverse().map(o => (
                <button key={o.id} type="button" className={'ar-ctile' + (acts.has(o.id) ? ' is-play' : '')} onClick={e => { if (acts.has(o.id)) { setView(null); onCard(o, e) } else zoom(zoomFaces(o)) }}>
                  <img src={img(faceSlug(g, o))} alt={g.def(o).name} />
                  {acts.has(o.id) && <span>Giocabile</span>}
                </button>
              ))}
            </div>
            <div className="ar-modal-b"><button type="button" className="ar-btn" onClick={() => setView(null)}>Chiudi</button></div>
          </div>
        </div>
      )}

      {modal && <div className="ar-veil is-solid">{modal}</div>}

      {ctl.error && !ctl.error.fatal && (
        <div className="ar-err" role="status">
          <button type="button" onClick={() => setErrOpen(v => !v)}>Il bot ha avuto un problema (seme {ctl.error.seed}): ha passato la mossa.</button>
          {errOpen && <pre>{ctl.error.msg}</pre>}
          <button type="button" className="ar-err-x" onClick={() => ctl.dismissError()} aria-label="Chiudi">×</button>
        </div>
      )}

      {end && (
        <div className="ar-veil is-solid">
          <div className={'ar-modal ar-end has-bd' + (won ? ' is-win' : '')} role="dialog" aria-label="Fine partita" style={themeVars(g.winner === 1 ? setup.opp : setup.me)}>
            <DeckBackdrop deck={g.winner === 1 ? setup.opp : setup.me} scale={0.62} />
            {ctl.error?.fatal ? <>
              <p className="ar-modal-k">Errore del motore · seme {ctl.error.seed}</p>
              <h2 className="ar-modal-t">La partita si è interrotta</h2>
              <pre className="ar-end-err">{ctl.error.msg}</pre>
            </> : <>
              <p className="ar-modal-k">Turno {round(g.turnNo)} · {meDeck.name} contro {oppDeck.name}</p>
              <h2 className="ar-modal-t">{draw ? 'Pareggio' : won ? 'Hai vinto' : `Vince ${oppDeck.hero}`}</h2>
              <p className="ar-modal-s">Vita: tu {g.players[0].life}, {oppDeck.hero} {g.players[1].life}</p>
            </>}
            <div className="ar-modal-b">
              <button type="button" className="ar-btn is-hot" onClick={onRematch}>Rivincita</button>
              {onNewOpp && <button type="button" className="ar-btn" onClick={onNewOpp}>Altro avversario</button>}
              <button type="button" className="ar-btn" onClick={onChange}>Cambia mazzi</button>
              <button type="button" className="ar-btn ar-btn--ghost" onClick={onExit}>Torna al sito</button>
            </div>
          </div>
        </div>
      )}
      {!end && <button type="button" className="ar-concede" onClick={() => { if (confirm('Abbandonare la partita?')) ctl.concede() }}>Abbandona</button>}
    </div>
  )
}

/* ---------- una carta sul tavolo o in mano ---------- */
function CardView({ g, o, cls, onClick, onZoom, badge, onDown }: { g: Game; o: Obj; cls: string; onClick: (o: Obj, e: { currentTarget: Element }) => void; onZoom: () => void; badge?: ReactNode; onDown?: (o: Obj, e: React.PointerEvent) => void }) {
  const press = useRef<{ t: number; fired: boolean; x: number; y: number }>({ t: 0, fired: false, x: 0, y: 0 })
  const s = faceSlug(g, o)
  // rotta per QUESTA immagine (se la carta cambia faccia si riprova); al primo errore un secondo tentativo, poi il riquadro col nome
  const [err, setErr] = useState<{ s: string; n: number } | null>(null)
  const broken = !hasArt(s) || (err?.s === s && err.n >= 2)
  const retry = err?.s === s && err.n === 1
  const bf = o.zone === 'battlefield'
  const crea = bf && g.isCreature(o)
  const def = g.def(o)
  let pt: ReactNode = null, hit: ReactNode = null
  if (crea) {
    const [p, t] = g.pt(o), bp = def.power ?? 0, bt = def.toughness ?? 0
    const up = p > bp || t > bt, down = p < bp || t < bt
    pt = <b className={'ar-pt' + (up ? ' is-up' : down ? ' is-down' : '')}>{p}/{t}</b>
    // Kingpin attivo: la forza scritta resta quella, ma il danno vero è la costituzione; si mostra sopra, ben visibile
    if (g.flags(o).assignByToughness && t > p) hit = <b className="ar-hit" title={`Fino a fine turno infligge ${t} danni da combattimento, pari alla costituzione`}>{t} danni</b>
  }
  const counters = Object.entries(o.counters).filter(([, n]) => n > 0)
  const sick = crea && g.summoningSick(o) && o.controller === g.active
  const fly = crea && g.has(o, 'flying')
  return (
    <button
      type="button"
      className={'ar-card' + (o.tapped && bf ? ' is-tapped' : '') + (o.token ? ' is-token' : '') + (sick ? ' is-sick' : '') + (cls ? ' ' + cls : '')}
      data-k={'c' + o.cardId}
      data-obj={o.id}
      onClick={e => { e.stopPropagation(); if (press.current.fired) { press.current.fired = false; return } onClick(o, e) }}
      onContextMenu={e => { e.preventDefault(); onZoom() }}
      onPointerDown={e => { lastPointer = e.pointerType; onDown?.(o, e); if (e.pointerType !== 'mouse') { press.current.fired = false; press.current.x = e.clientX; press.current.y = e.clientY; clearTimeout(press.current.t); press.current.t = window.setTimeout(() => { if (Date.now() - draggedAt < 700) return; press.current.fired = true; onZoom() }, 480) } }}
      onPointerMove={e => { if (e.pointerType !== 'mouse' && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 8) clearTimeout(press.current.t) }}
      onPointerUp={() => clearTimeout(press.current.t)}
      onPointerCancel={() => clearTimeout(press.current.t)}
      onPointerLeave={() => clearTimeout(press.current.t)}
      aria-label={def.name + (hit ? `, infligge ${g.pt(o)[1]} danni` : '') + (fly ? ', vola' : '') + (o.tapped && bf ? ', tappata' : '')}
    >
      {broken
        ? <TokenFace g={g} o={o} />
        : <img key={s + (retry ? '#r' : '')} src={img(s) + (retry ? '?r=1' : '')} alt="" draggable={false} onError={() => setErr(e => ({ s, n: e?.s === s ? e.n + 1 : 1 }))} />}
      {pt}
      {hit}
      {fly && <span className="ar-fly" aria-hidden="true" title="Vola: la bloccano solo creature che volano o con raggiungere" />}
      {crea && o.damage > 0 && <b className="ar-dmg">−{o.damage}</b>}
      {counters.length > 0 && <span className="ar-ctr">{counters.map(([k, n]) => k === '+1/+1'
        ? <i key={k} className="is-die" title={`${n} segnalini +1/+1`}><b>+{n}</b></i>
        : <i key={k} className={'is-chip is-' + k.replace(/[^a-z]/gi, '')} title={`${n} segnalini ${counterLabel(k)}`}><b>{n}</b><small>{counterLabel(k)}</small></i>)}</span>}
      {badge}
    </button>
  )
}

/* pedine senza illustrazione: gettoni (Tesoro, Cibo, Indizio, Scudo) o tessere creatura nei colori del mazzo */
const TOKEN_ICON: Record<string, { label: string; tone: string; icon: ReactNode }> = {
  Treasure: { label: 'Tesoro', tone: 'gold', icon: <><circle cx="24" cy="24" r="19" /><path d="M24 12l7 7-7 17-7-17z" /><path d="M17 19h14" /></> },
  Food: { label: 'Cibo', tone: 'green', icon: <><circle cx="24" cy="24" r="19" /><path d="M16 27c0-6 4-10 8-10s8 4 8 10z" /><path d="M14 27h20M24 17v-4" /></> },
  Clue: { label: 'Indizio', tone: 'blue', icon: <><circle cx="24" cy="24" r="19" /><circle cx="22" cy="22" r="6" /><path d="M26.5 26.5l6 6" /></> },
  'Sturdy Shield': { label: 'Scudo', tone: 'silver', icon: <><circle cx="24" cy="24" r="19" /><path d="M24 12l9 3v8c0 6-4 10-9 13-5-3-9-7-9-13v-8z" /></> },
}
function TokenFace({ g, o }: { g: Game; o: Obj }) {
  const def = g.def(o)
  const t = TOKEN_ICON[def.name]
  if (t) return (
    <span className={'ar-coin is-' + t.tone}>
      <svg viewBox="0 0 48 48" aria-hidden="true">{t.icon}</svg>
      <b>{t.label}</b>
    </span>
  )
  return (
    <span className="ar-tok">
      <small className="ar-tok-k">Pedina</small>
      <b>{def.name}</b>
      <small>{def.subtypes.join(' ') || def.types.join(' ')}</small>
      {def.keywords.length > 0 && <small className="ar-tok-kw">{def.keywords.join(' · ')}</small>}
    </span>
  )
}

function StackCard({ g, it, top, onZoom }: { g: Game; it: StackItem; top: boolean; onZoom: (s: string[]) => void }) {
  const src = g.get(it.sourceId)
  const slugName = src ? faceSlug(g, src) : slug(it.sourceDef.name)
  const kind = it.kind === 'spell' ? (it.copy ? 'Copia' : spellKind(it.sourceDef.types)) : it.kind === 'trigger' ? 'Innesco' : 'Abilità'
  return (
    <button type="button" className={'ar-sitem' + (it.controller ? ' is-opp' : '') + (top ? ' is-top' : '') + (it.kind !== 'spell' ? ' is-ab' : '')} data-k={'s' + it.id} onClick={() => onZoom([slugName])} style={themeVars(g.players[it.controller].deckId, ['red', 'red2', 'gold', 'gold2', 'arc', 'arc2'])}>
      <img src={img(slugName)} alt="" draggable={false} />
      <span className="ar-sitem-l"><small>{kind}{it.x ? ` · X=${it.x}` : ''}</small>{it.kind === 'spell' ? it.sourceName : mana(it.label)}</span>
    </button>
  )
}
