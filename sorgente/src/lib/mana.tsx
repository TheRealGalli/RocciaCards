/* Simboli di mana: nei testi dei mazzi il costo è scritto con le sigle di Magic ({U}, {R}, {2}, {X}, {T}, {R/W}…);
   a schermo ogni sigla diventa il suo simbolo (public/img/mana/<SIGLA>.svg, l'ibrido {R/W} è RW.svg). */
import { Fragment, type ReactNode } from 'react'
import './mana.css'

const RE = /\{([0-9XWUBRGCT]|[WUBRG]\/[WUBRG])\}/g
const NAME: Record<string, string> = { W: 'bianco', U: 'blu', B: 'nero', R: 'rosso', G: 'verde', C: 'incolore', T: 'tappa', X: 'X' }
const say = (k: string) => k.split('/').map(c => NAME[c] ?? c).join(' o ')

export function mana(text: string): ReactNode {
  if (!text.includes('{')) return text
  const out: ReactNode[] = []
  let last = 0, i = 0
  for (const m of text.matchAll(RE)) {
    if (m.index > last) out.push(text.slice(last, m.index))
    out.push(<img key={i++} className="ms" src={`img/mana/${m[1].replace('/', '')}.svg`} alt={say(m[1])} title={say(m[1])} width={16} height={16} draggable={false} />)
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return <Fragment>{out}</Fragment>
}
