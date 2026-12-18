/* Verifica: le pedine artefatto (Treasure, Clue, Food, Sturdy Shield, Doombot, Robot) sono artefatti veri per ogni carta che parla di artefatti. */
import { scenario } from '../scenario'
import type { Answer, Decision, Obj } from '../../engine/types'

type S = ReturnType<typeof scenario>

/* risponde a bersagli/scelte prendendo le opzioni indicate (per id oggetto o per etichetta) */
function pick(s: S, want: (number | string)[], kinds: Decision['kind'][] = ['targets', 'choose']) {
  s.auto = (d: Decision): Answer | undefined => {
    if (!kinds.includes(d.kind) || (d.kind !== 'targets' && d.kind !== 'choose')) return undefined
    const ids: number[] = []
    for (const w of want) {
      const o = d.options.find(x => !ids.includes(x.id) && (typeof w === 'number' ? (x.id === w || (x as { obj?: number }).obj === w) : x.label === w))
      if (o && ids.length < d.max) ids.push(o.id)
    }
    return ids.length >= d.min && ids.length ? ids : undefined
  }
}
const targetOptions = (s: S, d: Decision) => (d.kind === 'targets' || d.kind === 'choose') ? d.options.map(o => (o as { obj?: number }).obj ?? o.id) : []

