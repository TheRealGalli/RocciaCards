/* Arena di RocciaCards: si sceglie il mazzo, si gioca contro il bot. Caricata a parte (?arena), schermo intero. */
import { useEffect, useState } from 'react'
import { ARENA_DECKS } from '../data/decks'
import DeckSelect, { type Pick } from './DeckSelect'
import GameScreen from './GameScreen'
import type { Setup } from './useArenaGame'
import './Arena.css'

const KEY = 'rc-arena-pick'
const load = (): Pick => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? ''); if (v && typeof v.me === 'string' && typeof v.opp === 'string') return v } catch { /* niente */ }
  return { me: ARENA_DECKS[0].id, opp: 'random' }
}
const newSeed = () => Math.floor(Math.random() * 2 ** 31)
const resolve = (p: Pick): { me: string; opp: string } => {
  const ids = ARENA_DECKS.map(d => d.id)
  const any = (not?: string) => { const l = ids.filter(x => x !== not); return l[Math.floor(Math.random() * l.length)] }
  const me = p.me === 'random' || !ids.includes(p.me) ? any() : p.me
  const opp = p.opp === 'random' || !ids.includes(p.opp) ? any(me) : p.opp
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
        ? <GameScreen key={setup.seed} setup={setup} onRematch={() => setSetup({ ...setup, seed: newSeed() })} onChange={() => setSetup(null)} onExit={exit} />
        : <DeckSelect pick={pick} onPick={setPick} onStart={start} onExit={exit} />}
    </div>
  )
}
