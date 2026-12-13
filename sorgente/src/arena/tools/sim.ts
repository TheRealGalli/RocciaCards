/* Simulatore: bot contro bot su tutte le 14×14 coppie di mazzi, e bot contro il decisore casuale.
   node src/arena/tools/run.mjs src/arena/tools/sim.ts default [partite per coppia=1] [seme=1] [casuale: partite per mazzo=4] [log: "deck1-deck2"] */
import { Game, mulberry32 } from '../engine/game'
import type { Decision, PlayerId } from '../engine/types'
import { ARENA_DECKS, mainList } from '../data/decks'
import { playOut, randomDecider, type Decider } from './driver'
import { BOT_ERRORS, createBot } from '../ai/bot'

type Timing = { n: number; total: number; max: number; slow: number; byKind: Record<string, { n: number; total: number; max: number }> }

function timed(dec: Decider, t: Timing): Decider {
  return (g, d: Decision) => {
    const t0 = performance.now()
    const r = dec(g, d)
    const dt = performance.now() - t0
    t.n++; t.total += dt; if (dt > t.max) t.max = dt; if (dt > 50) t.slow++
    const k = (t.byKind[d.kind] ??= { n: 0, total: 0, max: 0 })
    k.n++; k.total += dt; if (dt > k.max) k.max = dt
    return r
  }
}

export default function sim(gamesPerPair = 1, seed0 = 1, randomGames = 4, logPair = "") {
  const ids = ARENA_DECKS.map(d => d.id)
  const timing: Timing = { n: 0, total: 0, max: 0, slow: 0, byKind: {} }
  const errors: string[] = []
  BOT_ERRORS.length = 0
  const wins: Record<string, Record<string, number>> = {}
  const deckW: Record<string, { w: number; n: number }> = {}
  const turnHist: Record<string, number> = {}
  let games = 0, turns = 0, draws = 0, firstWins = 0
  let logs: string[] = []
  const t0 = performance.now()
  for (const a of ARENA_DECKS) for (const b of ARENA_DECKS) {
    for (let k = 0; k < gamesPerPair; k++) {
      const seed = seed0 + games * 7919
      const g = new Game({ seed, decks: [mainList(a), mainList(b)], deckIds: [a.id, b.id] })
      const bots: [Decider, Decider] = [
        timed(createBot(0, { deckId: a.id, oppDeckId: b.id, seed }), timing),
        timed(createBot(1, { deckId: b.id, oppDeckId: a.id, seed: seed + 1 }), timing),
      ]
      const r = playOut(g, bots, 6000)
      games++; turns += g.turnNo
      const bucket = g.turnNo <= 5 ? '≤5' : g.turnNo <= 14 ? '6-14' : g.turnNo <= 20 ? '15-20' : '>20'
      turnHist[bucket] = (turnHist[bucket] ?? 0) + 1
      if (r.error) errors.push(`${a.id} vs ${b.id} seed ${seed}: ${r.error.split('\n').slice(0, 6).join(' | ')}`)
      ;(wins[a.id] ??= {})[b.id] = ((wins[a.id] ??= {})[b.id] ?? 0) + (g.winner === 0 ? 1 : g.winner === 'draw' ? 0.5 : 0)
      for (const [id, p] of [[a.id, 0], [b.id, 1]] as [string, PlayerId][]) {
        const s = (deckW[id] ??= { w: 0, n: 0 }); s.n++; if (g.winner === p) s.w++; else if (g.winner === 'draw') s.w += 0.5
      }
      if (g.winner === 'draw') draws++
      if (g.winner === g.starting) firstWins++
      if (logPair === `${a.id}-${b.id}` && k === 0) logs = [...g.log]
    }
  }
  const tBots = performance.now() - t0
  // bot vs random (bot on both seats)
  let rGames = 0, rWins = 0, rTurns = 0
  const rLoss: string[] = []
  for (const a of ARENA_DECKS) for (let k = 0; k < randomGames; k++) {
    const b = ARENA_DECKS[(ids.indexOf(a.id) + 1 + k) % ids.length]
    const seed = seed0 + 100000 + rGames * 31
    const botSeat: PlayerId = (k % 2) as PlayerId
    const decks: [string[], string[]] = botSeat === 0 ? [mainList(a), mainList(b)] : [mainList(b), mainList(a)]
    const g = new Game({ seed, decks, deckIds: botSeat === 0 ? [a.id, b.id] : [b.id, a.id] })
    const bot = timed(createBot(botSeat, { deckId: a.id, oppDeckId: b.id, seed }), timing)
    const rnd = randomDecider(mulberry32(seed + 5))
    const r = playOut(g, botSeat === 0 ? [bot, rnd] : [rnd, bot], 6000)
    rGames++; rTurns += g.turnNo
    if (r.error) errors.push(`[random] ${a.id} vs ${b.id} seed ${seed}: ${r.error.split('\n').slice(0, 6).join(' | ')}`)
    if (g.winner === botSeat) rWins++
    else rLoss.push(`${a.id} vs ${b.id} seed ${seed} winner ${g.winner} turn ${g.turnNo}`)
  }
  const matrix = ids.map(a => `${a.padEnd(13)} ${ids.map(b => String(Math.round(((wins[a]?.[b] ?? 0) / gamesPerPair) * 9)).padStart(1)).join(' ')}`)
  const kinds = Object.fromEntries(Object.entries(timing.byKind).map(([k, v]) => [k, `n=${v.n} avg=${(v.total / v.n).toFixed(2)}ms max=${v.max.toFixed(1)}ms`]))
  return {
    games, errors: errors.length, botErrors: BOT_ERRORS.length,
    errorList: errors.slice(0, 15), botErrorList: [...new Set(BOT_ERRORS)].slice(0, 15),
    avgTurns: +(turns / Math.max(1, games)).toFixed(2), turnHist, draws, firstPlayerWinRate: +(firstWins / Math.max(1, games)).toFixed(3),
    perDeckWinRate: Object.fromEntries(Object.entries(deckW).map(([k, v]) => [k, +(v.w / v.n).toFixed(3)]).sort((a, b) => (b[1] as number) - (a[1] as number))),
    matrixLegend: `row deck as player 0 vs column deck: wins scaled 0-9 (${ids.join(' ')})`,
    matrix,
    vsRandom: { games: rGames, botWinRate: +(rWins / Math.max(1, rGames)).toFixed(3), avgTurns: +(rTurns / Math.max(1, rGames)).toFixed(2), losses: rLoss.slice(0, 10) },
    timing: { decisions: timing.n, avgMs: +(timing.total / Math.max(1, timing.n)).toFixed(3), maxMs: +timing.max.toFixed(1), over50ms: timing.slow, byKind: kinds },
    wallSeconds: +(tBots / 1000).toFixed(1),
    log: logs.length ? logs : undefined,
  }
}
