/* Chunk 4: da "The Astonishing Ant-Man" a "World War Hulk". Vedi ../README.md */
import type { CardScript, Obj, PlayerId } from '../types'
import type { Game } from '../game'
import { T, opt, mode, obj } from './_helpers'
import { parseCost } from '../mana'

const live = (g: Game, o: Obj | undefined): Obj | undefined => { const x = o ? g.get(o.id) : undefined; return x && x.zone === 'battlefield' ? x : undefined }
const youCastNoncreature = (g: Game, self: Obj, ev: { t: string }) => {
  const e = ev as { t: 'cast'; player: PlayerId; item: { sourceDef: { types: string[] } } }
  return e.t === 'cast' && e.player === self.controller && !e.item.sourceDef.types.includes('Creature')
}


const VISION_MODES = ['Solar Beam: doppio attacco fino a fine turno', 'Density Control: indistruttibile fino a fine turno', 'Technopathy: peschi una carta']
/* modi di The Vision già scelti in questo turno: risolti (memoria) o ancora in pila */
function visionUsed(g: Game, self: Obj): string[] {
  const cur = g.get(self.id) ?? self
  const done = (cur.mem[`visionModes:${g.turnNo}`] as string[] | undefined) ?? []
  const onStack = g.stack.filter(it => it.kind === 'trigger' && it.sourceCardId === self.cardId && it.extra.modeLabels)
    .map(it => (it.extra.modeLabels as string[])[it.modes[0]]).filter(Boolean)
  return [...done, ...onStack]
}

