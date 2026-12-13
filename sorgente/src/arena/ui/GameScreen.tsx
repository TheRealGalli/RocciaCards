/* Arena · schermata di gioco. Tavolo inclinato come quello del "motore" (stesso feltro), avversario in alto, noi in basso.
   Lo stato vero è nel Game: qui si legge e si disegna a ogni versione del controllore. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useZoom } from '../../lib/zoom'
import { mana } from '../../lib/mana'
import { img, slug } from '../../data'
import { stepName, type FxEntry, type Game } from '../engine/game'
import type { Action, Obj, Option, PlayerId, StackItem, Target } from '../engine/types'
import { deckById } from '../data/decks'
import { useArenaGame, who, type Setup } from './useArenaGame'
import ArenaFX, { type FXApi } from './ArenaFX'
import { BACK, PHASES, counterLabel, faceSlug, hasArt, themeVars, zoomFaces } from './cards'

type Props = { setup: Setup; onRematch: () => void; onChange: () => void; onExit: () => void }
type Float = { id: number; kind: 'num' | 'ghost' | 'tag'; x: number; y: number; w?: number; h?: number; text?: string; slug?: string; tone?: string }
type Menu = { obj: number; x: number; y: number; items: { label: string; act?: Action; zoom?: boolean }[] }

let FID = 1
const center = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 })

export default function GameScreen({ setup, onRematch, onChange, onExit }: Props) {
  const { ctl, g, version } = useArenaGame(setup)
  const zoom = useZoom()
  const fxRef = useRef<FXApi>(null)
  const root = useRef<HTMLDivElement>(null)
  const arrows = useRef<SVGSVGElement>(null)
  const [floats, setFloats] = useState<Float[]>([])
  const [banner, setBanner] = useState<{ k: number; text: string; sub: string; opp: boolean } | null>(null)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [view, setView] = useState<{ p: PlayerId; zone: 'graveyard' | 'exile' } | null>(null)
  const [logOpen, setLogOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth > 1180)
  const [sel, setSel] = useState<number[]>([])                       // scelte in corso (bersagli, attaccanti, carte)
  const [blocks, setBlocks] = useState<[number, number][]>([])       // [bloccante, attaccante]
  const [blocker, setBlocker] = useState<number | null>(null)
  const [num, setNum] = useState(0)
  const [errOpen, setErrOpen] = useState(false)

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
    let dmgBatch = 0
    for (const f of fresh) {
      switch (f.t) {
        case 'damage': {
          const src = g.get(f.from)
          const A = src ? rectOf('c' + src.cardId) : undefined
          const B = targetRect(f.to)
          if (A && B && dmgBatch < 6) { fxRef.current?.hit(deckOf(src!.controller), center(A), center(B), { x: B.left, y: B.top, w: B.width, h: B.height }, f.combat ? 0.7 : 1); dmgBatch++ }
          if (f.to.kind === 'obj') fl(B, '−' + f.n, 'dmg', -10)
          break
        }
        case 'life': fl(rectOf('p' + f.player), (f.n > 0 ? '+' : '−') + Math.abs(f.n), f.n > 0 ? 'gain' : 'dmg'); break
        case 'counter': fl(rectOf('c' + (g.get(f.obj)?.cardId ?? -1)), `${f.n > 0 ? '+' : ''}${f.n} ${counterLabel(f.kind)}`, 'buff', -30); break
        case 'buff': fl(rectOf('c' + (g.get(f.obj)?.cardId ?? -1)), f.text, 'buff', -30); break
        case 'zone': {
          if (f.from === 'battlefield' && f.to !== 'battlefield') {
            const r = rects.current.get('c' + f.card)
            const o = g.get(f.obj)
            if (r && o) add.push({ id: FID++, kind: 'ghost', x: r.left, y: r.top, w: r.width, h: r.height, slug: faceSlug(g, o), tone: f.to })
          }
          break
        }
        case 'step':
          if (f.step === 'untap') setBanner({ k: f.seq, text: `Turno ${f.turn}`, sub: f.active === 0 ? 'tocca a te' : `tocca a ${g.players[1].name}`, opp: f.active !== 0 })
          break
        case 'reveal': fl(rectOf('p' + f.player), f.text === 'cercata' ? 'Cerca nel mazzo' : 'Rivela', 'buff', 40); break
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
    if (d && (d.kind === 'targets' || d.kind === 'choose')) for (const o of d.options) { const id = o.obj ?? (o.target?.kind === 'obj' ? o.target.id : undefined); if (id !== undefined) m.set(id, o) }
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

  const onCard = (o: Obj, ev: { currentTarget: Element }) => {
    if (!d) { zoom(zoomFaces(o)); return }
    if (d.kind === 'priority') {
      const l = acts.get(o.id)
      if (!l?.length) { zoom(zoomFaces(o)); return }
      if (l.length === 1 && (o.zone === 'hand' || l[0].a !== 'activate')) { ctl.answer(l[0]); return }
      const r = ev.currentTarget.getBoundingClientRect()
      setMenu({ obj: o.id, x: r.left + r.width / 2, y: r.top, items: [...l.map(a => ({ label: actLabel(o, a), act: a })), { label: 'Ingrandisci', zoom: true }] })
      return
    }
    if (d.kind === 'targets' || d.kind === 'choose') { const op = optByObj.get(o.id); if (op) pickOption(op); else zoom(zoomFaces(o)); return }
    if (d.kind === 'attackers') {
      if (!d.options.includes(o.id)) { zoom(zoomFaces(o)); return }
      if (d.mustAttack.includes(o.id)) return
      toggle(o.id, 99); return
    }
    if (d.kind === 'blockers') {
      const mine = d.options.find(x => x.blocker === o.id)
      if (mine) {
        if (blocks.some(b => b[0] === o.id)) { setBlocks(bs => bs.filter(b => b[0] !== o.id)); setBlocker(null); return }
        if (mine.canBlock.length === 1) { setBlocks(bs => [...bs, [o.id, mine.canBlock[0]]]); setBlocker(null); return }
        setBlocker(o.id); return
      }
      if (blocker !== null && d.attackers.includes(o.id)) {
        const opt = d.options.find(x => x.blocker === blocker)
        if (opt?.canBlock.includes(o.id)) { setBlocks(bs => [...bs.filter(b => b[0] !== blocker), [blocker, o.id]]); setBlocker(null) }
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
        <button type="button" className={'ar-life' + pickCls} data-k={'p' + p} onClick={() => op && pickOption(op)} disabled={!op} aria-label={`${pl.name}: ${pl.life} punti vita`}>
          <small>{p ? deck.hero : 'Tu'}</small><b>{pl.life}</b>
        </button>
        <div className="ar-hud-info">
          <span className="ar-hud-name">{deck.name}<i>{deck.colors}</i></span>
          <span className="ar-hud-z">
            <span className="ar-zbtn is-static" title="Grimorio"><small>Mazzo</small><b>{pl.library.length}</b></span>
            <span className="ar-zbtn is-static" title="Mano"><small>Mano</small><b>{pl.hand.length}</b></span>
            {zoneBtn(p, 'graveyard', 'Cimitero')}
            {zoneBtn(p, 'exile', 'Esilio')}
          </span>
        </div>
        {p === 1 && <div className="ar-ohand" aria-hidden="true">{Array.from({ length: Math.min(9, pl.hand.length) }, (_, i) => <img key={i} src={BACK} alt="" style={{ '--i': i - (Math.min(9, pl.hand.length) - 1) / 2 } as CSSProperties} />)}</div>}
      </div>
    )
  }

  const card = (o: Obj, extra = '', badge?: ReactNode) => (
    <CardView key={o.id} g={g} o={o} cls={stateOf(o) + extra} onClick={onCard} onZoom={() => zoom(zoomFaces(o))} badge={badge} />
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
    const creaRow = <div className="ar-row ar-row--crea" style={{ '--n': Math.max(4, crea.length) } as CSSProperties}>{crea.map(withAtt)}{!crea.length && <span className="ar-empty">{p ? 'Nessuna creatura' : 'Le tue creature'}</span>}</div>
    const landRow = (
      <div className="ar-row ar-row--lands" style={{ '--n': Math.max(7, groups.size + other.length) } as CSSProperties}>
        <div className="ar-lands">
          {[...groups.values()].map(l => (
            <div key={l[0].id} className={'ar-slot ar-lgrp' + (l[0].tapped ? ' is-tapped' : '')} style={{ '--k': Math.min(3, l.length) } as CSSProperties}>
              {l.slice(1, 3).reverse().map((x, i) => <img key={x.id} className="ar-lshadow" src={img(faceSlug(g, x))} alt="" style={{ '--i': i + 1 } as CSSProperties} />)}
              {card(l[0], '', l.length > 1 ? <span className="ar-count">×{l.length}</span> : undefined)}
            </div>
          ))}
        </div>
        <div className="ar-others">{other.map(withAtt)}</div>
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
    <div className="ar-hand" style={{ '--n': hand.length } as CSSProperties}>
      {hand.map((o, i) => (
        <div key={o.id} className="ar-hslot" style={{ '--i': i - (hand.length - 1) / 2 } as CSSProperties}>{card(o)}</div>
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
    prompt = top ? (top.controller === 0 ? <>In pila: <b>{top.sourceName}</b></> : <>{oppDeck.hero} gioca <b>{top.sourceName}</b>. Rispondi?</>) : <>{stepName(g.step)}{g.active === 0 && g.isMain() ? ' · gioca una carta o passa' : ''}</>
    buttons = <>
      <button type="button" className="ar-btn is-hot" onClick={() => ctl.pass()}>{top ? 'Lascia risolvere' : 'Passa'}</button>
      {!top && <button type="button" className="ar-btn" onClick={() => ctl.passTurn()} title="Passa finché non comincia il turno successivo (ti fermi se l'avversario lancia qualcosa o attacca)">{g.active === 0 ? 'Fine turno' : 'Passa il turno'}</button>}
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
    prompt = <>{srcObj && <b>{g.def(srcObj).name}: </b>}{mana(d.prompt)} <small>{one ? 'scegline una' : d.min === d.max ? `scegline ${d.min}` : `da ${d.min} a ${d.max}`}</small></>
    if (!one) buttons = <button type="button" className="ar-btn is-hot" disabled={sel.length < d.min || sel.length > d.max} onClick={() => ctl.answer(sel)}>Conferma{sel.length ? ` (${sel.length})` : ''}</button>
    // le opzioni che non sono sul tavolo (mano, cimitero, grimorio, pila, modi) si scelgono qui
    const offBoard = d.options.filter(o => { const id = o.obj ?? (o.target?.kind === 'obj' ? o.target.id : undefined); const ob = g.get(id); return !(ob && (ob.zone === 'battlefield' || (ob.zone === 'hand' && ob.owner === 0))) && o.target?.kind !== 'player' })
    if (offBoard.length) chooser = (
      <div className="ar-chooser">
        {offBoard.map(o => {
          const id = o.obj ?? (o.target?.kind === 'obj' ? o.target.id : undefined)
          const ob = g.get(id)
          const picked = sel.includes(o.id)
          if (ob) return <button key={o.id} type="button" className={'ar-ctile' + (picked ? ' is-picked' : '')} onClick={() => pickOption(o)} onContextMenu={e => { e.preventDefault(); zoom(zoomFaces(ob)) }}><img src={img(faceSlug(g, ob))} alt={o.label} /><span>{o.label}</span></button>
          return <button key={o.id} type="button" className={'ar-btn ar-opt' + (picked ? ' is-picked' : '')} onClick={() => pickOption(o)}>{mana(o.label)}{o.detail && <small>{o.detail}</small>}</button>
        })}
      </div>
    )
  }

  /* ---------- mulligan e carte in fondo ---------- */
  let modal: ReactNode = null
  if (d?.kind === 'mulligan') {
    modal = (
      <div className="ar-modal" role="dialog" aria-label="Mano iniziale">
        <p className="ar-modal-k">{d.taken ? `Mulligan ${d.taken}` : 'Mano iniziale'} · {g.starting === 0 ? 'cominci tu' : `comincia ${oppDeck.hero}`}</p>
        <h2 className="ar-modal-t">Tieni queste sette?</h2>
        {d.taken > 0 && <p className="ar-modal-s">Se tieni, metterai {d.taken} {d.taken > 1 ? 'carte' : 'carta'} in fondo al mazzo.</p>}
        <div className="ar-mhand">{d.hand.map(id => { const o = g.get(id)!; return <button key={id} type="button" className="ar-ctile" onClick={() => zoom(zoomFaces(o))}><img src={img(faceSlug(g, o))} alt={g.def(o).name} /></button> })}</div>
        <div className="ar-modal-b">
          <button type="button" className="ar-btn is-hot" onClick={() => ctl.answer(true)}>Tieni</button>
          <button type="button" className="ar-btn" onClick={() => ctl.answer(false)}>Mulligan</button>
        </div>
      </div>
    )
  } else if (d?.kind === 'bottom') {
    modal = (
      <div className="ar-modal" role="dialog" aria-label="Carte in fondo">
        <p className="ar-modal-k">Mulligan</p>
        <h2 className="ar-modal-t">Metti {d.n} {d.n > 1 ? 'carte' : 'carta'} in fondo</h2>
        <div className="ar-mhand">{d.hand.map(id => { const o = g.get(id)!; const on = sel.includes(id); return <button key={id} type="button" className={'ar-ctile' + (on ? ' is-picked' : '')} onClick={() => toggle(id, d.n)} onContextMenu={e => { e.preventDefault(); zoom(zoomFaces(o)) }}><img src={img(faceSlug(g, o))} alt={g.def(o).name} />{on && <span>In fondo</span>}</button> })}</div>
        <div className="ar-modal-b"><button type="button" className="ar-btn is-hot" disabled={sel.length !== d.n} onClick={() => ctl.answer(sel)}>Conferma</button></div>
      </div>
    )
  }

  const end = ctl.done
  const won = g.winner === 0, draw = g.winner === 'draw'
  const log = g.log.slice(-120)
  const logEl = useRef<HTMLOListElement>(null)
  useEffect(() => { const el = logEl.current; if (el) el.scrollTop = el.scrollHeight }, [version, logOpen])
  const mustAct = !!d && d.kind !== 'mulligan' && d.kind !== 'bottom'

  return (
    <div className={'ar-game' + (logOpen ? ' has-log' : '') + (mustAct ? ' is-turn' : '')} ref={root} style={themeVars(setup.me)} onClick={() => menu && setMenu(null)}>
      <header className="ar-top">
        <button type="button" className="ar-btn ar-btn--ghost" onClick={onExit} aria-label="Esci dall'Arena">‹ Esci</button>
        <div className="ar-phase" aria-label={`Turno ${g.turnNo}, ${stepName(g.step)}`}>
          <span className={'ar-turn' + (g.active ? ' is-opp' : '')}><b>T{g.turnNo || 1}</b><span>{g.active === 0 ? 'Il tuo turno' : `Turno di ${oppDeck.hero}`}</span></span>
          <ol>{PHASES.map(ph => <li key={ph.k} className={ph.steps.includes(g.step) ? 'is-on' : ''}>{ph.label}</li>)}</ol>
        </div>
        <span className="ar-seed" title="Seme della partita">#{setup.seed}</span>
        <label className="ar-stop" title="Fermati a ogni passaggio di priorità">
          <input type="checkbox" checked={ctl.stopMode === 'all'} onChange={e => ctl.setStopMode(e.target.checked ? 'all' : 'smart')} /><span className="ar-stop-l">Fermati sempre</span><span className="ar-stop-s">Stop</span>
        </label>
        <button type="button" className={'ar-btn ar-btn--ghost' + (logOpen ? ' is-on' : '')} onClick={() => setLogOpen(v => !v)} aria-expanded={logOpen}>Registro</button>
      </header>

      <div className="ar-oppbar">{hud(1)}</div>

      <div className="ar-table">
        <div className="ar-plane">
          <div className="eg-felt ar-felt" aria-hidden="true" />
          {side(1)}
          <div className="ar-mid">{stackView}</div>
          {side(0)}
        </div>
      </div>

      <div className="ar-mebar">
        {hud(0)}
        <div className={'ar-prompt' + (mustAct ? ' is-on' : '')} aria-live="polite">
          <p>{prompt}</p>
          {chooser}
          <div className="ar-prompt-b">{buttons}</div>
        </div>
      </div>
      {fan}

      {logOpen && (
        <aside className="ar-log" aria-label="Registro della partita">
          <h3>Registro</h3>
          <ol ref={logEl}>{log.map((l, i) => <li key={i} className={l.startsWith('—') ? 'is-turn' : ''}>{mana(l)}</li>)}</ol>
        </aside>
      )}

      <svg className="ar-arrows" ref={arrows} aria-hidden="true" />
      <ArenaFX ref={fxRef} />
      <div className="ar-floats" aria-hidden="true">
        {floats.map(f => f.kind === 'ghost'
          ? <img key={f.id} className={'ar-ghost is-' + f.tone} src={img(f.slug!)} alt="" style={{ left: f.x, top: f.y, width: f.w, height: f.h }} />
          : <b key={f.id} className={'ar-float is-' + f.tone} style={{ left: f.x, top: f.y }}>{f.text}</b>)}
      </div>
      {banner && <div key={banner.k} className={'ar-banner' + (banner.opp ? ' is-opp' : '')} aria-hidden="true"><b>{banner.text}</b><small>{banner.sub}</small></div>}

      {menu && (
        <div className="ar-menu" style={{ left: menu.x, top: menu.y }} role="menu" onClick={e => e.stopPropagation()}>
          {menu.items.map((it, i) => <button key={i} type="button" role="menuitem" className="ar-menu-i" onClick={() => { setMenu(null); const o = g.get(menu.obj); if (it.zoom) { if (o) zoom(zoomFaces(o)) } else if (it.act) ctl.answer(it.act) }}>{mana(it.label)}</button>)}
        </div>
      )}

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
          <div className={'ar-modal ar-end' + (won ? ' is-win' : '')} role="dialog" aria-label="Fine partita">
            {ctl.error?.fatal ? <>
              <p className="ar-modal-k">Errore del motore · seme {ctl.error.seed}</p>
              <h2 className="ar-modal-t">La partita si è interrotta</h2>
              <pre className="ar-end-err">{ctl.error.msg}</pre>
            </> : <>
              <p className="ar-modal-k">Turno {g.turnNo} · {meDeck.name} contro {oppDeck.name}</p>
              <h2 className="ar-modal-t">{draw ? 'Pareggio' : won ? 'Hai vinto' : `Vince ${oppDeck.hero}`}</h2>
              <p className="ar-modal-s">Vita: tu {g.players[0].life}, {oppDeck.hero} {g.players[1].life}</p>
            </>}
            <div className="ar-modal-b">
              <button type="button" className="ar-btn is-hot" onClick={onRematch}>Rivincita</button>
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
function CardView({ g, o, cls, onClick, onZoom, badge }: { g: Game; o: Obj; cls: string; onClick: (o: Obj, e: { currentTarget: Element }) => void; onZoom: () => void; badge?: ReactNode }) {
  const press = useRef<{ t: number; fired: boolean }>({ t: 0, fired: false })
  const s = faceSlug(g, o)
  const [broken, setBroken] = useState(!hasArt(s))
  const bf = o.zone === 'battlefield'
  const crea = bf && g.isCreature(o)
  const def = g.def(o)
  let pt: ReactNode = null
  if (crea) {
    const [p, t] = g.pt(o), bp = def.power ?? 0, bt = def.toughness ?? 0
    const up = p > bp || t > bt, down = p < bp || t < bt
    pt = <b className={'ar-pt' + (up ? ' is-up' : down ? ' is-down' : '')}>{p}/{t}</b>
  }
  const counters = Object.entries(o.counters).filter(([, n]) => n > 0)
  const sick = crea && g.summoningSick(o) && o.controller === g.active
  return (
    <button
      type="button"
      className={'ar-card' + (o.tapped && bf ? ' is-tapped' : '') + (o.token ? ' is-token' : '') + (sick ? ' is-sick' : '') + (cls ? ' ' + cls : '')}
      data-k={'c' + o.cardId}
      data-obj={o.id}
      onClick={e => { e.stopPropagation(); if (press.current.fired) { press.current.fired = false; return } onClick(o, e) }}
      onContextMenu={e => { e.preventDefault(); onZoom() }}
      onPointerDown={e => { if (e.pointerType !== 'mouse') { press.current.fired = false; clearTimeout(press.current.t); press.current.t = window.setTimeout(() => { press.current.fired = true; onZoom() }, 480) } }}
      onPointerUp={() => clearTimeout(press.current.t)}
      onPointerLeave={() => clearTimeout(press.current.t)}
      aria-label={def.name + (o.tapped && bf ? ', tappata' : '')}
    >
      {broken
        ? <span className="ar-tok"><b>{def.name}</b><small>{def.types.join(' ')}{def.subtypes.length ? ' — ' + def.subtypes.join(' ') : ''}</small></span>
        : <img src={img(s)} alt="" draggable={false} decoding="async" onError={() => setBroken(true)} />}
      {pt}
      {crea && o.damage > 0 && <b className="ar-dmg">−{o.damage}</b>}
      {counters.length > 0 && <span className="ar-ctr">{counters.map(([k, n]) => <i key={k} className={k === '+1/+1' ? 'is-plus' : ''}>{k === '+1/+1' ? `+${n}` : `${counterLabel(k)} ${n}`}</i>)}</span>}
      {badge}
    </button>
  )
}

function StackCard({ g, it, top, onZoom }: { g: Game; it: StackItem; top: boolean; onZoom: (s: string[]) => void }) {
  const src = g.get(it.sourceId)
  const slugName = src ? faceSlug(g, src) : slug(it.sourceDef.name)
  const kind = it.kind === 'spell' ? (it.copy ? 'Copia' : 'Magia') : it.kind === 'trigger' ? 'Innesco' : 'Abilità'
  return (
    <button type="button" className={'ar-sitem' + (it.controller ? ' is-opp' : '') + (top ? ' is-top' : '') + (it.kind !== 'spell' ? ' is-ab' : '')} data-k={'s' + it.id} onClick={() => onZoom([slugName])} style={themeVars(g.players[it.controller].deckId, ['red', 'red2', 'gold', 'gold2', 'arc', 'arc2'])}>
      <img src={img(slugName)} alt="" draggable={false} />
      <span className="ar-sitem-l"><small>{kind}{it.x ? ` · X=${it.x}` : ''}</small>{it.kind === 'spell' ? it.sourceName : mana(it.label)}</span>
    </button>
  )
}
