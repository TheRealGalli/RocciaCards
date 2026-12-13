/* Arena di RocciaCards: si sceglie il mazzo, si gioca contro il bot. Caricata a parte (?arena), schermo intero. */
import { useEffect, useState } from 'react'
import { ARENA_DECKS } from '../data/decks'
import DeckSelect, { type Pick } from './DeckSelect'
import GameScreen from './GameScreen'
import type { Setup } from './useArenaGame'
import { loadLastRandom, newSeed, pickRandomDeck, saveLastRandom } from './deckRandom'
import './Arena.css'

const KEY = 'rc-arena-pick'
const load = (): Pick => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? ''); if (v && typeof v.me === 'string' && typeof v.opp === 'string') return v } catch { /* niente */ }
  return { me: ARENA_DECKS[0].id, opp: 'random' }
}
/* "Casuale": un mazzo uniforme tra quelli possibili, mai lo stesso dell'altro posto né quello uscito a caso la volta prima */
const resolve = (p: Pick): { me: string; opp: string } => {
  const ids = ARENA_DECKS.map(d => d.id)
  const last = loadLastRandom()
  const rMe = p.me === 'random' || !ids.includes(p.me), rOpp = p.opp === 'random' || !ids.includes(p.opp)
  const me = rMe ? pickRandomDeck(ids, rOpp ? [] : [p.opp], last.me) : p.me
  const opp = rOpp ? pickRandomDeck(ids, [me], last.opp) : p.opp
  if (rMe || rOpp) saveLastRandom({ me: rMe ? me : last.me, opp: rOpp ? opp : last.opp })
  return { me, opp }
}

export default function Arena({ onExit }: { onExit: (deckId?: string) => void }) {
  const [pick, setPick] = useState<Pick>(load)
  const [setup, setSetup] = useState<Setup | null>(null)

  useEffect(() => {
    const prev = document.title
    document.title = 'Arena · RocciaCards.com'
    document.documentElement.classList.add('ar-on')
    return () => { document.title = prev; document.documentElement.classList.remove('ar-on') }
  }, [])
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(pick)) } catch { /* niente */ } }, [pick])

  const start = () => setSetup({ ...resolve(pick), seed: newSeed() })
  const exit = () => onExit(setup?.me ?? (pick.me !== 'random' ? pick.me : undefined))

  return (
    <div className="ar">
      {setup
        ? <GameScreen key={setup.seed} setup={setup} onRematch={() => setSetup({ ...setup, seed: newSeed() })} onNewOpp={pick.opp === 'random' ? () => setSetup({ ...resolve({ me: setup.me, opp: 'random' }), seed: newSeed() }) : undefined} onChange={() => setSetup(null)} onExit={exit} />
        : <DeckSelect pick={pick} onPick={setPick} onStart={start} onExit={exit} />}
    </div>
  )
}