const scripts: Record<string, CardScript> = {
  'The Astonishing Ant-Man': {
    triggers: [{
      label: 'Peschi: +1/+1 su Ant-Man', on: 'draw', if: (_g, self, ev) => ev.t === 'draw' && ev.player === self.controller,
      effect: function* (c) { const s = live(c.g, c.self); if (s) c.g.addCounters(s, '+1/+1', 1) },
    }],
    activated: [{
      label: '{2}{G}, {T}, rimuovi segnalini +1/+1: altrettanti Insetti 1/1', cost: { mana: '{2}{G}', tap: true, removeCounters: { kind: '+1/+1', any: true } },
      effect: function* (c) { if (c.x > 0) c.g.createToken(c.me, 'Insect', c.x) },
      ai: { role: 'token', when: 'endOfOppTurn' },
    }],
    ai: { value: 3, role: 'engine' },
  },

  'The Kingpin of Crime': {
    triggers: [
      {
        label: 'Estorsione', on: 'cast', if: (_g, self, ev) => ev.t === 'cast' && ev.player === self.controller,
        effect: function* (c) {
          const cost = parseCost('{W/B}')
          const ctx = c.g.spendCtxAbility(c.self)
          if (!c.g.canPay(c.me, cost, 0, ctx, false)) return
          if (!(yield* c.g.yesNo(c.me, 'Estorsione: paghi {W/B}? L\'avversario perde 1 e tu guadagni 1', c.self))) return
          if (!c.g.pay(c.me, cost, 0, ctx, false)) return
          const before = c.g.players[c.opp].life
          c.g.loseLife(c.opp, 1)
          c.g.gainLife(c.me, before - c.g.players[c.opp].life)
        },
      },
      {
        label: 'Attacchi: paghi 2 vita, danno pari alla costituzione', on: 'attacks', if: (_g, self, ev) => ev.t === 'attacks' && ev.player === self.controller,
        effect: function* (c) {
          if (c.g.players[c.me].life < 2) return
          if (!(yield* c.g.yesNo(c.me, 'Paghi 2 punti vita? Le tue creature con costituzione maggiore della forza infliggono danno pari alla costituzione', c.self))) return
          c.g.loseLife(c.me, 2)
          const me = c.me
          // il motore applica assignByToughness solo se costituzione > forza (controllato al momento del danno)
          c.g.untilEot({ affects: (g, o) => o.controller === me && g.isCreature(o), flags: { assignByToughness: true } })
        },
      },
    ],
    ai: { value: 3.5, role: 'engine' },
  },

  'The Masters of Evil': {
    statics: (_g, self) => [{
      affects: (g, o) => o.id !== self.id && o.controller === self.controller && g.isCreature(o) && g.hasSub(o, 'Villain'), pt: [2, 1],
    }],
    activated: [{
      label: '{1}{B}, scarta questa carta: cerca un Piano', zone: 'hand', cost: { mana: '{1}{B}', discardSelf: true },
      can: (g, self) => g.zoneObjs(self.owner, 'library').some(o => o.def.subtypes.includes('Plan')),
      effect: function* (c) { yield* c.g.search(c.me, o => c.g.def(o).subtypes.includes('Plan'), 'hand', { prompt: 'Cerca una carta Piano', src: c.self }) },
      ai: { role: 'utility', when: 'main2', note: 'solo se non si può lanciare presto' },
    }],
    ai: { value: 5, role: 'threat' },
  },

  'The Mighty Thor, Jane Foster': {
    triggers: [
      {
        label: 'Attacca: esilia e fai tornare un artefatto o una creatura', on: 'self-attacks',
        targets: [opt(T.permanent('Fino a un artefatto o creatura non pedina', (g, o) => !o.token && (g.isType(o, 'Artifact') || g.isCreature(o))))],
        effect: function* (c) { const o = c.tObj(); if (o && o.zone === 'battlefield') c.g.flicker(c.self, o, true, true) },
      },
      {
        label: 'Entra un tuo Equipaggiamento: peschi', on: 'etb',
        if: (g, self, ev) => ev.t === 'etb' && ev.obj.controller === self.controller && g.hasSub(ev.obj, 'Equipment'),
        effect: function* (c) { yield* c.g.draw(c.me, 1) },
      },
    ],
    ai: { value: 4, role: 'threat' },
  },

  'The Scarlet Witch': {
    costReduction: (g, self, card) => {
      const d = g.def(card)
      return (d.types.includes('Instant') || d.types.includes('Sorcery')) && d.cmc >= 4 ? Math.max(0, g.power(self)) : 0
    },
    ai: { value: 2.5, role: 'utility' },
  },

  'The Sentry, Golden Guardian': {
    etb: {
      label: 'L\'avversario crea The Void', targets: [T.opponent('Avversario bersaglio: crea The Void')],
      effect: function* (c) { const t = c.t(); if (t && t.kind === 'player') c.g.createToken(t.p, 'The Void') },
    },
    ai: { value: 4, role: 'threat', note: 'dà all\'avversario un 5/5 volante indistruttibile che attacca ogni turno' },
  },

  'The Vision': {
    triggers: [{
      label: 'Lanci una magia non creatura: scegli un modo non ancora scelto', on: 'cast', if: youCastNoncreature,
      // il modo si sceglie quando l'innescata va in pila (603.3c), escludendo quelli già scelti in questo turno (anche da innescate ancora in pila)
      modes: (g, self) => {
        const used = visionUsed(g, self)
        return { options: VISION_MODES.filter(l => !used.includes(l)), min: 1, max: 1 }
      },
      effect: function* (c) {
        const labels = (c.item.extra.modeLabels as string[] | undefined) ?? VISION_MODES
        const label = labels[c.modes[0]]
        if (!label) return
        const s = c.g.get(c.self.id) ?? c.self
        const key = `visionModes:${c.g.turnNo}`
        s.mem[key] = [...((s.mem[key] as string[] | undefined) ?? []), label]
        const m = VISION_MODES.indexOf(label)
        const v = live(c.g, c.self)
        if (m === 0 && v) c.g.grant(v, { kw: ['double strike'] })
        if (m === 1 && v) c.g.grant(v, { kw: ['indestructible'] })
        if (m === 2) yield* c.g.draw(c.me, 1)
      },
    }],
    ai: { value: 3.5, role: 'engine' },
  },

  'The Wondrous Wasp': {
    etb: {
      label: 'Wasp\'s Sting: tappa e togli le abilità', targets: [opt(T.creature('Fino a una creatura: tappala, perde tutte le abilità'))],
      effect: function* (c) {
        const o = c.tObj()
        if (!o || o.zone !== 'battlefield') return
        c.g.tap(o)
        const w = live(c.g, c.self)
        if (w) c.g.grant(o, { loseAll: true }, 'whileSource', w)
      },
    },
    ai: { value: 2.5, role: 'tempo', hold: true, when: 'combat' },
  },

  'Thirst for Knowledge': {
    spell: {
      effect: function* (c) {
        yield* c.g.draw(c.me, 3)
        const hand = c.g.zoneObjs(c.me, 'hand')
        if (!hand.length) return
        const arts = hand.filter(o => c.g.def(o).types.includes('Artifact'))
        if (arts.length && (yield* c.g.yesNo(c.me, 'Scarti una carta artefatto invece di due carte?', c.self))) {
          yield* c.g.discard(c.me, 1, 'Scarta una carta artefatto', o => c.g.def(o).types.includes('Artifact'))
        } else yield* c.g.discard(c.me, 2, 'Scarta due carte')
      },
      ai: { role: 'draw', when: 'endOfOppTurn' },
    },
  },

  'Thor Odinson': { ai: { value: 5, role: 'threat' } },

  'Thor, God of Thunder': {
    etb: {
      label: 'Esilia un Equipaggiamento, istantaneo o stregoneria dal cimitero: puoi giocarlo',
      targets: [T.cardIn('graveyard', 'Equipaggiamento, istantaneo o stregoneria nel tuo cimitero', (g, o, me) => {
        const d = g.def(o)
        return o.owner === me && (d.subtypes.includes('Equipment') || d.types.includes('Instant') || d.types.includes('Sorcery'))
      })],
      effect: function* (c) {
        const o = c.tObj()
        if (!o || o.zone !== 'graveyard') return
        const e = c.g.exile(o)
        if (e) c.g.allowPlay(e, c.me, c.g.endOfNextTurn(c.me))
      },
    },
    triggers: [{
      label: 'Lanci una magia non creatura: danno pari al suo valore di mana', on: 'cast', if: youCastNoncreature,
      targets: [T.any('Thor: infliggi danno a un bersaglio')],
      effect: function* (c) {
        const ev = c.ev
        const n = ev && ev.t === 'cast' ? ev.item.manaValue : 0
        const t = c.t()
        if (t) c.g.dealDamage(c.g.get(c.self.id) ?? c.self, t, n)
      },
    }],
    ai: { value: 5, role: 'threat' },
  },

  'Thunderbolts Conspiracy': {
    triggers: [{
      label: 'Un tuo Cattivo muore: torna con un segnalino finalità ed è anche un Eroe', on: 'dies',
      if: (_g, self, ev) => ev.t === 'ltb' && ev.from === 'battlefield' && ev.to === 'graveyard' && !ev.last.token &&
        (ev.last.mem.lastController ?? ev.last.controller) === self.controller && ((ev.last.mem.lastTypes as string[] | undefined) ?? ev.last.def.subtypes).includes('Villain'),
      effect: function* (c) {
        const ev = c.ev
        if (!ev || ev.t !== 'ltb') return
        const card = c.g.zoneObjs(ev.last.owner, 'graveyard').find(o => o.cardId === ev.last.cardId)
        if (!card) return
        const n = c.g.moveTo(card, 'battlefield', { controller: card.owner, counters: { finality: 1 } })
        if (n) c.g.grant(n, { types: ['Hero'] }, 'whileSource', n)
      },
    }],
    ai: { value: 3, role: 'engine', hold: true },
  },

  'Tony Stark': {
    activated: [
      {
        label: '{1}, {T}: guarda le prime 4, prendi un artefatto', cost: { mana: '{1}', tap: true },
        effect: function* (c) { yield* c.g.lookPick(c.me, 4, o => c.g.def(o).types.includes('Artifact'), 'hand', { prompt: 'Puoi prendere una carta artefatto', src: c.self, randomBottom: true }) },
        ai: { role: 'draw', when: 'endOfOppTurn' },
      },
      {
        label: '{4}{U}{R}: trasforma Tony Stark', cost: { mana: '{4}{U}{R}' }, sorcery: true,
        effect: function* (c) { const s = live(c.g, c.self); if (s && !s.transformed) c.g.transform(s) },
        ai: { role: 'threat', when: 'main1' },
      },
    ],
    ai: { value: 3, role: 'engine' },
  },
  'The Invincible Iron Man': {
    triggers: [{
      label: 'Inizio combattimento: puoi mettere in campo un artefatto dalla mano', on: 'begincombat',
      effect: function* (c) {
        const arts = c.g.zoneObjs(c.me, 'hand').filter(o => c.g.def(o).types.includes('Artifact'))
        if (!arts.length) return
        const [a] = yield* c.g.chooseObjs(c.me, 'Puoi mettere in campo una carta artefatto dalla mano', arts, 0, 1, c.self)
        if (!a) return
        const n = c.g.moveTo(a, 'battlefield', { controller: c.me })
        const im = live(c.g, c.self)
        if (n && im && c.g.hasSub(n, 'Equipment')) c.g.attach(n, im)
      },
    }],
    ai: { value: 6, role: 'threat' },
  },

  'Too Evil to Stay Dead': {
    teamwork: 4,
    spell: {
      targets: [T.cardIn('graveyard', 'Creatura nel tuo cimitero (valore di mana 4 o meno, qualsiasi con lavoro di squadra)', (g, o, me, src) =>
        o.owner === me && g.def(o).types.includes('Creature') && (!!src.mem.teamwork || g.def(o).cmc <= 4))],
      effect: function* (c) { const o = c.tObj(); if (o && o.zone === 'graveyard') c.g.moveTo(o, 'battlefield', { controller: c.me }) },
      ai: { role: 'threat', when: 'main1' },
    },
  },

  "Trickster's Stratagem": {
    spell: {
      targets: [T.creatureOpp('Creatura avversaria: va nel grimorio'), opt(T.creatureYou('Fino a una tua creatura: trama'))],
      effect: function* (c) {
        const o = c.tObj(0)
        if (o && o.zone === 'battlefield') {
          const [w] = yield* c.g.choose(o.owner, `${c.g.def(o).name}: dove la metti nel grimorio?`, ['Seconda dall\'alto', 'In fondo'], 1, 1, c.self)
          c.g.moveTo(o, 'library', w === 0 ? { position: 1 } : { bottom: true })
        }
        const m = c.tObj(1)
        if (m && m.zone === 'battlefield') yield* c.g.connive(m)
      },
      ai: { role: 'removal', when: 'main1' },
    },
  },

  'Truck Toss': {
    selfCostReduction: (g, me) => g.battlefield(me).some(o => g.hasSub(o, 'Vehicle')) ? 2 : 0,
    spell: {
      targets: [T.any('Truck Toss: 4 danni')],
      effect: function* (c) { const t = c.t(); if (t) c.g.dealDamage(c.self, t, 4) },
      ai: { role: 'burn', hold: true },
    },
  },

  'U.S.Agent, John Walker': {
    etb: {
      label: 'Crea Sturdy Shield e assegnalo', effect: function* (c) {
        const [sh] = c.g.createToken(c.me, 'Sturdy Shield')
        const a = live(c.g, c.self)
        if (sh && a) c.g.attach(sh, a)
      },
    },
    ai: { value: 3.5, role: 'threat' },
  },

  'Ultron Drone': {
    activated: [{
      label: 'Power-up {6}: due +1/+1 e un Robot 2/2', cost: { mana: '{6}' }, powerUp: true,
      effect: function* (c) { const s = live(c.g, c.self); if (s) c.g.addCounters(s, '+1/+1', 2); c.g.createToken(c.me, 'Robot') },
      ai: { role: 'threat', when: 'main1' },
    }],
    ai: { value: 2 },
  },

  'Ultron, Artificial Malevolence': {
    triggers: [{
      label: 'Entra un tuo artefatto non pedina: puoi pagare {2} per copiarlo', on: 'etb',
      if: (g, self, ev) => ev.t === 'etb' && ev.obj.id !== self.id && !ev.obj.token && ev.obj.controller === self.controller && g.isType(ev.obj, 'Artifact'),
      effect: function* (c) {
        const ev = c.ev
        if (!ev || ev.t !== 'etb') return
        if (!(yield* c.g.payOrNot(c.me, 2, `Crea una pedina copia di ${c.g.def(ev.obj).name}`))) return
        const creature = c.g.def(ev.obj).types.includes('Creature')
        c.g.createTokenCopy(c.me, ev.obj, creature ? {} : { addTypes: ['Creature', 'Robot', 'Villain'], setPT: [2, 2] })
      },
    }],
    ai: { value: 3.5, role: 'engine' },
  },

  'Undercover Skrull': {
    selfPT: (g, self) => g.zoneObjs(self.controller, 'graveyard').filter(o => o.def.types.includes('Creature')).length >= 2 ? [2, 2] : [0, 0],
    statics: (g, self) => g.zoneObjs(self.controller, 'graveyard').filter(o => o.def.types.includes('Creature')).length >= 2
      ? [{ affects: (_g, o) => o.id === self.id, allCreatureTypes: true }] : [],   // ha tutti i tipi di creatura (205.3m)
    activated: [{ label: 'Aggiungi un mana di qualsiasi colore', cost: { tap: true }, mana: { produce: ['any'] }, effect: function* () {} }],
    ai: { value: 2, role: 'ramp' },
  },

  'Vibranium Energy Daggers': {
    statics: (_g, self) => [{ affects: (_g2, o) => o.id === self.attachedTo, pt: [2, 2] }],
    equip: 3,
    ai: { value: 2, role: 'pump' },
  },

  'Villainous Hideout': {
    activated: [
      { label: 'Aggiungi {C}', cost: { tap: true }, mana: { produce: ['C'] }, effect: function* () {} },
      { label: 'Aggiungi un mana di qualsiasi colore (solo Cattivi)', cost: { tap: true }, mana: { produce: ['any'], restrict: 'villain' }, effect: function* () {} },
      {
        label: '{3}, {T}: un tuo Cattivo trama', cost: { mana: '{3}', tap: true }, sorcery: true,
        targets: [T.creatureYou('Un tuo Cattivo: trama', (g, o) => g.hasSub(o, 'Villain'))],
        effect: function* (c) { const o = c.tObj(); if (o && o.zone === 'battlefield') yield* c.g.connive(o) },
        ai: { role: 'draw', when: 'main2' },
      },
    ],
    ai: { value: 1, role: 'ramp' },
  },

  'Vision Quest': {
    spell: {
      x: true,
      effect: function* (c) {
        const ok = (o: Obj) => { const d = c.g.def(o); return d.types.includes('Artifact') && d.types.includes('Creature') && d.cmc <= c.x }
        const lib = c.g.zoneObjs(c.me, 'library').filter(ok)
        const gy = c.g.zoneObjs(c.me, 'graveyard').filter(ok)
        const [pick] = yield* c.g.chooseObjs(c.me, `Cerca una creatura artefatto con valore di mana ${c.x} o meno (grimorio e/o cimitero)`, [...gy, ...lib], 0, 1, c.self)
        const fromLib = !!pick && pick.zone === 'library'
        const n = pick ? c.g.moveTo(pick, 'battlefield', { controller: c.me, counters: c.x > 0 ? { '+1/+1': c.x } : undefined }) : undefined
        if (n && c.x >= 4) c.g.grant(n, { kw: ['haste'] })
        // chi cerca nel grimorio mescola sempre (701.19), anche senza trovare nulla; se prende dal cimitero ha cercato solo lì
        if (fromLib || !pick) c.g.shuffle(c.me)
      },
      ai: { role: 'threat', when: 'main1' },
    },
  },

  'Visions of Villainy': {
    selfCostReduction: (g, me) => g.battlefield(me).some(o => g.hasSub(o, 'Villain')) ? 1 : 0,
    spell: {
      effect: function* (c) { yield* c.g.draw(c.me, 2); c.g.loseLife(c.me, 2) },
      ai: { role: 'draw', when: 'endOfOppTurn' },
    },
  },

  'Viv Vision, Teen Synthezoid': {
    triggers: [{
      label: 'Cybernetic Senses: se ha forza 4 o più, peschi', on: 'self-attacks',
      effect: function* (c) {
        const v = live(c.g, c.self)
        const p = v ? c.g.power(v) : (c.g.get(c.self.id)?.mem.lastPower as number | undefined) ?? c.g.power(c.self)
        if (p >= 4) yield* c.g.draw(c.me, 1)
      },
    }],
    activated: [{
      label: 'Power-up {7}: due +1/+1', cost: { mana: '{7}' }, powerUp: true,
      effect: function* (c) { const s = live(c.g, c.self); if (s) c.g.addCounters(s, '+1/+1', 2) },
      ai: { role: 'pump', when: 'main1' },
    }],
    ai: { value: 2.5 },
  },

  'Wakandan Drone Flock': {
    etb: { label: 'Profetizza 2', effect: function* (c) { yield* c.g.scry(c.me, 2, c.self) } },
    ai: { value: 3 },
  },

  'Wakandan Royal Guard': {
    etb: {
      label: '+1/+1 su una creatura (due se è un altro Eroe)', targets: [T.creature('Creatura bersaglio: segnalino +1/+1')],
      effect: function* (c) {
        const o = c.tObj()
        if (!o || o.zone !== 'battlefield') return
        c.g.addCounters(o, '+1/+1', o.id !== c.self.id && c.g.hasSub(o, 'Hero') ? 2 : 1)
      },
    },
    ai: { value: 4, role: 'threat' },
  },

  'War Machine, Legacy of Iron': {
    triggers: [{
      label: 'Inizio combattimento: un\'altra tua creatura +X/+0', on: 'begincombat',
      targets: [T.creatureYou('Un\'altra tua creatura: +X/+0', (_g, o, _me, src) => o.id !== src.id)],
      effect: function* (c) {
        const o = c.tObj()
        if (!o || o.zone !== 'battlefield') return
        const w = live(c.g, c.self)
        const x = w ? c.g.power(w) : (c.self.mem.lastPower as number | undefined) ?? c.g.power(c.self)
        c.g.grant(o, { pt: [x, 0] })
      },
    }],
    ai: { value: 3, role: 'pump' },
  },

  'We Say Thee Nay!': {
    teamwork: 2,
    spell: {
      targets: [T.spell('Magia bersaglio da neutralizzare')],
      effect: function* (c) {
        const t = c.t()
        if (!t || t.kind !== 'stack') return
        const item = c.g.stack.find(s => s.id === t.id)
        if (!item) return
        const n = c.teamwork ? 4 : 2
        const paid = yield* c.g.payOrNot(item.controller, n, `Altrimenti ${item.sourceName} è neutralizzata`)
        if (!paid) c.g.counterItem(item)
      },
      ai: { role: 'counter', hold: true, when: 'response' },
    },
  },

  'Web Up': {
    etb: {
      label: 'Esilia un permanente non terra avversario finché Web Up resta in campo',
      targets: [T.permanent('Permanente non terra avversario', (g, o, me) => o.controller !== me && !g.isType(o, 'Land'))],
      effect: function* (c) { const o = c.tObj(); const s = live(c.g, c.self); if (o && o.zone === 'battlefield' && s) c.g.exileUntilLeaves(s, o) },
    },
    ai: { value: 3, role: 'removal' },
  },

  'White Widow, Free Agent': {
    etb: {
      label: 'Scegli uno', modes: { options: ['+1/+1 su fino a due creature', 'Riprendi un artefatto o incantesimo dal cimitero'], min: 1, max: 1 },
      targets: [
        mode(opt(T.creature('Fino a due creature: +1/+1'), 0, 2), 0),
        mode(T.cardIn('graveyard', 'Artefatto o incantesimo nel tuo cimitero', (g, o, me) => o.owner === me && (g.def(o).types.includes('Artifact') || g.def(o).types.includes('Enchantment'))), 1),
      ],
      effect: function* (c) {
        if (c.modes.includes(0)) for (const t of c.targets[0] ?? []) { const o = obj(c.g, t); if (o && o.zone === 'battlefield') c.g.addCounters(o, '+1/+1', 1) }
        if (c.modes.includes(1)) { const o = c.tObj(1); if (o && o.zone === 'graveyard') c.g.moveTo(o, 'hand') }
      },
    },
    ai: { value: 3 },
  },

  'Wiccan, Rising Magician': {
    triggers: [{
      label: 'Lanci una magia non creatura: esilia un altro permanente, torna alla prossima sottofase finale', on: 'cast', if: youCastNoncreature,
      targets: [T.permanent('Un altro permanente non terra e non pedina', (g, o, _me, src) => o.id !== src.id && !o.token && !g.isType(o, 'Land'))],
      effect: function* (c) { const o = c.tObj(); if (o && o.zone === 'battlefield') c.g.flicker(c.self, o) },
    }],
    ai: { value: 4, role: 'engine' },
  },

  "Widow's Bite": {
    teamwork: 3,
    spell: {
      modes: { options: ['Tocco letale fino a fine turno', '-2/-2 fino a fine turno'], min: 1, max: 1, teamworkAll: true },
      targets: [mode(T.creature('Creatura: ottiene tocco letale'), 0), mode(T.creature('Creatura: -2/-2'), 1)],
      effect: function* (c) {
        if (c.modes.includes(0)) { const o = c.tObj(0); if (o && o.zone === 'battlefield') c.g.grant(o, { kw: ['deathtouch'] }) }
        if (c.modes.includes(1)) { const o = c.tObj(1); if (o && o.zone === 'battlefield') c.g.grant(o, { pt: [-2, -2] }) }
      },
      ai: { role: 'removal', hold: true, when: 'combat' },
    },
  },

  'Winter Soldier, Icy Assassin': {
    selfPT: (g, self) => [2 * g.attachedTo(self).filter(a => g.hasSub(a, 'Equipment')).length, 0],
    activated: [{
      label: '{3}{W}{B}: torna dal cimitero con un segnalino finalità', zone: 'graveyard', cost: { mana: '{3}{W}{B}' },
      effect: function* (c) {
        const o = c.g.get(c.self.id)
        if (!o || o.zone !== 'graveyard') return
        const n = c.g.moveTo(o, 'battlefield', { controller: c.me, counters: { finality: 1 } })
        if (!n) return
        const eqs = c.g.battlefield(c.me).filter(e => c.g.hasSub(e, 'Equipment'))
        const [e] = yield* c.g.chooseObjs(c.me, 'Puoi assegnargli un Equipaggiamento che controlli', eqs, 0, 1, n)
        if (e) c.g.attach(e, n)
      },
      ai: { role: 'threat', when: 'main2' },
    }],
    ai: { value: 3 },
  },

  'Wolverine, Fierce Fighter': {
    etb: {
      label: 'Combatte fino a un\'altra creatura', targets: [opt(T.creature('Fino a un\'altra creatura: Wolverine la combatte', (_g, o, _me, src) => o.id !== src.id))],
      effect: function* (c) { const o = c.tObj(); const w = live(c.g, c.self); if (o && w) c.g.fight(w, o) },
    },
    onDamaged: (_g, self) => { self.damage = 0; self.deathtouched = false },
    ai: { value: 4.5, role: 'removal' },
  },

  'World War Hulk': {
    chapters: [
      function* (c) {
        const me = c.me
        c.g.turnFlags[`freeCast:${me}`] = (g: Game, o: Obj) => {
          const d = g.def(o)
          return o.owner === me && d.types.includes('Creature') && (d.colors.includes('R') || d.colors.includes('G'))
        }
      },
      function* (c) { const o = c.tObj(); if (o && o.zone === 'battlefield') c.g.addCounters(o, '+1/+1', 3) },
      function* (c) {
        const o = c.tObj()
        if (!o || o.zone !== 'battlefield') return
        const [p, t] = c.g.pt(o)
        c.g.grant(o, { pt: [p, t], kw: ['trample'] })
      },
    ],
    chapterTargets: [undefined, [T.creatureYou('Tua creatura: tre segnalini +1/+1')], [T.creatureYou('Tua creatura: raddoppia forza e costituzione, travolgere')]],
    ai: { value: 4, role: 'pump', when: 'main1' },
  },
}

export default scripts
