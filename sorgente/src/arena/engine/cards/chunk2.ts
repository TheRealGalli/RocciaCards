/* Chunk 2: da Dependable Quinjet a Loki, God of Mischief. */
import type { CardScript, Ctx, Obj, TargetSpec } from '../types'
import type { Game } from '../game'
import { T, mode } from './_helpers'
import { parseCost } from '../mana'

const live = (g: Game, o: Obj) => { const x = g.get(o.id); return x && x.zone === 'battlefield' ? x : undefined }
const nonland = (prompt: string) => T.permanent(prompt, (g, o) => !g.isType(o, 'Land'))
const indep = (s: TargetSpec): TargetSpec => ({ ...s, independent: true })
const fightSpecs = (m: number): TargetSpec[] => [
  indep(mode(T.creatureYou('Scegli una tua creatura che combatte'), m)),
  indep(mode(T.creatureOpp('Scegli una creatura avversaria da combattere'), m)),
]

function* doomReignsPayoff(c: Ctx) {
  const g = c.g
  const tp = c.t()
  if (!tp || tp.kind !== 'player') return
          const top = g.players[tp.p].library.slice(0, 5).map(id => g.get(id)!)
          const ex: Obj[] = []
          for (const o of top) { const e = g.moveTo(o, 'exile'); if (e) ex.push(e) }
          g.pushFx({ t: 'reveal', player: tp.p, cards: ex.map(o => o.cardId), text: 'esiliate' })
          let cast = 0
          let pool = ex.filter(o => !g.isType(o, 'Land'))
          while (cast < 2 && pool.length) {
            const pick = yield* g.chooseObjs(c.me, `Lancia gratis una magia esiliata (${2 - cast} rimaste)`, pool, 0, 1, c.self)
            if (!pick.length) break
            pool = pool.filter(o => o.id !== pick[0].id)
            if (pick[0].zone !== 'exile') continue
            if (yield* g.castSpell(c.me, pick[0], undefined, { free: true })) cast++
          }
}

