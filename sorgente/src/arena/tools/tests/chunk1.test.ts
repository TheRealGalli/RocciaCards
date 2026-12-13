/* Prove delle carte del chunk 1. */
import { scenario } from '../scenario'
import type { Decision, Obj, PlayerId } from '../../engine/types'

type S = ReturnType<typeof scenario>

export default function () {
  const out: string[] = []
  const ok = (c: boolean, m: string) => out.push(`${c ? 'OK  ' : 'FAIL'} ${m}`)
  const names = (s: S, p: PlayerId, z: 'hand' | 'graveyard' | 'exile' | 'library') => s.g.zoneObjs(p, z).map(o => s.g.def(o).name)
  const bfn = (s: S, name: string, p?: PlayerId) => s.g.battlefield(p).filter(o => s.g.def(o).name === name)
  const on = (s: S, name: string, p?: PlayerId) => bfn(s, name, p)[0] as Obj
  const pickLabel = (d: Decision, label: string) => (d.kind === 'targets' || d.kind === 'choose' ? d.options.filter(o => o.label === label).map(o => o.id) : [])
  const attack = (s: S, ids: number[], p: PlayerId = 0) => {
    s.g.combat = { attackers: ids, defender: s.g.opp(p), blocks: new Map(), blocked: new Set(), firstStrikeDone: false, dealtFirst: new Set() }
    s.g.emit({ t: 'attacks', attackers: ids, player: p })
    s.resolveAll()
  }
  const tryIt = (name: string, f: () => void) => { try { f() } catch (e) { ok(false, `${name}: eccezione ${(e as Error).message}`) } }

  tryIt('A.I.M. Scientists', () => {
    const s = scenario({ hand0: ['A.I.M. Scientists'], bf0: ['Island', 'Island', 'Island', 'Island'], lib0: ['Dark Deed'] })
    s.cast('A.I.M. Scientists')
    const o = on(s, 'A.I.M. Scientists')
    ok(!!o && o.counters['+1/+1'] === 1, 'A.I.M. Scientists: trama, scarta una non terra → segnalino +1/+1')
    ok(names(s, 0, 'graveyard').includes('Dark Deed') && s.g.players[0].hand.length === 0, 'A.I.M. Scientists: pescata e scartata')
    const s2 = scenario({ hand0: ['A.I.M. Scientists'], bf0: ['Island', 'Island'] })
    s2.auto = d => (d.kind === 'choose' && d.prompt.startsWith('Cerca') ? [d.options[0].id] : undefined)
    const lib = s2.g.players[0].library.length
    s2.activate('A.I.M. Scientists', 0)
    ok(names(s2, 0, 'hand').join() === 'Island' && names(s2, 0, 'graveyard').includes('A.I.M. Scientists') && s2.g.players[0].library.length === lib - 1, 'A.I.M. Scientists: basic landcycling cerca una terra base')
    ok(s2.g.battlefield(0).filter(o => o.tapped).length === 2, 'A.I.M. Scientists: landcycling paga {2}')
  })

  tryIt('A.I.M. Synthoids', () => {
    const s = scenario({ hand0: ['A.I.M. Synthoids'], bf0: ['Island', 'Island'] })
    s.auto = d => (d.kind === 'choose' && d.prompt.startsWith('Sorveglia') ? d.options.map(o => o.id) : undefined)
    s.cast('A.I.M. Synthoids')
    ok(s.g.players[0].graveyard.length === 2, 'A.I.M. Synthoids: sorveglia 2 (due nel cimitero)')
  })

  tryIt('Abomination', () => {
    const s = scenario({ bf0: ['Abomination, Terrifying Titan', ...Array(7).fill('Mountain')], bf1: ['Agents of HYDRA'] })
    s.auto = d => (d.kind === 'targets' ? pickLabel(d, 'Agents of HYDRA') : undefined)
    s.activate('Abomination, Terrifying Titan', 0)
    const a = on(s, 'Abomination, Terrifying Titan')
    ok(a.counters['+1/+1'] === 1 && s.g.power(a) === 5, 'Abomination: power-up mette un segnalino +1/+1')
    ok(!bfn(s, 'Agents of HYDRA').length && a.damage === 1, 'Abomination: combatte la creatura avversaria')
    ok(s.g.battlefield(0).filter(o => o.tapped).length === 7, 'Abomination: costo {5}{R/G}{R/G} pagato')
    ok(!s.g.canActivate(0, a, s.g.abilitiesOf(a)[0]), 'Abomination: power-up una sola volta')
    const s2 = scenario({ bf0: ['Abomination, Terrifying Titan', 'Mountain', 'Mountain', 'Mountain'] })
    const a2 = on(s2, 'Abomination, Terrifying Titan'); a2.enteredTurn = s2.g.turnNo
    s2.activate('Abomination, Terrifying Titan', 0)
    ok(a2.counters['+1/+1'] === 1, 'Abomination: sconto del power-up se è entrata in questo turno (3 mana, nessun bersaglio)')
  })

  tryIt('Aerial Doombot', () => {
    const s = scenario({ bf0: ['Aerial Doombot', ...Array(6).fill('Island')] })
    s.activate('Aerial Doombot', 0)
    ok(on(s, 'Aerial Doombot').counters['+1/+1'] === 3 && s.g.power(on(s, 'Aerial Doombot')) === 4, 'Aerial Doombot: tre segnalini +1/+1')
  })

  tryIt('Agent 13', () => {
    const s = scenario({ bf0: ['Agent 13, Sharon Carter', 'Agents of HYDRA'] })
    attack(s, [on(s, 'Agent 13, Sharon Carter').id])
    ok(bfn(s, 'Clue', 0).length === 1, 'Agent 13: una creatura attacca da sola → Indizio')
    attack(s, [on(s, 'Agent 13, Sharon Carter').id, on(s, 'Agents of HYDRA').id])
    ok(bfn(s, 'Clue', 0).length === 1, 'Agent 13: due attaccanti → niente Indizio')
  })

  tryIt('Agent Maria Hill + Cruel Alliance', () => {
    const s = scenario({ hand0: ['Cruel Alliance'], bf0: ['Agent Maria Hill', 'Swamp', 'Swamp', 'Swamp'], bf1: ['Abomination, Terrifying Titan'], lib0: ['Island'] })
    s.auto = d => (d.kind === 'targets' ? pickLabel(d, 'Abomination, Terrifying Titan') : undefined)
    s.cast('Cruel Alliance')
    const m = on(s, 'Agent Maria Hill')
    ok(m.tapped && m.counters['+1/+1'] === 1 && names(s, 0, 'hand').join() === 'Island', 'Agent Maria Hill: tappata per lavoro di squadra → +1/+1 e pesca')
    ok(names(s, 1, 'exile').includes('Abomination, Terrifying Titan') && s.g.players[0].life === 23, 'Cruel Alliance: con lavoro di squadra esilia una creatura qualsiasi e guadagni 3')
    const s2 = scenario({ hand0: ['Cruel Alliance'], bf0: ['Swamp', 'Swamp', 'Swamp'], bf1: ['Abomination, Terrifying Titan'] })
    ok(!s2.g.canCast(0, s2.g.zoneObjs(0, 'hand')[0]), 'Cruel Alliance: senza lavoro di squadra non può bersagliare valore di mana 4')
    const s3 = scenario({ hand0: ['Cruel Alliance'], bf0: ['Swamp', 'Swamp', 'Swamp'], bf1: ['Agents of HYDRA'] })
    s3.cast('Cruel Alliance')
    ok(names(s3, 1, 'exile').includes('Agents of HYDRA') && s3.g.players[0].life === 20 && !bfn(s3, 'Villain').length, 'Cruel Alliance: senza lavoro di squadra esilia (niente vita, niente "muore")')
  })

  tryIt('Agent Phil Coulson', () => {
    const s = scenario({ bf0: ['Agent Phil Coulson', 'Agent 13, Sharon Carter', 'Agents of HYDRA'] })
    s.activate('Agent Phil Coulson', 0)
    ok(on(s, 'Agent 13, Sharon Carter').counters['+1/+1'] === 1 && !on(s, 'Agent Phil Coulson').counters['+1/+1'] && !on(s, 'Agents of HYDRA').counters['+1/+1'], 'Agent Phil Coulson: +1/+1 solo sugli altri Eroi')
    ok(on(s, 'Agent Phil Coulson').tapped, 'Agent Phil Coulson: si tappa')
  })

  tryIt('Agents of HYDRA + Dark Deed', () => {
    const s = scenario({ hand0: ['Dark Deed'], bf0: ['Swamp', 'Swamp'], bf1: ['Agents of HYDRA'] })
    s.cast('Dark Deed')
    ok(names(s, 1, 'graveyard').includes('Agents of HYDRA'), 'Dark Deed: -4/-4 uccide')
    const v = bfn(s, 'Villain', 1)
    ok(v.length === 1 && s.g.power(v[0]) === 2 && s.g.has(v[0], 'menace'), 'Agents of HYDRA: muore → pedina Villain 2/1 con minaccia')
  })

  tryIt('Agents of S.H.I.E.L.D.', () => {
    const s = scenario({ bf0: ['Agents of S.H.I.E.L.D.', 'Agents of HYDRA'] })
    const h = on(s, 'Agents of HYDRA')
    attack(s, [h.id])
    ok(s.g.power(h) === 2 && s.g.toughness(h) === 2, 'Agents of S.H.I.E.L.D.: attaccante solitario +1/+1')
  })

  tryIt("Ant-Man's Army", () => {
    const s = scenario({ hand0: ["Ant-Man's Army"], bf0: ['Forest', 'Forest', 'Forest'] })
    s.cast("Ant-Man's Army")
    ok(bfn(s, 'Food', 0).length === 1, "Ant-Man's Army: Cibo")
    const s2 = scenario({ hand0: ["Ant-Man's Army"], bf0: ['Forest', 'Forest', 'Forest'] })
    s2.auto = d => (d.kind === 'choose' && d.prompt === 'Crea una pedina' ? [1] : undefined)
    s2.cast("Ant-Man's Army")
    ok(bfn(s2, 'Treasure', 0).length === 1 && !bfn(s2, 'Food').length, "Ant-Man's Army: Tesoro")
  })

  tryIt('Ant-Man', () => {
    const s = scenario({ bf0: ['Ant-Man, Colony Commander', 'Agent Phil Coulson', 'Agent 13, Sharon Carter', 'Island'] })
    const a = on(s, 'Ant-Man, Colony Commander')
    attack(s, [a.id])
    ok(a.counters['+1/+1'] === 1 && on(s, 'Island').tapped, 'Ant-Man: paga {1} → +1/+1 su una creatura')
    ok(bfn(s, 'Insect', 0).length === 1, 'Ant-Man: segnalino messo → Insetto')
    s.activate('Agent Phil Coulson', 0)
    ok(bfn(s, 'Insect', 0).length === 1, 'Ant-Man: Insetto una sola volta per turno')
    const s2 = scenario({ bf0: ['Ant-Man, Colony Commander'], bf1: ['Agent Phil Coulson', 'Agent 13, Sharon Carter'] })
    s2.activate('Agent Phil Coulson', 0, 1)
    ok(!bfn(s2, 'Insect').length, 'Ant-Man: segnalini messi dall\'avversario non contano')
  })

  tryIt('Arc Reactor', () => {
    const s = scenario({ hand0: ['Arc Reactor'], bf0: ['A.I.M. Synthoids', 'A.I.M. Synthoids', 'Island', 'Island', 'Island'] })
    s.cast('Arc Reactor')
    const r = on(s, 'Arc Reactor')
    ok(!!r && r.tapped, 'Arc Reactor: improvvisare (lanciato con 3 terre + 2 artefatti) ed entra tappato')
    ok(bfn(s, 'A.I.M. Synthoids').every(o => o.tapped), 'Arc Reactor: artefatti tappati per improvvisare')
    s.g.untap(r)
    const src = s.g.manaSources(0, s.g.spendCtxSpell(r), false).find(x => x.objId === r.id)
    ok(src?.amount === 3, 'Arc Reactor: {T}: aggiungi {C}{C}{C}')
  })

  tryIt('Arnim Zola', () => {
    const s = scenario({ bf0: ['Arnim Zola, Bio-Fanatic', 'Swamp', 'Swamp', 'Swamp'], gy0: ['Agents of HYDRA'] })
    const z = on(s, 'Arnim Zola, Bio-Fanatic')
    ok(!s.g.canActivate(0, z, s.g.abilitiesOf(z)[0]), 'Arnim Zola: serve avere due creature nel cimitero')
    const s2 = scenario({ bf0: ['Arnim Zola, Bio-Fanatic', 'Swamp', 'Swamp', 'Swamp'], gy0: ['Agents of HYDRA', 'Agent 13, Sharon Carter'] })
    s2.activate('Arnim Zola, Bio-Fanatic', 0)
    const v = bfn(s2, 'Villain', 0)
    ok(v.length === 1 && v[0].tapped && on(s2, 'Arnim Zola, Bio-Fanatic').tapped, 'Arnim Zola: pedina Villain tappata')
  })

  tryIt('Atlantis Attacks', () => {
    const s = scenario({ hand0: ['Atlantis Attacks'], bf0: Array(7).fill('Island'), bf1: ['Agents of HYDRA'] })
    s.cast('Atlantis Attacks')
    const lev = bfn(s, 'Leviathan', 0)
    ok(lev.length === 1 && s.g.has(lev[0], 'hexproof') && s.g.power(lev[0]) === 6, 'Atlantis Attacks: modo 1, Leviatano 6/5 anti-malocchio')
    ok(bfn(s, 'Agents of HYDRA').length === 1, 'Atlantis Attacks: senza lavoro di squadra un solo modo')
    const s2 = scenario({ hand0: ['Atlantis Attacks'], bf0: ['Abomination, Terrifying Titan', ...Array(7).fill('Island')], bf1: ['Agents of HYDRA', 'A.I.M. Synthoids'] })
    s2.auto = d => (d.kind === 'targets' && d.prompt.startsWith('Uno o due') ? [...pickLabel(d, 'Agents of HYDRA'), ...pickLabel(d, 'A.I.M. Synthoids')] : d.kind === 'targets' && d.prompt.startsWith('Giocatore') ? [d.options.find(o => o.target?.kind === 'player' && o.target.p === 0)!.id] : undefined)
    s2.cast('Atlantis Attacks')
    ok(bfn(s2, 'Leviathan', 0).length === 1 && names(s2, 1, 'hand').length === 2 && on(s2, 'Abomination, Terrifying Titan').tapped, 'Atlantis Attacks: lavoro di squadra → entrambi i modi, due permanenti in mano')
  })

  tryIt('Avengers Assemble!', () => {
    const s = scenario({ bf0: ['Avengers Assemble!', 'Agent 13, Sharon Carter', 'Agents of HYDRA'] })
    ok(s.g.power(on(s, 'Agent 13, Sharon Carter')) === 5 && s.g.power(on(s, 'Agents of HYDRA')) === 1, 'Avengers Assemble!: Eroi +2/+2, gli altri no')
    s.g.players[0].heroEnteredThisTurn = false   // lo scenario mette in campo le carte come se entrassero
    s.g.emit({ t: 'step', step: 'end', active: 0 }); s.resolveAll()
    ok(s.g.players[0].hand.length === 0, 'Avengers Assemble!: niente Eroe → niente pesca')
    s.g.players[0].heroEnteredThisTurn = true
    s.g.emit({ t: 'step', step: 'end', active: 0 }); s.resolveAll()
    ok(s.g.players[0].hand.length === 1, 'Avengers Assemble!: un Eroe è entrato → peschi')
    const s2 = scenario({ bf0: ['Avengers Assemble!'] })
    s2.g.players[0].heroEnteredThisTurn = false
    s2.g.players[0].attackedWithHero = true
    s2.g.emit({ t: 'step', step: 'end', active: 1 }); s2.resolveAll()
    ok(s2.g.players[0].hand.length === 1, 'Avengers Assemble!: in ogni sottofase finale (anche dell\'avversario)')
  })

  tryIt('Avengers Tower', () => {
    const s = scenario({ bf0: ['Avengers Tower', 'Island', 'Island', 'Island', 'Island'], lib0: ['Mountain', 'Agent 13, Sharon Carter', 'Forest'] })
    s.auto = d => (d.kind === 'choose' && d.options.some(o => !o.disabled) ? [d.options.find(o => !o.disabled)!.id] : undefined)
    s.activate('Avengers Tower', 2)
    ok(names(s, 0, 'hand').join() === 'Agent 13, Sharon Carter' && on(s, 'Avengers Tower').tapped, 'Avengers Tower: prende un Eroe tra le prime tre')
    ok(s.g.zoneObjs(0, 'library').slice(-2).every(o => ['Mountain', 'Forest'].includes(o.def.name)), 'Avengers Tower: il resto in fondo')
    const s2 = scenario({ bf0: ['Avengers Tower', 'Island', 'Island'], hand0: ['Agent 13, Sharon Carter', 'Dark Deed'] })
    const h = s2.g.zoneObjs(0, 'hand')
    ok(s2.g.canCast(0, h[0]) && !s2.g.canCast(0, h[1]), 'Avengers Tower: mana colorato solo per magie Eroe')
  })

  tryIt('Avengers: Under Siege', () => {
    const s = scenario({ bf0: ['Avengers: Under Siege'], bf1: ['Agents of HYDRA', 'Agents of S.H.I.E.L.D.', 'Agent 13, Sharon Carter'] })
    const saga = on(s, 'Avengers: Under Siege')
    s.g.addCounters(saga, 'lore', 1); s.resolveAll()
    ok(bfn(s, 'Villain', 0).length === 2, 'Under Siege I: due Villain')
    s.g.addCounters(saga, 'lore', 1); s.resolveAll()
    ok(s.g.players[1].life === 18 && s.g.players[0].life === 20, 'Under Siege II: 2 danni a ogni avversario')
    ok(!bfn(s, 'Agent 13, Sharon Carter').length && on(s, 'Agents of S.H.I.E.L.D.').damage === 2 && on(s, 'Agents of HYDRA').damage === 0 && bfn(s, 'Villain', 0).every(o => o.damage === 0), 'Under Siege II: 2 danni a ogni creatura non Villain')
    s.g.addCounters(saga, 'lore', 1); s.resolveAll()
    ok(bfn(s, 'Treasure', 0).length === 2 && !bfn(s, 'Avengers: Under Siege').length, 'Under Siege III: un Tesoro per Villain, poi sacrificata')
  })

  tryIt('Baron Helmut Zemo', () => {
    const s = scenario({ hand0: ['Dark Deed'], bf0: ['Baron Helmut Zemo', 'Swamp', 'Swamp'], bf1: ['Agent 13, Sharon Carter'], lib0: ['Dark Deed'] })
    s.auto = d => (d.kind === 'targets' && d.prompt.includes('-4/-4') ? pickLabel(d, 'Agent 13, Sharon Carter') : undefined)
    s.cast('Dark Deed')
    const z = on(s, 'Baron Helmut Zemo')
    ok(z.counters['+1/+1'] === 1 && s.g.players[0].drawsThisTurn === 1, 'Zemo: magia nera dalla mano → trama una volta')
    const z2s = scenario({ bf0: ['Baron Helmut Zemo'], bf1: ['Agents of HYDRA', 'Agent 13, Sharon Carter'], gy0: ['Baron Helmut Zemo', 'Baron Helmut Zemo', 'Baron Helmut Zemo', 'Baron Helmut Zemo', 'Dark Deed', 'Dark Deed', 'Dark Deed', 'Agents of HYDRA'] })
    const z2 = on(z2s, 'Baron Helmut Zemo')
    ok(!z2s.g.canActivate(0, z2, z2s.g.abilitiesOf(z2)[0]), 'Zemo: Boast solo se ha attaccato')
    attack(z2s, [z2.id])
    let nDeed = 0
    z2s.auto = d => {
      if (d.kind === 'choose' && d.prompt.startsWith('Boast: lancia')) return pickLabel(d, 'Dark Deed').slice(0, 1)
      if (d.kind === 'targets' && d.prompt.includes('-4/-4')) return pickLabel(d, ++nDeed === 1 ? 'Agent 13, Sharon Carter' : 'Agents of HYDRA').slice(0, 1)
      return undefined
    }
    z2s.activate('Baron Helmut Zemo', 0)
    ok(names(z2s, 0, 'exile').length === 7 && names(z2s, 0, 'graveyard').join() === 'Agents of HYDRA', 'Zemo Boast: esilia carte nere con 15 simboli {B}')
    ok(!bfn(z2s, 'Agent 13, Sharon Carter').length && !bfn(z2s, 'Agents of HYDRA').length, 'Zemo Boast: lancia copie gratis (fino a tre)')
    ok(nDeed === 3 && !z2.counters['+1/+1'] && names(z2s, 0, 'exile').filter(n => n === 'Dark Deed').length === 3, 'Zemo Boast: tre copie al massimo, tornano in esilio, niente trama (non dalla mano)')
    ok(!z2s.g.canActivate(0, z2, z2s.g.abilitiesOf(z2)[0]), 'Zemo Boast: una volta per turno')
  })

  tryIt('Baron Strucker', () => {
    const s = scenario({ hand0: ['Agents of HYDRA', 'Agents of HYDRA'], bf0: ['Baron Strucker, HYDRA Overlord', 'Swamp', 'Swamp'], lib0: ['Dark Deed', 'Island'] })
    s.auto = d => (d.kind === 'choose' && d.prompt.startsWith('Trama') ? pickLabel(d, 'Dark Deed') : undefined)
    const h = s.g.zoneObjs(0, 'hand')
    ok(s.g.spellCost(0, h[0]).generic === 0, 'Baron Strucker: le magie Villain costano {1} in meno')
    s.cast('Agents of HYDRA')
    const a = bfn(s, 'Agents of HYDRA', 0)
    ok(a.length === 1 && a[0].counters['+1/+1'] === 1, 'Baron Strucker: il Villain entrato trama (+1/+1 scartando una non terra)')
    s.cast('Agents of HYDRA')
    ok(s.g.players[0].drawsThisTurn === 1, 'Baron Strucker: solo una volta per turno')
  })

  tryIt('Black Panther, Vanguard', () => {
    const s = scenario({ hand0: ['Agent 13, Sharon Carter', 'Agent Phil Coulson'], bf0: ['Black Panther, Vanguard', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'] })
    s.cast('Agent 13, Sharon Carter')
    ok(bfn(s, 'Soldier', 0).length === 1, 'Black Panther: Eroe entra → Soldato')
    s.auto = d => (d.kind === 'choose' && d.prompt.includes('scegli') ? [1] : undefined)
    s.cast('Agent Phil Coulson')
    ok(s.g.power(on(s, 'Black Panther, Vanguard')) === 5 && s.g.power(on(s, 'Soldier')) === 2 && bfn(s, 'Soldier').length === 1, 'Black Panther: modo +1/+1 alle tue creature')
  })

  tryIt('Black Widow, Double Agent', () => {
    const s = scenario({ bf0: ['Black Widow, Double Agent', 'Agents of HYDRA'] })
    const h = on(s, 'Agents of HYDRA')
    attack(s, [h.id])
    ok(s.g.has(h, 'first strike') && s.g.has(h, 'menace'), 'Black Widow, Double Agent: attaccante solitario attacco improvviso e minaccia')
  })

  tryIt('Black Widow, Super Spy', () => {
    const s = scenario({ bf0: ['Black Widow, Super Spy'], lib1: ['Island', 'Dark Deed'] })
    const bw = on(s, 'Black Widow, Super Spy')
    s.g.dealDamage(bw, { kind: 'player', p: 1 }, 2, true); s.resolveAll()
    ok(names(s, 1, 'exile').join() === 'Island,Dark Deed' && bw.counters['+1/+1'] === 1, 'Black Widow, Super Spy: esilia fino a una non terra, segnalino +1/+1')
    ok(!s.g.mayPlays.length, 'Black Widow, Super Spy: con il segnalino niente lancio')
    const s2 = scenario({ bf0: ['Black Widow, Super Spy', 'Island', 'Island'], lib1: ['Island', 'Dark Deed'], bf1: ['Agents of HYDRA'] })
    s2.answers.push(false)
    s2.auto = d => (d.kind === 'targets' ? pickLabel(d, 'Agents of HYDRA') : undefined)
    s2.g.dealDamage(on(s2, 'Black Widow, Super Spy'), { kind: 'player', p: 1 }, 2, true); s2.resolveAll()
    const dd = s2.g.zoneObjs(1, 'exile').find(o => o.def.name === 'Dark Deed')!
    ok(s2.g.canCast(0, dd), 'Black Widow, Super Spy: puoi lanciare la carta esiliata con mana di qualsiasi tipo')
    s2.run(s2.g.castSpell(0, dd)); s2.resolveAll()
    ok(names(s2, 1, 'graveyard').includes('Agents of HYDRA') && names(s2, 1, 'graveyard').includes('Dark Deed'), 'Black Widow, Super Spy: lanciata (va nel cimitero del proprietario)')
  })

  tryIt('Blazing Crescendo', () => {
    const s = scenario({ hand0: ['Blazing Crescendo'], bf0: ['Agents of HYDRA', 'Mountain', 'Mountain'], lib0: ['Dark Deed'] })
    s.cast('Blazing Crescendo')
    const h = on(s, 'Agents of HYDRA')
    ok(s.g.power(h) === 4 && s.g.toughness(h) === 2, 'Blazing Crescendo: +3/+1')
    const dd = s.g.zoneObjs(0, 'exile').find(o => o.def.name === 'Dark Deed')
    ok(!!dd && s.g.mayPlayOf(0, dd)?.untilTurn === s.g.turnNo + 2, 'Blazing Crescendo: esilia la prima carta, giocabile fino alla fine del prossimo turno')
  })

  tryIt('Brave Brawler', () => {
    const s = scenario({ bf0: ['Brave Brawler', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'] })
    s.activate('Brave Brawler', 0)
    ok(on(s, 'Brave Brawler').counters['+1/+1'] === 2, 'Brave Brawler: due segnalini +1/+1')
  })

  tryIt('Bruce Banner / Hulk', () => {
    const s = scenario({ bf0: ['Bruce Banner', 'Island', 'Island', 'Island', 'Island'] })
    s.activate('Bruce Banner', 0)
    ok(s.g.players[0].hand.length === 2 && on(s, 'Bruce Banner').tapped, 'Bruce Banner: {X}{X},{T} con X=2 pesca 2')
    const s2 = scenario({ bf0: ['Bruce Banner', 'Island', 'Island', 'Mountain', 'Mountain', 'Forest', 'Forest'], bf1: ['Agents of HYDRA'] })
    s2.activate('Bruce Banner', 1)
    const hulk = s2.g.battlefield(0).find(o => o.cardId === s2.find('Bruce Banner')!.cardId)!
    ok(hulk.transformed && s2.g.def(hulk).name === 'The Incredible Hulk' && s2.g.power(hulk) === 8 && s2.g.has(hulk, 'trample') && s2.g.has(hulk, 'reach'), 'Bruce Banner: si trasforma in Hulk 8/8 travolgere raggiungere')
    s2.g.dealDamage(on(s2, 'Agents of HYDRA'), { kind: 'obj', id: hulk.id }, 1); s2.resolveAll()
    ok(hulk.counters['+1/+1'] === 1 && s2.g.extraCombats === 0, 'Hulk: Rabbia +1/+1 (non attacca: niente combattimento extra)')
    hulk.tapped = true
    s2.g.combat = { attackers: [hulk.id], defender: 1, blocks: new Map(), blocked: new Set(), firstStrikeDone: false, dealtFirst: new Set() }
    s2.g.dealDamage(on(s2, 'Agents of HYDRA'), { kind: 'obj', id: hulk.id }, 1); s2.resolveAll()
    ok(hulk.counters['+1/+1'] === 2 && !hulk.tapped && s2.g.extraCombats === 1, 'Hulk: se attacca si stappa e c\'è un combattimento extra')
  })

  tryIt('Bullseye', () => {
    const s = scenario({ hand0: ['Bullseye, Death Dealer', 'Dark Deed'], bf0: ['Swamp', 'Swamp', 'Swamp'] })
    s.auto = d => (d.kind === 'targets' && d.prompt.startsWith('Bullseye') ? [d.options.find(o => o.target?.kind === 'player' && o.target.p === 1)!.id] : undefined)
    s.cast('Bullseye, Death Dealer')
    ok(names(s, 0, 'graveyard').join() === 'Dark Deed' && s.g.players[1].life === 18 && s.g.players[0].discardsThisTurn === 1, 'Bullseye: entra, scarti una non terra → 2 danni')
    const s2 = scenario({ bf0: ['Bullseye, Death Dealer', 'Swamp', 'Swamp', 'Swamp'] })
    s2.g.createToken(0, 'Clue'); s2.g.pending = []
    s2.auto = s.auto
    s2.activate('Bullseye, Death Dealer', 0)
    ok(!bfn(s2, 'Clue').length && s2.g.players[1].life === 18 && on(s2, 'Bullseye, Death Dealer').tapped, 'Bullseye: {3},{T}, sacrifica un artefatto → 2 danni')
    const s3 = scenario({ bf0: ['Bullseye, Death Dealer', 'Swamp', 'Swamp', 'Swamp'], hand0: ['Island'] })
    const b = on(s3, 'Bullseye, Death Dealer')
    ok(!s3.g.canActivate(0, b, s3.g.abilitiesOf(b)[0]), 'Bullseye: senza artefatti né non terre non si attiva')
  })

  tryIt("Captain America's Shield", () => {
    const s = scenario({ bf0: ["Captain America's Shield", 'Agents of HYDRA', 'Island', 'Island'], bf1: ['Agent 13, Sharon Carter'] })
    s.activate("Captain America's Shield", 0)
    const h = on(s, 'Agents of HYDRA')
    ok(s.g.toughness(h) === 9 && s.g.has(h, 'vigilance'), "Captain America's Shield: +0/+8 e cautela")
    ok(s.g.has(on(s, "Captain America's Shield"), 'indestructible'), "Captain America's Shield: indistruttibile")
    attack(s, [h.id])
    ok(on(s, 'Agent 13, Sharon Carter').tapped, "Captain America's Shield: attacca → tappa una creatura del difensore")
  })

  tryIt('Captain America, Super-Soldier', () => {
    const s = scenario({ hand0: ['Captain America, Super-Soldier'], bf0: ['Plains', 'Plains', 'Plains', 'Agent 13, Sharon Carter', 'Agents of HYDRA'] })
    s.cast('Captain America, Super-Soldier')
    const cap = on(s, 'Captain America, Super-Soldier')
    ok(cap.counters.shield === 1, 'Cap Super-Soldier: entra con un segnalino scudo')
    ok(s.g.playerHexproof(0) && s.g.has(on(s, 'Agent 13, Sharon Carter'), 'hexproof') && !s.g.has(cap, 'hexproof') && !s.g.has(on(s, 'Agents of HYDRA'), 'hexproof'), 'Cap Super-Soldier: tu e gli altri Eroi avete anti-malocchio')
    s.g.dealDamage(on(s, 'Agents of HYDRA'), { kind: 'obj', id: cap.id }, 1)
    ok(cap.counters.shield === 0 && cap.damage === 0 && !s.g.playerHexproof(0) && !s.g.has(on(s, 'Agent 13, Sharon Carter'), 'hexproof'), 'Cap Super-Soldier: senza scudo niente anti-malocchio')
  })

  tryIt('Captain America, Wings of Freedom', () => {
    const s = scenario({ bf0: ['Captain America, Wings of Freedom', 'Agent 13, Sharon Carter', 'Agents of HYDRA'] })
    const cap = on(s, 'Captain America, Wings of Freedom')
    attack(s, [cap.id])
    ok(s.g.power(on(s, 'Agent 13, Sharon Carter')) === 4 && s.g.power(cap) === 3 && s.g.power(on(s, 'Agents of HYDRA')) === 1, 'Cap Wings of Freedom: altri Eroi +X/+X (X = 1)')
  })

  tryIt('Castle Doom', () => {
    const s = scenario({ bf0: ['Castle Doom', 'Island', 'Island', 'Island'] })
    s.g.createToken(0, 'Clue'); s.g.pending = []
    s.activate('Castle Doom', 2)
    const d = bfn(s, 'Doombot', 0)
    ok(d.length === 1 && s.g.power(d[0]) === 3 && s.g.isType(d[0], 'Artifact') && !bfn(s, 'Clue').length, 'Castle Doom: sacrifica un artefatto → Doombot 3/3')
    const s2 = scenario({ bf0: ['Castle Doom', 'Island'], hand0: ['Dark Deed', 'A.I.M. Synthoids'] })
    const h = s2.g.zoneObjs(0, 'hand')
    s2.g.battlefield(1).length
    ok(!s2.g.canCast(0, h[0]), 'Castle Doom: mana colorato non per magie non artefatto')
  })

  tryIt('Cloak and Dagger', () => {
    const s = scenario({ hand0: ['Cloak and Dagger, Entwined'], bf0: ['Plains', 'Swamp', 'Island'], hand1: ['Dark Deed', 'Island'], bf1: ['Agents of HYDRA'] })
    s.auto = d => (d.kind === 'choose' && d.prompt.startsWith('Puoi esiliare') ? pickLabel(d, 'Dark Deed') : undefined)
    s.cast('Cloak and Dagger, Entwined')
    ok(names(s, 1, 'exile').join() === 'Dark Deed' && names(s, 1, 'hand').join() === 'Island', 'Cloak and Dagger: esilia una non terra dalla mano avversaria')
    s.g.destroy(on(s, 'Cloak and Dagger, Entwined')); s.resolveAll()
    ok(names(s, 1, 'hand').includes('Dark Deed') && !names(s, 1, 'exile').length, 'Cloak and Dagger: lascia il campo → la carta torna in mano')
    const s2 = scenario({ hand0: ['Cloak and Dagger, Entwined'], bf0: ['Plains', 'Swamp', 'Island'], bf1: ['Agents of HYDRA'] })
    s2.auto = d => (d.kind === 'targets' && d.prompt.startsWith('Fino a una') ? pickLabel(d, 'Agents of HYDRA') : d.kind === 'choose' && d.prompt.startsWith('Puoi esiliare') ? pickLabel(d, 'Agents of HYDRA') : undefined)
    s2.cast('Cloak and Dagger, Entwined')
    ok(names(s2, 1, 'exile').join() === 'Agents of HYDRA' && !bfn(s2, 'Villain').length, 'Cloak and Dagger: esilia la creatura scelta')
    s2.g.destroy(on(s2, 'Cloak and Dagger, Entwined')); s2.resolveAll()
    ok(bfn(s2, 'Agents of HYDRA', 1).length === 1, 'Cloak and Dagger: la creatura torna in campo')
  })

  tryIt('Construct a Cosmic Cube', () => {
    const s = scenario({ bf0: ['Construct a Cosmic Cube'] })
    const cc = on(s, 'Construct a Cosmic Cube')
    s.g.drawNow(0, 1); s.resolveAll()
    ok(!bfn(s, 'Villain').length, 'Construct: la prima pescata non conta')
    s.g.drawNow(0, 1); s.resolveAll()
    ok(bfn(s, 'Villain', 0).length === 1 && cc.counters.plan === 1, 'Construct: seconda pescata → Villain e segnalino piano')
    s.g.drawNow(0, 1); s.resolveAll()
    ok(bfn(s, 'Villain', 0).length === 1, 'Construct: solo la seconda carta')
    cc.counters.plan = 5
    s.g.players[0].drawsThisTurn = 1
    s.g.drawNow(0, 1); s.resolveAll()
    ok(cc.counters.plan === 6 && bfn(s, 'Construct a Cosmic Cube').length === 1, 'Construct: 6 segnalini, resta')
    s.g.players[0].drawsThisTurn = 1
    s.g.drawNow(0, 1); s.resolveAll()
    ok(!bfn(s, 'Construct a Cosmic Cube').length && s.g.controlTurn?.of === 1 && s.g.controlTurn.by === 0 && s.g.controlTurn.pending === true, 'Construct: settimo segnalino → sacrificata, controlli il prossimo turno avversario')
  })

  tryIt('Cosmic Cube', () => {
    const s = scenario({ bf0: ['Cosmic Cube', 'Agent 13, Sharon Carter'], bf1: ['Agents of HYDRA'], lib0: ['Atlantis Attacks', 'Dark Deed', 'Forest', 'Plains', 'Swamp', 'Agent Phil Coulson', 'Mountain'] })
    ok(s.g.def(on(s, 'Cosmic Cube')).ward === 2, 'Cosmic Cube: ward {2}')
    s.auto = d => {
      if (d.kind === 'choose' && d.prompt.startsWith('Cosmic Cube')) return d.options.some(o => o.label === 'Atlantis Attacks' && !o.disabled) ? [] : pickLabel(d, 'Dark Deed')   // Atlantis Attacks si vede ma è spenta
      if (d.kind === 'targets' && d.prompt.includes('-4/-4')) return pickLabel(d, 'Agents of HYDRA')
      return undefined
    }
    attack(s, [on(s, 'Agent 13, Sharon Carter').id])
    ok(names(s, 1, 'graveyard').includes('Agents of HYDRA') && names(s, 0, 'graveyard').includes('Dark Deed'), 'Cosmic Cube: lancia gratis una magia con valore di mana <= forza (Atlantis Attacks escluso)')
    const lib = names(s, 0, 'library')
    ok(lib[0] === 'Mountain' && lib.slice(-5).includes('Atlantis Attacks') && s.g.battlefield(0).every(o => !o.tapped || o.def.name === 'Agent 13, Sharon Carter'), 'Cosmic Cube: il resto in fondo, nessun mana speso')
  })

  tryIt('Crossbones', () => {
    const s = scenario({ hand0: ['Agents of HYDRA', 'Agents of HYDRA'], bf0: ['Crossbones, Malicious Mercenary', 'Swamp', 'Swamp', 'Swamp', 'Swamp'] })
    s.find('Crossbones, Malicious Mercenary')!.mem = {}   // lo scenario fa passare dal campo le carte in mano
    s.cast('Agents of HYDRA'); s.cast('Agents of HYDRA')
    ok(on(s, 'Crossbones, Malicious Mercenary').counters['+1/+1'] === 1 && s.g.players[1].life === 18, 'Crossbones: Villain entra → +1/+1 e 2 danni, una volta per turno')
  })

  tryIt('Daredevil', () => {
    const s = scenario({ bf0: ['Daredevil, Man Without Fear'], lib0: ['Agent 13, Sharon Carter'] })
    const dd = on(s, 'Daredevil, Man Without Fear')
    attack(s, [dd.id])
    const e = s.g.zoneObjs(0, 'exile')[0]
    ok(e?.def.name === 'Agent 13, Sharon Carter' && s.g.power(dd) === 5 && s.g.toughness(dd) === 5, 'Daredevil: esilia un Eroe → +2/+1')
    ok(!!s.g.mayPlayOf(0, e) && s.g.mayPlayOf(0, e)!.thisTurnOnly === true, 'Daredevil: puoi giocare la carta in questo turno')
    const s2 = scenario({ bf0: ['Daredevil, Man Without Fear'], lib0: ['Island'] })
    const d2 = on(s2, 'Daredevil, Man Without Fear')
    attack(s2, [d2.id])
    ok(s2.g.power(d2) === 3 && !!s2.g.mayPlayOf(0, s2.g.zoneObjs(0, 'exile')[0]), 'Daredevil: non Eroe → niente bonus, ma giocabile')
    const s3 = scenario({ bf0: ['Daredevil, Man Without Fear'] })
    s3.answers.push(false)
    attack(s3, [on(s3, 'Daredevil, Man Without Fear').id])
    ok(!s3.g.players[0].exile.length, 'Daredevil: "puoi" — rifiutando non esilia')
  })

  const pass = out.filter(l => l.startsWith('OK')).length
  return out.join('\n') + `\n${pass}/${out.length} OK`
}
