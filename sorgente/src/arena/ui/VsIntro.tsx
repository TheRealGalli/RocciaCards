/* Arena · l'intro «VS» fra la scelta dei mazzi e la partita.
   Le due metà dello schermo si chiudono in diagonale (il mio mazzo da sinistra, l'avversario da destra), il VS sbatte al centro
   con il suono e il drop della colonna, poi le metà si riaprono sulla partita, che intanto si è montata dietro.
   Con «Casuale» il lato dell'avversario fa girare i mazzi come una roulette e si ferma su quello estratto. */
import { useEffect, useState, type CSSProperties } from 'react'
import { ARENA_DECKS, deckById } from '../data/decks'
import { themeVars } from './cards'
import { MiniBox } from './DeckSelect'
import DeckBackdrop from './DeckBackdrop'
import { arenaAudio } from '../audio/engine'
import { styleOf } from '../audio/useArenaAudio'

const reduce = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
/* tempi (ms): chiusura, roulette, tenuta, apertura */
export const VS_CLOSE = 480
const SPIN = 900, HOLD = 1500, OPEN = 560

type Props = { me: string; opp: string; spin: boolean; onClosed: () => void; onDone: () => void }

export default function VsIntro({ me, opp, spin, onClosed, onDone }: Props) {
  const fast = reduce()
  const [phase, setPhase] = useState<'in' | 'hold' | 'out'>('in')
  const [shown, setShown] = useState(spin && !fast ? ARENA_DECKS[0].id : opp)
  const [slam, setSlam] = useState(false)

  useEffect(() => {
    const T: number[] = []
    const at = (ms: number, f: () => void) => T.push(window.setTimeout(f, fast ? Math.min(ms, 200) : ms))
    arenaAudio.ui('flight', styleOf(me))
    at(VS_CLOSE, () => { setPhase('hold'); onClosed() })
    // roulette: rallenta e si ferma sul mazzo vero
    let t = VS_CLOSE
    if (spin && !fast) {
      const pool = ARENA_DECKS.map(d => d.id).filter(id => id !== me && id !== opp)
      for (let i = 0, step = 55; t < VS_CLOSE + SPIN; i++, step *= 1.16) {
        t += step
        const id = pool[(i * 5 + 3) % pool.length]
        at(t, () => { setShown(id); arenaAudio.ui('select', styleOf(id)) })
      }
      t += 120
      at(t, () => setShown(opp))
    }
    const slamAt = t + 60
    at(slamAt, () => { setSlam(true); arenaAudio.sfx('damage', styleOf(opp), 1.1); arenaAudio.drop('drop_grande') || arenaAudio.drop() })
    at(slamAt + HOLD, () => { setPhase('out'); arenaAudio.ui('flight', styleOf(opp)) })
    at(slamAt + HOLD + OPEN, onDone)
    return () => T.forEach(clearTimeout)
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps

  const side = (id: string, who: 'me' | 'opp') => {
    const d = deckById(id)
    return (
      <div className={`ar-vs-half ar-vs-half--${who} has-bd`} style={d ? themeVars(d.id) as CSSProperties : undefined}>
        {d && <DeckBackdrop key={"bd-" + d.id} deck={d.id} focus={who === 'me' ? 'left' : 'right'} scale={0.7} boost={3} />}
        <div className="ar-vs-deck" key={who === 'opp' ? 'deck-' + id : undefined}>
          <MiniBox d={d} />
          <b>{d?.name ?? 'Casuale'}</b>
          <i>{who === 'me' ? 'Tu' : 'Bot'}{d ? ` · ${d.hero}` : ''}</i>
        </div>
      </div>
    )
  }
  return (
    <div className={`ar-vs-intro is-${phase}` + (slam ? ' is-slam' : '')} aria-live="polite" aria-label={`${deckById(me)?.name ?? ''} contro ${deckById(opp)?.name ?? ''}`}>
      {side(me, 'me')}
      {side(shown, 'opp')}
      <div className="ar-vs-mid" aria-hidden="true"><span>VS</span></div>
    </div>
  )
}