const scripts: Record<string, CardScript> = {
  'Dependable Quinjet': {
    activated: [{ label: '{T}: aggiungi un mana di qualsiasi colore', cost: { tap: true }, mana: { produce: ['any'] }, effect: function* () {} }],
    crew: 4,
    ai: { value: 3, role: 'ramp' },
  },

  'Doc Samson, Super Psychiatrist': {
    // "If YOU would put one or more counters on a permanent you control": chi mette i segnalini è il controllore della magia/abilità che risolve
    // (o, fuori dalla risoluzione — costi, segnalini d'ingresso — il controllore del permanente)
    modifyCounters: (g, self, target, _kind, n) => (n > 0 && target.zone === 'battlefield' && target.controller === self.controller && (g.resolving?.controller ?? target.controller) === self.controller ? n + 1 : n),
    activated: [{ label: '{T}: aggiungi X mana di un colore (X = forza)', cost: { tap: true }, mana: { produce: ['any'], amount: (g, self) => Math.max(0, g.power(self)) }, effect: function* () {} }],
    ai: { value: 5, role: 'ramp', note: 'Ogni volta che metti segnalini su un tuo permanente, uno in più di ciascun tipo' },
  },

  'Doctor Doom': {
    etb: { label: 'Crea due Doombot 3/3', effect: function* (c) { c.g.createToken(c.me, 'Doombot', 2) } },
    statics: (_g, self) => [{
      affects: (g, o) => o.id === self.id && g.battlefield(self.controller).some(x => x.id !== self.id && ((g.isCreature(x) && g.isType(x, 'Artifact')) || g.hasSub(x, 'Plan'))),
      addKeywords: ['indestructible'],
    }],
    triggers: [{ label: 'Peschi una carta e perdi 1 punto vita', on: 'endstep', effect: function* (c) { yield* c.g.draw(c.me, 1); c.g.loseLife(c.me, 1) } }],
    ai: { value: 9, role: 'threat', when: 'main1' },
  },

  'Doom Reigns Supreme': {
    triggers: [
      {
        label: 'Un Villain entra: l\'avversario perde 1, guadagni 1, segnalino piano',
        on: 'etb',
        if: (g, self, ev) => ev.t === 'etb' && ev.obj.controller === self.controller && g.hasSub(ev.obj, 'Villain'),
        effect: function* (c) {
          c.g.loseLife(c.opp, 1)
          c.g.gainLife(c.me, 1)
          const s = live(c.g, c.self)
          if (s) c.g.addCounters(s, 'plan', 1)
        },
      },
      {
        label: 'Quinto segnalino piano: sacrifica, poi lancia gratis fino a due magie esiliate',
        on: 'counters',
        if: (_g, self, ev) => ev.t === 'counters' && ev.obj === self.id && ev.kind === 'plan' && ev.total >= 5 && ev.total - ev.n < 5,
        effect: function* (c) {
          const g = c.g
          const s = live(g, c.self)
          if (!s) return
          g.sacrifice(s)
          // "When you do": innescata riflessa (603.12), va in pila con il suo bersaglio
          g.reflexive(c.self, c.me, 'L\'avversario bersaglio esilia le prime cinque carte: lancia gratis fino a due magie', function* (r) { yield* doomReignsPayoff(r) },
            { targets: [T.opponent('Scegli l\'avversario che esilia le prime cinque carte')] })
        },
      },
    ],
    ai: { value: 4, role: 'engine', when: 'main1', note: 'Gioca prima dei Villain' },
  },

  'Elektra, Daughter of the Hand': {
    sneak: '{1}{B}{B}',
    etb: {
      label: 'Distruggi una creatura avversaria con forza 3 o meno',
      targets: [T.creatureOpp('Distruggi una creatura avversaria con forza 3 o meno', (g, o) => g.power(o) <= 3)],
      effect: function* (c) { const t = c.tObj(); if (t) c.g.destroy(t) },
    },
    ai: { value: 6, role: 'removal' },
  },

  'Epic Fight': {
    spell: {
      modes: { options: ['Raddoppia forza e costituzione di una creatura', 'Una tua creatura combatte una creatura avversaria'], min: 1, max: 2 },
      targets: [indep(mode(T.creature('Creatura a cui raddoppiare forza e costituzione'), 0)), ...fightSpecs(1)],
      effect: function* (c) {
        const g = c.g
        if (c.modes.includes(0)) {
          const t = c.tObj(0)
          if (t && t.zone === 'battlefield') { const [p, tt] = g.pt(t); g.grant(t, { pt: [p, tt] }) }
        }
        if (c.modes.includes(1)) {
          const a = c.tObj(1), b = c.tObj(2)
          if (a && b) g.fight(a, b)
        }
      },
      ai: { role: 'removal', when: 'main1' },
    },
    ai: { value: 3 },
  },

  'Futurist Forge': {
    etb: { label: 'Peschi una carta', effect: function* (c) { yield* c.g.draw(c.me, 1) } },
    activated: [{ label: '{3}{U}, sacrifica: peschi due carte', cost: { mana: '{3}{U}', sacSelf: true }, effect: function* (c) { yield* c.g.draw(c.me, 2) }, ai: { role: 'draw', when: 'endOfOppTurn' } }],
    ai: { value: 2, role: 'draw' },
  },

  'Ghost, Spectral Saboteur': {
    selfFlags: () => ({ unblockable: true }),
    ai: { value: 4, role: 'threat', when: 'endOfOppTurn' },
  },

  'Giant Growth': {
    spell: {
      targets: [T.creature('Creatura che prende +3/+3')],
      effect: function* (c) { const t = c.tObj(); if (t) c.g.grant(t, { pt: [3, 3] }) },
      ai: { role: 'pump', hold: true, when: 'combat' },
    },
    ai: { value: 1.5 },
  },

  'Giant-Sized Flying Ant': {
    etb: {
      label: 'Tappa o stappa un permanente non terra',
      modes: { options: ['Tappa un permanente non terra', 'Stappa un permanente non terra'], min: 1, max: 1 },
      targets: [mode(nonland('Tappa un permanente non terra'), 0), mode(nonland('Stappa un permanente non terra'), 1)],
      effect: function* (c) {
        if (c.modes.includes(0)) { const t = c.tObj(0); if (t) c.g.tap(t) }
        if (c.modes.includes(1)) { const t = c.tObj(1); if (t) c.g.untap(t) }
      },
    },
    ai: { value: 3.5, role: 'tempo', when: 'combat' },
  },

  'Go Nuts!': {
    teamwork: 3,
    spell: {
      modes: { options: ['Un segnalino +1/+1 su una creatura', 'Una tua creatura combatte una creatura avversaria'], min: 1, max: 1, teamworkAll: true },
      targets: [indep(mode(T.creature('Creatura che riceve un segnalino +1/+1'), 0)), ...fightSpecs(1)],
      effect: function* (c) {
        const g = c.g
        if (c.modes.includes(0)) { const t = c.tObj(0); if (t) g.addCounters(t, '+1/+1', 1) }
        if (c.modes.includes(1)) { const a = c.tObj(1), b = c.tObj(2); if (a && b) g.fight(a, b) }
      },
      ai: { role: 'removal', when: 'main1' },
    },
    ai: { value: 2 },
  },

  'Guerrilla Gorilla': {
    activated: [{
      label: 'Sacrifica: distruggi un artefatto o incantesimo non creatura', cost: { sacSelf: true }, sorcery: true,
      targets: [T.permanent('Distruggi un artefatto non creatura o un incantesimo non creatura', (g, o) => !g.isCreature(o) && (g.isType(o, 'Artifact') || g.isType(o, 'Enchantment')))],
      effect: function* (c) { const t = c.tObj(); if (t) c.g.destroy(t) },
      ai: { role: 'removal' },
    }],
    ai: { value: 2.5 },
  },

  'HULK SMASH!': {
    teamwork: 4,
    spell: {
      modes: { options: ['Distruggi un artefatto non creatura', 'Una tua creatura infligge danno pari alla sua forza a una creatura avversaria'], min: 1, max: 1, teamworkAll: true },
      targets: [
        mode(T.permanent('Distruggi un artefatto non creatura', (g, o) => g.isType(o, 'Artifact') && !g.isCreature(o)), 0),
        indep(mode(T.creatureYou('Tua creatura che infligge il danno'), 1)),
        indep(mode(T.creatureOpp('Creatura avversaria che subisce il danno'), 1)),
      ],
      effect: function* (c) {
        const g = c.g
        if (c.modes.includes(0)) { const t = c.tObj(0); if (t) g.destroy(t) }
        if (c.modes.includes(1)) {
          const a = c.tObj(1), b = c.tObj(2)
          if (a && b && a.zone === 'battlefield') g.dealDamage(a, { kind: 'obj', id: b.id }, g.power(a))
        }
      },
      ai: { role: 'removal', hold: true, when: 'combat' },
    },
    ai: { value: 2.5 },
  },

  'HYDRA Assault Robot': {
    triggers: [{
      label: 'Infligge 1 danno a un avversario',
      on: 'etb',
      if: (g, self, ev) => ev.t === 'etb' && ev.obj.id !== self.id && ev.obj.controller === self.controller && (g.hasSub(ev.obj, 'Villain') || g.isType(ev.obj, 'Artifact')),
      targets: [T.opponent('Avversario che subisce 1 danno')],
      effect: function* (c) { const t = c.t(); if (t) c.g.dealDamage(c.self, t, 1) },
    }],
    ai: { value: 2.5, role: 'engine' },
  },

  'HYDRA Troopers': {
    etb: {
      label: 'Pedina Villain 2/1 se hai 2+ creature nel cimitero, altrimenti macina due',
      effect: function* (c) {
        const n = c.g.zoneObjs(c.me, 'graveyard').filter(o => c.g.def(o).types.includes('Creature')).length
        if (n >= 2) c.g.createToken(c.me, 'Villain', 1, { tapped: true })
        else c.g.mill(c.me, 2)
      },
    },
    ai: { value: 3 },
  },

  'Hawkeye, Master Marksman': {
    triggers: [{
      label: 'Frecce speciali: paga {1} fino a tre volte',
      on: 'tapped',
      if: (_g, self, ev) => ev.t === 'tapped' && ev.obj === self.id,
      effect: function* (c) {
        const g = c.g
        const ctx = g.spendCtxAbility(c.self)
        let max = 0
        for (let k = 3; k >= 1; k--) if (g.canPay(c.me, parseCost(`{${k}}`), 0, ctx, false)) { max = k; break }
        if (!max) return
        const n = yield* g.chooseNumber(c.me, 'Frecce speciali: quante volte paghi {1}?', 0, max, c.self)
        if (n <= 0 || !g.pay(c.me, parseCost(`{${n}}`), 0, ctx, false)) return
        // "When you do" (603.12): innescata riflessa in pila; si scelgono "fino a" n modi (anche nessuno) e i bersagli
        g.reflexive(c.self, c.me, `Frecce speciali: fino a ${n} effetti`, function* (r) {
          if (r.modes.includes(0)) { const o = r.tObj(0); if (o && o.zone === 'battlefield') r.g.grant(o, { flags: { cantBlock: true } }) }
          if (r.modes.includes(1)) { const x = r.t(1); if (x) r.g.dealDamage(r.self, x, 2) }
          if (r.modes.includes(2)) { yield* r.g.discard(r.me, 1, 'Boomerang: scarta una carta'); yield* r.g.draw(r.me, 1) }
        }, {
          modes: { options: ['Rete: una creatura non può bloccare', 'Esplosiva: 2 danni a un giocatore', 'Boomerang: scarta e poi pesca'], min: 0, max: n },
          targets: [mode(T.creature('Rete: creatura che non può bloccare in questo turno'), 0), mode(T.player('Esplosiva: giocatore che subisce 2 danni'), 1)],
        })
      },
    }],
    ai: { value: 4, role: 'threat', note: 'Quando si tappa (attacco) paga {1} per effetti' },
  },

  'Helicarrier Strike': {
    teamwork: 2,
    spell: {
      targets: [T.creature('Creatura attaccante o bloccante', (g, o) => g.isAttacking(o) || g.isBlocking(o))],
      effect: function* (c) { const t = c.tObj(); if (t) c.g.dealDamage(c.self, { kind: 'obj', id: t.id }, c.teamwork ? 4 : 2) },
      ai: { role: 'removal', hold: true, when: 'combat' },
    },
    ai: { value: 2 },
  },

  'Hero in Training': {
    etb: {
      label: 'Peschi una carta; se controlli un altro Hero, guadagni 2',
      effect: function* (c) {
        yield* c.g.draw(c.me, 1)
        if (c.g.battlefield(c.me).some(o => o.id !== c.self.id && c.g.hasSub(o, 'Hero'))) c.g.gainLife(c.me, 2)
      },
    },
    ai: { value: 3, role: 'draw' },
  },

  'Hex Magic': {
    spell: {
      effect: function* (c) {
        const g = c.g
        const hand = g.zoneObjs(c.me, 'hand')
        const ex: Obj[] = []
        for (const o of hand) { const e = g.moveTo(o, 'exile'); if (e) ex.push(e) }
        yield* g.draw(c.me, ex.length)
        const until = g.endOfNextTurn(c.me)
        for (const e of ex) g.allowPlay(e, c.me, until)
      },
      ai: { role: 'draw', when: 'main1', note: 'Migliore con mano piena' },
    },
    ai: { value: 2 },
  },

  'Hour of Defeat': {
    spell: {
      targets: [T.creature('Distruggi una creatura')],
      effect: function* (c) { const t = c.tObj(); if (t) c.g.destroy(t); yield* c.g.surveil(c.me, 1, c.self) },
      ai: { role: 'removal', hold: true },
    },
    ai: { value: 4 },
  },

  'Hulk, Gamma Goliath': {
    abilityCostReduction: (g, self, src, ab) => (ab.powerUp && src.id !== self.id && g.isCreature(src) && src.controller === self.controller ? 3 : 0),
    activated: [{
      label: 'Power-up {6}{R}{G}: cinque segnalini +1/+1', cost: { mana: '{6}{R}{G}' }, powerUp: true,
      effect: function* (c) { const s = live(c.g, c.self); if (s) c.g.addCounters(s, '+1/+1', 5) },
      ai: { role: 'pump', when: 'main1' },
    }],
    ai: { value: 8, role: 'threat' },
  },

  'Hydraulic Helper': {
    activated: [{ label: '{T}: aggiungi {U} (non per magie non artefatto)', cost: { tap: true }, mana: { produce: ['U'], restrict: 'artifactSpellOrAbility' }, effect: function* () {} }],
    ai: { value: 2, role: 'ramp' },
  },

  'I Am Iron Man': {
    spell: {
      targets: [T.permanent('Artefatto o creatura che diventa una creatura artefatto 4/4 volante', (g, o) => g.isType(o, 'Artifact') || g.isCreature(o))],
      effect: function* (c) {
        const t = c.tObj()
        if (t) c.g.grant(t, { types: ['Artifact', 'Creature'], setPT: [4, 4], kw: ['flying'] })
        yield* c.g.draw(c.me, 1)
      },
      ai: { role: 'pump', hold: true, when: 'combat' },
    },
    ai: { value: 2.5 },
  },

  'Iron Fist, Living Weapon': {
    triggers: [{
      label: 'Guadagna "{T}: infligge danno pari alla sua forza"',
      on: 'cast',
      if: (g, self, ev) => ev.t === 'cast' && ev.player === self.controller && ev.targetsCreatures.some(id => g.get(id)?.controller === self.controller),
      effect: function* (c) { const s = live(c.g, c.self); if (s) { s.mem.fistTurn = c.g.turnNo; c.g.buff(s, 'Arma vivente') } },
    }],
    activated: [{
      label: '{T}: infligge danno pari alla sua forza a un altro bersaglio', cost: { tap: true },
      can: (g, self) => self.mem.fistTurn === g.turnNo,
      targets: [{ prompt: 'Bersaglio (creatura o giocatore, non Iron Fist)', players: true, filter: (g, _me, t, src) => t.kind === 'player' || (t.kind === 'obj' && t.id !== src.id && !!g.get(t.id) && g.get(t.id)!.zone === 'battlefield' && g.isCreature(g.get(t.id)!)) }],
      effect: function* (c) { const t = c.t(); if (t) c.g.dealDamage(c.self, t, c.g.power(c.self)) },
      ai: { role: 'burn' },
    }],
    ai: { value: 3.5, role: 'threat' },
  },

  'Iron Lad, Diverging Destiny': {
    seeTop: true,   // puoi guardare la prima carta del grimorio in qualsiasi momento
    activated: [{
      label: '{T}: rivela la prima carta; se è un artefatto, peschi', cost: { tap: true },
      effect: function* (c) {
        const g = c.g
        const top = g.get(g.players[c.me].library[0])
        if (!top) return
        g.pushFx({ t: 'reveal', player: c.me, cards: [top.cardId], text: 'rivelata' })
        g.say(`${g.players[c.me].name} rivela ${g.def(top).name}`)
        if (g.def(top).types.includes('Artifact')) yield* g.draw(c.me, 1)
      },
      ai: { role: 'draw', when: 'endOfOppTurn' },
    }],
    ai: { value: 3.5, note: 'Puoi guardare la prima carta del grimorio in qualsiasi momento' },
  },

  'Iron Man Armor': {
    etb: {
      label: 'Si attacca a una tua creatura',
      targets: [T.creatureYou('Creatura a cui attaccare Iron Man Armor')],
      effect: function* (c) { const s = live(c.g, c.self), t = c.tObj(); if (s && t) c.g.attach(s, t) },
    },
    statics: (_g, self) => [{ affects: (_g2, o) => o.id === self.attachedTo, pt: [2, 1], addKeywords: ['flying'] }],
    activated: [{
      label: '{2}: diventa una creatura artefatto Construct Hero 0/0 volante', cost: { mana: '{2}' },
      effect: function* (c) {
        const g = c.g
        const s = live(g, c.self)
        if (!s || g.isCreature(s)) return
        const id = s.id
        g.grant(s, { types: ['Artifact', 'Creature', 'Construct', 'Hero'], setPT: [0, 0], kw: ['flying'] })
        g.untilEot({ affects: (_g2, o) => o.id === id, pt: (gg, o) => { const n = gg.battlefield(o.controller).filter(x => gg.isType(x, 'Artifact')).length; return [n, n] } })
      },
      ai: { role: 'threat', when: 'combat' },
    }],
    equip: 2,
    ai: { value: 3.5, role: 'pump' },
  },

  'Iron Man, Master of Machines': {
    selfPT: (g, self) => [g.battlefield(self.controller).filter(o => o.id !== self.id && g.isType(o, 'Artifact')).length, 0],
    triggers: [{
      label: 'Attacca: se è entrato un tuo artefatto in questo turno, peschi',
      on: 'self-attacks', intervening: true,
      if: (g, self) => !!g.turnFlags[`artifactEntered:${self.controller}`],
      effect: function* (c) { yield* c.g.draw(c.me, 1) },
    }],
    ai: { value: 6, role: 'threat' },
  },

  'Ironheart, Clever Champion': {
    improvise: true,
    grantsImprovise: (g, _self, card) => !g.def(card).types.includes('Creature'),
    ai: { value: 5, role: 'engine' },
  },

  'Jessica Jones, Private Eye': {
    activated: [{
      label: '{T}, segnalino stordimento: esilia le prime X carte (X = forza), puoi giocarle in questo turno',
      cost: {
        tap: true,
        custom: { label: 'Metti un segnalino stordimento su Jessica Jones', can: () => true, pay: function* (g, self) { g.addCounters(self, 'stun', 1); return true } },
      },
      effect: function* (c) {
        const g = c.g
        const s = live(g, c.self)
        const x = Math.max(0, s ? g.power(s) : (c.self.mem.lastPower as number ?? g.power(c.self)))
        const ids = g.players[c.me].library.slice(0, x)
        const shown: number[] = []
        for (const id of ids) { const e = g.moveTo(g.get(id)!, 'exile'); if (e) { shown.push(e.cardId); g.allowPlay(e, c.me, g.turnNo, { thisTurnOnly: true }) } }
        // nel turno dell'avversario si giocano solo istantanei e carte con lampo: lo si dice subito
        if (shown.length) g.pushFx({ t: 'reveal', player: c.me, cards: shown, text: g.active === c.me ? 'esiliate: puoi giocarle in questo turno' : 'esiliate: nel turno avversario puoi giocare solo istantanei e carte con lampo' })
      },
      ai: { role: 'draw', when: 'main1' },
    }],
    ai: { value: 3.5 },
  },

  "K'un-Lun Warrior": {
    etb: {
      label: 'Puoi sacrificare un artefatto o scartare una carta: se lo fai, peschi',
      effect: function* (c) {
        const g = c.g
        const arts = g.battlefield(c.me).filter(o => g.isType(o, 'Artifact'))
        const hand = g.zoneObjs(c.me, 'hand')
        const opts: { id: number; label: string }[] = [{ id: 0, label: 'Niente' }]
        if (arts.length) opts.push({ id: 1, label: 'Sacrifica un artefatto' })
        if (hand.length) opts.push({ id: 2, label: 'Scarta una carta' })
        if (opts.length === 1) return
        const [ch] = yield* g.choose(c.me, "K'un-Lun Warrior: sacrifichi un artefatto o scarti una carta per pescare?", opts, 1, 1, c.self)
        let done = false
        if (ch === 1) {
          const [a] = yield* g.chooseObjs(c.me, 'Sacrifica un artefatto', arts, 1, 1, c.self)
          if (a && a.zone === 'battlefield') { g.sacrifice(a); done = true }
        } else if (ch === 2) {
          done = (yield* g.discard(c.me, 1, 'Scarta una carta')).length > 0
        }
        if (done) yield* g.draw(c.me, 1)
      },
    },
    ai: { value: 2.5 },
  },

  'Kang the Conqueror': {
    activated: [{
      label: 'Power-up {5}{U}{U}{U}: segnalino +1/+1 e turno extra', cost: { mana: '{5}{U}{U}{U}' }, powerUp: true,
      effect: function* (c) {
        const s = live(c.g, c.self)
        if (s) c.g.addCounters(s, '+1/+1', 1)
        c.g.extraTurn(c.me)
        c.g.players[c.me].mem.extraNoPowerUp = true
      },
      ai: { role: 'engine', when: 'main2' },
    }],
    ai: { value: 7, role: 'threat' },
  },

  "King T'Challa": {
    triggers: [{
      label: 'Un giocatore pesca la seconda carta del turno: peschi',
      on: 'draw',
      if: (_g, _self, ev) => ev.t === 'draw' && ev.nthThisTurn === 2,
      effect: function* (c) { yield* c.g.draw(c.me, 1) },
    }],
    activated: [{
      label: '{4}{W}{U}: trasforma King T\'Challa', cost: { mana: '{4}{W}{U}' }, sorcery: true,
      effect: function* (c) { const s = live(c.g, c.self); if (s && !s.transformed) c.g.transform(s) },
      ai: { role: 'threat', when: 'main1' },
    }],
    ai: { value: 5, role: 'draw', when: 'endOfOppTurn' },
  },
  'Black Panther, Hope Enduring': {
    modifyDamageTaken: (_g, self, victim, n) => (victim.id === self.id ? 0 : n),
    triggers: [{
      label: 'Danno da combattimento a un giocatore: peschi',
      on: 'combatDamagePlayer',
      if: (_g, self, ev) => ev.t === 'combatDamagePlayer' && ev.source === self.id,
      effect: function* (c) { yield* c.g.draw(c.me, 1) },
    }],
    ai: { value: 8, role: 'threat' },
  },

  'Kree Commandos': { ai: { value: 3, role: 'threat' } },

  'Kree Sentinel': {
    activated: [{
      label: 'Basic landcycling {2}', zone: 'hand', cost: { mana: '{2}', discardSelf: true },
      effect: function* (c) { yield* c.g.search(c.me, o => c.g.def(o).types.includes('Land') && c.g.def(o).supertypes.includes('Basic'), 'hand', { prompt: 'Cerca una terra base', src: c.self }) },
      ai: { role: 'ramp', note: 'Cicla se mancano terre' },
    }],
    ai: { value: 4.5, role: 'threat' },
  },

  'Lightning Strike': {
    spell: {
      targets: [T.any('3 danni a un bersaglio')],
      effect: function* (c) { const t = c.t(); if (t) c.g.dealDamage(c.self, t, 3) },
      ai: { role: 'burn', hold: true },
    },
    ai: { value: 2.5 },
  },

  'Loki Laufeyson': {
    activated: [
      {
        label: '{1}, {T}: copia la prossima istantaneo/stregoneria con valore di mana ≤ forza', cost: { mana: '{1}', tap: true },
        effect: function* (c) {
          // innescata ritardata (603.7): esiste anche se Loki lascia il campo; la sua forza si legge al momento del lancio (o all'ultimo momento noto)
          const loki = c.self
          c.g.delayedOn('cast', c.me, loki, 'Loki: copia la magia', function* (r) {
            const ev = r.ev
            if (!ev || ev.t !== 'cast') return
            yield* r.g.copyItem(ev.item, r.me)   // anche se la magia ha lasciato la pila (707.10)
          }, {
            if: (g, ev) => {
              if (ev.t !== 'cast' || ev.player !== c.me) return false
              const d = ev.item.sourceDef
              if (!d.types.includes('Instant') && !d.types.includes('Sorcery')) return false
              const cur = g.get(loki.id)
              const pw = cur && cur.zone === 'battlefield' ? g.power(cur) : g.lki(loki).power
              return ev.item.manaValue <= pw
            },
          })
        },
        ai: { role: 'engine', when: 'main1', note: 'Attivare prima di lanciare un istantaneo o stregoneria economico' },
      },
      {
        label: 'Power-up {4}{R}: due segnalini +1/+1', cost: { mana: '{4}{R}' }, powerUp: true,
        effect: function* (c) { const s = live(c.g, c.self); if (s) c.g.addCounters(s, '+1/+1', 2) },
        ai: { role: 'pump', when: 'main1' },
      },
    ],
    ai: { value: 3.5, role: 'engine' },
  },

  'Loki, God of Mischief': {
    triggers: [{
      label: 'Un tuo effetto bersaglia: peschi una carta',
      on: 'targeted', oncePerTurn: true,
      if: (g, self, ev) => {
        if (ev.t !== 'targeted' || ev.item.kind === 'spell' || ev.item.controller !== self.controller) return false
        if (ev.target.kind === 'player') return true
        if (ev.target.kind !== 'obj') return false
        const o = g.get(ev.target.id)
        return !!o && o.zone === 'battlefield'
      },
      effect: function* (c) { yield* c.g.draw(c.me, 1) },
    }],
    ai: { value: 3, role: 'draw' },
  },
}
export default scripts
