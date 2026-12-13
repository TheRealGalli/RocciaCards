/* Prove del caso: mescolata (Fisher-Yates con mulberry32), semi vicini, mulligan che rimescola, ricerca che rimescola,
   chi inizia, e scelta del mazzo "Casuale" (uniforme, mai fissa, non ripete l'ultimo). */
import { Game } from '../../engine/game'
import type { Answer, Decision, PlayerId } from '../../engine/types'
import { ARENA_DECKS, mainList } from '../../data/decks'
import { pickRandomDeck } from '../../ui/deckRandom'

export default function () {
  const out: string[] = []
  const ok = (c: boolean, m: string) => out.push(`${c ? 'OK  ' : 'FAIL'} ${m}`)
  const deck = mainList(ARENA_DECKS[0])
  const N = 6000

  // 1. posizione della prima carta della lista dopo la mescolata: uniforme sulle 60 posizioni (chi quadro, 59 g.d.l.)
  const pos = new Array(deck.length).fill(0)
  const topSame: number[] = []
  let firstP0 = 0
  let prevTop = ''
  for (let s = 1; s <= N; s++) {
    const g = new Game({ seed: s, decks: [deck, deck] })
    const lib = g.players[0].library.map(id => g.get(id)!)
    const i = lib.findIndex(o => o.cardId === 1)
    pos[i]++
    if (g.starting === 0) firstP0++
    const top = lib.slice(0, 7).map(o => o.cardId).sort((a, b) => a - b).join(',')
    topSame.push(top === prevTop ? 1 : 0)
    prevTop = top
  }
  const exp = N / deck.length
  const chi = pos.reduce((s, x) => s + (x - exp) ** 2 / exp, 0)
  ok(chi < 100, `posizione di una carta uniforme sulle 60 (chi²=${chi.toFixed(1)}, soglia 100 per 59 g.d.l.)`)
  ok(Math.abs(firstP0 / N - 0.5) < 0.03, `chi inizia: 50/50 (${(firstP0 / N * 100).toFixed(1)}% giocatore 0)`)
  ok(topSame.reduce((a, b) => a + b, 0) === 0, 'semi consecutivi: mai la stessa mano iniziale')

  // 2. le due librerie della stessa partita non sono mescolate allo stesso modo
  let same = 0
  for (let s = 1; s <= 200; s++) {
    const g = new Game({ seed: s, decks: [deck, deck] })
    const a = g.players[0].library.map(id => g.get(id)!.name).join('|'), b = g.players[1].library.map(id => g.get(id)!.name).join('|')
    if (a === b) same++
  }
  ok(same === 0, 'i due grimori della stessa partita hanno ordini diversi')

  // 3. il mulligan rimescola: la seconda mano non è le 7 carte successive del grimorio di prima
  {
    let diff = 0, tot = 0
    for (let s = 1; s <= 60; s++) {
      const g = new Game({ seed: s, decks: [deck, deck], first: 0 })
      const before = g.players[0].library.slice(7, 14).join(',')
      const it = g.run()
      let r = it.next()
      let mulled = false, second = ''
      for (let k = 0; k < 50 && !r.done; k++) {
        const d = r.value as Decision
        let a: Answer = true
        if (d.kind === 'mulligan' && d.player === 0 && !mulled) { mulled = true; a = false }
        else if (d.kind === 'mulligan' && d.player === 0 && mulled) { second = g.players[0].hand.join(','); break }
        else if (d.kind === 'mulligan') a = true
        else if (d.kind === 'bottom') a = d.hand.slice(0, d.n)
        else break
        r = it.next(a)
      }
      if (second) { tot++; if (second.split(',').sort().join(',') !== before.split(',').sort().join(',')) diff++ }
    }
    ok(tot > 0 && diff === tot, `il mulligan rimescola il grimorio (${diff}/${tot})`)
  }

  // 4. cercare nel grimorio lo rimescola
  {
    const g = new Game({ seed: 7, decks: [deck, deck] })
    const p: PlayerId = 0
    const before = [...g.players[p].library]
    const gen = g.search(p, o => g.isType(o, 'Land'), 'hand')
    let r = gen.next()
    while (!r.done) { const d = r.value as Decision; r = gen.next(d.kind === 'choose' || d.kind === 'targets' ? d.options.slice(0, 1).map(o => o.id) : true) }
    const after = g.players[p].library
    const kept = before.filter(id => after.includes(id))
    let samePos = 0
    for (let i = 0; i < after.length; i++) if (after[i] === kept[i]) samePos++
    ok(samePos < 10, `la ricerca rimescola il grimorio (${samePos}/${after.length} carte al loro posto)`)
  }

  // 5. mazzo casuale: uniforme, mai fisso, non ripete l'ultimo, esclude il mio
  {
    const ids = ARENA_DECKS.map(d => d.id)
    ok(ids.length === 14, `14 mazzi nell'arena (${ids.length})`)
    const cnt = new Map<string, number>()
    let last: string | undefined, repeats = 0, mine = 0
    const M = 14000
    for (let i = 0; i < M; i++) {
      const me = 'stark'
      const x = pickRandomDeck(ids, [me], last)
      if (x === last) repeats++
      if (x === me) mine++
      cnt.set(x, (cnt.get(x) ?? 0) + 1)
      last = x
    }
    ok(repeats === 0, 'il mazzo casuale non ripete quello della partita prima')
    ok(mine === 0, 'il mazzo casuale non è mai il mio')
    const e = M / 13
    const c2 = ids.filter(i => i !== 'stark').reduce((s, i) => s + ((cnt.get(i) ?? 0) - e) ** 2 / e, 0)
    ok(cnt.size === 13 && c2 < 40, `mazzo casuale uniforme sui 13 avversari possibili (chi²=${c2.toFixed(1)})`)
    // senza esclusioni possibili ricade comunque su un mazzo valido
    ok(ids.includes(pickRandomDeck(ids, ids, 'stark')), 'se tutto è escluso sceglie comunque un mazzo valido')
  }
  return out.join('\n')
}
