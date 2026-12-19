/* Arena · giocate grosse: l'animazione in grande quando una magia o un'abilità cambia davvero la partita
   (regole in ./bigrules.ts: creatura messa in campo da un effetto, campo spazzato, esercito di pedine, potenziamento enorme, vita che crolla).
   Tre tempi: 1) la carta che si risolve in grande, sullo sfondo del suo mazzo; 2) l'esito: la creatura arriva in grande,
   i segnalini +1/+1 schizzano, forza/costituzione contano fino al valore vero, l'etichetta «Rapidità · attacca subito»;
   3) la carta si assesta al suo posto sul campo. Circa 2,2 s (× velocità della partita), si salta con un tocco o Esc.
   Se il mazzo ha appena mostrato la magia col suo momento firmato (DeckMoments), si parte direttamente dall'esito.
   Le immagini partono già decodificate (preload/whenReady). Con prefers-reduced-motion: solo l'esito, fermo, 1,2 s. */
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { spellKind } from './spellKind'
import { img, slug } from '../../data'
import type { Game } from '../engine/game'
import type { Obj, PlayerId } from '../engine/types'
import { arenaAudio } from '../audio/engine'
import { styleOf as audioStyle } from '../audio/useArenaAudio'
import DeckBackdrop from './DeckBackdrop'
import type { FXApi } from './ArenaFX'
import { faceSlug, themeVars } from './cards'
import { BIG_MS_REDUCED, BIG_T, bigPlay, type Big } from './bigrules'
import { ON_RESOLVE, keyFor } from './moments/data'
import { whenReady } from './preload'

type Phase = 'cast' | 'result' | 'settle'
type Play = { id: number; big: Big; deck: string; src: string; skipCast: boolean; star?: string; sub?: string; cards: string[] }
type Props = { g: Game; version: number; root: RefObject<HTMLDivElement | null>; fx: RefObject<FXApi | null>; speed: number; onDone: () => void }

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
let nextId = 1
const sign = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n)

