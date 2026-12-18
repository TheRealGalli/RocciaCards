/* Arena · nuvolette: raccontano cosa è successo (soprattutto le mosse dell'avversario), una alla volta.
   Si sfogliano con ‹ › come la demo del sito; se sei sull'ultima, segue la partita da sola. */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { mana } from '../../lib/mana'
import { img } from '../../data'
import type { Game } from '../engine/game'
import type { Obj } from '../engine/types'
import { faceSlug, themeVars, round } from './cards'
import DeckBackdrop from './DeckBackdrop'

type Beat = { i: number; text: string; turn: number; who: 0 | 1 | null; card?: Obj; hint?: string; src?: string; res?: string; rel?: Obj }

const ROLE_HINT: Record<string, string> = {
  removal: 'serve a eliminare una creatura', burn: 'infligge danni', draw: 'fa pescare carte', counter: 'neutralizza una magia',
  pump: 'rafforza una creatura', threat: 'una minaccia che attacca', ramp: 'dà più mana', protect: 'protegge le sue carte',
  engine: 'un motore che dà vantaggio ogni turno', finisher: 'una carta per chiudere la partita', utility: 'un effetto di supporto',
}
const VERB_HINT: [RegExp, string][] = [
  [/ gioca /, 'ha giocato una terra: avrà più mana'],
  [/ attacca con /, 'attacca: puoi bloccare con le tue creature'],
  [/ blocca: /, 'blocca i tuoi attaccanti'],
  [/ fa mulligan/, 'la prima mano non gli piaceva: ha rimescolato e ne ha presa un\'altra, con una carta in meno'],
  [/ è neutralizzata/, 'la magia è stata annullata'],
  [/ non ha più bersagli validi/, 'la magia non fa nulla: il bersaglio non c\'è più'],
]

const READ_MS = 2400   // tempo per leggere una mossa (+50%: prima era troppo svelto)
const SMALL = '(max-width: 700px), (max-height: 500px) and (max-width: 960px)'