export default function () {
  const out: string[] = []
  let pass = 0, fail = 0
  const ok = (c: boolean, m: string) => { if (c) pass++; else fail++; out.push(`${c ? 'OK  ' : 'FAIL'} ${m}`) }
  const tryRun = (name: string, f: () => void) => { try { f() } catch (e) { fail++; out.push(`FAIL ${name}: eccezione ${(e as Error).stack?.split('\n').slice(0, 3).join(' | ')}`) } }
  const live = (s: S, o: Obj) => s.g.battlefield().some(x => x.id === o.id)

  tryRun('Tipi delle pedine', () => {
    const s = scenario({})
    for (const n of ['Treasure', 'Clue', 'Food', 'Sturdy Shield', 'Doombot', 'Robot']) {
      const t = s.g.createToken(0, n)[0]
      ok(s.g.isType(t, 'Artifact') && t.token, `Tipi: ${n} è un artefatto pedina`)
    }
  })

  tryRun('Treasure mana', () => {
    const s = scenario({ hand0: ['Hydraulic Helper'] })
    const t = s.g.createToken(0, 'Treasure')[0]
    const h = s.g.zoneObjs(0, 'hand')[0]
    ok(!s.g.canCast(0, h), 'Treasure: da solo non paga {1}{U}')
    const s2 = scenario({ bf0: ['Island'], hand0: ['Hydraulic Helper'] })
    const t2 = s2.g.createToken(0, 'Treasure')[0]
    s2.cast('Hydraulic Helper')
    ok(s2.find('Hydraulic Helper')?.zone === 'battlefield' && !live(s2, t2), 'Treasure: creato in questo turno paga subito ed è sacrificato')
    const s3 = scenario({ bf0: ['Island'], hand0: ['Hydraulic Helper'] })
    const t3 = s3.g.createToken(0, 'Treasure', 1, { tapped: true })[0]
    ok(!s3.g.canCast(0, s3.g.zoneObjs(0, 'hand')[0]), 'Treasure: tappato non dà mana')
    void t; void t3
  })

  tryRun('Iron Man, Master of Machines', () => {
    const s = scenario({ bf0: ['Iron Man, Master of Machines'] })
    const im = s.find('Iron Man, Master of Machines')!
    const base = s.g.power(im)
    s.g.createToken(0, 'Treasure'); s.g.createToken(0, 'Clue'); s.g.createToken(0, 'Food'); s.g.createToken(0, 'Sturdy Shield'); s.resolveAll()
    ok(s.g.power(im) === base + 4, `Iron Man: +1/+0 per ogni pedina artefatto (${base} → ${s.g.power(im)})`)
    s.g.createToken(1, 'Treasure'); s.resolveAll()
    ok(s.g.power(im) === base + 4, 'Iron Man: i Tesori avversari non contano')
    const hand = s.g.players[0].hand.length
    s.g.emit({ t: 'attacks', attackers: [im.id], player: 0 }); s.resolveAll()
    ok(s.g.players[0].hand.length === hand + 1, 'Iron Man: un Tesoro entrato in questo turno fa pescare quando attacca')
    // Tesoro usato per pagare: Iron Man perde il bonus
    const s2 = scenario({ bf0: ['Iron Man, Master of Machines'], hand0: ['Hydraulic Helper'], bf1: [] })
    s2.g.createToken(0, 'Treasure'); s2.g.createToken(0, 'Treasure'); s2.resolveAll()
    const im2 = s2.find('Iron Man, Master of Machines')!
    const p2 = s2.g.power(im2)
    s2.cast('Hydraulic Helper')
    ok(s2.g.power(im2) === p2 - 2 + 1, 'Iron Man: due Tesori sacrificati per Hydraulic Helper → -2, +1 per Helper')
  })

  tryRun('Machinesmith Automaton', () => {
    const s = scenario({ bf0: ['Machinesmith Automaton'] })
    const m = s.find('Machinesmith Automaton')!
    s.g.createToken(0, 'Treasure'); s.resolveAll()
    s.g.createToken(0, 'Clue'); s.resolveAll()
    s.g.createToken(0, 'Doombot'); s.resolveAll()
    ok((m.counters['+1/+1'] ?? 0) === 3, 'Machinesmith: +1/+1 per Treasure, Clue, Doombot')
    s.g.createToken(1, 'Treasure'); s.resolveAll()
    ok((m.counters['+1/+1'] ?? 0) === 3, 'Machinesmith: non per pedine avversarie')
  })

  tryRun('HYDRA Assault Robot', () => {
    const s = scenario({ bf0: ['HYDRA Assault Robot'] })
    s.g.createToken(0, 'Clue'); s.resolveAll()
    ok(s.g.players[1].life === 19, 'HYDRA Assault Robot: un Indizio entra → 1 danno')
    s.g.createToken(0, 'Treasure', 2); s.resolveAll()
    ok(s.g.players[1].life === 17, 'HYDRA Assault Robot: due Tesori → 2 danni')
  })

  tryRun('Ultron / Mighty Thor (non pedina)', () => {
    const s = scenario({ bf0: ['Ultron, Artificial Malevolence', 'Island', 'Island'] })
    s.g.createToken(0, 'Treasure'); s.resolveAll()
    ok(s.g.battlefield(0).filter(o => o.def.name === 'Treasure' || s.g.def(o).name === 'Treasure').length === 1 && s.g.battlefield(0).every(o => !o.tapped), 'Ultron: una pedina Tesoro non innesca la copia')
    const t = scenario({ bf0: ['The Mighty Thor, Jane Foster'] })
    const tr = t.g.createToken(1, 'Treasure')[0]
    t.resolveAll()
    let opts: number[] = []
    t.auto = (d) => { if (d.kind === 'targets') opts = targetOptions(t, d); return undefined }
    t.g.emit({ t: 'attacks', attackers: [t.find('The Mighty Thor, Jane Foster')!.id], player: 0 }); t.resolveAll()
    ok(!opts.includes(tr.id) && live(t, tr), 'Mighty Thor: un Tesoro (pedina) non è bersaglio valido')
  })

  tryRun('Bullseye', () => {
    const s = scenario({ bf0: ['Bullseye, Death Dealer', 'Swamp', 'Swamp', 'Swamp'] })
    const tr = s.g.createToken(0, 'Clue')[0]
    pick(s, [tr.id, 'Bot'])
    s.activate('Bullseye, Death Dealer', 0)
    ok(!live(s, tr) && s.g.players[1].life === 18, 'Bullseye: sacrifica un Indizio come costo, 2 danni')
    // 2 terre + 1 Tesoro: il Tesoro non può essere insieme mana e sacrificio
    const s2 = scenario({ bf0: ['Bullseye, Death Dealer', 'Swamp', 'Swamp'] })
    s2.g.createToken(0, 'Treasure')
    const b = s2.find('Bullseye, Death Dealer')!
    ok(!s2.g.canActivate(0, b, s2.g.abilitiesOf(b)[0]), 'Bullseye: 2 terre + 1 Tesoro, mano vuota → non attivabile')
    const s3 = scenario({ bf0: ['Bullseye, Death Dealer', 'Swamp', 'Swamp', 'Swamp'] })
    const t3 = s3.g.createToken(0, 'Treasure')[0]
    pick(s3, [t3.id, 'Bot'])
    s3.activate('Bullseye, Death Dealer', 0)
    ok(!live(s3, t3) && s3.g.players[1].life === 18 && s3.g.battlefield(0).filter(o => o.tapped).length === 4, 'Bullseye: sacrifica il Tesoro come costo e paga {3} con le terre')
    // ingresso
    const s4 = scenario({ bf0: ['Swamp', 'Swamp', 'Mountain'], hand0: ['Bullseye, Death Dealer'] })
    const f4 = s4.g.createToken(0, 'Food')[0]
    pick(s4, [f4.id, 'Bot'])
    s4.cast('Bullseye, Death Dealer')
    ok(!live(s4, f4) && s4.g.players[1].life === 18, 'Bullseye: entrando sacrifica un Cibo per 2 danni')
  })

  tryRun("K'un-Lun Warrior", () => {
    const s = scenario({ bf0: ['Mountain', 'Mountain'], hand0: ["K'un-Lun Warrior"] })
    const f = s.g.createToken(0, 'Food')[0]
    pick(s, ['Sacrifica un artefatto', f.id])
    const hand = s.g.players[0].hand.length
    s.cast("K'un-Lun Warrior")
    ok(!live(s, f) && s.g.players[0].hand.length === hand, "K'un-Lun: sacrifica un Cibo e pesca (mano -1 +1)")
  })

  tryRun('Castle Doom', () => {
    const s = scenario({ bf0: ['Castle Doom', 'Swamp', 'Swamp', 'Swamp'] })
    const t = s.g.createToken(0, 'Treasure')[0]
    s.activate('Castle Doom', 2)
    ok(!live(s, t) && s.g.battlefield(0).some(o => s.g.def(o).name === 'Doombot'), 'Castle Doom: sacrifica un Tesoro → Doombot')
    const s2 = scenario({ bf0: ['Castle Doom', 'Swamp', 'Swamp'] })
    s2.g.createToken(0, 'Treasure')
    const c = s2.find('Castle Doom')!
    ok(!s2.g.canActivate(0, c, s2.g.abilitiesOf(c)[2]), 'Castle Doom: 2 terre + 1 Tesoro solo → non basta')
  })

  tryRun('Improvvisare con pedine', () => {
    const s = scenario({ bf0: ['Island', 'Island', 'Island'], hand0: ['Arc Reactor'] })
    const c = s.g.createToken(0, 'Clue')[0], f = s.g.createToken(0, 'Food')[0]
    s.cast('Arc Reactor')
    ok(s.find('Arc Reactor')?.zone === 'battlefield' && live(s, c) && live(s, f) && c.tapped && f.tapped, 'Improvvisare: Indizio e Cibo tappati per Arc Reactor, restano in campo')
    const s2 = scenario({ bf0: ['Island', 'Island', 'Island'], hand0: ['Arc Reactor'] })
    s2.g.createToken(0, 'Clue', 1, { tapped: true }); s2.g.createToken(0, 'Sturdy Shield')
    ok(!s2.g.canCast(0, s2.g.zoneObjs(0, 'hand')[0]), 'Improvvisare: un Indizio tappato non improvvisa')
    // Indizio tappato si può comunque sacrificare (non ha {T})
    const s3 = scenario({ bf0: ['Island', 'Island'] })
    const c3 = s3.g.createToken(0, 'Clue', 1, { tapped: true })[0]
    const h3 = s3.g.players[0].hand.length
    s3.activate('Clue', 0)
    ok(!live(s3, c3) && s3.g.players[0].hand.length === h3 + 1, 'Clue: tappato si sacrifica comunque e pesca')
    // Ironheart: magie non creatura hanno improvvisare
    const s4 = scenario({ bf0: ['Ironheart, Clever Champion', 'Island'], hand0: ['I Am Iron Man'] })
    const k1 = s4.g.createToken(0, 'Clue')[0], k2 = s4.g.createToken(0, 'Sturdy Shield')[0]
    pick(s4, [s4.find('Ironheart, Clever Champion')!.id])
    s4.cast('I Am Iron Man')
    ok(s4.g.zoneObjs(0, 'graveyard').some(o => s4.g.def(o).name === 'I Am Iron Man') && k1.tapped && k2.tapped, 'Ironheart: I Am Iron Man pagata con Island + Indizio + Scudo tappati')
  })

  tryRun('Rimozione artefatti avversari (pedine)', () => {
    const s = scenario({ bf0: ['Mountain', 'Mountain'], hand0: ['HULK SMASH!'] })
    const c = s.g.createToken(1, 'Clue')[0]
    pick(s, ['Distruggi un artefatto non creatura', c.id].concat([] as never[]))
    s.auto = (d) => {
      if (d.kind === 'choose' && d.options.some(o => /artefatto/i.test(o.label))) return [d.options.find(o => /artefatto/i.test(o.label))!.id]
      if (d.kind === 'targets') { const o = d.options.find(x => ((x as { obj?: number }).obj ?? x.id) === c.id); return o ? [o.id] : undefined }
      return undefined
    }
    s.cast('HULK SMASH!')
    ok(!live(s, c), 'HULK SMASH!: distrugge un Indizio avversario')
    const s2 = scenario({ bf0: ['Guerrilla Gorilla'] })
    const f = s2.g.createToken(1, 'Food')[0]
    pick(s2, [f.id])
    s2.activate('Guerrilla Gorilla', 0)
    ok(!live(s2, f), 'Guerrilla Gorilla: distrugge un Cibo avversario')
    const s3 = scenario({ bf0: ['She-Hulk, Jade Defender', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'] })
    const t = s3.g.createToken(1, 'Treasure')[0]
    pick(s3, [t.id])
    s3.activate('She-Hulk, Jade Defender', 0)
    ok(!live(s3, t), 'She-Hulk: distrugge un Tesoro avversario')
    const s4 = scenario({ bf0: ['Guerrilla Gorilla'] })
    const d = s4.g.createToken(1, 'Doombot')[0]
    let opts: number[] = []
    s4.auto = (dd) => { if (dd.kind === 'targets') opts = targetOptions(s4, dd); return undefined }
    const gg = s4.find('Guerrilla Gorilla')!
    ok(!s4.g.canActivate(0, gg, s4.g.abilitiesOf(gg)[0]) || !opts.includes(d.id), 'Guerrilla Gorilla: un Doombot (artefatto creatura) non è bersaglio')
  })

  tryRun('I Am Iron Man su pedina', () => {
    const s = scenario({ bf0: ['Island', 'Island', 'Island'], hand0: ['I Am Iron Man'] })
    const t = s.g.createToken(0, 'Treasure', 1, {})[0]
    t.enteredTurn = 0
    pick(s, [t.id])
    s.cast('I Am Iron Man')
    ok(live(s, t) && s.g.isCreature(t) && s.g.power(t) === 4 && s.g.has(t, 'flying'), 'I Am Iron Man: un Tesoro diventa creatura artefatto 4/4 volante')
    ok(s.g.isType(t, 'Artifact'), 'I Am Iron Man: il Tesoro resta artefatto')
  })

  tryRun('Iron Man Armor', () => {
    const s = scenario({ bf0: ['Iron Man Armor', 'Island', 'Island'] })
    s.g.createToken(0, 'Treasure', 2); s.g.createToken(0, 'Clue')
    s.g.createToken(1, 'Treasure')
    s.activate('Iron Man Armor', 0)
    const a = s.find('Iron Man Armor')!
    ok(s.g.isCreature(a) && s.g.power(a) === 4 && s.g.toughness(a) === 4, `Iron Man Armor: 0/0 +1/+1 per artefatto (sé + 2 Tesori + Indizio = 4) → ${s.g.power(a)}/${s.g.toughness(a)}`)
  })

  tryRun('Doctor Doom', () => {
    const s = scenario({ bf0: ['Doctor Doom'] })
    const dd = s.find('Doctor Doom')!
    s.g.createToken(0, 'Treasure')
    ok(!s.g.has(dd, 'indestructible'), 'Doctor Doom: un Tesoro (non creatura) non dà indistruttibile')
    s.g.createToken(0, 'Doombot')
    ok(s.g.has(dd, 'indestructible'), 'Doctor Doom: la pedina Doombot dà indistruttibile')
  })

  tryRun('Scientist Supreme (abilità da artefatto pedina)', () => {
    const s = scenario({ bf0: ['Scientist Supreme of A.I.M.', 'Island', 'Island'] })
    const c = s.g.createToken(0, 'Clue')[0]
    const hand = s.g.players[0].hand.length
    s.run(s.g.activate(0, c, s.g.abilitiesOf(c)[0]))
    const ss = s.find('Scientist Supreme of A.I.M.')!
    const ab = s.g.abilitiesOf(ss)[0]
    ok(s.g.canActivate(0, ss, ab), 'Scientist Supreme: può copiare l\'abilità di un Indizio')
    if (s.g.canActivate(0, ss, ab)) s.run(s.g.activate(0, ss, ab))
    s.resolveAll()
    ok(s.g.players[0].hand.length === hand + 2, `Scientist Supreme: Indizio copiato → 2 carte (${s.g.players[0].hand.length - hand})`)
  })

  tryRun('Equipaggiamento pedina', () => {
    const s = scenario({ bf0: ['Winter Soldier, Icy Assassin', 'Plains', 'Plains'] })
    const ws = s.find('Winter Soldier, Icy Assassin')!
    const p = s.g.power(ws)
    s.g.createToken(0, 'Sturdy Shield')
    pick(s, [ws.id])
    s.activate('Sturdy Shield', 0)
    ok(s.g.power(ws) === p + 3 && s.g.toughness(ws) === s.g.def(ws).toughness! + 2, 'Sturdy Shield: equip {2}; Winter Soldier +2/+0 per Equipaggiamento +1/+2')
    const s2 = scenario({ bf0: ['Mountain'], hand0: [] })
    void s2
    const s3 = scenario({ bf0: ['U.S.Agent, John Walker'] })
    void s3
    const s4 = scenario({ bf0: ['Plains', 'Plains', 'Plains', 'Plains'], hand0: ['U.S.Agent, John Walker'] })
    s4.cast('U.S.Agent, John Walker')
    const us = s4.find('U.S.Agent, John Walker')!, sh = s4.find('Sturdy Shield')!
    ok(!!sh && sh.attachedTo === us.id && s4.g.isType(sh, 'Artifact'), 'U.S.Agent: crea Sturdy Shield (artefatto) e lo assegna')
  })

  tryRun('Super-Soldier Serum', () => {
    const s = scenario({ bf0: ['Brave Brawler', 'Super-Soldier Serum'] })
    const c = s.find('Brave Brawler')!
    s.find('Super-Soldier Serum')!.attachedTo = c.id
    const sh = s.g.createToken(0, 'Sturdy Shield')[0]
    pick(s, [sh.id])
    s.g.emit({ t: 'attacks', attackers: [c.id], player: 0 }); s.resolveAll()
    ok(sh.attachedTo === c.id, 'Super-Soldier Serum: assegna una pedina Sturdy Shield quando attacca')
  })

  tryRun('Hydraulic Helper', () => {
    const s = scenario({ bf0: ['Hydraulic Helper', 'Island'], hand0: ['I Am Iron Man'] })
    s.find('Hydraulic Helper')!.enteredTurn = 0
    const c = s.g.createToken(0, 'Clue')[0]
    const h = s.g.players[0].hand.length
    s.activate('Clue', 0)
    ok(!live(s, c) && s.g.players[0].hand.length === h + 1, 'Hydraulic Helper: il suo {U} paga l\'abilità di un Indizio')
  })

  tryRun('Shuri', () => {
    const s = scenario({ bf0: ['Shuri, Wakandan Inventor', 'Island'] })
    const t = s.g.createToken(0, 'Treasure')[0], c = s.g.createToken(0, 'Clue')[0]
    pick(s, [t.id, c.id])
    const sh = s.find('Shuri, Wakandan Inventor')!
    ok(s.g.canActivate(0, sh, s.g.abilitiesOf(sh)[0]), 'Shuri: può bersagliare due pedine artefatto')
    s.activate('Shuri, Wakandan Inventor', 0)
    ok(s.g.def(t).name === 'Clue', 'Shuri: il Tesoro diventa una copia dell\'Indizio')
  })

  tryRun('Pedine che lasciano il campo', () => {
    const s = scenario({ bf0: ['Robot Domination'] })
    const d = s.g.createToken(0, 'Doombot')[0]
    const hand = s.g.players[0].hand.length
    s.g.destroy(d); s.resolveAll()
    ok(s.g.players[0].hand.length === hand && !live(s, d), 'Robot Domination: una pedina Doombot che muore non è una carta creatura')
    const s2 = scenario({ bf0: ['Plains', 'Plains', 'Plains', 'Plains'], hand0: ['White Widow, Free Agent'] })
    const t = s2.g.createToken(0, 'Treasure')[0]
    s2.g.sacrifice(t)
    ok(!s2.g.zoneObjs(0, 'graveyard').some(o => s2.g.def(o).name === 'Treasure'), 'Tesoro sacrificato: non resta nel cimitero')
  })

  tryRun('Creatori di pedine', () => {
    const s = scenario({ bf0: ['Stark Industries Executive', 'Mountain', 'Mountain'] })
    s.find('Stark Industries Executive')!.enteredTurn = 0
    s.activate('Stark Industries Executive', 0)
    const t = s.find('Treasure')!
    ok(!!t && s.g.isType(t, 'Artifact') && !t.tapped, 'Stark Industries Executive: crea un Tesoro')
    const s2 = scenario({ bf0: ['Forest', 'Forest', 'Forest'], hand0: ["Ant-Man's Army"] })
    pick(s2, ['Tesoro (Treasure)'])
    s2.cast("Ant-Man's Army")
    ok(!!s2.find('Treasure'), "Ant-Man's Army: crea un Tesoro")
    const s3 = scenario({ bf0: ['Agent 13, Sharon Carter'] })
    s3.g.emit({ t: 'attacks', attackers: [s3.find('Agent 13, Sharon Carter')!.id], player: 0 }); s3.resolveAll()
    ok(!!s3.find('Clue'), 'Agent 13: indaga attaccando da sola')
  })


  tryRun('Cibo e Indizio', () => {
    const s = scenario({ bf0: ['Plains', 'Plains'], life: [10, 20] })
    const f = s.g.createToken(0, 'Food')[0]
    s.activate('Food', 0)
    ok(!live(s, f) && s.g.players[0].life === 13, 'Food: creato in questo turno, {2},{T}, sacrifica → +3 vita')
    const s2 = scenario({ bf0: ['Plains', 'Plains'] })
    const f2 = s2.g.createToken(0, 'Food', 1, { tapped: true })[0]
    ok(!s2.g.canActivate(0, f2, s2.g.abilitiesOf(f2)[0]), 'Food: tappato non si attiva')
    const s3 = scenario({ bf0: ['Island'] })
    const c = s3.g.createToken(0, 'Clue')[0], t = s3.g.createToken(0, 'Treasure')[0]
    const h = s3.g.players[0].hand.length
    s3.activate('Clue', 0)
    ok(!live(s3, c) && !live(s3, t) && s3.g.players[0].hand.length === h + 1, 'Clue: {2} pagato con Island + Tesoro')
    const s4 = scenario({ bf0: ['Scientist Supreme of A.I.M.', 'Island', 'Island'], life: [10, 20] })
    const f4 = s4.g.createToken(0, 'Food')[0]
    s4.run(s4.g.activate(0, f4, s4.g.abilitiesOf(f4)[0]))
    const ss = s4.find('Scientist Supreme of A.I.M.')!
    s4.run(s4.g.activate(0, ss, s4.g.abilitiesOf(ss)[0])); s4.resolveAll()
    ok(s4.g.players[0].life === 10 - 2 + 6, `Scientist Supreme: copia del Cibo → +6 (vita ${s4.g.players[0].life})`)
  })

  tryRun('Tesoro di qualsiasi colore', () => {
    const s = scenario({ bf0: ['Island', 'Island', 'Island', 'Island'], hand0: ['Doctor Doom'] })
    s.g.createToken(0, 'Treasure', 2)
    s.cast('Doctor Doom')
    ok(s.find('Doctor Doom')?.zone === 'battlefield' && !s.find('Treasure'), 'Treasure: due Tesori pagano {B}{B} di Doctor Doom')
  })

  tryRun('Ultron copia un artefatto', () => {
    const s = scenario({ bf0: ['Ultron, Artificial Malevolence', 'Machinesmith Automaton', 'Iron Man, Master of Machines', 'Island', 'Island', 'Island', 'Island'], hand0: ['Futurist Forge'] })
    const im = s.find('Iron Man, Master of Machines')!
    const p0 = s.g.power(im)
    s.cast('Futurist Forge')
    const forges = s.g.battlefield(0).filter(o => s.g.def(o).name === 'Futurist Forge')
    const tok = forges.find(o => o.token)
    ok(forges.length === 2 && !!tok && s.g.isCreature(tok) && s.g.isType(tok, 'Artifact') && s.g.power(tok) === 2, 'Ultron: copia pedina di Futurist Forge, creatura artefatto 2/2')
    ok((s.find('Machinesmith Automaton')!.counters['+1/+1'] ?? 0) === 2, 'Ultron+Machinesmith: Forge e la sua copia pedina → 2 segnalini')
    ok(s.g.power(im) === p0 + 2, 'Ultron+Iron Man: Forge e copia contano entrambe')
  })

  tryRun('Avengers: Under Siege III / Panther Pounce', () => {
    const s = scenario({ bf0: ['Avengers: Under Siege'] })
    s.g.createToken(0, 'Villain', 3)
    const a = s.find('Avengers: Under Siege')!
    a.counters.lore = 2
    s.g.addCounters(a, 'lore', 1); s.resolveAll()
    ok(s.g.battlefield(0).filter(o => s.g.def(o).name === 'Treasure').length === 3, 'Under Siege III: un Tesoro per Cattivo (3)')
    const s2 = scenario({ bf0: ['Plains', 'Brave Brawler'], hand0: ['Panther Pounce'] })
    pick(s2, ['Bot', s2.find('Brave Brawler')!.id])
    s2.cast('Panther Pounce')
    ok(!!s2.find('Clue', 1) && !s2.find('Clue', 0), 'Panther Pounce: il giocatore bersaglio (avversario) crea l\'Indizio')
  })

  tryRun('M.O.D.O.K. su un Tesoro animato', () => {
    const s = scenario({ bf0: ['Island', 'Island', 'Island'], hand0: ['I Am Iron Man'], bf1: ['M.O.D.O.K.'] })
    const t = s.g.createToken(0, 'Treasure')[0]
    pick(s, [t.id])
    s.cast('I Am Iron Man')
    ok(s.g.power(t) === 3 && s.g.toughness(t) === 3, 'MODOK: il Tesoro creatura avversario prende -1/-1 (3/3)')
  })

  out.push(`\n${pass} OK, ${fail} FAIL`)
  return out.join('\n')
}
