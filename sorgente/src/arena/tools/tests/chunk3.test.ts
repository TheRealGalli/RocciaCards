/* Prove delle carte del blocco 3 (engine/cards/chunk3.ts). */
import { scenario } from '../scenario'
import type { Answer, Decision, PlayerId } from '../../engine/types'

export default function () {
  const out: string[] = []
  let pass = 0, fail = 0
  const ok = (c: boolean, m: string) => { if (c) pass++; else fail++; out.push(`${c ? 'OK  ' : 'FAIL'} ${m}`) }
  const test = (name: string, fn: () => void) => { try { fn() } catch (e) { fail++; out.push(`FAIL ${name}: eccezione ${(e as Error).stack ?? e}`) } }
  type S = ReturnType<typeof scenario>
  /* risponde ai bersagli scegliendo per nome; `all` = tutte le opzioni per i prompt che contengono la chiave */
  const picker = (s: S, byPrompt: Record<string, string[] | 'all' | 'none'>, other?: (d: Decision) => Answer | undefined) => {
    s.auto = (d: Decision) => {
      if (d.kind === 'targets' || d.kind === 'choose') {
        for (const [k, v] of Object.entries(byPrompt)) {
          if (!d.prompt.includes(k)) continue
          if (v === 'all') return d.options.map(o => o.id)
          if (v === 'none') return []
          const ids: number[] = []
          for (const n of v) {
            const o = d.options.find(o => !ids.includes(o.id) && (o.label === n || (o.target?.kind === 'player' && `p${o.target.p}` === n)))
            if (o) ids.push(o.id)
          }
          return ids
        }
      }
      return other?.(d)
    }
  }
  const zoneNames = (s: S, p: PlayerId, z: 'hand' | 'graveyard' | 'exile' | 'library') => s.g.zoneObjs(p, z).map(o => s.g.def(o).name)
  const bfNames = (s: S, p: PlayerId) => s.g.battlefield(p).map(o => s.g.def(o).name)

  test('Luke Cage', () => {
    const s = scenario({ bf0: ['Luke Cage, Power Man', 'Misty Knight, Hero for Hire'] })
    const luke = s.find('Luke Cage, Power Man')!, misty = s.find('Misty Knight, Hero for Hire')!
    s.g.emit({ t: 'attacks', attackers: [luke.id, misty.id], player: 0 }); s.resolveAll()
    ok(s.g.power(luke) === 2, 'Luke Cage: non si attiva se non attacca da solo')
    s.g.emit({ t: 'attacks', attackers: [luke.id], player: 0 }); s.resolveAll()
    ok(s.g.power(luke) === 4 && s.g.has(luke, 'indestructible'), 'Luke Cage: attacca da solo → 4/5 indistruttibile')
    ok(!s.g.destroy(luke), 'Luke Cage: non viene distrutto')
  })

  test('M.O.D.O.K.', () => {
    const s = scenario({ bf0: ['M.O.D.O.K.'], bf1: ['Madame Hydra'], lib0: ['Pym Particles'] })
    const hydra = s.find('Madame Hydra')!, m = s.find('M.O.D.O.K.')!
    ok(s.g.power(hydra) === 1 && s.g.toughness(hydra) === 2, 'MODOK: creature avversarie -1/-1')
    ok(s.g.power(m) === 2, 'MODOK: non si indebolisce da solo')
    s.activate('M.O.D.O.K.')
    ok(s.g.players[0].life === 17, 'MODOK: paga 3 vita')
    ok(zoneNames(s, 0, 'graveyard').includes('Pym Particles') && (m.counters['+1/+1'] ?? 0) === 1, 'MODOK: trama, scarta non terra → +1/+1')
    s.g.active = 1
    ok(!s.g.canActivate(0, m, s.g.abilitiesOf(m)[0]), 'MODOK: solo nel tuo turno')
  })

  test('Machinesmith Automaton', () => {
    const s = scenario({ bf0: ['Machinesmith Automaton'] })
    const a = s.find('Machinesmith Automaton')!
    s.g.createToken(0, 'Treasure', 1); s.resolveAll()
    s.g.createToken(1, 'Clue', 1); s.resolveAll()
    s.g.createToken(0, 'Soldier', 1); s.resolveAll()
    ok((a.counters['+1/+1'] ?? 0) === 1, 'Automaton: +1/+1 solo per un tuo artefatto')
  })

  test('Madame Hydra', () => {
    const s = scenario({ bf0: ['Madame Hydra', 'Swamp', 'Swamp', 'Swamp'], hand0: ['Ninja of the Hand', 'Stark Industries Executive'] })
    s.cast('Ninja of the Hand')
    ok(bfNames(s, 0).filter(n => n === 'Villain').length === 1, 'Madame Hydra: lanci un Cattivo → pedina Villain')
    const v = s.g.battlefield(0).find(o => s.g.def(o).name === 'Villain')!
    ok(s.g.has(v, 'menace') && s.g.power(v) === 2, 'Madame Hydra: Villain 2/1 con minaccia')
  })

  test('Misty Knight', () => {
    const s = scenario({ bf0: ['Misty Knight, Hero for Hire', 'Mountain', 'Mountain'], hand0: ['Island', 'Plains'] })
    s.g.players[0].discardsThisTurn = 1
    s.activate('Misty Knight, Hero for Hire')
    ok(s.g.players[0].hand.length === 3, 'Misty Knight: scarta 1 e pesca 2 (2 scarti nel turno)')
    ok(s.find('Misty Knight, Hero for Hire')!.tapped && s.g.battlefield(0).filter(o => o.tapped).length === 3, 'Misty Knight: costi pagati')
  })

  test('Mjölnir', () => {
    const s = scenario({ bf0: ['Luke Cage, Power Man', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], bf1: ['She-Hulk, Jade Defender'], hand0: ['Mjölnir, Hammer of Thor'] })
    picker(s, { 'Mjölnir': ['She-Hulk, Jade Defender'] })
    s.cast('Mjölnir, Hammer of Thor')
    ok(zoneNames(s, 1, 'graveyard').includes('She-Hulk, Jade Defender'), 'Mjölnir: 4 danni all\'ingresso')
    s.auto = undefined
    s.activate('Mjölnir, Hammer of Thor', 1)
    const mj = s.find('Mjölnir, Hammer of Thor')!, luke = s.find('Luke Cage, Power Man')!
    ok(mj.attachedTo === luke.id, 'Mjölnir: equipaggia degno {1}')
    s.g.dealDamage(luke, { kind: 'player', p: 1 }, 2)
    ok(s.g.players[1].life === 16, 'Mjölnir: raddoppia il danno della creatura equipaggiata')
    const s2 = scenario({ bf0: ['Mountain', 'Mountain', 'Mountain', 'Misty Knight, Hero for Hire'], bf1: ['Ninja of the Hand', 'Luke Cage, Power Man'], hand0: ['Mjölnir, Hammer of Thor'] })
    s2.activate('Mjölnir, Hammer of Thor', 0)
    ok(zoneNames(s2, 0, 'graveyard').includes('Mjölnir, Hammer of Thor'), 'Mjölnir: scartata come costo')
    ok(!bfNames(s2, 0).includes('Misty Knight, Hero for Hire') && !bfNames(s2, 1).includes('Ninja of the Hand') && bfNames(s2, 1).includes('Luke Cage, Power Man'), 'Mjölnir: 2 danni a ogni creatura')
  })

  test('Multiversal Incursion', () => {
    const s = scenario({ bf0: ['Luke Cage, Power Man', 'Ninja of the Hand', ...Array(7).fill('Island')], hand0: ['Multiversal Incursion'] })
    s.g.createToken(0, 'Soldier', 1); s.resolveAll()
    s.cast('Multiversal Incursion')
    const lukes = s.g.battlefield(0).filter(o => s.g.def(o).name === 'Luke Cage, Power Man')
    ok(lukes.length === 2 && lukes.some(o => o.token && !s.g.isLegendary(o)), 'Multiversal Incursion: copia non leggendaria di Luke Cage')
    ok(bfNames(s, 0).filter(n => n === 'Ninja of the Hand').length === 2, 'Multiversal Incursion: copia del Ninja')
    ok(bfNames(s, 0).filter(n => n === 'Soldier').length === 1, 'Multiversal Incursion: le pedine non vengono copiate')
  })

  test('Nick Fury', () => {
    const s = scenario({ bf0: ['Nick Fury, Agent of S.H.I.E.L.D.', 'Plains', 'Island', 'Swamp', 'Mountain', 'Forest'], lib0: ['Island', 'Luke Cage, Power Man', 'Pym Particles'] })
    picker(s, { 'Nick Fury': ['Luke Cage, Power Man'] })
    s.activate('Nick Fury, Agent of S.H.I.E.L.D.')
    const n = s.find('Nick Fury, Agent of S.H.I.E.L.D.')!
    ok(s.g.power(n) === 4, 'Nick Fury: due segnalini +1/+1')
    ok(bfNames(s, 0).includes('Luke Cage, Power Man'), 'Nick Fury: mette in campo un Eroe dalle prime 7')
    const lib = zoneNames(s, 0, 'library')
    ok(lib.length === 32 && lib.slice(-6).includes('Pym Particles'), 'Nick Fury: le altre 6 in fondo')
    ok(!s.g.canActivate(0, n, s.g.abilitiesOf(n)[0]), 'Nick Fury: power-up una sola volta')
  })

  test('Night Nurse', () => {
    const s = scenario({ bf0: ['Plains', 'Plains'], hand0: ['Night Nurse, Healer of Heroes'], gy0: ['Misty Knight, Hero for Hire', 'Luke Cage, Power Man', 'Pym Particles'] })
    s.find('Misty Knight, Hero for Hire')!.enteredTurn = -1
    let cands: string[] = []
    s.auto = d => { if (d.kind === 'targets' && d.prompt.includes('Night Nurse')) cands = d.options.map(o => o.label); return undefined }
    s.cast('Night Nurse, Healer of Heroes')
    ok(cands.length === 1 && cands[0] === 'Luke Cage, Power Man', 'Night Nurse: solo permanenti finiti nel cimitero in questo turno')
    ok(zoneNames(s, 0, 'hand').includes('Luke Cage, Power Man'), 'Night Nurse: torna in mano')
  })

  test('Ninja of the Hand', () => {
    const s = scenario({ bf0: ['Ninja of the Hand', ...Array(5).fill('Swamp')], hand1: ['Island', 'Island'] })
    s.activate('Ninja of the Hand')
    ok(s.g.players[1].hand.length === 1, 'Ninja: l\'avversario scarta')
    ok(s.g.power(s.find('Ninja of the Hand')!) === 3, 'Ninja: +1/+1')
  })

  test('Okoye', () => {
    const s = scenario({ bf0: ['Plains', 'Plains', 'Plains', 'Plains'], hand0: ['Okoye, Dora Milaje Leader'] })
    s.cast('Okoye, Dora Milaje Leader')
    const sol = s.g.battlefield(0).filter(o => s.g.def(o).name === 'Soldier')
    ok(sol.length === 2, 'Okoye: due Soldier')
    s.g.combat = { attackers: [sol[0].id, s.find('Okoye, Dora Milaje Leader')!.id], defender: 1, blocks: new Map(), blocked: new Set(), firstStrikeDone: false, dealtFirst: new Set() }
    ok(s.g.has(sol[0], 'first strike') && !s.g.has(sol[1], 'first strike') && !s.g.has(s.find('Okoye, Dora Milaje Leader')!, 'first strike'), 'Okoye: solo le pedine attaccanti hanno attacco improvviso')
  })

  test('Panther Pounce', () => {
    const s = scenario({ bf0: ['Plains', 'Luke Cage, Power Man'], hand0: ['Panther Pounce'] })
    const luke = s.find('Luke Cage, Power Man')!; luke.tapped = true
    picker(s, { 'indaga': ['p0'] })
    s.cast('Panther Pounce')
    ok(bfNames(s, 0).includes('Clue'), 'Panther Pounce: indaga')
    ok(!luke.tapped && s.g.power(luke) === 3 && s.g.has(luke, 'flying'), 'Panther Pounce: +1/+0, volare, stappata')
  })

  test('Patriot', () => {
    const s = scenario({ bf0: ['Patriot, Shield Wielder', 'Luke Cage, Power Man', 'Plains', 'Plains'] })
    let cands: string[] = []
    s.auto = d => { if (d.kind === 'targets') cands = d.options.map(o => o.label); return undefined }
    s.activate('Patriot, Shield Wielder')
    const luke = s.find('Luke Cage, Power Man')!
    ok(!cands.includes('Patriot, Shield Wielder'), 'Patriot: "un\'altra" creatura')
    ok(s.g.power(luke) === 4 && s.g.has(luke, 'hexproof') && s.find('Patriot, Shield Wielder')!.tapped, 'Patriot: +2/+0 e anti-malocchio')
  })

  test('Photon Blast Barrage', () => {
    const s = scenario({ bf0: ['Mountain', 'Mountain', 'Mountain', 'Mountain'], bf1: ['Madame Hydra'], hand0: ['Photon Blast Barrage'] })
    s.cast('Photon Blast Barrage')   // X = 2 (massimo)
    ok(zoneNames(s, 1, 'graveyard').includes('Madame Hydra'), 'Photon Blast Barrage: X=2 → 3 danni in totale (originale + 2 copie)')
    ok(zoneNames(s, 0, 'graveyard').includes('Photon Blast Barrage') && s.g.stack.length === 0, 'Photon Blast Barrage: al cimitero, pila vuota')
    const s2 = scenario({ bf0: ['Mountain', 'Mountain'], bf1: ['Madame Hydra'], hand0: ['Photon Blast Barrage'] })
    s2.cast('Photon Blast Barrage')
    ok(s2.find('Madame Hydra')!.damage === 1, 'Photon Blast Barrage: X=0 → nessuna copia')
  })

  test('Punishing Punch', () => {
    const s = scenario({ bf0: ['Forest', 'Luke Cage, Power Man'], bf1: ['Madame Hydra'], hand0: ['Punishing Punch'], gy0: ['Ninja of the Hand', 'Misty Knight, Hero for Hire'] })
    ok(s.g.canCast(0, s.g.zoneObjs(0, 'hand')[0]), 'Punishing Punch: costa {2} in meno con 2 creature nel cimitero')
    s.cast('Punishing Punch')
    ok(zoneNames(s, 1, 'graveyard').includes('Madame Hydra') && s.find('Luke Cage, Power Man')!.damage === 0, 'Punishing Punch: 2×forza, a senso unico')
    const s2 = scenario({ bf0: ['Forest', 'Luke Cage, Power Man'], bf1: ['Madame Hydra'], hand0: ['Punishing Punch'], gy0: ['Ninja of the Hand'] })
    ok(!s2.g.canCast(0, s2.g.zoneObjs(0, 'hand')[0]), 'Punishing Punch: prezzo pieno con 1 creatura nel cimitero')
  })

  test('Pym Particles', () => {
    const s = scenario({ bf0: ['Island', 'Luke Cage, Power Man'], bf1: ['Madame Hydra'], hand0: ['Pym Particles'] })
    s.cast('Pym Particles')
    const luke = s.find('Luke Cage, Power Man')!
    ok(s.g.has(luke, 'vigilance') && !s.g.canBlock(s.find('Madame Hydra')!, luke), 'Pym Particles: vigilanza e imbloccabile')
    ok(s.g.players[0].hand.length === 1, 'Pym Particles: pesca una carta')
  })

  test('Quicksilver', () => {
    const s = scenario({ bf0: ['Quicksilver, Brash Blur', ...Array(5).fill('Mountain')] })
    const q = s.find('Quicksilver, Brash Blur')!
    ok(!!s.g.script(q).startInPlay && s.g.has(q, 'haste'), 'Quicksilver: può iniziare in campo, rapidità')
    s.activate('Quicksilver, Brash Blur')
    ok(s.g.power(q) === 2 && s.g.has(q, 'double strike'), 'Quicksilver: +1/+1 e doppio attacco')
  })

  test('Red Guardian', () => {
    const s = scenario({ bf0: ['Plains', 'Plains', 'Plains'], bf1: ['Madame Hydra', 'Ninja of the Hand'], hand0: ['Red Guardian, Super-Soldier'] })
    s.find('Madame Hydra')!.dealtDamageTurn = s.g.turnNo
    s.find('Ninja of the Hand')!.dealtDamageTurn = s.g.turnNo - 1
    s.cast('Red Guardian, Super-Soldier')
    ok(zoneNames(s, 1, 'graveyard').includes('Madame Hydra') && bfNames(s, 1).includes('Ninja of the Hand'), 'Red Guardian: distrugge solo chi ha inflitto danni in questo turno')
  })

  test('Repulsor Blast', () => {
    const s = scenario({ bf0: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Luke Cage, Power Man'], bf1: ['She-Hulk, Jade Defender'], hand0: ['Repulsor Blast'] })
    picker(s, { 'Repulsor': ['She-Hulk, Jade Defender'], 'Lavoro di squadra': ['Luke Cage, Power Man'] })
    s.cast('Repulsor Blast')
    ok(zoneNames(s, 1, 'graveyard').includes('She-Hulk, Jade Defender') && s.g.players[1].life === 18, 'Repulsor Blast: 5 danni e 2 al controllore con lavoro di squadra')
    ok(s.find('Luke Cage, Power Man')!.tapped, 'Repulsor Blast: Luke tappato per il lavoro di squadra')
    const s2 = scenario({ bf0: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Luke Cage, Power Man'], bf1: ['She-Hulk, Jade Defender'], hand0: ['Repulsor Blast'] })
    picker(s2, { 'Repulsor': ['She-Hulk, Jade Defender'] }, d => (d.kind === 'yesno' ? false : undefined))
    s2.cast('Repulsor Blast')
    ok(s2.g.players[1].life === 20 && !s2.find('Luke Cage, Power Man')!.tapped, 'Repulsor Blast: senza lavoro di squadra niente danno al giocatore')
  })

  test('Restorative Technique', () => {
    const s = scenario({ bf0: ['Forest', 'Forest', 'Forest', 'Luke Cage, Power Man'], hand0: ['Restorative Technique'], lib0: ['Forest'] })
    picker(s, { 'Restorative Technique: +1/+1': ['Luke Cage, Power Man'], 'terra base': ['Forest'] })
    s.cast('Restorative Technique')
    ok(s.g.players[0].life === 22, 'Restorative Technique: +2 vita')
    ok(s.g.battlefield(0).filter(o => s.g.isType(o, 'Land')).length === 4 && s.g.battlefield(0).filter(o => s.g.isType(o, 'Land') && o.tapped).length === 4, 'Restorative Technique: terra base in campo tappata')
    ok((s.find('Luke Cage, Power Man')!.counters['+1/+1'] ?? 0) === 1, 'Restorative Technique: +1/+1')
  })

  test('Rewrite History', () => {
    const s = scenario({ bf0: ['Rewrite History', 'Luke Cage, Power Man', 'Misty Knight, Hero for Hire'], gy0: ['Pym Particles', 'Team Tactics', 'Ninja of the Hand'] })
    const rh = s.find('Rewrite History')!
    s.g.tap(s.find('Luke Cage, Power Man')!, 'attack'); s.g.tap(s.find('Misty Knight, Hero for Hire')!, 'attack'); s.resolveAll()
    ok(rh.counters.plan === 1 && s.g.players[0].drawsThisTurn === 1 && zoneNames(s, 0, 'graveyard').length === 4, 'Rewrite History: un solo innesco per un gruppo, pesca e scarta')
    rh.counters.plan = 3
    for (const o of s.g.battlefield(0)) o.tapped = false
    picker(s, { 'Rewrite History: fino a due': 'all' })
    s.g.tap(s.find('Luke Cage, Power Man')!); s.resolveAll()
    ok(!bfNames(s, 0).includes('Rewrite History'), 'Rewrite History: quarto segnalino → sacrificata')
    const h = zoneNames(s, 0, 'hand')
    ok(h.includes('Pym Particles') && h.includes('Team Tactics') && !h.includes('Ninja of the Hand'), 'Rewrite History: riprende due istantanei/stregonerie')
  })

  test('Robot Domination', () => {
    const s = scenario({ bf0: ['Robot Domination', 'Luke Cage, Power Man', 'Misty Knight, Hero for Hire', 'Ninja of the Hand'] })
    const rd = s.find('Robot Domination')!
    s.g.destroy(s.find('Luke Cage, Power Man')!); s.g.destroy(s.find('Misty Knight, Hero for Hire')!); s.resolveAll()
    ok(rd.counters.plan === 1 && s.g.players[0].life === 19 && s.g.players[0].hand.length === 1, 'Robot Domination: un innesco per gruppo: pesca, -1 vita, piano')
    rd.counters.plan = 2
    s.g.destroy(s.find('Ninja of the Hand')!); s.resolveAll()
    ok(!bfNames(s, 0).includes('Robot Domination') && bfNames(s, 0).filter(n => n === 'Robot').length === 3, 'Robot Domination: terzo segnalino → tre Robot')
    s.g.createToken(0, 'Soldier'); s.resolveAll()
  })

  test('S.H.I.E.L.D. Flying Car', () => {
    const s = scenario({ bf0: ['Island', 'Island', 'Island', 'Luke Cage, Power Man'], hand0: ['S.H.I.E.L.D. Flying Car'] })
    picker(s, { 'Flying Car': ['Luke Cage, Power Man'] })
    s.cast('S.H.I.E.L.D. Flying Car')
    ok(zoneNames(s, 0, 'exile').includes('Luke Cage, Power Man'), 'Flying Car: esilia la creatura')
    const car = s.find('S.H.I.E.L.D. Flying Car')!
    ok(s.g.has(car, 'flying') && !s.g.isCreature(car), 'Flying Car: veicolo volante, non creatura')
    s.run(s.g.runStep('end')); s.resolveAll()
    ok(bfNames(s, 0).includes('Luke Cage, Power Man'), 'Flying Car: torna nella sottofase finale')
  })

  test('S.H.I.E.L.D. Helicarrier', () => {
    const s = scenario({ bf0: ['Island', 'Island', 'Island', 'Island'], hand0: ['S.H.I.E.L.D. Helicarrier'] })
    s.cast('S.H.I.E.L.D. Helicarrier')
    ok(bfNames(s, 0).filter(n => n === 'Soldier').length === 2, 'Helicarrier: due Soldier')
  })

  test('Scientist Supreme of A.I.M.', () => {
    const s = scenario({ bf0: ['Scientist Supreme of A.I.M.', 'Machinesmith Automaton'] })
    s.g.createToken(0, 'Treasure')
    s.run(s.g.stateBased())   // l'innesco dell'Automaton va in pila
    ok(s.g.stack.length === 1, 'Scientist Supreme: innesco di artefatto in pila')
    s.activate('Scientist Supreme of A.I.M.')
    ok((s.find('Machinesmith Automaton')!.counters['+1/+1'] ?? 0) === 2 && s.g.players[0].life === 18, 'Scientist Supreme: copia l\'innesco, paga 2 vita')
    s.g.createToken(0, 'Treasure'); s.run(s.g.stateBased())
    const sc = s.find('Scientist Supreme of A.I.M.')!
    ok(!s.g.canActivate(0, sc, s.g.abilitiesOf(sc)[0]), 'Scientist Supreme: una volta per turno')
  })

  test('She-Hulk', () => {
    const s = scenario({ bf0: ['She-Hulk, Jade Defender', ...Array(6).fill('Forest')], bf1: ['Mjölnir, Hammer of Thor'] })
    picker(s, { 'She-Hulk': ['Mjölnir, Hammer of Thor'] })
    s.activate('She-Hulk, Jade Defender')
    ok(zoneNames(s, 1, 'graveyard').includes('Mjölnir, Hammer of Thor') && s.g.power(s.find('She-Hulk, Jade Defender')!) === 5, 'She-Hulk: distrugge un artefatto e +1/+1')
  })

  test('Shuri', () => {
    const s = scenario({ bf0: ['Shuri, Wakandan Inventor', 'Mountain', 'Mountain', 'Mountain'], hand0: ['Mjölnir, Hammer of Thor'] })
    ok(s.g.canCast(0, s.g.zoneObjs(0, 'hand')[0]), 'Shuri: gli artefatti costano {1} in meno')
    const s2 = scenario({ bf0: ['Shuri, Wakandan Inventor', 'Island'] })
    const clue = s2.g.createToken(0, 'Clue')[0]; s2.g.createToken(0, 'Treasure'); s2.resolveAll()
    picker(s2, { 'diventa una copia': ['Clue'], 'da copiare': ['Treasure'] })
    s2.activate('Shuri, Wakandan Inventor')
    ok(s2.g.def(clue).name === 'Treasure', 'Shuri: l\'artefatto diventa una copia')
    s2.run(s2.g.runStep('end')); s2.resolveAll()
    ok(s2.g.def(clue).name === 'Treasure', 'Shuri: nella sottofase finale è ancora una copia')
    for (const fn of s2.g.cleanupFns.splice(0)) fn()   // sottofase di pulizia
    ok(s2.g.def(clue).name === 'Clue', 'Shuri: la copia finisce nella pulizia')
  })

  test('Speed', () => {
    const s = scenario({ bf0: ['Speed, Young Avenger', 'Mountain', 'Mountain', 'Mountain'], hand0: ['Team Tactics'] })
    s.auto = d => (d.kind === 'yesno' && d.prompt.includes('Lavoro') ? false : undefined)
    s.cast('Team Tactics')
    const sp = s.find('Speed, Young Avenger')!
    ok(s.g.flags(sp).onlyHasteBlock && s.g.has(sp, 'double strike'), 'Speed: paga {1} → bloccabile solo da creature con rapidità')
    ok(s.g.battlefield(0).filter(o => o.tapped).length === 3, 'Speed: {1} pagato')
  })

  test('Stark Industries Executive', () => {
    const s = scenario({ bf0: ['Stark Industries Executive', 'Mountain', 'Mountain'] })
    s.activate('Stark Industries Executive')
    ok(bfNames(s, 0).includes('Treasure'), 'Stark Executive: crea un Treasure')
  })

  test('Stature', () => {
    const s = scenario({ bf0: ['Stature, Size Shifter', 'Island', 'Island', 'Island', 'Island'] })
    const st = s.find('Stature, Size Shifter')!
    ok(s.g.flags(st).unblockable, 'Stature: imbloccabile con forza 1')
    s.activate('Stature, Size Shifter')
    ok(s.g.power(st) === 3 && !s.g.flags(st).unblockable, 'Stature: X=2 segnalini, ora bloccabile')
  })

  test('Storm', () => {
    const s = scenario({ bf0: ['Storm, Windrider', 'Luke Cage, Power Man', 'Plains', 'Plains'], bf1: ['M.O.D.O.K.', 'Ninja of the Hand'], hand0: ['Take Up the Shield'] })
    const luke = s.find('Luke Cage, Power Man')!, modok = s.find('M.O.D.O.K.')!, ninja = s.find('Ninja of the Hand')!
    ok(!s.g.canBlock(modok, luke) && s.g.canBlock(ninja, luke), 'Storm: le creature volanti non possono bloccare le tue')
    s.g.active = 1
    ok(!s.g.canAttack(modok, 0) && s.g.canAttack(ninja, 0), 'Storm: le creature volanti non possono attaccarti')
    s.g.active = 0
    picker(s, { 'Take Up': ['Luke Cage, Power Man'] })
    s.cast('Take Up the Shield')
    ok(s.g.has(luke, 'flying'), 'Storm: la creatura bersaglio ottiene volare')
  })

  test('Super Villain Lockup', () => {
    const s = scenario({ bf0: ['Plains', 'Plains'], bf1: ['Luke Cage, Power Man', 'Madame Hydra'], hand0: ['Super Villain Lockup'] })
    s.find('Luke Cage, Power Man')!.tapped = true
    let cands: string[] = []
    s.auto = d => { if (d.kind === 'targets') cands = d.options.map(o => o.label); return undefined }
    s.cast('Super Villain Lockup')
    ok(cands.length === 1 && zoneNames(s, 1, 'exile').includes('Luke Cage, Power Man'), 'Lockup: esilia una creatura tappata')
    s.g.destroy(s.find('Super Villain Lockup')!); s.resolveAll()
    ok(bfNames(s, 1).includes('Luke Cage, Power Man'), 'Lockup: torna quando Lockup lascia il campo')
  })

  test('Super-Skrull', () => {
    const s = scenario({ bf0: ['Super-Skrull', ...Array(5).fill('Island'), 'Plains', 'Forest', 'Mountain'], bf1: ['Madame Hydra'] })
    const sk = s.find('Super-Skrull')!
    const untap = () => { for (const o of s.g.battlefield(0)) o.tapped = false }
    s.activate('Super-Skrull', 0); untap()
    const wall = s.g.battlefield(0).find(o => s.g.def(o).name === 'Wall')
    ok(!!wall && s.g.toughness(wall) === 4 && s.g.has(wall, 'defender'), 'Super-Skrull: Wall 0/4 con difensore')
    s.activate('Super-Skrull', 1); untap()
    ok(s.g.power(sk) === 8 && s.g.toughness(sk) === 9, 'Super-Skrull: +4/+4')
    picker(s, { 'Super-Skrull: 4': ['Madame Hydra'], 'quattro': ['p0'] })
    s.activate('Super-Skrull', 2); untap()
    ok(zoneNames(s, 1, 'graveyard').includes('Madame Hydra'), 'Super-Skrull: 4 danni')
    s.activate('Super-Skrull', 3)
    ok(s.g.players[0].hand.length === 4, 'Super-Skrull: pesca quattro carte')
  })

  test('Super-Soldier Serum', () => {
    const s = scenario({ bf0: ['Luke Cage, Power Man', 'Mjölnir, Hammer of Thor', 'Plains', 'Plains'], hand0: ['Super-Soldier Serum'] })
    s.cast('Super-Soldier Serum')
    const luke = s.find('Luke Cage, Power Man')!
    ok(s.g.power(luke) === 4 && s.g.toughness(luke) === 7 && s.g.has(luke, 'first strike') && s.g.has(luke, 'vigilance') && s.g.hasSub(luke, 'Soldier') && s.g.isLegendary(luke), 'Serum: +2/+2, attacco improvviso, vigilanza, Soldier leggendario')
    picker(s, { 'Equipaggiamenti': 'all' })
    s.g.emit({ t: 'attacks', attackers: [luke.id], player: 0 }); s.resolveAll()
    ok(s.find('Mjölnir, Hammer of Thor')!.attachedTo === luke.id, 'Serum: attacca → assegna gli Equipaggiamenti')
  })

  test('Take Up the Shield', () => {
    const s = scenario({ bf0: ['Plains', 'Plains', 'Luke Cage, Power Man'], hand0: ['Take Up the Shield'] })
    s.cast('Take Up the Shield')
    const l = s.find('Luke Cage, Power Man')!
    ok(s.g.power(l) === 3 && s.g.has(l, 'lifelink') && s.g.has(l, 'indestructible'), 'Take Up the Shield: +1/+1, legame vitale, indistruttibile')
  })

  test('Team Tactics', () => {
    const s = scenario({ bf0: ['Mountain', 'Mountain', 'Luke Cage, Power Man', 'Misty Knight, Hero for Hire'], hand0: ['Team Tactics'] })
    picker(s, { 'Team Tactics': ['Luke Cage, Power Man'], 'Lavoro di squadra': ['Misty Knight, Hero for Hire'] })
    s.cast('Team Tactics')
    const l = s.find('Luke Cage, Power Man')!
    ok(s.g.has(l, 'double strike') && s.g.has(l, 'trample') && s.find('Misty Knight, Hero for Hire')!.tapped, 'Team Tactics: con lavoro di squadra doppio attacco e travolgere')
    const s2 = scenario({ bf0: ['Mountain', 'Mountain', 'Luke Cage, Power Man'], hand0: ['Team Tactics'] })
    s2.auto = d => (d.kind === 'yesno' ? false : undefined)
    s2.cast('Team Tactics')
    const l2 = s2.find('Luke Cage, Power Man')!
    ok(s2.g.has(l2, 'double strike') && !s2.g.has(l2, 'trample'), 'Team Tactics: senza lavoro di squadra solo doppio attacco')
  })

  test('Thanos', () => {
    const s = scenario({ bf0: ['Thanos, the Mad Titan', 'Dark Fortress', 'Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Night Nurse, Healer of Heroes'], bf1: ['Luke Cage, Power Man', 'Quicksilver, Brash Blur', 'Misty Knight, Hero for Hire'] })
    s.g.createToken(1, 'Soldier'); s.resolveAll()
    s.auto = d => (d.kind === 'choose' && d.prompt.includes('Thanos') ? [1] : undefined)
    s.activate('Thanos, the Mad Titan')
    const th = s.find('Thanos, the Mad Titan')!
    ok(s.g.power(th) === 6, 'Thanos: due +1/+1')
    ok(bfNames(s, 1).join() === 'Quicksilver, Brash Blur' && !bfNames(s, 0).includes('Night Nurse, Healer of Heroes'), 'Thanos: pari → distrugge MV 4, 2, 2 e la pedina (0), resta MV 1')
  })

  return `${out.join('\n')}\n\n${pass} OK, ${fail} FAIL`
}