export default function Narrator({ g, version }: { g: Game; version: number }) {
  const meName = g.players[0].name, oppName = g.players[1].name
  // indice delle carte per nome (per la miniatura)
  const byName = useMemo(() => new Map<string, Obj>(), [])
  const beats = useMemo<Beat[]>(() => {
    for (const o of g.objs.values()) if (!byName.has(g.def(o).name)) byName.set(g.def(o).name, o)
    const names = [...byName.keys()].sort((a, b) => b.length - a.length)
    const out: Beat[] = []
    let turn = 0
    const you = (x: string) => x.replace(new RegExp('\\b' + meName + ' (guadagna|perde)', 'g'), (_m, v) => v === 'perde' ? 'tu perdi' : 'tu guadagni')
    g.log.forEach((l, i) => {
      const t = l.match(/^— Turno (\d+)/); if (t) { turn = +t[1]; return }
      // esito di una magia o abilità ("Vision Quest → entra in campo Iron Man…"): si lega alla mossa che l'ha lanciata
      const r = l.match(/^(.+?) → (.+)$/)
      if (r && !/ (lancia|attiva) /.test(r[1])) {
        const host = out.findLast((x, k) => k >= out.length - 6 && x.src === r[1] && !x.res)
        const relName = names.find(n => r[2].includes(n) && n !== r[1])
        const rel = relName ? byName.get(relName) : undefined
        if (host) { host.res = you(r[2]); host.rel = rel; host.i = i; return }
        const card = byName.get(r[1])
        out.push({ i, text: r[1], res: you(r[2]), rel, turn, who: card ? card.controller as 0 | 1 : null, card })
        return
      }
      const who = l.startsWith(oppName + ' ') ? 1 : l.startsWith(meName + ' ') ? 0 : null
      const head = l.split(' → ')[0]
      const nm = names.find(n => head.includes(n))
      const card = nm ? byName.get(nm) : undefined
      let hint = VERB_HINT.find(([re]) => re.test(l))?.[1]
      if (!hint && card && / lancia /.test(l)) { const sc = g.script(card); const role = sc.spell?.ai?.role ?? sc.ai?.role; if (role) hint = ROLE_HINT[role] }
      if (!hint && / attiva /.test(l)) hint = 'ha usato un\'abilità di una sua carta'
      const text = l.replace(new RegExp('^' + meName + ' '), 'Hai ').replace(/^Hai gioca /, 'Hai giocato ').replace(/^Hai lancia /, 'Hai lanciato ').replace(/^Hai attiva /, 'Hai attivato ').replace(/^Hai attacca con /, 'Hai attaccato con ').replace(/^Hai blocca/, 'Hai bloccato').replace(/^Hai fa mulligan(.*): tiene /, 'Hai fatto mulligan$1: tieni ')
        .replace(new RegExp('su ' + meName + '\\b', 'g'), 'su di te')
      const src = l.match(/ (?:lancia|attiva) (.+?)(?: con X=\d+)?(?:[:(→]| su |$)/)?.[1]?.trim()
      out.push({ i, text, turn, who: who as 0 | 1 | null, card, hint: who === 0 ? undefined : hint, src: src && byName.has(src) ? src : nm })
    })
    return out
  }, [version, g, byName, meName, oppName])   // eslint-disable-line react-hooks/exhaustive-deps

  const [pos, setPos] = useState<number | null>(null)   // null = segue l'ultima
  const [hidden, setHidden] = useState(false)
  const lastOpp = useRef(-1)
  // le mosse si leggono una alla volta: se ne arrivano tante insieme, la nuvoletta le scorre con calma
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (shown >= beats.length - 1) return
    const t = window.setTimeout(() => setShown(v => Math.min(beats.length - 1, v + 1)), shown < beats.length - 6 ? 375 : READ_MS)
    return () => clearTimeout(t)
  }, [shown, beats.length])
  // quando l'avversario fa qualcosa, la nuvoletta ricompare
  useEffect(() => {
    const k = beats.findLastIndex(b => b.who === 1)
    if (k > lastOpp.current) { lastOpp.current = k; setHidden(false); setPos(null) }
  }, [beats])
  // telefono: lo spazio è poco, la nuvoletta resta il tempo di leggerla e poi si ritira (si riapre col 💬)
  const atLive = pos === null && shown >= beats.length - 1
  useEffect(() => {
    if (hidden || !atLive || !beats.length || !window.matchMedia(SMALL).matches) return
    const t = window.setTimeout(() => setHidden(true), 4200)
    return () => clearTimeout(t)
  }, [hidden, atLive, beats.length, shown])
  if (!beats.length || hidden) return hidden && beats.length ? <button type="button" className="ar-narr-open" onClick={() => setHidden(false)} aria-label="Mostra il racconto della partita">💬</button> : null
  const idx = pos === null ? Math.min(shown, beats.length - 1) : Math.min(pos, beats.length - 1)
  const b = beats[idx]
  const deckId = b.who === null ? g.players[1].deckId : g.players[b.who].deckId
  return (
    <div className={'ar-narr' + (b.who === 0 ? ' is-me' : ' is-opp')} style={themeVars(deckId) as CSSProperties} aria-live="polite">
      <div key={b.i} className="ar-narr-b has-bd" onClick={() => { if (window.matchMedia(SMALL).matches) setHidden(true) }}>
        <DeckBackdrop deck={deckId} focus="right" scale={0.5} boost={3} />
        <div className={'ar-narr-cards' + (b.rel ? ' has-rel' : '')}>
          {b.card ? <img className="ar-narr-img" src={img(faceSlug(g, b.card))} alt="" /> : <span className="ar-narr-img is-empty" aria-hidden="true">T{round(b.turn)}</span>}
          {b.rel && <img className="ar-narr-img is-rel" src={img(faceSlug(g, b.rel))} alt="" />}
        </div>
        <div className="ar-narr-t">
          <small>Turno {round(b.turn)} · {b.who === 1 ? oppName : b.who === 0 ? 'Tu' : 'Partita'}</small>
          <p>{mana(b.text)}</p>
          {b.res ? <em className="is-res"><b aria-hidden="true">→</b> {mana(b.res)}</em> : b.hint && <em>{b.hint}</em>}
        </div>
      </div>
      <div className="ar-narr-nav">
        <button type="button" onClick={() => setPos(Math.max(0, idx - 1))} disabled={idx === 0} aria-label="Mossa precedente">‹</button>
        <span>{idx + 1}/{beats.length}</span>
        <button type="button" onClick={() => setPos(idx + 1 >= beats.length - 1 ? null : idx + 1)} disabled={idx >= beats.length - 1} aria-label="Mossa successiva">›</button>
        {idx < beats.length - 1 && <button type="button" className="is-live" onClick={() => { setPos(null); setShown(beats.length - 1) }} aria-label="Vai all'ultima mossa">Vai all'ultima</button>}
        <button type="button" className="is-x" onClick={() => setHidden(true)} aria-label="Nascondi">×</button>
      </div>
    </div>
  )
}
