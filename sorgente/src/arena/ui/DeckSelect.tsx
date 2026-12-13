/* Arena · scelta dei mazzi: il tuo e quello del bot (o a caso). Il mazzo in primo piano si vede nella sua confezione 3D
   (la stessa scatola della sezione "La confezione"), gli altri come scatole piccole in CSS. */
import { Suspense, lazy, useEffect, useState, type CSSProperties } from 'react'
import { art, setDeck, LOGO } from '../../data'
import type { Deck } from '../../decks/types'
import { ARENA_DECKS, deckById } from '../data/decks'
import { ArenaMark } from '../../sections/Nav'
import { themeVars } from './cards'
import ArenaBackdrop from './bg/ArenaBackdrop'
import DeckBackdrop from './DeckBackdrop'
import ArenaAudioButton from '../audio/AudioButton'

const ProductBox = lazy(() => import('../../sections/ProductBox'))
export type Pick = { me: string; opp: string }     // id del mazzo oppure 'random'
type Slot = 'me' | 'opp'

function useWide() {
  const [w, setW] = useState(() => window.matchMedia('(min-width: 900px)').matches)
  useEffect(() => { const m = window.matchMedia('(min-width: 900px)'); const f = () => setW(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return w
}

export function MiniBox({ d, small }: { d?: Deck; small?: boolean }) {
  if (!d) return (
    <span className={'ar-box is-rand' + (small ? ' is-s' : '')} aria-hidden="true">
      <span className="ar-box-f"><b>?</b><em>Casuale</em></span><span className="ar-box-s" />
    </span>
  )
  return (
    <span className={'ar-box' + (small ? ' is-s' : '')} style={themeVars(d.id)} aria-hidden="true">
      <span className="ar-box-f" style={{ backgroundImage: `url(${art(d.fan[2])})` }}>
        <img className="ar-box-logo" src={LOGO} alt="" />
        <span className="ar-box-t">{d.title[0]}<em>{d.title[1]}</em></span>
      </span>
      <span className="ar-box-s" />
    </span>
  )
}

export default function DeckSelect({ pick, onPick, onStart, onExit }: { pick: Pick; onPick: (p: Pick) => void; onStart: () => void; onExit: () => void }) {
  const [slot, setSlot] = useState<Slot>('me')
  const wide = useWide()
  const cur = pick[slot]
  const focus = deckById(cur)
  if (focus) setDeck(focus.id)     // la scatola 3D legge il mazzo attivo (la pagina principale non è montata)
  const choose = (id: string) => {
    const next = { ...pick, [slot]: id }
    onPick(next)
    if (slot === 'me' && pick.opp === 'random' && id !== 'random') setSlot('opp')
  }
  const slotBtn = (s: Slot) => {
    const d = deckById(pick[s])
    return (
      <button type="button" className={'ar-slotpick has-bd' + (slot === s ? ' is-on' : '')} onClick={() => setSlot(s)} aria-pressed={slot === s} aria-label={s === 'me' ? 'Il tuo mazzo' : 'Avversario (bot)'} style={d ? themeVars(d.id) : undefined}>
        {d && <DeckBackdrop deck={d.id} focus="right" scale={0.5} boost={3} />}
        {s === 'opp' && <small>Avversario (bot)</small>}
        <MiniBox d={d} small />
        <span className="ar-slotpick-n"><b>{d ? d.name : 'Casuale'}</b>{s === 'me' && d && <i>{d.hero} · {d.colors}</i>}</span>
      </button>
    )
  }
  return (
    <div className="ar-sel" style={focus ? themeVars(focus.id) : undefined}>
      <ArenaBackdrop deck={focus ? focus.id : 'random'} veil focus={wide ? [0.22, 0.6] : [0.5, 0.4]} />
      <header className="ar-sel-top">
        <button type="button" className="ar-btn ar-btn--ghost ar-sel-back" onClick={onExit}>‹ Torna al sito</button>
        <ArenaAudioButton menu />
        <div className="ar-sel-title">
          <h1 className="ar-sel-h"><ArenaMark size={30} /><span>Arena</span></h1>
          <p className="ar-sel-lead">Una partita vera di Magic contro il bot, con i mazzi del sito. Sessanta carte mescolate, niente sideboard.</p>
        </div>
        <div className="ar-sel-go">
          <small className="ar-sel-go-k">{deckById(pick.me)?.hero ?? 'Casuale'} <i>vs</i> {deckById(pick.opp)?.hero ?? 'Casuale'}</small>
          <button type="button" className="ar-btn is-hot ar-btn--big ar-sel-play" onClick={onStart}>Gioca<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" /></svg></button>
        </div>
      </header>

      <div className="ar-sel-main">
        <div className="ar-sel-slots">
          {slotBtn('me')}
          <span className="ar-vs" aria-hidden="true">VS</span>
          {slotBtn('opp')}
        </div>

        <div className="ar-sel-body">
          {wide && (
            <div className="ar-sel-3d">
              {focus
                ? <Suspense fallback={<div className="ar-sel-3d-ph"><MiniBox d={focus} /></div>}><ProductBox key={focus.id} eager fallback={<div className="ar-sel-3d-ph"><MiniBox d={focus} /></div>} /></Suspense>
                : <div className="ar-sel-3d-ph"><MiniBox /></div>}
              <div className="ar-sel-cap">
                <b>{focus ? focus.name : 'Casuale'}</b>
                <span>{focus ? focus.tagline : 'Il mazzo viene estratto quando parte la partita.'}</span>
              </div>
            </div>
          )}

          <div className="ar-grid" role="listbox" aria-label={slot === 'me' ? 'Scegli il tuo mazzo' : "Scegli il mazzo dell'avversario"}>
            <p className="ar-grid-k">{slot === 'me' ? 'Scegli il tuo mazzo' : "Scegli contro chi giochi"}</p>
            {ARENA_DECKS.map((d, i) => (
              <button key={d.id} type="button" role="option" aria-selected={cur === d.id} className={'ar-tile' + (cur === d.id ? ' is-on' : '') + (pick[slot === 'me' ? 'opp' : 'me'] === d.id ? ' is-other' : '')} style={{ ...themeVars(d.id), '--i': i } as CSSProperties} onClick={() => choose(d.id)}>
                <MiniBox d={d} />
                <span className="ar-tile-n"><b>{d.name}</b></span>
              </button>
            ))}
            <button type="button" role="option" aria-selected={cur === 'random'} className={'ar-tile' + (cur === 'random' ? ' is-on' : '')} onClick={() => choose('random')}>
              <MiniBox />
              <span className="ar-tile-n"><b>Casuale</b></span>
            </button>
          </div>
        </div>
      </div>

    </div>
  )
}
