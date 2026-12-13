/* Simulatore RocciaCards · lega tra i 14 mazzi.
   Usa il motore e il bot dell'arena SENZA modificarli (solo import).
   Avvio, dalla cartella sorgente:
     node src/arena/tools/run.mjs simulatore/lega.ts default [partite per coppia=20] [seme=1]
   Ogni coppia gioca N partite, metà con un mazzo che inizia e metà con l'altro (al meglio di una, solo le 60 principali). */
import { Game } from '../src/arena/engine/game'
import type { PlayerId } from '../src/arena/engine/types'
import { ARENA_DECKS, mainList } from '../src/arena/data/decks'
import { playOut, type Decider } from '../src/arena/tools/driver'
import { BOT_ERRORS, createBot } from '../src/arena/ai/bot'
import { writeFileSync, mkdirSync } from 'node:fs'

/* intervallo di Wilson al 95%: quanto è incerta una percentuale su n partite */
export function wilson(w: number, n: number): [number, number] {
  if (!n) return [0, 1]
  const z = 1.96, p = w / n, d = 1 + z * z / n
  const c = (p + z * z / (2 * n)) / d, h = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d
  return [Math.max(0, c - h), Math.min(1, c + h)]
}

export type GameResult = { winner: PlayerId | 'draw'; turns: number; error?: string }

/* una partita: deck A al posto 0, deck B al posto 1; chi inizia è deciso da `first` */
export function playGame(a: { id: string; list: string[] }, b: { id: string; list: string[] }, seed: number, first: PlayerId): GameResult {
  const g = new Game({ seed, decks: [a.list, b.list], deckIds: [a.id, b.id], first })
  const bots: [Decider, Decider] = [
    createBot(0, { deckId: a.id, oppDeckId: b.id, seed }),
    createBot(1, { deckId: b.id, oppDeckId: a.id, seed: seed + 1 }),
  ]
  const r = playOut(g, bots, 200000)
  return { winner: r.error ? 'draw' : g.winner ?? 'draw', turns: g.turnNo, error: r.error }
}

export default function lega(perPair = 20, seed0 = 1) {
  const decks = ARENA_DECKS.map(d => ({ id: d.id, name: d.name, list: mainList(d) }))
  const W: Record<string, Record<string, number>> = {}
  const N: Record<string, Record<string, number>> = {}
  const errors: string[] = []
  let games = 0, turns = 0
  BOT_ERRORS.length = 0
  const t0 = performance.now()
  for (let i = 0; i < decks.length; i++) for (let j = i + 1; j < decks.length; j++) {
    const a = decks[i], b = decks[j]
    for (let k = 0; k < perPair; k++) {
      const seed = seed0 + (i * 100 + j) * 1000 + k
      const r = playGame(a, b, seed, (k % 2) as PlayerId)
      games++; turns += r.turns
      if (r.error) errors.push(`${a.id}-${b.id} seme ${seed}: ${r.error.split('\n')[0]}`)
      const wa = r.winner === 0 ? 1 : r.winner === 'draw' ? 0.5 : 0
      ;(W[a.id] ??= {})[b.id] = (W[a.id][b.id] ?? 0) + wa
      ;(W[b.id] ??= {})[a.id] = (W[b.id][a.id] ?? 0) + 1 - wa
      ;(N[a.id] ??= {})[b.id] = (N[a.id][b.id] ?? 0) + 1
      ;(N[b.id] ??= {})[a.id] = (N[b.id][a.id] ?? 0) + 1
    }
  }
  const rows = decks.map(d => {
    let w = 0, n = 0
    for (const o of decks) if (o.id !== d.id) { w += W[d.id]?.[o.id] ?? 0; n += N[d.id]?.[o.id] ?? 0 }
    const [lo, hi] = wilson(w, n)
    return { id: d.id, name: d.name, w, n, pct: w / n, lo, hi }
  }).sort((x, y) => y.pct - x.pct)

  const pc = (x: number) => Math.round(x * 100)
  const ids = rows.map(r => r.id)
  let md = `# Lega tra i 14 mazzi RocciaCards\n\n${games} partite al meglio di una, ${perPair} per coppia (metà a testa chi inizia), solo le 60 principali, bot dell'arena su entrambi i lati.\nDurata media: ${(turns / games / 2).toFixed(1)} turni a giocatore. Errori del motore: ${errors.length}. Errori del bot: ${new Set(BOT_ERRORS).size}.\n\n`
  md += `## Classifica\n\n| # | Mazzo | Vittorie | Intervallo 95% |\n|---|---|---|---|\n`
  rows.forEach((r, i) => { md += `| ${i + 1} | ${r.name} | ${pc(r.pct)}% (${r.w}/${r.n}) | ${pc(r.lo)}–${pc(r.hi)}% |\n` })
  md += `\n## Scontri diretti (riga contro colonna, % vittorie della riga)\n\n| | ${ids.join(' | ')} |\n|---|${ids.map(() => '---').join('|')}|\n`
  for (const a of ids) md += `| **${a}** | ${ids.map(b => a === b ? '·' : String(pc((W[a]?.[b] ?? 0) / (N[a]?.[b] || 1)))).join(' | ')} |\n`
  md += `\nCon ${perPair} partite per coppia, un singolo scontro diretto ha un margine di circa ±${pc(1.96 * Math.sqrt(0.25 / perPair))} punti: leggere le tendenze, non i numeri esatti.\n`
  if (errors.length) md += `\n## Errori\n\n${errors.slice(0, 20).map(e => '- ' + e).join('\n')}\n`
  mkdirSync('simulatore/risultati', { recursive: true })
  const file = `simulatore/risultati/lega-${perPair}x-seme${seed0}.md`
  writeFileSync(file, md)
  return { file, games, seconds: Math.round((performance.now() - t0) / 1000), errors: errors.length, botErrors: [...new Set(BOT_ERRORS)].slice(0, 5), classifica: rows.map(r => `${r.name} ${pc(r.pct)}% [${pc(r.lo)}-${pc(r.hi)}]`) }
}