export default function BigPlay({ g, version, root, fx, speed, onDone }: Props) {
  const seen = useRef(g.fx.length ? g.fx[g.fx.length - 1].seq : 0)
  const queue = useRef<Play[]>([])
  const [cur, setCur] = useState<Play | null>(null)
  const [phase, setPhase] = useState<Phase>('cast')
  const curRef = useRef<Play | null>(null)
  curRef.current = cur
  const waiting = useRef(false)
  const [still] = useState(reduced)
  const k = Math.max(0.3, Math.min(3, speed || 1))

  const objOf = (cid: number): Obj | undefined => { let best: Obj | undefined; for (const o of g.objs.values()) if (o.cardId === cid && (!best || o.id > best.id)) best = o; return best }
  const slugOf = (cid: number, name: string) => { const o = objOf(cid); return o ? faceSlug(g, o) : slug(name) }

  const next = () => {
    const p = queue.current.shift()
    if (!p) { setCur(null); return }
    waiting.current = true
    const urls = [img(p.src), ...(p.star ? [img(p.star)] : []), ...p.cards.slice(0, 3).map(img)]
    void Promise.all(urls.map(u => whenReady(u, 450))).then(() => {
      waiting.current = false
      setPhase(p.skipCast || still ? 'result' : 'cast')
      setCur(p)
    })
  }

  /* eventi nuovi → giocate grosse in coda */
  useEffect(() => {
    const fresh = g.fx.filter(f => f.seq > seen.current)
    if (!fresh.length) return
    seen.current = fresh[fresh.length - 1].seq
    for (const f of fresh) {
      const big = bigPlay(f)
      if (!big) continue
      const o = big.f, deck = g.players[o.player].deckId
      const cards = big.kind === 'army' ? big.tokens!.slice(0, 5).map(t => slugOf(t.card, t.name))
        : big.kind === 'wipe' ? o.removed.filter(r => r.creature).slice(0, 6).map(r => slugOf(r.card, r.name)) : []
      const starO = big.star ? g.get(big.star.obj) : big.pump ? g.get(big.pump.obj) : undefined
      const sk = big.star ? keyFor(deck, big.star.name) : undefined
      queue.current.push({
        id: nextId++, big, deck, cards,
        src: slugOf(o.card, o.name),
        // la magia l'ha appena mostrata il momento firmato del mazzo
        skipCast: o.kind === 'spell' && ON_RESOLVE.has(o.name) && !!keyFor(deck, o.name),
        star: starO ? faceSlug(g, starO) : big.star ? slug(big.star.name) : big.pump ? slug(big.pump.name) : undefined,
        sub: sk?.sub,
      })
    }
    if (queue.current.length > 2) queue.current = queue.current.slice(-2)
    if (!curRef.current && !waiting.current) next()
  }, [g, version])   // eslint-disable-line react-hooks/exhaustive-deps

  /* fasi e suoni */
  const card = useRef<HTMLDivElement>(null)
  const ptEl = useRef<HTMLElement>(null)
  const lifeEl = useRef<HTMLElement>(null)
  const finish = useRef<() => void>(() => {})
  useEffect(() => {
    if (!cur) return
    const T: number[] = []
    let raf = 0
    const at = (ms: number, f: () => void) => T.push(window.setTimeout(f, Math.round(ms * k)))
    const st = audioStyle(cur.deck), b = cur.big
    const snd = (f: () => void) => { try { f() } catch { /* un suono rotto non ferma niente */ } }
    let over = false
    const end = () => {
      if (over) return
      over = true
      // la carta vera fa il suo piccolo «eccomi» quando l'overlay se ne va
      const obj = b.star?.obj ?? b.pump?.obj
      const o = obj !== undefined ? g.get(obj) : undefined
      if (o) fx.current?.poke(root.current?.querySelector(`[data-k="c${o.cardId}"]`), 'enter', cur.deck)
      setCur(null)
      if (queue.current.length) next(); else onDone()
    }
    finish.current = end
    const cast = cur.skipCast || still ? 0 : BIG_T.cast
    if (cast) snd(() => arenaAudio.sfx('cast', st, 1.3, { opp: b.f.player !== 0 }))
    // esito
    at(cast, () => {
      setPhase('result')
      snd(() => {
        if (b.kind === 'summon') { arenaAudio.sfx('etb', st, 1.7); arenaAudio.drop('drop_grande') || arenaAudio.drop() }
        else if (b.kind === 'wipe') { arenaAudio.sfx('die', st, 1.8); arenaAudio.drop('drop_grande') || arenaAudio.drop() }
        else if (b.kind === 'army') arenaAudio.sfx('token', st, 1.5)
        else if (b.kind === 'pump') arenaAudio.sfx('counter', st, 1.6)
        else arenaAudio.sfx((b.dl ?? 0) > 0 ? 'lifegain' : 'lifeloss', st, 1.6)
      })
      // forza/costituzione (o vita) che contano fino al valore vero
      const from = b.star ? [b.star.p - b.star.plus, b.star.t - b.star.plus] : b.pump ? [b.pump.p0, b.pump.t0] : null
      const to = b.star ? [b.star.p, b.star.t] : b.pump ? [b.pump.p, b.pump.t] : null
      const life = b.kind === 'life' ? b.dl! : 0
      if (still) return
      const t0 = performance.now() + 260 * k, dur = 720 * k
      const tick = (now: number) => {
        const a = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - a, 3)
        if (from && to && ptEl.current) ptEl.current.textContent = `${Math.round(from[0] + (to[0] - from[0]) * e)}/${Math.round(from[1] + (to[1] - from[1]) * e)}`
        if (life && lifeEl.current) lifeEl.current.textContent = sign(Math.round(life * e))
        if (a < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    })
    if (still) { at(BIG_MS_REDUCED, end); return () => { T.forEach(clearTimeout); cancelAnimationFrame(raf) } }
    // assestamento: la carta grande vola al suo posto sul campo (se c'è un posto)
    const settleAt = cast + BIG_T.result
    at(settleAt, () => {
      setPhase('settle')
      // valori veri comunque (se il conteggio con rAF è stato frenato, es. scheda in secondo piano)
      if (ptEl.current && (b.star || b.pump)) ptEl.current.textContent = b.star ? `${b.star.p}/${b.star.t}` : `${b.pump!.p}/${b.pump!.t}`
      if (lifeEl.current && b.kind === 'life') lifeEl.current.textContent = sign(b.dl!)
      const obj = b.star?.obj ?? b.pump?.obj
      const o = obj !== undefined ? g.get(obj) : undefined
      const el = card.current, dst = o && root.current?.querySelector(`[data-k="c${o.cardId}"]`)
      if (el && dst) {
        const a = el.getBoundingClientRect(), r = dst.getBoundingClientRect()
        if (a.width && r.width) {
          el.style.translate = `${Math.round(r.left + r.width / 2 - (a.left + a.width / 2))}px ${Math.round(r.top + r.height / 2 - (a.top + a.height / 2))}px`
          el.style.scale = String(Math.max(0.2, r.width / a.width))
        }
      }
    })
    at(settleAt + BIG_T.settle, end)
    return () => { T.forEach(clearTimeout); cancelAnimationFrame(raf) }
  }, [cur])   // eslint-disable-line react-hooks/exhaustive-deps

  /* Esc salta */
  useEffect(() => {
    if (!cur) return
    const kd = (e: KeyboardEvent) => { if (e.key === 'Escape') finish.current() }
    window.addEventListener('keydown', kd)
    return () => window.removeEventListener('keydown', kd)
  }, [cur])

  /* collaudo (solo sviluppo): window.__bigPlay = ultima giocata mostrata */
  useEffect(() => {
    if (!import.meta.env.DEV || !cur) return
    ;(window as unknown as { __bigPlay?: unknown }).__bigPlay = { kind: cur.big.kind, name: cur.big.f.name, star: cur.big.star?.name, at: Date.now() }
  }, [cur])

  if (!cur) return null
  const b = cur.big, f = b.f
  const who = f.player === 0 ? 'Tu' : g.players[f.player].name
  const kick = `${who} · ${f.kind === 'spell' ? spellKind(f.types).toLowerCase() : 'abilità'}${f.x > 0 ? ` · X = ${f.x}` : ''}`
  const plus = b.star?.plus ?? b.pump?.plus ?? 0
  const chips = Math.min(12, plus)
  const vars = { ...themeVars(cur.deck), '--bp-k': String(k) } as CSSProperties
  let title = '', line = '', tag = ''
  if (b.kind === 'summon') { title = b.star!.name; line = cur.sub ?? 'entra in campo'; if (b.star!.haste) tag = 'Rapidità · attacca subito' }
  else if (b.kind === 'pump') { title = b.pump!.name; line = b.team! > 1 ? `e altre ${b.team! - 1} creature crescono` : 'cresce'; tag = plus ? '' : `${sign(b.pump!.p - b.pump!.p0)}/${sign(b.pump!.t - b.pump!.t0)} fino a fine turno` }
  else if (b.kind === 'army') { title = `${b.tokens!.length}× ${b.tokens![0].name}`; line = 'pedine in campo' }
  else if (b.kind === 'wipe') { title = 'Campo spazzato'; line = `${b.dead} creature lasciano il campo` }
  else { const p = g.players[b.who!]; title = `${p.name} ${b.dl! > 0 ? 'guadagna' : 'perde'} ${Math.abs(b.dl!)} vita`; line = `ora a ${p.life}` }
  const ptFinal = b.star ? `${b.star.p}/${b.star.t}` : b.pump ? `${b.pump.p}/${b.pump.t}` : ''
  const ptStart = still ? ptFinal : b.star ? `${b.star.p - b.star.plus}/${b.star.t - b.star.plus}` : b.pump ? `${b.pump.p0}/${b.pump.t0}` : ''

  return (
    <div key={cur.id} className={`ar-big ar-big--${b.kind} is-${phase}${f.player ? ' is-opp' : ''}${still ? ' is-still' : ''}`} style={vars}
      role="status" aria-live="polite" aria-label={`${f.name}: ${title}${ptFinal ? ' ' + ptFinal : ''}${tag ? ', ' + tag : ''}. Tocca per continuare`}
      onClick={e => { e.stopPropagation(); finish.current() }}>
      <div className="ar-big-dim" aria-hidden="true" />
      {phase === 'cast' && (
        <div className="ar-big-src has-bd" aria-hidden="true">
          <DeckBackdrop deck={cur.deck} scale={0.6} speed={1.6} boost={3} />
          <img src={img(cur.src)} alt="" />
          <p className="ar-big-kick">{kick}</p>
          <b className="ar-big-name">{f.name}</b>
        </div>
      )}
      {phase !== 'cast' && (
        <div className="ar-big-res" aria-hidden="true">
          <p className="ar-big-kick">{f.name}{cur.skipCast ? '' : ` · ${kick}`}</p>
          {(b.kind === 'summon' || b.kind === 'pump') && (
            <div className="ar-big-card" ref={card}>
              <img src={img(cur.star!)} alt="" />
              {Array.from({ length: chips }, (_, i) => <i key={i} className="ar-big-chip" style={{ '--i': i, '--n': chips } as CSSProperties}>+1</i>)}
              {plus > 0 && <em className="ar-big-plus">+{plus}</em>}
              <b className="ar-big-pt" ref={ptEl}>{ptStart}</b>
            </div>
          )}
          {(b.kind === 'army' || b.kind === 'wipe') && (
            <div className="ar-big-fan" style={{ '--n': cur.cards.length } as CSSProperties}>
              {cur.cards.map((s, i) => <img key={i} src={img(s)} alt="" style={{ '--i': i } as CSSProperties} />)}
            </div>
          )}
          {b.kind === 'life' && <b className={'ar-big-life' + (b.dl! > 0 ? ' is-gain' : ' is-loss')} ref={lifeEl}>{still ? sign(b.dl!) : '0'}</b>}
          <h3 className="ar-big-title">{title}</h3>
          <p className="ar-big-line">{line}</p>
          {tag && <p className="ar-big-tag">{tag}</p>}
        </div>
      )}
      <small className="ar-big-skip" aria-hidden="true">tocca per continuare</small>
    </div>
  )
}
