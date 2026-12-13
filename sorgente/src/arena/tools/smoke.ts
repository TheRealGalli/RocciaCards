/* Collaudo: tutte le coppie di mazzi giocate da due decisori casuali. Stampa errori e statistiche. */
import { Game } from '../engine/game'
import { ARENA_DECKS, mainList } from '../data/decks'
import { playOut, randomDecider } from './driver'
import { mulberry32 } from '../engine/game'

export function smoke(games = 1, seed0 = 1) {
  const res: string[] = []
  let errors = 0, n = 0, turns = 0
  for (const a of ARENA_DECKS) for (const b of ARENA_DECKS) {
    for (let k = 0; k < games; k++) {
      const seed = seed0 + n * 7919
      const g = new Game({ seed, decks: [mainList(a), mainList(b)], deckIds: [a.id, b.id] })
      const rnd = mulberry32(seed + 1)
      const r = playOut(g, [randomDecider(rnd), randomDecider(rnd)])
      n++; turns += g.turnNo
      if (r.error) { errors++; res.push(`${a.id} vs ${b.id} seed ${seed}: ${r.error.split('\n').slice(0, 6).join(' | ')}`) }
    }
  }
  return { n, errors, avgTurns: turns / n, res }
}
