/* Scenari di prova: prepara un tavolo preciso e gioca con risposte scritte a mano.
   Esempio:
     const s = scenario({ hand0: ['Lightning Strike'], bf0: ['Mountain', 'Mountain'], bf1: ['Agents of HYDRA'] })
     s.answers.push(...)  // oppure s.auto = (d) => risposta
     s.cast('Lightning Strike')  → esegue fino alla prossima decisione di priorità del giocatore 0 con la pila vuota
*/
import { defaultAssign, defaultOrder } from '../engine/defaults'
import { Game } from '../engine/game'
import type { Answer, Decision, Obj, PlayerId } from '../engine/types'

type Setup = { hand0?: string[]; hand1?: string[]; bf0?: string[]; bf1?: string[]; gy0?: string[]; gy1?: string[]; lib0?: string[]; lib1?: string[]; life?: [number, number]; seed?: number; active?: PlayerId }

export function scenario(s: Setup) {
  const filler = (n: number) => Array.from({ length: n }, () => 'Island')
  const g = new Game({ seed: s.seed ?? 1, decks: [[...(s.lib0 ?? []), ...filler(30)], [...(s.lib1 ?? []), ...filler(30)]], first: s.active ?? 0 })
  // il grimorio va nell'ordine dato (in cima le carte di lib0/lib1)
  for (const p of [0, 1] as PlayerId[]) {
    const lib = (p === 0 ? s.lib0 : s.lib1) ?? []
    const ids = g.players[p].library
    const named = lib.map(n => ids.find(id => g.get(id)!.def.name === n || g.get(id)!.name === n)!).filter(Boolean)
    g.players[p].library = [...named, ...ids.filter(id => !named.includes(id))]
  }
  const put = (p: PlayerId, names: string[] | undefined, zone: 'hand' | 'battlefield' | 'graveyard') => {
    for (const n of names ?? []) {
      const o = g.createToken(p, { ...cardOf(g, n) }, 1)[0]   // crea come oggetto temporaneo, poi lo trasforma in carta vera
      o.token = false
      if (zone !== 'battlefield') { g.moveTo(o, zone) }
      else { o.enteredTurn = -1 }
    }
  }
  g.turnNo = 2; g.active = s.active ?? 0; g.step = 'main1'
  g.turnStarted[g.active] = 2; g.turnStarted[g.opp(g.active)] = 1   // il turno 1 era dell'altro giocatore
  put(0, s.bf0, 'battlefield'); put(1, s.bf1, 'battlefield')
  put(0, s.hand0, 'hand'); put(1, s.hand1, 'hand')
  put(0, s.gy0, 'graveyard'); put(1, s.gy1, 'graveyard')
  // i "createToken" per mettere in campo hanno messo in coda innescati: si scartano
  g.pending = []
  for (const o of g.battlefield()) { if (o.def.subtypes.includes('Saga')) delete o.counters.lore }
  if (s.life) { g.players[0].life = s.life[0]; g.players[1].life = s.life[1] }

  const answers: Answer[] = []
  const api = {
    g, answers,
    auto: undefined as undefined | ((d: Decision) => Answer | undefined),
    log: [] as string[],
    find(name: string, p?: PlayerId): Obj | undefined {
      return [...g.objs.values()].find(o => (g.def(o).name === name || o.def.name === name) && o.zone !== 'gone' && (p === undefined || o.controller === p))
    },
    /* esegue un generatore del motore rispondendo con answers (in ordine) o con auto, poi con risposte di default */
    run<T>(gen: Generator<Decision, T, Answer>): T {
      let r = gen.next()
      let guard = 0
      while (!r.done) {
        if (++guard > 5000) throw new Error('scenario: troppe decisioni')
        const d = r.value
        let a: Answer | undefined = api.auto?.(d)
        if (a === undefined && answers.length) a = answers.shift()
        if (a === undefined) a = defaultAnswer(d)
        api.log.push(`${d.kind}${'prompt' in d ? ': ' + d.prompt : ''} → ${JSON.stringify(a)}`)
        r = gen.next(a)
      }
      return r.value
    },
    /* lancia una carta dalla mano del giocatore p e risolve tutta la pila */
    cast(name: string, p: PlayerId = 0) {
      const o = g.zoneObjs(p, 'hand').find(x => g.def(x).name === name)
      if (!o) throw new Error('non in mano: ' + name)
      api.run(g.castSpell(p, o))
      api.resolveAll()
    },
    activate(name: string, idx = 0, p: PlayerId = 0) {
      const o = api.find(name, p)!
      const ab = g.abilitiesOf(o)[idx]
      if (!g.canActivate(p, o, ab)) throw new Error('non attivabile: ' + name + ' ' + ab?.label)
      api.run(g.activate(p, o, ab))
      api.resolveAll()
    },
    resolveAll() {
      for (let i = 0; i < 100; i++) {
        api.run(g.stateBased())
        if (!g.stack.length) break
        api.run(g.resolveTop())
      }
      api.run(g.stateBased())
    },
  }
  return api
}

function cardOf(g: Game, name: string) {
  // usa la banca dati del motore
  const tmp = new Game({ seed: 1, decks: [[name], []], first: 0 })
  const o = tmp.get(tmp.players[0].library[0])!
  void g
  return o.def
}

export function defaultAnswer(d: Decision): Answer {
  switch (d.kind) {
    case 'priority': return { a: 'pass' }
    case 'mulligan': return true
    case 'bottom': return d.hand.slice(0, d.n)
    case 'targets': case 'choose': return d.options.slice(0, d.min).map(o => o.id)
    case 'yesno': return true
    case 'number': return d.max
    case 'attackers': return []
    case 'blockers': return []
    case 'order': return defaultOrder(d)
    case 'assignDamage': return defaultAssign(d)
  }
}
