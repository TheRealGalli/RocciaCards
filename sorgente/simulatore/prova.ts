/* Prova un mazzo candidato contro tutti i 14 mazzi del sito.
   node src/arena/tools/run.mjs simulatore/prova.ts default <file del mazzo in simulatore/mazzi, senza .ts> [partite per avversario=20] [seme=1]
   Il file del mazzo esporta: { id, name, profile?: id di un mazzo del sito da usare come guida del bot, main: [n, nome][] } */
import './carte-extra'
import type { PlayerId } from '../src/arena/engine/types'
import { ARENA_DECKS, mainList } from '../src/arena/data/decks'
import { BOT_ERRORS } from '../src/arena/ai/bot'
import { cardDef } from '../src/arena/engine/carddb'
import { playGame, wilson } from './lega'

export type Candidate = { id: string; name: string; profile?: string; main: [number, string][] }

const mods = import.meta.glob<{ default: Candidate }>('./mazzi/*.ts', { eager: true })

export default function prova(file: string, perOpp = 20, seed0 = 1) {
  const cand = mods[`./mazzi/${file}.ts`]?.default
  if (!cand) return 'mazzo non trovato: ' + file
  const list = cand.main.flatMap(([n, name]) => Array(n).fill(name) as string[])
  if (list.length !== 60) return `il mazzo ha ${list.length} carte, non 60`
  for (const n of new Set(list)) cardDef(n) // errore se la carta non esiste nel motore
  const me = { id: cand.profile ?? cand.id, list }
  BOT_ERRORS.length = 0
  const rows: { vs: string; w: number; n: number }[] = []
  let W = 0, N = 0, turns = 0, errs = 0
  for (const [i, d] of ARENA_DECKS.entries()) {
    const opp = { id: d.id, list: mainList(d) }
    let w = 0
    for (let k = 0; k < perOpp; k++) {
      const seed = seed0 + i * 1000 + k
      const meFirst = k % 2 === 0
      const r = playGame(me, opp, seed, (meFirst ? 0 : 1) as PlayerId)
      if (r.error) errs++
      turns += r.turns
      w += r.winner === 0 ? 1 : r.winner === 'draw' ? 0.5 : 0
    }
    rows.push({ vs: d.name, w, n: perOpp }); W += w; N += perOpp
  }
  const [lo, hi] = wilson(W, N)
  const pc = (x: number) => Math.round(x * 100)
  return {
    mazzo: cand.name, totale: `${pc(W / N)}% (${W}/${N}), intervallo ${pc(lo)}–${pc(hi)}%`,
    turniMedi: +(turns / N / 2).toFixed(1), erroriMotore: errs, erroriBot: [...new Set(BOT_ERRORS)].slice(0, 5),
    contro: rows.sort((a, b) => a.w - b.w).map(r => `${r.vs}: ${pc(r.w / r.n)}%`),
  }
}
