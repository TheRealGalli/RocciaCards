/* Scrittura animata della sezione "Il motore": lettere e parole in span con indice (--i) per le entrate CSS.
   Il font e lo stile del mazzo arrivano dal CSS (.mac[data-deck] → --deck-font ecc.). */
import { Fragment, type CSSProperties } from 'react'
import { mana } from '../lib/mana'

/** Lettere animate, raggruppate per parola così l'a-capo cade solo tra le parole. */
export function Letters({ text, max = 40 }: { text: string; max?: number }) {
  let k = 0
  const words = text.split(' ')
  return (
    <span className="eg-ls" aria-hidden="true">
      {words.map((w, j) => (
        <Fragment key={j}>
          {j > 0 && ' '}
          <span className="eg-lw">
            {Array.from(w).map((ch, i) => <span className="eg-l" key={i} style={{ '--i': Math.min(max, k++) } as CSSProperties}>{ch}</span>)}
          </span>
        </Fragment>
      ))}
    </span>
  )
}

/** Parole animate (la didascalia cambia a ogni passo: per parola resta leggera). */
export function Words({ text }: { text: string }) {
  return <>{text.split(' ').map((w, i) => <Fragment key={i}>{i > 0 && ' '}<span className="eg-w" style={{ '--i': i } as CSSProperties}>{mana(w)}</span></Fragment>)}</>
}
