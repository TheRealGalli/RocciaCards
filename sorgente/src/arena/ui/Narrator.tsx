/* Arena · nuvolette: raccontano cosa è successo (soprattutto le mosse dell'avversario), una alla volta.
   Si sfogliano con ‹ › come la demo del sito; se sei sull'ultima, segue la partita da sola. */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { mana } from '../../lib/mana'
import { img } from '../../data'
import type { Game } from '../engine/game'
import type { Obj } from '../engine/types'
import { faceSlug, themeVars } from './cards'
import DeckBackdrop from './DeckBackdrop'

type Beat = { i: number; text: string; turn: number; who: 0 | 1 | null; card?: Obj; hint?: string }

const ROLE_HINT: Record<string, string> = {
  removal: 'serve a eliminare una creatura', burn: 'infligge danni', draw: 'fa pescare carte', counter: 'neutralizza una magia',
  pump: 'rafforza una creatura', threat: 'una minaccia che attacca', ramp: 'dà più mana', protect: 'protegge le sue carte',
  engine: 'un motore che dà vantaggio ogni turno', finisher: 'una carta per chiudere la partita', utility: 'un effetto di supporto',
}
const VERB_HINT: [RegExp, string][] = [
  [/ gioca /, 'ha giocato una terra: avrà più mana'],
  [/ attacca con /, 'attacca: puoi bloccare con le tue creature'],
  [/ blocca: /, 'blocca i tuoi attaccanti'],
  [/ è neutralizzata/, 'la magia è stata annullata'],
  [/ non ha più bersagli validi/, 'la magia non fa nulla: il bersaglio non c\'è più'],
]

export default function Narrator({ g, version }: { g: Game; version: number }) {
  const meName = g.players[0].name, oppName = g.players[1].name
  // indice delle carte per nome (per la miniatura)
  const byName = useMemo(() => new Map<string, Obj>(), [])
  const beats = useMemo<Beat[]>(() => {
    for (const o of g.objs.values()) if (!byName.has(g.def(o).name)) byName.set(g.def(o).name, o)
    const names = [...byName.keys()].sort((a, b) => b.length - a.length)
    const out: Beat[] = []
    let turn = 0
    g.log.forEach((l, i) => {
      const t = l.match(/^— Turno (\d+)/); if (t) { turn = +t[1]; return }
      const who = l.startsWith(oppName + ' ') ? 1 : l.startsWith(meName + ' ') ? 0 : null
      const head = l.split(' → ')[0]
      const nm = names.find(n => head.includes(n))
      const card = nm ? byName.get(nm) : undefined
      let hint = VERB_HINT.find(([re]) => re.test(l))?.[1]
      if (!hint && card && / lancia /.test(l)) { const sc = g.script(card); const role = sc.spell?.ai?.role ?? sc.ai?.role; if (role) hint = ROLE_HINT[role] }
      if (!hint && / attiva /.test(l)) hint = 'ha usato un\'abilità di una sua carta'
      const text = l.replace(new RegExp('^' + meName + ' '), 'Hai ').replace(/^Hai gioca /, 'Hai giocato ').replace(/^Hai lancia /, 'Hai lanciato ').replace(/^Hai attiva /, 'Hai attivato ').replace(/^Hai attacca con /, 'Hai attaccato con ').replace(/^Hai blocca/, 'Hai bloccato')
        .replace(new RegExp('su ' + meName + '\\b', 'g'), 'su di te')
      out.push({ i, text, turn, who: who as 0 | 1 | null, card, hint: who === 0 ? undefined : hint })
    })
    return out
  }, [version, g, byName, meName, oppName])   // eslint-disable-line react-hooks/exhaustive-deps

  const [pos, setPos] = useState<number | null>(null)   // null = segue l'ultima
  const [hidden, setHidden] = useState(false)
  const lastOpp = useRef(-1)
  // quando l'avversario fa qualcosa, la nuvoletta ricompare
  useEffect(() => {
    const k = beats.findLastIndex(b => b.who === 1)
    if (k > lastOpp.current) { lastOpp.current = k; setHidden(false); setPos(null) }
  }, [beats])
  if (!beats.length || hidden) return hidden && beats.length ? <button type="button" className="ar-narr-open" onClick={() => setHidden(false)} aria-label="Mostra il racconto della partita">💬</button> : null
  const idx = pos === null ? beats.length - 1 : Math.min(pos, beats.length - 1)
  const b = beats[idx]
  const deckId = b.who === null ? g.players[1].deckId : g.players[b.who].deckId
  return (
    <div className={'ar-narr' + (b.who === 0 ? ' is-me' : ' is-opp')} style={themeVars(deckId) as CSSProperties} aria-live="polite">
      <div key={b.i} className="ar-narr-b has-bd">
        <DeckBackdrop deck={deckId} focus="right" scale={0.5} boost={3} />
        {b.card && <img className="ar-narr-img" src={img(faceSlug(g, b.card))} alt="" />}
        <div className="ar-narr-t">
          <small>Turno {b.turn} · {b.who === 1 ? oppName : b.who === 0 ? 'Tu' : 'Partita'}</small>
          <p>{mana(b.text)}</p>
          {b.hint && <em>{b.hint}</em>}
        </div>
      </div>
      <div className="ar-narr-nav">
        <button type="button" onClick={() => setPos(Math.max(0, idx - 1))} disabled={idx === 0} aria-label="Mossa precedente">‹</button>
        <span>{idx + 1}/{beats.length}</span>
        <button type="button" onClick={() => setPos(idx + 1 >= beats.length - 1 ? null : idx + 1)} disabled={idx >= beats.length - 1} aria-label="Mossa successiva">›</button>
        {pos !== null && <button type="button" className="is-live" onClick={() => setPos(null)}>Ultima</button>}
        <button type="button" className="is-x" onClick={() => setHidden(true)} aria-label="Nascondi">×</button>
      </div>
    </div>
  )
}
