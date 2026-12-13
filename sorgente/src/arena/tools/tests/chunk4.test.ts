/* Prove delle carte del chunk 4 (da The Astonishing Ant-Man a World War Hulk). */
import { scenario } from '../scenario'
import type { Answer, Decision, GameEvent, StackItem } from '../../engine/types'

type S = ReturnType<typeof scenario>

/* risponde alle scelte di bersagli/opzioni prendendo le opzioni con queste etichette (giocatori: 'Tu' / 'Bot') */
function prefer(s: S, labels: string[], kinds: Decision['kind'][] = ['targets', 'choose']) {
  s.auto = (d: Decision): Answer | undefined => {
    if (!kinds.includes(d.kind) || (d.kind !== 'targets' && d.kind !== 'choose')) return undefined
    const ids: number[] = []
    for (const l of labels) { const o = d.options.find(x => x.label === l && !ids.includes(x.id)); if (o && ids.length < d.max) ids.push(o.id) }
    return ids.length >= d.min && ids.length ? ids : undefined
  }
}
const fakeCast = (player: 0 | 1, types = ['Instant'], mv = 2): GameEvent =>
  ({ t: 'cast', player, fromHand: true, targetsCreatures: [], item: { sourceDef: { types }, manaValue: mv, copy: false } as unknown as StackItem })

