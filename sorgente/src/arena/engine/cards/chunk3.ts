/* Arena · script delle carte, blocco 3 (Luke Cage … Thanos). Vedi ../README.md. */
import type { CardScript, Obj, Trigger } from '../types'
import type { Game } from '../game'
import { T, opt } from './_helpers'

const live = (g: Game, o: Obj) => { const x = g.get(o.id); return x && x.zone === 'battlefield' ? x : undefined }
const PERMANENT = ['Creature', 'Artifact', 'Enchantment', 'Land', 'Planeswalker', 'Battle']

const REWRITE = 'Pesca, scarta e metti un segnalino piano'
const ROBODOM = 'Peschi, perdi 1 vita e metti un segnalino piano'

const scripts: Record<string, CardScript> = {
  'Luke Cage, Power Man': {
    triggers: [{
      label: 'Unbreakable Skin: +2/+0 e indistruttibile',
      on: 'attacks',
      if: (_g, self, ev) => ev.t === 'attacks' && ev.attackers.length === 1 && ev.attackers[0] === self.id,
      effect: function* (c) { const s = live(c.g, c.self); if (s) c.g.grant(s, { pt: [2, 0], kw: ['indestructible'] }) },
    }],
    ai: { value: 4, role: 'threat', note: 'attacca da solo per +2/+0 e indistruttibile' },
  },

  'M.O.D.O.K.': {
    activated: [{
      label: 'Paga 3 vita: M.O.D.O.K. trama', cost: { life: 3 }, onlyYourTurn: true,
      effect: function* (c) { const s = c.g.get(c.self.id) ?? c.self; yield* c.g.connive(s) },
      ai: { role: 'draw', when: 'main1', note: 'solo con vita abbondante' },
    }],
    statics: (g, self) => [{
      affects: (gg, o) => o.zone === 'battlefield' && o.controller !== self.controller && gg.isCreature(o),
      pt: [-1, -1],
    }],
    ai: { value: 7, role: 'threat' },
  },

  'Machinesmith Automaton': {
    triggers: [{
      label: 'Un altro artefatto entra: +1/+1',
      on: 'etb',
      if: (g, self, ev) => ev.t === 'etb' && ev.obj.id !== self.id && ev.obj.controller === self.controller && g.isType(ev.obj, 'Artifact'),
      effect: function* (c) { const s = live(c.g, c.self); if (s) c.g.addCounters(s, '+1/+1', 1) },
    }],
    ai: { value: 3, role: 'threat' },
  },

  'Madame Hydra': {
    triggers: [{
      label: 'Lanci un Cattivo: pedina Villain 2/1 con minaccia',
      on: 'cast',
      if: (_g, self, ev) => ev.t === 'cast' && ev.player === self.controller && ev.item.kind === 'spell' && ev.item.sourceDef.subtypes.includes('Villain'),
      effect: function* (c) { c.g.createToken(c.me, 'Villain', 1) },
    }],
    ai: { value: 5, role: 'engine', note: 'giocala prima degli altri Cattivi' },
  },

  'Misty Knight, Hero for Hire': {
    activated: [{
      label: '{2}, {T}, scarta: pesca per ogni carta scartata in questo turno',
      cost: {
        mana: '{2}', tap: true,
        custom: {
          label: 'Scarta una carta',
          can: (g, self) => g.players[self.controller].hand.length > 0,
          pay: function* (g, self) { const d = yield* g.discard(self.controller, 1, 'Misty Knight: scarta una carta'); return d.length > 0 },
        },
      },
      effect: function* (c) { yield* c.g.draw(c.me, c.g.players[c.me].discardsThisTurn) },
      ai: { role: 'draw', when: 'endOfOppTurn' },
    }],
    ai: { value: 3, role: 'engine' },
  },

  'Mjölnir, Hammer of Thor': {
    etb: {
      label: 'Infligge 4 danni a fino a una creatura bersaglio',
      targets: [opt(T.creature('Mjölnir: 4 danni a fino a una creatura'))],
      effect: function* (c) { const t = c.tObj(); if (t) c.g.dealDamage(c.self, { kind: 'obj', id: t.id }, 4) },
    },
    modifyDamageDealt: (_g, self, src, n) => (self.zone === 'battlefield' && self.attachedTo !== undefined && src.id === self.attachedTo ? n * 2 : n),
    equipWorthy: 1,
    activated: [{
      label: '{2}{R}, scarta Mjölnir: 2 danni a ogni creatura', zone: 'hand', cost: { mana: '{2}{R}', discardSelf: true },
      effect: function* (c) { for (const o of c.g.creatures()) c.g.dealDamage(c.self, { kind: 'obj', id: o.id }, 2) },
      ai: { role: 'removal', when: 'main1', note: 'spazza creature piccole' },
    }],
    ai: { value: 6, role: 'removal' },
  },

  'Multiversal Incursion': {
    spell: {
      effect: function* (c) {
        const list = c.g.creatures(c.me).filter(o => !o.token)
        for (const o of list) if (o.zone === 'battlefield') c.g.createTokenCopy(c.me, o, { notLegendary: true })
      },
      ai: { role: 'token', when: 'main1', note: 'solo con molte creature' },
    },
    ai: { value: 4 },
  },

  'Nick Fury, Agent of S.H.I.E.L.D.': {
    activated: [{
      label: 'Power-up: due +1/+1, guarda le prime 7', cost: { mana: '{W}{U}{B}{R}{G}' }, powerUp: true,
      effect: function* (c) {
        const s = live(c.g, c.self)
        if (s) c.g.addCounters(s, '+1/+1', 2)
        const got = yield* c.g.lookPick(c.me, 7, o => { const d = c.g.def(o); return d.subtypes.includes('Hero') || d.subtypes.includes('Equipment') || d.subtypes.includes('Vehicle') },
          'battlefield', { prompt: 'Nick Fury: puoi mettere in campo un Eroe, Equipaggiamento o Veicolo', src: c.self, randomBottom: true })
        for (const o of got) if (o.def.back && o.zone === 'battlefield' && (yield* c.g.yesNo(c.me, `Trasformare ${c.g.def(o).name}?`, o))) c.g.transform(o)
      },
      ai: { role: 'engine', when: 'main1' },
    }],
    ai: { value: 2 },
  },

  'Night Nurse, Healer of Heroes': {
    etb: {
      label: 'Riprendi in mano un permanente messo nel cimitero in questo turno',
      targets: [T.cardIn('graveyard', 'Night Nurse: un permanente finito nel tuo cimitero in questo turno',
        (g, o, me) => o.owner === me && o.enteredTurn === g.turnNo && g.def(o).types.some(t => PERMANENT.includes(t)))],
      effect: function* (c) { const t = c.tObj(); if (t && t.zone === 'graveyard') c.g.moveTo(t, 'hand') },
    },
    ai: { value: 3, role: 'utility', hold: true, when: 'response', note: 'lampo: dopo che una tua creatura muore' },
  },

  'Ninja of the Hand': {
    activated: [{
      label: 'Power-up: l\'avversario scarta, +1/+1', cost: { mana: '{4}{B}' }, powerUp: true,
      effect: function* (c) {
        yield* c.g.discard(c.opp, 1, 'Ninja of the Hand: scarta una carta')
        const s = live(c.g, c.self); if (s) c.g.addCounters(s, '+1/+1', 1)
      },
      ai: { role: 'engine', when: 'main1' },
    }],
    ai: { value: 3, role: 'threat' },
  },

  'Okoye, Dora Milaje Leader': {
    etb: { label: 'Crea due Soldier 1/1', effect: function* (c) { c.g.createToken(c.me, 'Soldier', 2) } },
    statics: (_g, self) => [{
      affects: (g, o) => o.token && o.controller === self.controller && g.isAttacking(o),
      addKeywords: ['first strike'],
    }],
    ai: { value: 5, role: 'token' },
  },

  'Panther Pounce': {
    spell: {
      targets: [T.player('Panther Pounce: il giocatore che indaga'), T.creature('Panther Pounce: +1/+0, volare e stappa')],
      effect: function* (c) {
        const p = c.t(0)
        if (p && p.kind === 'player') c.g.investigate(p.p)
        const o = c.tObj(1)
        if (o && o.zone === 'battlefield') { c.g.grant(o, { pt: [1, 0], kw: ['flying'] }); c.g.untap(o) }
      },
      ai: { role: 'pump', hold: true, when: 'combat' },
    },
    ai: { value: 2 },
  },

  'Patriot, Shield Wielder': {
    activated: [{
      label: '{2}, {T}: un\'altra tua creatura +2/+0 e anti-malocchio',
      cost: { mana: '{2}', tap: true },
      targets: [T.creatureYou('Patriot: un\'altra tua creatura', (_g, o, _me, src) => o.id !== src.id)],
      effect: function* (c) { const o = c.tObj(); if (o) c.g.grant(o, { pt: [2, 0], kw: ['hexproof'] }) },
      ai: { role: 'protect', hold: true, when: 'response' },
    }],
    ai: { value: 3, role: 'protect' },
  },

  'Photon Blast Barrage': {
    // "When you cast this spell": innesco dalla pila (vedi emit in game.ts)
    triggers: [{
      label: 'Copiala X volte',
      on: 'cast', zone: 'stack',
      if: (_g, self, ev) => ev.t === 'cast' && ev.item.sourceId === self.id && !ev.item.copy,
      effect: function* (c) {
        if (c.ev?.t !== 'cast') return
        const orig = c.ev.item
        // anche se la magia ha già lasciato la pila si copia con le informazioni all'ultimo momento noto (707.10)
        for (let i = 0; i < orig.x; i++) yield* c.g.copyItem(orig, c.me, true)
      },
    }],
    spell: {
      x: true,
      targets: [T.creature('Photon Blast Barrage: 1 danno a una creatura')],
      effect: function* (c) { const o = c.tObj(); if (o) c.g.dealDamage(c.self, { kind: 'obj', id: o.id }, 1) },
      ai: { role: 'removal', when: 'main1', note: 'X copie da 1 danno' },
    },
    ai: { value: 3 },
  },

  'Punishing Punch': {
    selfCostReduction: (g, me) => (g.zoneObjs(me, 'graveyard').filter(o => g.def(o).types.includes('Creature')).length >= 2 ? 2 : 0),
    spell: {
      targets: [T.creatureYou('Punishing Punch: la tua creatura'), T.creatureOpp('Punishing Punch: la creatura avversaria')],
      effect: function* (c) {
        const a = c.tObj(0), b = c.tObj(1)
        if (a && b && a.zone === 'battlefield' && b.zone === 'battlefield') c.g.dealDamage(a, { kind: 'obj', id: b.id }, 2 * Math.max(0, c.g.power(a)))
      },
      ai: { role: 'removal', when: 'main1' },
    },
    ai: { value: 3 },
  },

  'Pym Particles': {
    spell: {
      targets: [T.creature('Pym Particles: vigilanza e non bloccabile')],
      effect: function* (c) {
        const o = c.tObj()
        if (o) c.g.grant(o, { kw: ['vigilance'], flags: { unblockable: true } })
        yield* c.g.draw(c.me, 1)
      },
      ai: { role: 'pump', when: 'main1', note: 'prima di attaccare' },
    },
    ai: { value: 2 },
  },

  'Quicksilver, Brash Blur': {
    startInPlay: true,
    activated: [{
      label: 'Power-up: +1/+1 e doppio attacco', cost: { mana: '{4}{R}' }, powerUp: true,
      effect: function* (c) { const s = live(c.g, c.self); if (s) { c.g.addCounters(s, '+1/+1', 1); c.g.addCounters(s, 'double strike', 1) } },
      ai: { role: 'pump', when: 'main1' },
    }],
    ai: { value: 2, role: 'threat' },
  },

  'Red Guardian, Super-Soldier': {
    etb: {
      label: 'Distruggi una creatura avversaria che ha inflitto danni in questo turno',
      targets: [T.creatureOpp('Red Guardian: creatura che ha inflitto danni in questo turno', (g, o) => o.dealtDamageTurn === g.turnNo)],
      effect: function* (c) { const o = c.tObj(); if (o) c.g.destroy(o) },
    },
    ai: { value: 3, role: 'removal', hold: true, when: 'combat', note: 'lampo dopo il danno da combattimento' },
  },

  'Repulsor Blast': {
    teamwork: 2,
    spell: {
      targets: [T.creature('Repulsor Blast: 5 danni a una creatura')],
      effect: function* (c) {
        const o = c.tObj()
        if (!o) return
        const ctrl = o.controller
        c.g.dealDamage(c.self, { kind: 'obj', id: o.id }, 5)
        if (c.teamwork) c.g.dealDamage(c.self, { kind: 'player', p: ctrl }, 2)
      },
      ai: { role: 'removal', when: 'main1' },
    },
    ai: { value: 4 },
  },

  'Restorative Technique': {
    spell: {
      targets: [T.player('Restorative Technique: chi guadagna 2 vita e cerca una terra base'), opt(T.creature('Restorative Technique: +1/+1 su fino a una creatura'))],
      effect: function* (c) {
        const p = c.t(0)
        if (p && p.kind === 'player') {
          c.g.gainLife(p.p, 2)
          yield* c.g.search(p.p, o => c.g.isType(o, 'Land') && c.g.def(o).supertypes.includes('Basic'), 'battlefield', { tapped: true, prompt: 'Cerca una terra base', src: c.self })
        }
        const o = c.tObj(1)
        if (o && o.zone === 'battlefield') c.g.addCounters(o, '+1/+1', 1)
      },
      ai: { role: 'ramp', when: 'main1' },
    },
    ai: { value: 2 },
  },

  'Rewrite History': {
    triggers: [
      {
        label: REWRITE,
        on: 'tapped',
        // "una o più creature": un solo innesco per gruppo di creature tappate insieme
        if: (g, self, ev) => {
          if (ev.t !== 'tapped') return false
          const o = g.get(ev.obj)
          if (!o || o.controller !== self.controller || !g.isCreature(o)) return false
          return !g.pending.some(p => p.src.id === self.id && p.tr.label === REWRITE)
        },
        effect: function* (c) {
          yield* c.g.draw(c.me, 1)
          yield* c.g.discard(c.me, 1, 'Rewrite History: scarta una carta')
          const s = live(c.g, c.self); if (s) c.g.addCounters(s, 'plan', 1)
        },
      },
      {
        label: 'Quarto segnalino piano: sacrifica e riprendi due istantanei/stregonerie',
        on: 'counters',
        if: (_g, self, ev) => ev.t === 'counters' && ev.obj === self.id && ev.kind === 'plan' && ev.total >= 4 && ev.total - ev.n < 4,
        effect: function* (c) {
          const s = live(c.g, c.self)
          if (!s) return
          c.g.sacrifice(s)
          const spec = opt(T.cardIn('graveyard', 'Rewrite History: fino a due istantanei/stregonerie da riprendere',
            (g, o, me) => o.owner === me && (g.def(o).types.includes('Instant') || g.def(o).types.includes('Sorcery'))), 0, 2)
          // "When you do" (603.12): riflessiva in pila con i suoi bersagli
          c.g.reflexive(c.self, c.me, 'Riprendi fino a due istantanei/stregonerie', function* (r) {
            for (let i = 0; i < 2; i++) { const o = r.tObj(0, i); if (o && o.zone === 'graveyard') r.g.moveTo(o, 'hand') }
          }, { targets: [spec] })
        },
      },
    ],
    ai: { value: 3, role: 'engine' },
  },

  'Robot Domination': {
    triggers: [
      {
        label: ROBODOM,
        on: 'toGraveyard',
        if: (g, self, ev) => ev.t === 'toGraveyard' && ev.obj.owner === self.controller && g.def(ev.obj).types.includes('Creature')
          && !g.pending.some(p => p.src.id === self.id && p.tr.label === ROBODOM),
        effect: function* (c) {
          yield* c.g.draw(c.me, 1)
          c.g.loseLife(c.me, 1)
          const s = live(c.g, c.self); if (s) c.g.addCounters(s, 'plan', 1)
        },
      },
      {
        label: 'Terzo segnalino piano: sacrifica e crea tre Robot 2/2',
        on: 'counters',
        if: (_g, self, ev) => ev.t === 'counters' && ev.obj === self.id && ev.kind === 'plan' && ev.total >= 3 && ev.total - ev.n < 3,
        effect: function* (c) {
          const s = live(c.g, c.self); if (s) c.g.sacrifice(s)
          c.g.createToken(c.me, 'Robot', 3)
        },
      },
    ],
    ai: { value: 3, role: 'engine' },
  },

  'S.H.I.E.L.D. Flying Car': {
    etb: {
      label: 'Esilia fino a una tua creatura (torna alla fine del turno)',
      targets: [opt(T.creatureYou('Flying Car: esilia una tua creatura fino alla sottofase finale'))],
      effect: function* (c) { const o = c.tObj(); if (o && o.zone === 'battlefield') c.g.flicker(c.self, o) },
    },
    crew: 1,
    ai: { value: 3, role: 'protect', hold: true, when: 'response', note: 'salva una creatura dalla rimozione' },
  },

  'S.H.I.E.L.D. Helicarrier': {
    etb: { label: 'Crea due Soldier 1/1', effect: function* (c) { c.g.createToken(c.me, 'Soldier', 2) } },
    crew: 6,
    ai: { value: 4, role: 'token' },
  },

  'Scientist Supreme of A.I.M.': {
    activated: [{
      label: 'Paga 2 vita: copia un\'abilità di un tuo artefatto',
      cost: { life: 2 }, onlyYourTurn: true, oncePerTurn: true,
      targets: [{
        prompt: 'Scientist Supreme: abilità di un artefatto da copiare', zones: ['stack'],
        filter: (g, me, t) => {
          if (t.kind !== 'stack') return false
          const it = g.stack.find(s => s.id === t.id)
          return !!it && it.kind !== 'spell' && it.controller === me && (it.sourceDef.types.includes('Artifact') || !!it.extra.artifactSource)
        },
      }],
      effect: function* (c) {
        const t = c.t()
        const it = t && t.kind === 'stack' ? c.g.stack.find(s => s.id === t.id) : undefined
        if (it) yield* c.g.copyItem(it, c.me, true)
      },
      ai: { role: 'engine', when: 'response' },
    }],
    ai: { value: 3 },
  },

  'She-Hulk, Jade Defender': {
    activated: [{
      label: 'Power-up: distruggi un artefatto o incantesimo, +1/+1', cost: { mana: '{4}{G}{G}' }, powerUp: true,
      targets: [opt(T.permanent('She-Hulk: fino a un artefatto o incantesimo', (g, o) => g.isType(o, 'Artifact') || g.isType(o, 'Enchantment')))],
      effect: function* (c) {
        const o = c.tObj(); if (o && o.zone === 'battlefield') c.g.destroy(o)
        const s = live(c.g, c.self); if (s) c.g.addCounters(s, '+1/+1', 1)
      },
      ai: { role: 'removal', when: 'main1' },
    }],
    ai: { value: 5, role: 'threat' },
  },

  'Shuri, Wakandan Inventor': {
    costReduction: (g, _self, card) => (g.isType(card, 'Artifact') ? 1 : 0),
    activated: [{
      label: '{1}, {T}: un tuo artefatto diventa copia di un altro', cost: { mana: '{1}', tap: true }, sorcery: true,
      targets: [
        T.permanent('Shuri: artefatto che diventa una copia', (g, o, me) => o.controller === me && g.isType(o, 'Artifact')),
        { ...T.permanent('Shuri: artefatto da copiare', (g, o, me) => o.controller === me && g.isType(o, 'Artifact')), distinct: true },
      ],
      effect: function* (c) {
        const a = c.tObj(0), b = c.tObj(1)
        if (!a || !b || a.zone !== 'battlefield' || b.zone !== 'battlefield') return
        const prev = { isCopy: a.isCopy, nl: a.copyNotLegendary }
        a.isCopy = c.g.def(b)
        a.copyNotLegendary = true
        a.name = c.g.def(a).name
        c.g.buff(a, `copia di ${a.name}`)
        const id = a.id
        // "fino a fine turno": l'effetto finisce nella sottofase di pulizia (514.2)
        c.g.atCleanup(() => {
          const x = c.g.get(id)
          if (!x || x.zone !== 'battlefield') return
          x.isCopy = prev.isCopy; x.copyNotLegendary = prev.nl; x.name = c.g.def(x).name
        })
      },
      ai: { role: 'utility', when: 'main1' },
    }],
    ai: { value: 3, role: 'engine' },
  },

  'Speed, Young Avenger': {
    triggers: [{
      label: 'Puoi pagare {1}: una creatura con rapidità bloccabile solo da creature con rapidità',
      on: 'cast',
      if: (_g, self, ev) => ev.t === 'cast' && ev.player === self.controller && !ev.item.sourceDef.types.includes('Creature'),
      effect: function* (c) {
        const spec = T.creature('Speed: creatura con rapidità', (g, o) => g.has(o, 'haste'))
        // senza bersagli possibili la riflessiva non andrebbe in pila: pagare non servirebbe a nulla, quindi non si chiede
        if (!c.g.hasTargetsFor([spec], c.me, c.self, [])) return
        if (!(yield* c.g.payOrNot(c.me, 1, 'Speed: una creatura con rapidità può essere bloccata solo da creature con rapidità'))) return
        // "When you do" (603.12): riflessiva in pila con il suo bersaglio
        c.g.reflexive(c.self, c.me, 'Creatura con rapidità bloccabile solo da creature con rapidità', function* (r) {
          const o = r.tObj(0)
          if (o && o.zone === 'battlefield') r.g.grant(o, { flags: { onlyHasteBlock: true } })
        }, { targets: [spec] })
      },
    }],
    ai: { value: 3, role: 'threat' },
  },

  'Stark Industries Executive': {
    activated: [{
      label: '{2}, {T}: crea un Treasure', cost: { mana: '{2}', tap: true },
      effect: function* (c) { c.g.createToken(c.me, 'Treasure', 1) },
      ai: { role: 'ramp', when: 'endOfOppTurn' },
    }],
    ai: { value: 1.5, role: 'ramp' },
  },

  'Stature, Size Shifter': {
    selfFlags: (g, self) => ({ unblockable: g.power(self) <= 1 }),
    activated: [{
      label: 'Power-up: X segnalini +1/+1', cost: { mana: '{X}{U}{U}' }, powerUp: true, x: true,
      effect: function* (c) { const s = live(c.g, c.self); if (s && c.x > 0) c.g.addCounters(s, '+1/+1', c.x) },
      ai: { role: 'pump', when: 'main2', note: 'X grande, perde l\'imbloccabilità' },
    }],
    ai: { value: 2, role: 'threat' },
  },

  'Storm, Windrider': {
    attackRestriction: (g, self, attacker, defender) => !(defender === self.controller && g.has(attacker, 'flying')),
    blockRestriction: (g, self, attacker, blocker) => !(attacker.controller === self.controller && g.has(blocker, 'flying')),
    triggers: [{
      label: 'Le creature bersaglio ottengono volare',
      on: 'cast',
      if: (_g, self, ev) => ev.t === 'cast' && ev.player === self.controller && ev.targetsCreatures.length > 0,
      effect: function* (c) {
        if (c.ev?.t !== 'cast') return
        for (const id of c.ev.targetsCreatures) { const o = c.g.get(id); if (o && o.zone === 'battlefield') c.g.grant(o, { kw: ['flying'] }) }
      },
    }],
    ai: { value: 6, role: 'threat' },
  },

  'Super Villain Lockup': {
    etb: {
      label: 'Esilia una creatura avversaria tappata finché resta in campo',
      targets: [T.creatureOpp('Super Villain Lockup: creatura avversaria tappata', (_g, o) => o.tapped)],
      effect: function* (c) { const o = c.tObj(); const s = live(c.g, c.self); if (o && s) c.g.exileUntilLeaves(s, o) },
    },
    ai: { value: 3, role: 'removal', hold: true, when: 'endOfOppTurn', note: 'lampo: dopo che un avversario attacca' },
  },

  'Super-Skrull': {
    activated: [
      { label: '{2}{W}: crea un Wall 0/4', cost: { mana: '{2}{W}' }, effect: function* (c) { c.g.createToken(c.me, 'Wall', 1) }, ai: { role: 'token', when: 'endOfOppTurn' } },
      { label: '{3}{G}: +4/+4', cost: { mana: '{3}{G}' }, effect: function* (c) { const s = live(c.g, c.self); if (s) c.g.grant(s, { pt: [4, 4] }) }, ai: { role: 'pump', when: 'combat' } },
      {
        label: '{4}{R}: 4 danni a una creatura', cost: { mana: '{4}{R}' }, targets: [T.creature('Super-Skrull: 4 danni a una creatura')],
        effect: function* (c) { const o = c.tObj(); if (o) c.g.dealDamage(c.self, { kind: 'obj', id: o.id }, 4) }, ai: { role: 'removal' },
      },
      {
        label: '{5}{U}: un giocatore pesca quattro carte', cost: { mana: '{5}{U}' }, targets: [T.player('Super-Skrull: chi pesca quattro carte')],
        effect: function* (c) { const p = c.t(); if (p && p.kind === 'player') yield* c.g.draw(p.p, 4) }, ai: { role: 'draw', when: 'endOfOppTurn' },
      },
    ],
    ai: { value: 6, role: 'threat' },
  },

  'Super-Soldier Serum': {
    aura: T.creature('Super-Soldier Serum: creatura da incantare'),
    statics: (_g, self) => [{
      affects: (_gg, o) => self.attachedTo !== undefined && o.id === self.attachedTo,
      pt: [2, 2], addKeywords: ['first strike', 'vigilance'], addTypes: ['Legendary', 'Soldier'],
    }],
    triggers: [
      ...(['attacks', 'blocks'] as const).map((on): Trigger => ({
        label: 'Assegna qualsiasi numero di tuoi Equipaggiamenti',
        on,
        if: (g, self, ev) =>
          self.attachedTo !== undefined && g.battlefield(self.controller).some(o => g.hasSub(o, 'Equipment')) &&
          (ev.t === 'attacks' ? ev.attackers.includes(self.attachedTo) : ev.t === 'blocks' && ev.blocker === self.attachedTo),
        targets: [opt(T.permanent('Super-Soldier Serum: Equipaggiamenti da assegnare', (g, o, me) => o.controller === me && g.hasSub(o, 'Equipment')), 0, 20)],
        effect: function* (c) {
          const host = c.g.get(c.self.attachedTo)
          if (!host || host.zone !== 'battlefield') return
          for (const g of c.targets) for (const t of g) { const e = t.kind === 'obj' ? c.g.get(t.id) : undefined; if (e && e.zone === 'battlefield') c.g.attach(e, host) }
        },
      })),
    ],
    ai: { value: 4, role: 'pump' },
  },

  'Take Up the Shield': {
    spell: {
      targets: [T.creature('Take Up the Shield: +1/+1, legame vitale e indistruttibile')],
      effect: function* (c) { const o = c.tObj(); if (o) { c.g.addCounters(o, '+1/+1', 1); c.g.grant(o, { kw: ['lifelink', 'indestructible'] }) } },
      ai: { role: 'protect', hold: true, when: 'response' },
    },
    ai: { value: 2 },
  },

  'Team Tactics': {
    teamwork: 1,
    spell: {
      targets: [T.creature('Team Tactics: doppio attacco')],
      effect: function* (c) { const o = c.tObj(); if (o) c.g.grant(o, { kw: c.teamwork ? ['double strike', 'trample'] : ['double strike'] }) },
      ai: { role: 'pump', hold: true, when: 'combat' },
    },
    ai: { value: 2 },
  },

  'Thanos, the Mad Titan': {
    activated: [{
      label: 'Power-up: due +1/+1, distruggi le altre creature pari o dispari', cost: { mana: '{C}{W}{U}{B}{R}{G}' }, powerUp: true,
      effect: function* (c) {
        const s = live(c.g, c.self)
        if (s) c.g.addCounters(s, '+1/+1', 2)
        const [ch] = yield* c.g.choose(c.me, 'Thanos: scegli dispari o pari', ['Dispari', 'Pari'], 1, 1, c.self)
        const odd = ch === 0
        for (const o of c.g.creatures()) {
          if (o.id === c.self.id) continue
          if ((c.g.manaValue(o) % 2 === 1) === odd) c.g.destroy(o)
        }
      },
      ai: { role: 'removal', when: 'main1' },
    }],
    ai: { value: 7, role: 'threat' },
  },
}

export default scripts
