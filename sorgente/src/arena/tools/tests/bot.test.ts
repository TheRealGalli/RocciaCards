/* Prove del bot: pianificazione del mana, letale con le bruciature, attacco a vita bassa, tempo per decisione. */
import { scenario } from '../scenario'
import { createBot } from '../../ai/bot'
import type { Action, Decision, PlayerId } from '../../engine/types'
import type { Game } from '../../engine/game'

const prio = (g: Game, p: PlayerId = 0): Decision => ({ kind: 'priority', player: p, actions: g.legalActions(p), prompt: '' })

export default function () {
  const out: string[] = []
  const ok = (c: boolean, m: string) => out.push(`${c ? 'OK  ' : 'FAIL'} ${m}`)
  const name = (g: Game, a: Action) => ('obj' in a ? g.def(g.get(a.obj)!).name : a.a)

  // 1. 4 mana, in mano una da 3 e due da 2: usa tutto il mana (due da 2), non la da 3 lasciando 1 mana inutilizzato
  {
    const s = scenario({ bf0: ['Mountain', 'Mountain', 'Plains', 'Plains'], hand0: ['The Scarlet Witch', 'Misty Knight, Hero for Hire', 'Agent Phil Coulson'] })
    const bot = createBot(0)
    const a = bot(s.g, prio(s.g)) as Action
    ok(a.a === 'cast' && name(s.g, a) !== 'The Scarlet Witch', `4 mana: lancia prima una da 2 per usarle tutte e due (${name(s.g, a)})`)
  }
  // 2. avversario a 5, due Lightning Strike in mano: tutte e due in faccia, non sulla creatura
  {
    const s = scenario({ bf0: ['Mountain', 'Mountain', 'Mountain', 'Mountain'], hand0: ['Lightning Strike', 'Lightning Strike'], bf1: ['Misty Knight, Hero for Hire'], life: [20, 5] })
    const bot = createBot(0)
    const a = bot(s.g, prio(s.g)) as Action
    ok(a.a === 'cast' && name(s.g, a) === 'Lightning Strike', 'letale con due bruciature: lancia Lightning Strike')
    s.auto = d => (d.player === 0 ? bot(s.g, d) : undefined)
    s.cast('Lightning Strike')
    ok(s.g.players[1].life === 2, `il primo Lightning Strike va al giocatore (vita ${s.g.players[1].life})`)
  }
  // 3. a 1 punto vita, la creatura avversaria è tappata: attacca con quella che non serve a bloccare
  {
    const s = scenario({ bf0: ['Agent Phil Coulson', 'Guerrilla Gorilla'], bf1: ['Kree Sentinel'], life: [1, 12] })
    s.find('Kree Sentinel', 1)!.tapped = true
    const bot = createBot(0)
    const opts = s.g.creatures(0).map(c => c.id)
    const r = bot(s.g, { kind: 'attackers', player: 0, options: opts, mustAttack: [] }) as number[]
    ok(r.length >= 1, `a 1 vita con il loro unico attaccante tappato attacca lo stesso (${r.length} attaccanti, vigilanza/blocco tenuti)`)
  }
  // 4. tempo: nessuna decisione oltre 50 ms su un tavolo pieno
  {
    const s = scenario({
      bf0: ['Mountain', 'Mountain', 'Mountain', 'Plains', 'Plains', 'Plains', 'Misty Knight, Hero for Hire', 'Agent Phil Coulson', 'Brave Brawler', 'Guerrilla Gorilla'],
      hand0: ['The Scarlet Witch', 'Lightning Strike', 'Kree Sentinel', 'Agent Phil Coulson', 'Patriot, Shield Wielder', 'War Machine, Legacy of Iron', 'Hero in Training'],
      bf1: ['Kree Sentinel', 'Misty Knight, Hero for Hire', 'Brave Brawler', 'Undercover Skrull'],
    })
    const bot = createBot(0)
    let worst = 0
    for (let i = 0; i < 20; i++) { const t0 = performance.now(); bot(s.g, prio(s.g)); worst = Math.max(worst, performance.now() - t0) }
    ok(worst < 50, `decisione di priorità con 7 carte in mano e 14 permanenti: ${worst.toFixed(1)} ms (< 50)`)
  }
  return out.join('\n')
}