export default function () {
  const out: string[] = []
  let pass = 0, fail = 0
  const ok = (c: boolean, m: string) => { if (c) pass++; else fail++; out.push(`${c ? 'OK  ' : 'FAIL'} ${m}`) }
  const tryRun = (name: string, f: () => void) => { try { f() } catch (e) { fail++; out.push(`FAIL ${name}: eccezione ${(e as Error).stack?.split('\n').slice(0, 3).join(' | ')}`) } }

  tryRun('Ant-Man', () => {
    const s = scenario({ bf0: ['The Astonishing Ant-Man', 'Forest', 'Forest', 'Island'] })
    s.run(s.g.draw(0, 2)); s.resolveAll()
    const a = s.find('The Astonishing Ant-Man')!
    ok(a.counters['+1/+1'] === 2, 'Ant-Man: +1/+1 per ogni carta pescata (2)')
    s.g.drawNow(1, 1); s.resolveAll()
    ok(a.counters['+1/+1'] === 2, 'Ant-Man: le pescate dell\'avversario non contano')
    s.activate('The Astonishing Ant-Man', 0)
    ok(s.g.battlefield(0).filter(o => o.def.name === 'Insect').length === 2 && (a.counters['+1/+1'] ?? 0) === 0, 'Ant-Man: rimuove 2 segnalini e crea 2 Insetti')
    ok(a.tapped && s.g.battlefield(0).filter(o => s.g.isType(o, 'Land') && o.tapped).length === 3, 'Ant-Man: costo {2}{G},{T} pagato')
  })

  tryRun('Kingpin', () => {
    const s = scenario({ bf0: ['The Kingpin of Crime', 'Swamp', 'Swamp', 'Plains', 'Swamp'], hand0: ['Visions of Villainy'] })
    s.cast('Visions of Villainy')
    ok(s.g.players[1].life === 19 && s.g.players[0].life === 19, 'Kingpin: estorsione (-1 avversario, +1 a te) e Visions -2')
    ok(s.g.battlefield(0).filter(o => o.tapped).length === 3, 'Kingpin: Visions costa {1}{B} con un Cattivo + {W/B} di estorsione')
    const k = s.find('The Kingpin of Crime')!
    s.g.emit({ t: 'attacks', attackers: [k.id], player: 0 }); s.resolveAll()
    ok(s.g.players[0].life === 17, 'Kingpin: paga 2 vita quando attacchi')
    const tok = s.g.createToken(0, 'Villain')[0]
    const life = s.g.players[1].life
    s.g.combat = { attackers: [k.id, tok.id], defender: 1, blocks: new Map(), blocked: new Set(), firstStrikeDone: false, dealtFirst: new Set() }
    s.run((s.g as unknown as { combatDamage: (f: boolean) => Generator<import('../../engine/types').Decision, void, import('../../engine/types').Answer> }).combatDamage(false))   // ora il danno da combattimento è un generatore (ripartizione scelta)
    s.g.combat = null
    ok(s.g.players[1].life === life - 7, 'Kingpin: 1/5 infligge 5 (costituzione), il 2/1 infligge 2 (forza)')
  })

  tryRun('Masters of Evil', () => {
    const s = scenario({ bf0: ['The Masters of Evil', 'Swamp', 'Swamp'], hand0: ['The Masters of Evil'], lib0: ['Doom Reigns Supreme'] })
    const v = s.g.createToken(0, 'Villain')[0]
    const v1 = s.g.createToken(1, 'Villain')[0]
    ok(s.g.power(v) === 4 && s.g.toughness(v) === 2 && s.g.power(v1) === 2, 'Masters: altri tuoi Cattivi +2/+1 (non quelli avversari)')
    const m = s.g.battlefield(0).find(o => o.def.name === 'The Masters of Evil')!
    ok(s.g.power(m) === 5, 'Masters: non dà bonus a sé stesso')
    const h = s.g.zoneObjs(0, 'hand')[0]
    prefer(s, ['Doom Reigns Supreme'])
    s.run(s.g.activate(0, h, s.g.abilitiesOf(h)[0])); s.resolveAll()
    ok(s.g.zoneObjs(0, 'hand').some(o => o.def.name === 'Doom Reigns Supreme') && s.g.zoneObjs(0, 'graveyard').some(o => o.def.name === 'The Masters of Evil'), 'Masters: scarta e cerca un Piano')
  })

  tryRun('Mighty Thor', () => {
    const s = scenario({ bf0: ['The Mighty Thor, Jane Foster'], bf1: ['Agents of HYDRA'] })
    const t = s.find('The Mighty Thor, Jane Foster')!
    const h0 = s.find('Agents of HYDRA')!
    prefer(s, ['Agents of HYDRA'])
    s.g.emit({ t: 'attacks', attackers: [t.id], player: 0 }); s.resolveAll()
    const h1 = s.find('Agents of HYDRA')!
    ok(h1.id !== h0.id && h1.zone === 'battlefield' && h1.tapped && h1.controller === 1, 'Mighty Thor: esilia e rimette in campo tappato sotto il proprietario')
    const hand = s.g.players[0].hand.length
    s.g.createToken(0, 'Sturdy Shield'); s.resolveAll()
    ok(s.g.players[0].hand.length === hand + 1, 'Mighty Thor: un tuo Equipaggiamento entra → peschi')
    s.g.createToken(1, 'Sturdy Shield'); s.resolveAll()
    ok(s.g.players[0].hand.length === hand + 1, 'Mighty Thor: non per gli Equipaggiamenti avversari')
  })

  tryRun('Scarlet Witch', () => {
    const s = scenario({ bf0: ['The Scarlet Witch'], hand0: ['Truck Toss', 'Visions of Villainy'] })
    const tt = s.g.zoneObjs(0, 'hand')[0], vv = s.g.zoneObjs(0, 'hand')[1]
    const c = s.g.spellCost(0, tt)
    ok(c.generic === 0 && c.colored.length === 2, 'Scarlet Witch: Truck Toss (MV 4) costa {2} in meno')
    ok(s.g.spellCost(0, vv).generic === 2, 'Scarlet Witch: nessuno sconto sotto MV 4')
  })

  tryRun('Sentry', () => {
    const s = scenario({ bf0: ['Plains', 'Plains', 'Plains', 'Plains'], hand0: ['The Sentry, Golden Guardian'] })
    s.cast('The Sentry, Golden Guardian')
    const v = s.find('The Void')
    ok(!!v && v.controller === 1 && s.g.has(v, 'flying') && s.g.flags(v).mustAttack, 'Sentry: l\'avversario crea The Void')
  })

  tryRun('The Vision', () => {
    const s = scenario({ bf0: ['The Vision'] })
    const v = s.find('The Vision')!
    const hand = s.g.players[0].hand.length
    for (let i = 0; i < 4; i++) { s.g.emit(fakeCast(0)); s.resolveAll() }
    ok(s.g.has(v, 'double strike') && s.g.has(v, 'indestructible') && s.g.players[0].hand.length === hand + 1, 'Vision: tre modi diversi, poi nessuno')
    s.g.emit(fakeCast(0, ['Creature'])); s.resolveAll()
    ok(s.g.players[0].hand.length === hand + 1, 'Vision: le magie creatura non innescano')
  })

  tryRun('Wondrous Wasp', () => {
    const s = scenario({ bf0: ['Island', 'Island'], hand0: ['The Wondrous Wasp'], bf1: ['The Vision'] })
    prefer(s, ['The Vision'])
    s.cast('The Wondrous Wasp')
    const v = s.find('The Vision')!
    ok(v.tapped && s.g.lostAbilities(v) && !s.g.has(v, 'flying'), 'Wasp: tappa e toglie le abilità')
    s.g.bounce(s.find('The Wondrous Wasp')!)
    ok(!s.g.lostAbilities(v) && s.g.has(v, 'flying'), 'Wasp: le abilità tornano quando Wasp lascia il campo')
  })

  tryRun('Thirst for Knowledge', () => {
    const s = scenario({ bf0: ['Island', 'Island', 'Island'], hand0: ['Thirst for Knowledge'], lib0: ['Vibranium Energy Daggers', 'Island', 'Island'] })
    s.cast('Thirst for Knowledge')
    ok(s.g.players[0].hand.length === 2 && s.g.zoneObjs(0, 'graveyard').some(o => o.def.name === 'Vibranium Energy Daggers'), 'Thirst: pesca 3, scarta un artefatto')
    const s2 = scenario({ bf0: ['Island', 'Island', 'Island'], hand0: ['Thirst for Knowledge'] })
    s2.cast('Thirst for Knowledge')
    ok(s2.g.players[0].hand.length === 1 && s2.g.players[0].graveyard.length === 3, 'Thirst: senza artefatti scarta due carte')
  })

  tryRun('Thor, God of Thunder', () => {
    const s = scenario({ bf0: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], hand0: ['Thor, God of Thunder'], gy0: ['Truck Toss'] })
    s.cast('Thor, God of Thunder')
    const tt = s.find('Truck Toss')!
    ok(tt.zone === 'exile' && s.g.canCast(0, tt), 'Thor: esilia Truck Toss dal cimitero e si può lanciare')
    prefer(s, ['Bot'])
    s.run(s.g.castSpell(0, tt)); s.resolveAll()
    ok(s.g.players[1].life === 12, 'Thor: 4 danni (valore di mana) + 4 di Truck Toss')
  })

  tryRun('Thunderbolts Conspiracy', () => {
    const s = scenario({ bf0: ['Thunderbolts Conspiracy', 'Ultron Drone', 'Tony Stark'] })
    s.g.destroy(s.find('Ultron Drone')!); s.resolveAll()
    const d = s.find('Ultron Drone')!
    ok(d.zone === 'battlefield' && d.counters.finality === 1 && s.g.hasSub(d, 'Hero'), 'Conspiracy: il Cattivo torna con finalità ed è anche Eroe')
    s.g.destroy(d); s.resolveAll()
    ok(s.find('Ultron Drone')!.zone === 'exile', 'Conspiracy: con finalità va in esilio')
    s.g.destroy(s.find('Tony Stark')!); s.resolveAll()
    ok(s.find('Tony Stark')!.zone === 'graveyard', 'Conspiracy: i non Cattivi restano nel cimitero')
  })

  tryRun('Tony Stark', () => {
    const s = scenario({ bf0: ['Tony Stark', 'Island', 'Island', 'Island', 'Mountain', 'Mountain', 'Mountain', 'Island'], lib0: ['Truck Toss', 'Vibranium Energy Daggers', 'Web Up', 'Visions of Villainy'] })
    prefer(s, ['Vibranium Energy Daggers'])
    const lib0 = s.g.players[0].library.length
    s.activate('Tony Stark', 0)
    ok(s.g.zoneObjs(0, 'hand').some(o => o.def.name === 'Vibranium Energy Daggers') && s.g.players[0].library.length === lib0 - 1 && s.g.def(s.g.get(s.g.players[0].library[0])!).name === 'Island' && s.g.players[0].library.slice(-3).every(id => s.g.get(id)!.def.name !== 'Island'), 'Tony Stark: prende l\'artefatto, il resto in fondo')
    const t = s.find('Tony Stark')!
    t.tapped = false
    s.activate('Tony Stark', 1)
    const im = s.find('The Invincible Iron Man')!
    ok(!!im && im.transformed && s.g.has(im, 'flying'), 'Tony Stark: si trasforma in Iron Man')
    prefer(s, ['Vibranium Energy Daggers'])
    s.g.emit({ t: 'step', step: 'begincombat', active: 0 }); s.resolveAll()
    const dg = s.find('Vibranium Energy Daggers')!
    ok(dg.zone === 'battlefield' && dg.attachedTo === im.id && s.g.power(im) === 7, 'Iron Man: mette in campo l\'Equipaggiamento e se lo assegna')
  })

  tryRun('Too Evil to Stay Dead', () => {
    const s = scenario({ bf0: ['Swamp', 'Swamp', 'Swamp'], hand0: ['Too Evil to Stay Dead'], gy0: ['Thor, God of Thunder', 'Ultron Drone'] })
    const spell = s.g.zoneObjs(0, 'hand')[0]
    const specs = s.g.script(spell).spell!.targets!
    ok(s.g.candidates(specs[0], 0, spell).length === 1, 'Too Evil: senza lavoro di squadra solo MV 4 o meno')
    s.cast('Too Evil to Stay Dead')
    ok(s.find('Ultron Drone')!.zone === 'battlefield', 'Too Evil: rimette in campo la creatura')
    const s2 = scenario({ bf0: ['Swamp', 'Swamp', 'Swamp', 'The Masters of Evil'], hand0: ['Too Evil to Stay Dead'], gy0: ['Thor, God of Thunder'] })
    s2.cast('Too Evil to Stay Dead')
    ok(s2.find('Thor, God of Thunder')!.zone === 'battlefield' && s2.find('The Masters of Evil')!.tapped, 'Too Evil: con lavoro di squadra qualsiasi creatura')
  })

  tryRun("Trickster's Stratagem", () => {
    const s = scenario({ bf0: ['Island', 'Island', 'Island', 'Island', 'Tony Stark'], hand0: ["Trickster's Stratagem", 'Truck Toss'], bf1: ['Agents of HYDRA'] })
    prefer(s, ['Agents of HYDRA', 'Tony Stark'], ['targets'])
    s.cast("Trickster's Stratagem")
    const h = s.find('Agents of HYDRA')!
    ok(h.zone === 'library' && s.g.players[1].library[1] === h.id, 'Stratagem: seconda dall\'alto nel grimorio del proprietario')
    ok(s.find('Tony Stark')!.counters['+1/+1'] === 1 && s.g.zoneObjs(0, 'graveyard').some(o => o.def.name === 'Truck Toss'), 'Stratagem: la tua creatura trama')
  })

  tryRun('Truck Toss', () => {
    const s = scenario({ bf0: ['Mountain', 'Mountain', 'Dependable Quinjet'], hand0: ['Truck Toss'] })
    prefer(s, ['Bot'])
    s.cast('Truck Toss')
    ok(s.g.players[1].life === 16, 'Truck Toss: 4 danni, costa {2} in meno con un Veicolo')
  })

  tryRun('U.S.Agent', () => {
    const s = scenario({ bf0: ['Plains', 'Plains', 'Plains', 'Plains'], hand0: ['U.S.Agent, John Walker'] })
    s.cast('U.S.Agent, John Walker')
    const a = s.find('U.S.Agent, John Walker')!, sh = s.find('Sturdy Shield')!
    ok(sh.attachedTo === a.id && s.g.power(a) === 4 && s.g.toughness(a) === 4, 'U.S.Agent: crea Sturdy Shield e se lo assegna')
  })

  tryRun('Ultron Drone', () => {
    const s = scenario({ bf0: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island'], hand0: ['Ultron Drone'] })
    s.cast('Ultron Drone')
    s.activate('Ultron Drone', 0)
    const d = s.find('Ultron Drone')!
    ok(s.g.power(d) === 4 && s.g.toughness(d) === 5 && !!s.find('Robot'), 'Ultron Drone: power-up (scontato di {3}) dà due +1/+1 e un Robot')
    ok(s.g.battlefield(0).filter(o => o.tapped).length === 6, 'Ultron Drone: pagati 3 + 3')
  })

  tryRun('Ultron', () => {
    const s = scenario({ bf0: ['Ultron, Artificial Malevolence', 'Island', 'Island', 'Island'], hand0: ['Vibranium Energy Daggers'] })
    s.cast('Vibranium Energy Daggers')
    const toks = s.g.battlefield(0).filter(o => o.token)
    const t = toks[0]
    ok(toks.length === 1 && s.g.isCreature(t) && s.g.power(t) === 2 && s.g.hasSub(t, 'Robot') && s.g.hasSub(t, 'Villain') && s.g.hasSub(t, 'Equipment'), 'Ultron: copia 2/2 Robot Cattivo del non-creatura')
    ok(s.g.battlefield(0).filter(o => o.tapped).length === 3, 'Ultron: pagati {2}')
  })

  tryRun('Undercover Skrull', () => {
    const s = scenario({ bf0: ['Undercover Skrull'], gy0: ['Ultron Drone'] })
    const k = s.find('Undercover Skrull')!
    ok(s.g.power(k) === 1 && !s.g.hasSub(k, 'Hero'), 'Skrull: 1/1 con una creatura nel cimitero')
    const s2 = scenario({ bf0: ['Undercover Skrull'], gy0: ['Ultron Drone', 'Tony Stark'] })
    const k2 = s2.find('Undercover Skrull')!
    ok(s2.g.power(k2) === 3 && s2.g.toughness(k2) === 3 && s2.g.hasSub(k2, 'Hero'), 'Skrull: 3/3 e tutti i tipi con due creature nel cimitero')
    ok(s2.g.abilitiesOf(k2)[0].mana?.produce[0] === 'any', 'Skrull: mana di qualsiasi colore')
  })

  tryRun('Vibranium Energy Daggers', () => {
    const s = scenario({ bf0: ['Vibranium Energy Daggers', 'Tony Stark', 'Island', 'Island', 'Island'] })
    s.activate('Vibranium Energy Daggers', 0)
    const t = s.find('Tony Stark')!
    ok(s.g.power(t) === 3 && s.g.toughness(t) === 5, 'Daggers: +2/+2 con equip {3}')
    ok(!s.g.destroy(s.find('Vibranium Energy Daggers')!), 'Daggers: indistruttibile')
  })

  tryRun('Villainous Hideout', () => {
    const s = scenario({ bf0: ['Villainous Hideout', 'Island', 'Island', 'Island', 'Ultron Drone'], hand0: ['Truck Toss'] })
    s.activate('Villainous Hideout', 2)
    ok(s.find('Ultron Drone')!.counters['+1/+1'] === 1, 'Hideout: il Cattivo trama')
    const s2 = scenario({ bf0: ['Villainous Hideout', 'Mountain'], hand0: ['Tony Stark', 'Undercover Skrull'] })
    const [ts, sk] = s2.g.zoneObjs(0, 'hand')
    ok(!s2.g.canCast(0, ts) && s2.g.canCast(0, sk), 'Hideout: il mana colorato paga solo magie Cattivo')
  })

  tryRun('Vision Quest', () => {
    const s = scenario({ bf0: ['Island', 'Mountain', 'Island', 'Island', 'Island'], hand0: ['Vision Quest'], lib0: ['Ultron Drone'] })
    prefer(s, ['Ultron Drone'])
    s.cast('Vision Quest')
    const d = s.find('Ultron Drone')!
    ok(d.zone === 'battlefield' && d.counters['+1/+1'] === 3 && !s.g.has(d, 'haste'), 'Vision Quest: X=3, tre +1/+1, niente rapidità')
    const s2 = scenario({ bf0: ['Island', 'Mountain', 'Island', 'Island', 'Island', 'Island'], hand0: ['Vision Quest'], gy0: ['Ultron Drone'] })
    prefer(s2, ['Ultron Drone'])
    s2.cast('Vision Quest')
    const d2 = s2.find('Ultron Drone')!
    ok(d2.zone === 'battlefield' && d2.counters['+1/+1'] === 4 && s2.g.has(d2, 'haste'), 'Vision Quest: dal cimitero, X=4 → rapidità')
  })

  tryRun('Visions of Villainy', () => {
    const s = scenario({ bf0: ['Swamp', 'Swamp', 'Swamp'], hand0: ['Visions of Villainy'] })
    s.cast('Visions of Villainy')
    ok(s.g.players[0].hand.length === 2 && s.g.players[0].life === 18 && s.g.battlefield(0).filter(o => o.tapped).length === 3, 'Visions: pesca 2, perde 2 (costo pieno senza Cattivi)')
  })

  tryRun('Viv Vision', () => {
    const s = scenario({ bf0: ['Viv Vision, Teen Synthezoid', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island'] })
    const v = s.find('Viv Vision, Teen Synthezoid')!
    const h = s.g.players[0].hand.length
    s.g.emit({ t: 'attacks', attackers: [v.id], player: 0 }); s.resolveAll()
    ok(s.g.players[0].hand.length === h, 'Viv: forza 2, niente carta')
    s.activate('Viv Vision, Teen Synthezoid', 0)
    s.g.emit({ t: 'attacks', attackers: [v.id], player: 0 }); s.resolveAll()
    ok(s.g.power(v) === 4 && s.g.players[0].hand.length === h + 1, 'Viv: power-up {7} e poi pesca attaccando con forza 4')
  })

  tryRun('Wakandan Drone Flock', () => {
    const s = scenario({ bf0: ['Plains', 'Plains', 'Plains', 'Plains'], hand0: ['Wakandan Drone Flock'] })
    s.cast('Wakandan Drone Flock')
    ok(s.log.filter(l => l.includes('Profetizza 2')).length === 1, 'Drone Flock: profetizza 2 una volta')
  })

  tryRun('Wakandan Royal Guard', () => {
    const s = scenario({ bf0: ['Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Tony Stark', 'Ultron Drone'], hand0: ['Wakandan Royal Guard', 'Wakandan Royal Guard'] })
    prefer(s, ['Tony Stark'])
    s.cast('Wakandan Royal Guard')
    ok(s.find('Tony Stark')!.counters['+1/+1'] === 2, 'Royal Guard: due segnalini su un altro Eroe')
    const s2 = scenario({ bf0: ['Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Ultron Drone'], hand0: ['Wakandan Royal Guard'] })
    prefer(s2, ['Ultron Drone'])
    s2.cast('Wakandan Royal Guard')
    ok(s2.find('Ultron Drone')!.counters['+1/+1'] === 1, 'Royal Guard: uno su un non Eroe')
    const s3 = scenario({ bf0: ['Forest', 'Forest', 'Forest', 'Forest', 'Forest'], hand0: ['Wakandan Royal Guard'] })
    s3.cast('Wakandan Royal Guard')
    ok(s3.find('Wakandan Royal Guard')!.counters['+1/+1'] === 1, 'Royal Guard: uno su sé stessa (non è "un altro" Eroe)')
  })

  tryRun('War Machine', () => {
    const s = scenario({ bf0: ['War Machine, Legacy of Iron', 'Tony Stark'] })
    s.g.emit({ t: 'step', step: 'begincombat', active: 0 }); s.resolveAll()
    ok(s.g.power(s.find('Tony Stark')!) === 2 && s.g.power(s.find('War Machine, Legacy of Iron')!) === 1, 'War Machine: un\'altra creatura +X/+0 (X=1)')
  })

  tryRun('We Say Thee Nay!', () => {
    const mk = (bf0: string[], bf1: string[]) => {
      const s = scenario({ bf0, bf1, hand0: ['We Say Thee Nay!'], hand1: ['Visions of Villainy'] })
      s.run(s.g.castSpell(1, s.g.zoneObjs(1, 'hand')[0]))
      s.run(s.g.castSpell(0, s.g.zoneObjs(0, 'hand')[0]))
      s.resolveAll()
      return s
    }
    const a = mk(['Island', 'Island'], ['Swamp', 'Swamp', 'Swamp'])
    ok(a.g.players[1].hand.length === 0 && a.g.players[1].life === 20, 'Nay: senza mana per {2} la magia è neutralizzata')
    const b = mk(['Island', 'Island'], ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'])
    ok(b.g.players[1].life === 18, 'Nay: l\'avversario paga {2}')
    const c = mk(['Island', 'Island', 'Wakandan Royal Guard'], ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'])
    ok(c.g.players[1].life === 20 && c.find('Wakandan Royal Guard')!.tapped, 'Nay: con lavoro di squadra serve {4}')
  })

  tryRun('Web Up', () => {
    const s = scenario({ bf0: ['Plains', 'Plains', 'Plains'], hand0: ['Web Up'], bf1: ['The Vision'] })
    s.cast('Web Up')
    ok(s.find('The Vision')!.zone === 'exile', 'Web Up: esilia il permanente avversario')
    s.g.destroy(s.find('Web Up')!); s.resolveAll()
    const v = s.find('The Vision')!
    ok(v.zone === 'battlefield' && v.controller === 1, 'Web Up: torna quando Web Up lascia il campo')
  })

  tryRun('White Widow', () => {
    const s = scenario({ bf0: ['Plains', 'Plains', 'Plains', 'Plains', 'Tony Stark', 'Ultron Drone'], hand0: ['White Widow, Free Agent'] })
    prefer(s, ['Tony Stark', 'Ultron Drone'], ['targets'])
    s.cast('White Widow, Free Agent')
    ok(s.find('Tony Stark')!.counters['+1/+1'] === 1 && s.find('Ultron Drone')!.counters['+1/+1'] === 1, 'White Widow: +1/+1 su due creature')
    const s2 = scenario({ bf0: ['Plains', 'Plains', 'Plains', 'Plains'], hand0: ['White Widow, Free Agent'], gy0: ['Web Up'] })
    s2.answers.push([1])
    s2.cast('White Widow, Free Agent')
    ok(s2.find('Web Up')!.zone === 'hand', 'White Widow: riprende un incantesimo dal cimitero')
  })

  tryRun('Wiccan', () => {
    const s = scenario({ bf0: ['Wiccan, Rising Magician', 'Island'], bf1: ['The Vision'] })
    s.g.emit(fakeCast(0)); s.resolveAll()
    ok(s.find('The Vision')!.zone === 'exile', 'Wiccan: esilia un altro permanente')
    s.run(s.g.runStep('end')); s.resolveAll()
    const v = s.find('The Vision')!
    ok(v.zone === 'battlefield' && v.controller === 1, 'Wiccan: torna alla sottofase finale sotto il proprietario')
  })

  tryRun("Widow's Bite", () => {
    const s = scenario({ bf0: ['Swamp', 'Swamp'], hand0: ["Widow's Bite"], bf1: ['The Vision'] })
    s.cast("Widow's Bite")
    const v = s.find('The Vision')!
    ok(s.g.has(v, 'deathtouch') && s.g.toughness(v) === 5, 'Widow\'s Bite: un modo senza lavoro di squadra')
    const s2 = scenario({ bf0: ['Swamp', 'Swamp', 'Wakandan Royal Guard'], hand0: ["Widow's Bite"], bf1: ['The Vision', 'Wakandan Drone Flock'] })
    // un bersaglio per ogni gruppo, nell'ordine: prima The Vision (tocco letale), poi lo Stormo (-2/-2)
    const seq = (s: S, names: string[]) => { let i = 0; s.auto = (d: Decision): Answer | undefined => { if (d.kind !== 'targets') return undefined; const o = d.options.find(x => x.label === names[i]); i++; return o ? [o.id] : undefined } }
    seq(s2, ['The Vision', 'Wakandan Drone Flock'])
    s2.cast("Widow's Bite")
    const v2 = s2.find('The Vision')!, f2 = s2.find('Wakandan Drone Flock')!
    ok(s2.g.has(v2, 'deathtouch') && s2.g.toughness(f2) === 1 && s2.g.power(f2) === 1, 'Widow\'s Bite: entrambi con lavoro di squadra')
    // regola 115.3: parole "target" diverse possono indicare la stessa creatura
    const s3 = scenario({ bf0: ['Swamp', 'Swamp', 'Wakandan Royal Guard'], hand0: ["Widow's Bite"], bf1: ['The Vision'] })
    seq(s3, ['The Vision', 'The Vision'])
    s3.cast("Widow's Bite")
    const v3 = s3.find('The Vision')!
    ok(s3.g.has(v3, 'deathtouch') && s3.g.toughness(v3) === 3, 'Widow\'s Bite: entrambi i modi sulla stessa creatura')
  })

  tryRun('Winter Soldier', () => {
    const s = scenario({ bf0: ['Plains', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Vibranium Energy Daggers'], gy0: ['Winter Soldier, Icy Assassin'] })
    prefer(s, ['Vibranium Energy Daggers'])
    s.activate('Winter Soldier, Icy Assassin', 0)
    const w = s.find('Winter Soldier, Icy Assassin')!
    ok(w.zone === 'battlefield' && w.counters.finality === 1 && s.g.power(w) === 6 && s.g.toughness(w) === 4, 'Winter Soldier: torna con finalità, Equipaggiamento assegnato (+2/+0 extra)')
  })

  tryRun('Wolverine', () => {
    const s = scenario({ bf0: ['Mountain', 'Mountain', 'Forest', 'Forest'], hand0: ['Wolverine, Fierce Fighter'], bf1: ['The Vision'] })
    prefer(s, ['The Vision'])
    s.cast('Wolverine, Fierce Fighter')
    const w = s.find('Wolverine, Fierce Fighter')!, v = s.find('The Vision')!
    ok(w.damage === 2 && v.damage === 3, 'Wolverine: combatte entrando')
    s.g.dealDamage(v, { kind: 'obj', id: w.id }, 4); s.resolveAll()
    ok(w.zone === 'battlefield' && w.damage === 4, 'Wolverine: il nuovo danno cura quello precedente')
  })

  tryRun('World War Hulk', () => {
    const s = scenario({ bf0: ['World War Hulk', 'Tony Stark'], hand0: ['Wolverine, Fierce Fighter', 'Truck Toss'] })
    const h = s.find('World War Hulk')!
    s.g.addCounters(h, 'lore', 1); s.resolveAll()
    const [wo, tt] = s.g.zoneObjs(0, 'hand')
    ok(s.g.canCast(0, wo) && !s.g.canCast(0, tt), 'WWH I: la prossima creatura rossa o verde è gratis (non le altre magie)')
    s.cast('Wolverine, Fierce Fighter')
    ok(s.find('Wolverine, Fierce Fighter')!.zone === 'battlefield' && !s.g.turnFlags['freeCast:0'], 'WWH I: lanciata gratis, poi l\'effetto finisce')
    prefer(s, ['Tony Stark'])
    s.g.addCounters(h, 'lore', 1); s.resolveAll()
    const t = s.find('Tony Stark')!
    ok(t.counters['+1/+1'] === 3, 'WWH II: tre +1/+1')
    s.g.addCounters(h, 'lore', 1); s.resolveAll()
    ok(s.g.power(t) === 8 && s.g.toughness(t) === 12 && s.g.has(t, 'trample'), 'WWH III: raddoppia forza e costituzione, travolgere')
    ok(s.find('World War Hulk')!.zone === 'graveyard', 'WWH: sacrificata dopo il III')
  })

  out.push(`\n${pass} OK, ${fail} FAIL`)
  return out.join('\n')
}
