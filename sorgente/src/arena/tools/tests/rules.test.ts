/* Prove delle regole complete aggiunte al motore (leggende, ripartizione del danno, riserva di mana, riflesse, ritardate, copie, ordini). */
import { scenario } from '../scenario'
import type { Answer, Decision, GameEvent, StackItem } from '../../engine/types'

const fakeCast = (player: 0 | 1): GameEvent =>
  ({ t: 'cast', player, fromHand: true, targetsCreatures: [], item: { sourceDef: { types: ['Instant'] }, manaValue: 1, copy: false, extra: {} } as unknown as StackItem })
const atPlayer1 = (d: Decision): Answer | undefined => {
  if (d.kind !== 'targets') return undefined
  const o = d.options.find(x => (x as { target?: { kind: string; p?: number } }).target?.kind === 'player' && (x as { target?: { p?: number } }).target?.p === 1)
  return o ? [o.id] : undefined
}

export default function () {
  const out: string[] = []
  const ok = (c: boolean, m: string) => out.push(`${c ? 'OK  ' : 'FAIL'} ${m}`)
  const run = (name: string, f: () => void) => { try { f() } catch (e) { out.push(`FAIL ${name}: ${(e as Error).message}`) } }

  run('leggende', () => {
    const s = scenario({ bf0: ['The Vision', 'The Vision'] })
    const [a, b] = s.g.battlefield(0).filter(o => o.def.name === 'The Vision')
    let asked = false
    s.auto = d => { if (d.kind === 'targets' || d.kind === 'choose') { if (/leggende/.test(d.prompt)) { asked = true; return [d.options.find(o => o.obj === a.id)!.id] } } return undefined }
    s.resolveAll()
    ok(asked && a.zone === 'battlefield' && b.zone !== 'battlefield', 'regola delle leggende: il controllore sceglie quale tenere (anche la più vecchia)')
  })

  run('danno', () => {
    const s = scenario({})
    const atk = s.g.createToken(0, 'Doombot')[0]
    const [i1, i2] = s.g.createToken(1, 'Insect', 2)
    s.g.pending = []
    let asked: Decision | undefined
    s.auto = d => { if (d.kind === 'assignDamage') { asked = d; return [0, 3] } return undefined }
    s.g.combat = { attackers: [atk.id], defender: 1, blocks: new Map([[atk.id, [i1.id, i2.id]]]), blocked: new Set([atk.id]), firstStrikeDone: false, dealtFirst: new Set() }
    s.run((s.g as unknown as { combatDamage: (f: boolean) => Generator<Decision, void, Answer> }).combatDamage(false))
    s.g.combat = null
    s.resolveAll()
    ok(!!asked && i1.zone === 'battlefield' && i2.zone !== 'battlefield', 'ripartizione del danno: l\'attaccante divide come vuole tra i bloccanti')
  })

  run('riserva di mana', () => {
    const s = scenario({ bf0: ['Doc Samson, Super Psychiatrist'], hand0: ['Lightning Strike'] })
    const doc = s.find('Doc Samson, Super Psychiatrist')!
    const pw = s.g.power(doc)
    s.auto = atPlayer1
    const strike = s.g.zoneObjs(0, 'hand')[0]
    const can = s.g.canCast(0, strike)
    s.run(s.g.castSpell(0, strike))
    ok(can && doc.tapped && s.g.pool[0].length === pw - 2, `Doc Samson (forza ${pw}): il mana avanzato resta in riserva (${s.g.pool[0].length})`)
    s.g.step = 'main2'
    ok(s.g.pool[0].length === 0, 'la riserva si svuota al cambio di passo')
  })

  run('The Vision', () => {
    const s = scenario({ bf0: ['The Vision'] })
    s.g.emit(fakeCast(0)); s.g.emit(fakeCast(0))
    s.run(s.g.stateBased())
    const its = s.g.stack.filter(i => i.sourceName === 'The Vision')
    const labels = its.map(i => (i.extra.modeLabels as string[])[i.modes[0]])
    ok(its.length === 2 && labels[0] !== labels[1], 'The Vision: due innescate in pila scelgono modi diversi già quando vanno in pila')
  })

  run('riflessiva', () => {
    const s = scenario({ bf0: ['Bullseye, Death Dealer'] })
    const b = s.find('Bullseye, Death Dealer')!
    s.g.reflexive(b, 0, 'prova', function* (c) { const t = c.t(); if (t) c.g.dealDamage(c.self, t, 2) }, { targets: [{ prompt: 'bersaglio', players: true, filter: () => true }] })
    s.auto = atPlayer1
    s.run(s.g.stateBased())
    ok(s.g.stack.length === 1 && s.g.players[1].life === 20, 'riflessiva: va in pila (l\'avversario può rispondere)')
    s.resolveAll()
    ok(s.g.players[1].life === 18, 'riflessiva: poi risolve')
  })

  run('Loki', () => {
    const s = scenario({ bf0: ['Loki Laufeyson', 'Mountain', 'Mountain', 'Mountain'], hand0: ['Lightning Strike'] })
    const loki = s.find('Loki Laufeyson')!
    const pw = s.g.power(loki)
    s.auto = atPlayer1
    s.activate('Loki Laufeyson', 0)
    s.g.destroy(loki); s.resolveAll()
    s.cast('Lightning Strike')
    const exp = pw >= 2 ? 14 : 17
    ok(loki.zone !== 'battlefield' && s.g.players[1].life === exp, `Loki (forza ${pw}): la copia arriva anche se Loki ha lasciato il campo (vita ${s.g.players[1].life})`)
  })

  run('Skrull', () => {
    const s = scenario({ bf0: ['Undercover Skrull'], gy0: ['Agents of HYDRA', 'Kree Sentinel'] })
    const k = s.find('Undercover Skrull')!
    ok(s.g.hasSub(k, 'Hero') && s.g.hasSub(k, 'Villain') && s.g.hasSub(k, 'Ninja') && !s.g.hasSub(k, 'Equipment'), 'Undercover Skrull: ha tutti i tipi di creatura')
  })

  run('profetizza', () => {
    const s = scenario({ lib0: ['Lightning Strike', 'Kree Sentinel', 'Agents of HYDRA'] })
    s.auto = d => d.kind === 'order' ? [...d.options].reverse().map(o => o.id) : undefined
    s.run(s.g.scry(0, 3))
    const top = s.g.players[0].library.slice(0, 3).map(id => s.g.get(id)!.def.name)
    ok(top.join() === 'Agents of HYDRA,Kree Sentinel,Lightning Strike', 'profetizza: si sceglie l\'ordine delle carte in cima')
  })

  run('copia di una carta', () => {
    const s = scenario({ gy0: ['Lightning Strike'] })
    const card = s.g.zoneObjs(0, 'graveyard')[0]
    s.auto = atPlayer1
    const okCast = s.run(s.g.castCopyOfCard(0, card, { free: true }))
    s.resolveAll()
    ok(okCast && card.zone === 'graveyard' && s.g.zoneObjs(0, 'graveyard').length === 1 && s.g.players[1].life === 17, 'copia di una carta: la carta resta dov\'è, la copia sparisce dopo aver risolto')
  })

  run('controllo del turno', () => {
    const s = scenario({})
    s.g.controlNextTurn(1, 0)
    s.g.extraTurn(0)
    ok(s.g.controlTurn?.pending === true, 'Cosmic Cube: il controllo aspetta il prossimo turno vero dell\'avversario (anche dopo turni extra)')
  })
  run('Tony Stark', () => {
    const s = scenario({ bf0: ['Tony Stark', 'Island', 'Island'], lib0: ['Mountain', 'Island', 'Lightning Strike', 'Mountain'] })
    let seen: Decision | undefined
    s.auto = d => { if (d.kind === 'choose' && /prime 4/.test(d.prompt)) { seen = d; return [] } return undefined }
    s.activate('Tony Stark', 0)
    ok(!!seen && seen.kind === 'choose' && seen.options.length === 4 && seen.options.every(o => o.disabled) && seen.max === 0, 'Tony Stark: senza artefatti mostra comunque le 4 carte guardate (spente)')
    const s2 = scenario({ bf0: ['Tony Stark', 'Island', 'Island'], lib0: ['Mountain', 'Futurist Forge', 'Island', 'Mountain'] })
    let opts = 0
    s2.auto = d => { if (d.kind === 'choose' && /prime 4/.test(d.prompt)) { opts = d.options.length; const o = d.options.find(x => !x.disabled); return o ? [o.id] : [] } return undefined }
    s2.activate('Tony Stark', 0)
    ok(opts === 4 && s2.g.zoneObjs(0, 'hand').some(o => o.def.name === 'Futurist Forge'), 'Tony Stark: mostra tutte e 4 e prendi l\'artefatto')
  })
  return out.join('\n')
}
