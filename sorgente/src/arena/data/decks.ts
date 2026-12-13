/* Mazzi dell'arena: le 60 carte principali di ogni mazzo del sito (la sideboard non si usa). */
import type { Deck } from '../../decks/types'

const mods = import.meta.glob<{ default: Deck }>('../../decks/*.ts', { eager: true })
const ORDER = ['stark', 'doom', 'cap', 'thunderbolts', 'hulk', 'quantum', 'kitchen', 'hydra', 'thor', 'wakanda', 'witch', 'ultron', 'shield', 'thanos']
export const ARENA_DECKS: Deck[] = Object.entries(mods)
  .filter(([p]) => !/types|themes/.test(p)).map(([, m]) => m.default).filter(Boolean)
  .sort((a, b) => (ORDER.indexOf(a.id) + 99) % 99 - (ORDER.indexOf(b.id) + 99) % 99)

/* lista di 60 nomi (Oracle) per il motore */
export function mainList(d: Deck): string[] {
  const out: string[] = []
  for (const g of d.list) {
    if (g.title === 'Sideboard') continue
    for (const c of g.cards) for (let i = 0; i < c.n; i++) out.push(c.name)
  }
  return out
}
export const deckById = (id: string) => ARENA_DECKS.find(d => d.id === id)
