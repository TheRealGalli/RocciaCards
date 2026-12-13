/* Prove delle carte del chunk 2. */
import { scenario } from '../scenario'
import type { Answer, Decision } from '../../engine/types'

type S = ReturnType<typeof scenario>

export default function () {
  const out: string[] = []
  const ok = (c: boolean, m: string) => out.push(`${c ? 'OK  ' : 'FAIL'} ${m}`)
  const safe = (name: string, f: () => void) => { try { f() } catch (e) { out.push(`FAIL ${name}: ${(e as Error).stack?.split('\n').slice(0, 3).join(' | ')}`) } }
  /* risposte per testo: per 'targets'/'choose' sceglie le opzioni il cui label contiene una delle stringhe (in ordine di chiamata) */
  const by = (s: S, rules: { kind: Decision['kind']; match?: RegExp; ans: (d: Decision) => Answer }[]) => {
    s.auto = d => {
      const i = rules.findIndex(r => r.kind === d.kind && (!r.match || r.match.test('prompt' in d ? d.prompt : '')))
      if (i < 0) return undefined
      const r = rules.splice(i, 1)[0]
      return r.ans(d)
    }
  }
  const labels = (...names: string[]) => (d: Decision) => {
    if (d.kind !== 'targets' && d.kind !== 'choose') return []
    return names.map(n => d.options.find(o => o.label === n)!.id)
  }
  const hand = (s: S, p: 0 | 1 = 0) => s.g.zoneObjs(p, 'hand').length
  const gy = (s: S, name: string, p: 0 | 1 = 0) => s.g.zoneObjs(p, 'graveyard').some(o => s.g.def(o).name === name)

  safe('Dependable Quinjet', () => {
    const s = scenario({ bf0: ['Dependable Quinjet', 'Mountain', 'Kree Sentinel'], hand0: ['Lightning Strike'] })
    by(s, [{ kind: 'targets', ans: labels('Bot') }])
    s.cast('Lightning Strike')
    ok(s.g.players[1].life === 17 && s.find('Dependable Quinjet')!.tapped, 'Quinjet: produce mana per Lightning Strike')
    const q = s.find('Dependable Quinjet')!
    q.tapped = false
    ok(!s.g.isCreature(q), 'Quinjet: non è una creatura senza equipaggio')
    s.activate('Dependable Quinjet', 1)
    ok(s.g.isCreature(q) && s.g.power(q) === 3 && s.g.has(q, 'flying') && s.find('Kree Sentinel')!.tapped, 'Quinjet: Crew 4 la rende creatura 3/3 volante')
  })

  safe('Doc Samson + Doctor Doom', () => {
    const s = scenario({ bf0: ['Doc Samson, Super Psychiatrist', 'Swamp', 'Swamp', 'Swamp'], bf1: ['Kree Commandos'], hand0: ['Doctor Doom'] })
    const doc = s.find('Doc Samson, Super Psychiatrist')!
    s.g.addCounters(doc, '+1/+1', 1)
    ok(doc.counters['+1/+1'] === 2, 'Doc Samson: un segnalino in più sui propri permanenti')
    s.g.addCounters(s.find('Kree Commandos')!, '+1/+1', 1)
    ok(s.find('Kree Commandos')!.counters['+1/+1'] === 1, 'Doc Samson: non sui permanenti avversari')
    s.g.removeCounters(doc, '+1/+1', 2)
    s.cast('Doctor Doom')
    ok(!!s.find('Doctor Doom') && doc.tapped && s.g.battlefield(0).filter(o => o.name === 'Swamp' && o.tapped).length === 3, 'Doc Samson: produce 3 mana (forza) per Doctor Doom')
    ok(s.g.battlefield(0).filter(o => s.g.def(o).name === 'Doombot').length === 2, 'Doctor Doom: due Doombot')
    const doom = s.find('Doctor Doom')!
    ok(s.g.has(doom, 'indestructible') && !s.g.destroy(doom), 'Doctor Doom: indistruttibile con una creatura artefatto')
    const h = hand(s), life = s.g.players[0].life
    s.run(s.g.runStep('end'))
    ok(hand(s) === h + 1 && s.g.players[0].life === life - 1, 'Doctor Doom: sottofase finale pesca e perde 1')
    const s2 = scenario({ bf0: ['Doctor Doom'] })
    ok(!s2.g.has(s2.find('Doctor Doom')!, 'indestructible'), 'Doctor Doom: niente indistruttibile da solo')
  })

  safe('Doom Reigns Supreme', () => {
    const s = scenario({ bf0: ['Doom Reigns Supreme', 'Swamp', 'Swamp', 'Swamp'], hand0: ['HYDRA Troopers'], lib1: ['Lightning Strike'] })
    s.cast('HYDRA Troopers')
    const d = s.find('Doom Reigns Supreme')!
    ok(s.g.players[1].life === 19 && s.g.players[0].life === 21 && d.counters.plan === 1, 'Doom Reigns: Villain entra → -1/+1, segnalino piano')
    d.counters.plan = 4
    by(s, [{ kind: 'choose', match: /Lancia gratis/, ans: d2 => d2.kind === 'choose' ? [d2.options.find(o => o.label === 'Lightning Strike')!.id] : [] }, { kind: 'choose', match: /Lancia gratis/, ans: () => [] }, { kind: 'targets', match: /3 danni/, ans: labels('Bot') }])
    s.g.createToken(0, 'Villain')
    s.resolveAll()
    ok(gy(s, 'Doom Reigns Supreme') && s.g.zoneObjs(1, 'exile').length === 4 && gy(s, 'Lightning Strike', 1), 'Doom Reigns: quinto segnalino → sacrificata, 5 esiliate, Lightning Strike lanciata')
    ok(s.g.players[1].life === 15, 'Doom Reigns: la magia gratuita infligge 3 (19-1-3)')
  })

  safe('Elektra', () => {
    const s = scenario({ bf0: ['Swamp', 'Swamp', 'Swamp', 'Swamp'], bf1: ['Kree Commandos', 'Kree Sentinel'], hand0: ['Elektra, Daughter of the Hand'] })
    s.cast('Elektra, Daughter of the Hand')
    ok(gy(s, 'Kree Commandos', 1) && !!s.find('Kree Sentinel'), 'Elektra: distrugge una creatura con forza ≤3, non la 5/5')
  })

  safe('Epic Fight', () => {
    const s = scenario({ bf0: ['Guerrilla Gorilla', 'Forest', 'Forest', 'Forest'], bf1: ['Hydraulic Helper'], hand0: ['Epic Fight'] })
    by(s, [{ kind: 'choose', ans: () => [0, 1] }])
    s.cast('Epic Fight')
    const gor = s.find('Guerrilla Gorilla')!
    ok(s.g.power(gor) === 4 && s.g.toughness(gor) === 4 && gor.damage === 2, 'Epic Fight: raddoppia (4/4) e la stessa creatura combatte')
    ok(gy(s, 'Hydraulic Helper', 1), 'Epic Fight: la creatura avversaria muore')
  })

  safe('Futurist Forge', () => {
    const s = scenario({ bf0: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island'], hand0: ['Futurist Forge'] })
    s.cast('Futurist Forge')
    ok(hand(s) === 1, 'Futurist Forge: pesca entrando')
    s.activate('Futurist Forge', 0)
    ok(hand(s) === 3 && gy(s, 'Futurist Forge'), 'Futurist Forge: {3}{U}, sacrifica: pesca due')
  })

  safe('Ghost', () => {
    const s = scenario({ bf0: ['Ghost, Spectral Saboteur'], bf1: ['Kree Sentinel'] })
    ok(!s.g.canBlock(s.find('Kree Sentinel')!, s.find('Ghost, Spectral Saboteur')!), 'Ghost: non può essere bloccato')
  })

  safe('Giant Growth', () => {
    const s = scenario({ bf0: ['Guerrilla Gorilla', 'Forest'], hand0: ['Giant Growth'] })
    s.cast('Giant Growth')
    ok(s.g.power(s.find('Guerrilla Gorilla')!) === 5 && s.g.toughness(s.find('Guerrilla Gorilla')!) === 5, 'Giant Growth: +3/+3')
  })

  safe('Giant-Sized Flying Ant', () => {
    const s = scenario({ bf0: ['Island', 'Island', 'Island', 'Island'], bf1: ['Kree Sentinel', 'Mountain'], hand0: ['Giant-Sized Flying Ant'] })
    by(s, [{ kind: 'choose', ans: () => [0] }, { kind: 'targets', ans: labels('Kree Sentinel') }])
    s.cast('Giant-Sized Flying Ant')
    ok(s.find('Kree Sentinel')!.tapped, 'Ant: tappa un permanente non terra')
    const s2 = scenario({ bf0: ['Island', 'Island', 'Island', 'Island'], bf1: ['Kree Sentinel'], hand0: ['Giant-Sized Flying Ant'] })
    s2.find('Kree Sentinel')!.tapped = true
    by(s2, [{ kind: 'choose', ans: () => [1] }, { kind: 'targets', ans: labels('Kree Sentinel') }])
    s2.cast('Giant-Sized Flying Ant')
    ok(!s2.find('Kree Sentinel')!.tapped, 'Ant: stappa un permanente non terra')
  })

  safe('Go Nuts!', () => {
    const s = scenario({ bf0: ['Forest', 'Guerrilla Gorilla'], hand0: ['Go Nuts!'] })
    by(s, [{ kind: 'yesno', ans: () => false }, { kind: 'choose', ans: () => [0] }])
    s.cast('Go Nuts!')
    ok(s.find('Guerrilla Gorilla')!.counters['+1/+1'] === 1, 'Go Nuts!: segnalino +1/+1 senza lavoro di squadra')
    const s2 = scenario({ bf0: ['Forest', 'Kree Sentinel'], bf1: ['Hydraulic Helper'], hand0: ['Go Nuts!'] })
    s2.cast('Go Nuts!')
    const ks = s2.find('Kree Sentinel')!
    ok(ks.tapped && ks.counters['+1/+1'] === 1 && gy(s2, 'Hydraulic Helper', 1) && ks.damage === 2, 'Go Nuts!: lavoro di squadra → entrambi i modi sulla stessa creatura')
  })

  safe('Guerrilla Gorilla', () => {
    const s = scenario({ bf0: ['Guerrilla Gorilla'], bf1: ['Futurist Forge', 'Hydraulic Helper'] })
    s.activate('Guerrilla Gorilla', 0)
    ok(gy(s, 'Futurist Forge', 1) && gy(s, 'Guerrilla Gorilla') && !!s.find('Hydraulic Helper'), 'Gorilla: sacrificato, distrugge artefatto non creatura')
  })

  safe('HULK SMASH!', () => {
    const s = scenario({ bf0: ['Mountain', 'Mountain', 'Kree Sentinel'], bf1: ['Kang the Conqueror', 'Futurist Forge'], hand0: ['HULK SMASH!'] })
    by(s, [{ kind: 'yesno', ans: () => false }, { kind: 'choose', ans: () => [1] }])
    s.cast('HULK SMASH!')
    ok(gy(s, 'Kang the Conqueror', 1) && !!s.find('Futurist Forge') && s.find('Kree Sentinel')!.damage === 0, 'HULK SMASH!: 5 danni unilaterali a Kang')
    const s2 = scenario({ bf0: ['Mountain', 'Mountain', 'Kree Sentinel'], bf1: ['Kang the Conqueror', 'Futurist Forge'], hand0: ['HULK SMASH!'] })
    s2.cast('HULK SMASH!')
    ok(gy(s2, 'Kang the Conqueror', 1) && gy(s2, 'Futurist Forge', 1), 'HULK SMASH!: lavoro di squadra → entrambi')
  })

  safe('HYDRA Assault Robot', () => {
    const s = scenario({ bf0: ['HYDRA Assault Robot'] })
    s.g.createToken(0, 'Doombot'); s.resolveAll()
    ok(s.g.players[1].life === 19, 'Assault Robot: artefatto entra → 1 danno')
    s.g.createToken(0, 'Soldier'); s.resolveAll()
    ok(s.g.players[1].life === 19, 'Assault Robot: non per creature non Villain non artefatto')
    s.g.createToken(0, 'Villain'); s.resolveAll()
    ok(s.g.players[1].life === 18, 'Assault Robot: Villain entra → 1 danno')
  })

  safe('HYDRA Troopers', () => {
    const s = scenario({ bf0: ['Swamp', 'Swamp', 'Swamp'], gy0: ['Kree Commandos', 'Kang the Conqueror'], hand0: ['HYDRA Troopers'] })
    s.cast('HYDRA Troopers')
    const v = s.g.battlefield(0).find(o => s.g.def(o).name === 'Villain')
    ok(!!v && v.tapped && s.g.has(v, 'menace') && s.g.zoneObjs(0, 'graveyard').length === 2, 'Troopers: pedina Villain tappata con 2 creature al cimitero')
    const s2 = scenario({ bf0: ['Swamp', 'Swamp', 'Swamp'], gy0: ['Kree Commandos'], hand0: ['HYDRA Troopers'] })
    s2.cast('HYDRA Troopers')
    ok(s2.g.zoneObjs(0, 'graveyard').length === 3 && !s2.g.battlefield(0).some(o => o.name === 'Villain'), 'Troopers: altrimenti macina due')
  })

  safe('Hawkeye', () => {
    const s = scenario({ bf0: ['Hawkeye, Master Marksman', 'Mountain', 'Mountain', 'Mountain'], bf1: ['Kree Sentinel'], hand0: ['Giant Growth'] })
    by(s, [{ kind: 'choose', match: /Frecce|Hawkeye.*scegli/, ans: () => [0, 1, 2] }, { kind: 'targets', match: /Rete/, ans: labels('Kree Sentinel') }, { kind: 'targets', match: /Esplosiva/, ans: labels('Bot') }])
    s.g.tap(s.find('Hawkeye, Master Marksman')!, 'attack')
    s.resolveAll()
    ok(s.g.battlefield(0).filter(o => o.name === 'Mountain' && o.tapped).length === 3, 'Hawkeye: paga {1} tre volte')
    ok(s.g.flags(s.find('Kree Sentinel')!).cantBlock && s.g.players[1].life === 18 && gy(s, 'Giant Growth') && hand(s) === 1, 'Hawkeye: rete, 2 danni, scarta e pesca')
  })

  safe('Helicarrier Strike', () => {
    const mk = () => {
      const s = scenario({ bf0: ['Plains', 'Kree Commandos'], bf1: ['Kree Sentinel'], hand0: ['Helicarrier Strike'] })
      const ks = s.find('Kree Sentinel')!
      s.g.combat = { attackers: [ks.id], defender: 0, blocks: new Map(), blocked: new Set(), firstStrikeDone: false, dealtFirst: new Set() }
      return s
    }
    const s = mk()
    by(s, [{ kind: 'yesno', ans: () => false }])
    s.cast('Helicarrier Strike')
    ok(s.find('Kree Sentinel')!.damage === 2, 'Helicarrier Strike: 2 danni a un attaccante')
    const s2 = mk()
    s2.cast('Helicarrier Strike')
    ok(s2.find('Kree Sentinel')!.damage === 4 && s2.find('Kree Commandos')!.tapped, 'Helicarrier Strike: 4 con lavoro di squadra')
  })

  safe('Hero in Training', () => {
    const s = scenario({ bf0: ['Plains', 'Plains', 'Plains', 'Guerrilla Gorilla'], hand0: ['Hero in Training'] })
    s.cast('Hero in Training')
    ok(hand(s) === 1 && s.g.players[0].life === 22, 'Hero in Training: pesca e +2 con un altro Hero')
    const s2 = scenario({ bf0: ['Plains', 'Plains', 'Plains'], hand0: ['Hero in Training'] })
    s2.cast('Hero in Training')
    ok(hand(s2) === 1 && s2.g.players[0].life === 20, 'Hero in Training: niente vita senza altro Hero')
  })

  safe('Hex Magic', () => {
    const s = scenario({ bf0: ['Mountain', 'Mountain', 'Mountain'], hand0: ['Hex Magic', 'Giant Growth', 'Kang the Conqueror', 'Forest'] })
    s.cast('Hex Magic')
    ok(s.g.zoneObjs(0, 'exile').length === 3 && hand(s) === 3 && s.g.mayPlays.length === 3, 'Hex Magic: esilia 3, pesca 3, può giocarle')
    const forest = s.g.zoneObjs(0, 'exile').find(o => o.name === 'Forest')!
    ok(s.g.legalActions(0).some(a => a.a === 'land' && a.obj === forest.id), 'Hex Magic: la terra esiliata si può giocare')
  })

  safe('Hour of Defeat', () => {
    const s = scenario({ bf0: ['Swamp', 'Swamp', 'Swamp', 'Swamp'], bf1: ['Kree Sentinel'], hand0: ['Hour of Defeat'] })
    by(s, [{ kind: 'choose', match: /Sorveglia/, ans: d => d.kind === 'choose' ? [d.options[0].id] : [] }])
    s.cast('Hour of Defeat')
    ok(gy(s, 'Kree Sentinel', 1) && s.g.zoneObjs(0, 'graveyard').length === 2, 'Hour of Defeat: distrugge e sorveglia 1')
  })

  safe('Hulk, Gamma Goliath', () => {
    const s = scenario({ bf0: ['Hulk, Gamma Goliath', 'Loki Laufeyson', 'Mountain', 'Mountain'] })
    const loki = s.find('Loki Laufeyson')!
    const pu = s.g.abilitiesOf(loki)[1]
    ok(s.g.canActivate(0, loki, pu), 'Hulk: power-up di altre creature costa {3} in meno')
    s.activate('Loki Laufeyson', 1)
    ok(loki.counters['+1/+1'] === 2, 'Loki Laufeyson: power-up due segnalini')
    const s2 = scenario({ bf0: ['Hulk, Gamma Goliath', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Forest'] })
    s2.activate('Hulk, Gamma Goliath', 0)
    const h = s2.find('Hulk, Gamma Goliath')!
    ok(h.counters['+1/+1'] === 5 && s2.g.power(h) === 11 && !s2.g.canActivate(0, h, s2.g.abilitiesOf(h)[0]), 'Hulk: power-up cinque segnalini, una volta sola')
  })

  safe('Hydraulic Helper', () => {
    const s = scenario({ bf0: ['Hydraulic Helper', 'Mountain'], hand0: ['Lightning Strike'] })
    ok(!s.g.canCast(0, s.g.zoneObjs(0, 'hand')[0]), 'Hydraulic Helper: mana non per magie non artefatto')
    const s2 = scenario({ bf0: ['Hydraulic Helper', 'Island'], hand0: ['Futurist Forge'] })
    ok(s2.g.canCast(0, s2.g.zoneObjs(0, 'hand')[0]), 'Hydraulic Helper: mana per magie artefatto')
  })

  safe('I Am Iron Man', () => {
    const s = scenario({ bf0: ['Island', 'Island', 'Island', 'Futurist Forge'], hand0: ['I Am Iron Man'] })
    s.cast('I Am Iron Man')
    const f = s.find('Futurist Forge')!
    ok(s.g.isCreature(f) && s.g.power(f) === 4 && s.g.toughness(f) === 4 && s.g.has(f, 'flying') && hand(s) === 1, 'I Am Iron Man: 4/4 volante, pesca')
  })

  safe('Iron Fist', () => {
    const s = scenario({ bf0: ['Iron Fist, Living Weapon', 'Forest'], hand0: ['Giant Growth'] })
    const fist = s.find('Iron Fist, Living Weapon')!
    ok(!s.g.canActivate(0, fist, s.g.abilitiesOf(fist)[0]), 'Iron Fist: senza innesco niente abilità')
    s.cast('Giant Growth')
    by(s, [{ kind: 'targets', ans: labels('Bot') }])
    s.activate('Iron Fist, Living Weapon', 0)
    ok(s.g.players[1].life === 15, 'Iron Fist: guadagna {T}: danno pari alla forza (5)')
  })

  safe('Iron Lad', () => {
    const s = scenario({ bf0: ['Iron Lad, Diverging Destiny'], lib0: ['Futurist Forge'] })
    s.activate('Iron Lad, Diverging Destiny', 0)
    ok(hand(s) === 1, 'Iron Lad: rivela artefatto → pesca')
    const s2 = scenario({ bf0: ['Iron Lad, Diverging Destiny'] })
    s2.activate('Iron Lad, Diverging Destiny', 0)
    ok(hand(s2) === 0, 'Iron Lad: non artefatto → niente')
  })

  safe('Iron Man Armor', () => {
    const s = scenario({ bf0: ['Guerrilla Gorilla', 'Island', 'Island', 'Island', 'Island', 'Island'], hand0: ['Iron Man Armor'] })
    s.cast('Iron Man Armor')
    const gor = s.find('Guerrilla Gorilla')!
    ok(s.g.power(gor) === 4 && s.g.toughness(gor) === 3 && s.g.has(gor, 'flying'), 'Iron Man Armor: si attacca entrando, +2/+1 volare')
    s.activate('Iron Man Armor', 0)
    const a = s.find('Iron Man Armor')!
    ok(s.g.isCreature(a) && s.g.hasSub(a, 'Hero') && s.g.power(a) === 1 && s.g.has(a, 'flying') && a.attachedTo === undefined && s.g.power(gor) === 2, 'Iron Man Armor: diventa creatura 1/1 (un artefatto), si stacca')
  })

  safe('Iron Man, Master of Machines', () => {
    const s = scenario({ bf0: ['Iron Man, Master of Machines', 'Island', 'Island'], hand0: ['Futurist Forge'] })
    const im = s.find('Iron Man, Master of Machines')!
    s.g.turnFlags = {}   // la preparazione del tavolo conta come "entrato"
    s.g.emit({ t: 'attacks', attackers: [im.id], player: 0 }); s.resolveAll()
    ok(hand(s) === 1, 'Iron Man: nessun artefatto entrato → niente')
    s.cast('Futurist Forge')
    ok(s.g.power(im) === 2, 'Iron Man: +1/+0 per altro artefatto')
    const h = hand(s)
    s.g.emit({ t: 'attacks', attackers: [im.id], player: 0 }); s.resolveAll()
    ok(hand(s) === h + 1, 'Iron Man: artefatto entrato → pesca attaccando')
  })

  safe('Ironheart', () => {
    const s = scenario({ bf0: ['Ironheart, Clever Champion', 'Island', 'Futurist Forge', 'Futurist Forge'], hand0: ['I Am Iron Man', 'Kang the Conqueror'] })
    const [iam, kang] = s.g.zoneObjs(0, 'hand')
    ok(s.g.canCast(0, iam) && !s.g.canCast(0, kang), 'Ironheart: improvvisare alle non creature, non alle creature')
    const s2 = scenario({ bf0: ['Island', 'Futurist Forge', 'Futurist Forge', 'Futurist Forge', 'Futurist Forge'], hand0: ['Ironheart, Clever Champion'] })
    ok(s2.g.canCast(0, s2.g.zoneObjs(0, 'hand')[0]), 'Ironheart: ha improvvisare')
  })

  safe('Jessica Jones', () => {
    const s = scenario({ bf0: ['Jessica Jones, Private Eye'] })
    s.activate('Jessica Jones, Private Eye', 0)
    const j = s.find('Jessica Jones, Private Eye')!
    ok(j.tapped && j.counters.stun === 1 && s.g.zoneObjs(0, 'exile').length === 2 && s.g.mayPlays.filter(m => m.thisTurnOnly).length === 2, 'Jessica Jones: stordimento, esilia 2, giocabili in questo turno')
  })

  safe("K'un-Lun Warrior", () => {
    const s = scenario({ bf0: ['Mountain', 'Mountain'], hand0: ["K'un-Lun Warrior", 'Giant Growth'] })
    by(s, [{ kind: 'choose', match: /K'un-Lun/, ans: () => [2] }])
    s.cast("K'un-Lun Warrior")
    ok(gy(s, 'Giant Growth') && hand(s) === 1, "K'un-Lun: scarta e pesca")
    const s2 = scenario({ bf0: ['Mountain', 'Mountain', 'Futurist Forge'], hand0: ["K'un-Lun Warrior"] })
    by(s2, [{ kind: 'choose', match: /K'un-Lun/, ans: () => [1] }])
    s2.cast("K'un-Lun Warrior")
    ok(gy(s2, 'Futurist Forge') && hand(s2) === 1, "K'un-Lun: sacrifica artefatto e pesca")
  })

  safe('Kang', () => {
    const s = scenario({ bf0: ['Kang the Conqueror', ...Array(8).fill('Island')] })
    s.activate('Kang the Conqueror', 0)
    ok(s.find('Kang the Conqueror')!.counters['+1/+1'] === 1 && s.g.extraTurns[0] === 0 && s.g.players[0].mem.extraNoPowerUp === true, 'Kang: segnalino e turno extra senza power-up')
  })

  safe("King T'Challa / Black Panther", () => {
    const s = scenario({ bf0: ["King T'Challa", 'Plains', 'Plains', 'Island', 'Island', 'Island', 'Island'] })
    s.run(s.g.draw(1, 1)); s.resolveAll()
    ok(hand(s) === 0, "T'Challa: la prima carta non conta")
    s.run(s.g.draw(1, 1)); s.resolveAll()
    ok(hand(s) === 1, "T'Challa: seconda carta di un giocatore → peschi")
    s.activate("King T'Challa", 0)
    const bp = s.find('Black Panther, Hope Enduring')!
    ok(!!bp && s.g.has(bp, 'double strike'), "T'Challa: si trasforma in Black Panther")
    s.g.dealDamage(s.find('Plains')!, { kind: 'obj', id: bp.id }, 5)
    ok(bp.damage === 0, 'Black Panther: previene tutto il danno')
    const h = hand(s)
    s.g.dealDamage(bp, { kind: 'player', p: 1 }, 3, true); s.resolveAll()
    ok(hand(s) === h + 1, 'Black Panther: danno da combattimento → pesca')
  })

  safe('Kree Sentinel', () => {
    const s = scenario({ bf0: ['Mountain', 'Mountain'], hand0: ['Kree Sentinel'], lib0: ['Kang the Conqueror'] })
    const ks = s.g.zoneObjs(0, 'hand')[0]
    by(s, [{ kind: 'choose', match: /terra base/, ans: d => d.kind === 'choose' ? [d.options[0].id] : [] }])
    s.run(s.g.activate(0, ks, s.g.abilitiesOf(ks)[0])); s.resolveAll()
    ok(gy(s, 'Kree Sentinel') && s.g.zoneObjs(0, 'hand').some(o => o.name === 'Island'), 'Kree Sentinel: landcycling cerca una terra base')
  })

  safe('Lightning Strike + Loki Laufeyson', () => {
    const s = scenario({ bf0: ['Loki Laufeyson', 'Mountain', 'Mountain', 'Mountain'], hand0: ['Lightning Strike'] })
    s.activate('Loki Laufeyson', 0)
    by(s, [{ kind: 'targets', ans: labels('Bot') }, { kind: 'targets', ans: labels('Bot') }])
    s.cast('Lightning Strike')
    ok(s.g.players[1].life === 14, 'Loki Laufeyson: copia la magia (3+3)')
    const s2 = scenario({ bf0: ['Mountain', 'Mountain'], hand0: ['Lightning Strike'] })
    by(s2, [{ kind: 'targets', ans: labels('Bot') }])
    s2.cast('Lightning Strike')
    ok(s2.g.players[1].life === 17, 'Lightning Strike: 3 danni')
  })

  safe('Loki, God of Mischief', () => {
    const s = scenario({ bf0: ['Loki, God of Mischief', 'Guerrilla Gorilla', 'Guerrilla Gorilla'], bf1: ['Futurist Forge', 'Futurist Forge'] })
    s.activate('Guerrilla Gorilla', 0)
    ok(hand(s) === 1, 'Loki GoM: abilità che bersaglia → pesca')
    s.activate('Guerrilla Gorilla', 0)
    ok(hand(s) === 1, 'Loki GoM: una volta per turno')
  })

  const fails = out.filter(l => l.startsWith('FAIL')).length
  out.push(`--- ${out.length - fails}/${out.length} OK`)
  return out.join('\n')
}
