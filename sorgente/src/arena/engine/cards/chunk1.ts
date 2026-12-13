/* Chunk 1: A.I.M. Scientists … Dark Deed. Testo Oracle esatto in ../../data/oracle.json. */
import type { Game } from '../game'
import type { CardScript, GameEvent, Obj, PlayerId, TargetSpec } from '../types'
import { T, opt, mode } from './_helpers'

/* ---------- aiuti locali ---------- */
const attacksAlone = (self: Obj, ev: GameEvent) => ev.t === 'attacks' && ev.player === self.controller && ev.attackers.length === 1
const live = (g: Game, o: Obj) => { const x = g.get(o.id); return x && x.zone === 'battlefield' ? x : undefined }
const isOn = (o: Obj | undefined) => !!o && o.zone === 'battlefield'
const blackSymbols = (cost: string) => [...cost.matchAll(/\{([^}]+)\}/g)].filter(m => m[1].split('/').includes('B')).length
/* "un altro <sottotipo> che controlli entra" */
const anotherEnters = (sub: string) => (g: Game, self: Obj, ev: GameEvent) =>
  ev.t === 'etb' && ev.obj.id !== self.id && ev.obj.controller === self.controller && g.hasSub(ev.obj, sub)
const villainToken = (g: Game, p: PlayerId, n = 1, tapped = false) => g.createToken(p, 'Villain', n, { tapped })
/* scarta una carta precisa dalla mano (conta come scarto) */
function* discardThis(g: Game, p: PlayerId, o: Obj) { return yield* g.discard(p, 1, 'Scarta', x => x.id === o.id) }

/* "sacrifica un artefatto o scarta una carta non terra" (Bullseye) */
const bullseyeOptions = (g: Game, p: PlayerId) => [
  ...g.battlefield(p).filter(o => g.isType(o, 'Artifact')),
  ...g.zoneObjs(p, 'hand').filter(o => !g.isType(o, 'Land')),
]
function* bullseyePay(g: Game, p: PlayerId, min: number, src: Obj, allowed?: Obj[]): Generator<import('../types').Decision, boolean, import('../types').Answer> {
  const opts = allowed ?? bullseyeOptions(g, p)
  if (opts.length < min || !opts.length) return false
  const pick = yield* g.chooseObjs(p, 'Sacrifica un artefatto o scarta una carta non terra', opts, min, 1, src)
  const o = pick[0]
  if (!o) return false
  if (o.zone === 'battlefield') g.sacrifice(o)
  else if (o.zone === 'hand') yield* discardThis(g, p, o)
  else return false
  return true
}

const scripts: Record<string, CardScript> = {
  'A.I.M. Scientists': {
    etb: { label: 'Trama', effect: function* (c) { yield* c.g.connive(c.self) } },
    activated: [{
      label: 'Basic landcycling {2}', zone: 'hand', cost: { mana: '{2}', discardSelf: true },
      effect: function* (c) { yield* c.g.search(c.me, o => c.g.isType(o, 'Land') && c.g.def(o).supertypes.includes('Basic'), 'hand', { prompt: 'Cerca una terra base', src: c.self }) },
      ai: { role: 'ramp', note: 'Solo se mancano terre' },
    }],
    ai: { value: 3, role: 'threat', when: 'main1' },
  },

  'A.I.M. Synthoids': {
    etb: { label: 'Sorveglia 2', effect: function* (c) { yield* c.g.surveil(c.me, 2, c.self) } },
    ai: { value: 2, role: 'utility' },
  },

  'Abomination, Terrifying Titan': {
    activated: [{
      label: 'Power-up {5}{R/G}{R/G}: +1/+1 e combatte', powerUp: true, cost: { mana: '{5}{R/G}{R/G}' },
      targets: [opt(T.creatureOpp('Abomination combatte fino a una creatura avversaria'))],
      effect: function* (c) {
        const me = live(c.g, c.self)
        if (!me) return
        c.g.addCounters(me, '+1/+1', 1)
        const t = c.tObj()
        if (t && isOn(t)) c.g.fight(me, t)
      },
      ai: { role: 'removal', when: 'main1' },
    }],
    ai: { value: 4.5, role: 'threat' },
  },

  'Aerial Doombot': {
    activated: [{
      label: 'Power-up {5}{U}: tre segnalini +1/+1', powerUp: true, cost: { mana: '{5}{U}' },
      effect: function* (c) { const me = live(c.g, c.self); if (me) c.g.addCounters(me, '+1/+1', 3) },
      ai: { role: 'pump', when: 'main1' },
    }],
    ai: { value: 1.5, role: 'threat' },
  },

  'Agent 13, Sharon Carter': {
    triggers: [{ label: 'Attacca da sola: indaga', on: 'attacks', if: (_g, self, ev) => attacksAlone(self, ev), effect: function* (c) { c.g.investigate(c.me) } }],
    ai: { value: 3, role: 'engine', note: 'Attacca con una sola creatura per indagare' },
  },

  'Agent Maria Hill': {
    triggers: [{
      label: 'Tappata per il lavoro di squadra: +1/+1 e peschi', on: 'tapped',
      if: (_g, self, ev) => ev.t === 'tapped' && ev.obj === self.id && ev.forCost === 'teamwork',
      effect: function* (c) { const me = live(c.g, c.self); if (me) c.g.addCounters(me, '+1/+1', 1); yield* c.g.draw(c.me, 1) },
    }],
    ai: { value: 2, role: 'engine', note: 'Tapparla per il lavoro di squadra' },
  },

  'Agent Phil Coulson': {
    activated: [{
      label: '{T}: +1/+1 su ogni altro tuo Eroe', cost: { tap: true },
      effect: function* (c) {
        for (const o of c.g.battlefield(c.me)) if (o.id !== c.self.id && c.g.hasSub(o, 'Hero')) c.g.addCounters(o, '+1/+1', 1)
      },
      ai: { role: 'pump', when: 'endOfOppTurn' },
    }],
    ai: { value: 3, role: 'engine' },
  },

  'Agents of HYDRA': {
    triggers: [{
      label: 'Muore: pedina Villain 2/1', on: 'dies', if: (_g, self, ev) => ev.t === 'ltb' && ev.last.id === self.id,
      effect: function* (c) { villainToken(c.g, c.me) },
    }],
    ai: { value: 2, role: 'token' },
  },

  'Agents of S.H.I.E.L.D.': {
    triggers: [{
      label: 'Attacca da sola: +1/+1', on: 'attacks', if: (_g, self, ev) => attacksAlone(self, ev),
      effect: function* (c) {
        const ev = c.ev as Extract<GameEvent, { t: 'attacks' }>
        const a = c.g.get(ev.attackers[0])
        if (isOn(a)) c.g.grant(a!, { pt: [1, 1] })
      },
    }],
    ai: { value: 2, role: 'utility' },
  },

  "Ant-Man's Army": {
    etb: {
      label: 'Crea un Cibo o un Tesoro',
      effect: function* (c) {
        const [i] = yield* c.g.choose(c.me, 'Crea una pedina', ['Cibo (Food)', 'Tesoro (Treasure)'], 1, 1, c.self)
        c.g.createToken(c.me, i === 1 ? 'Treasure' : 'Food')
      },
    },
    ai: { value: 3, role: 'token' },
  },

  'Ant-Man, Colony Commander': {
    triggers: [
      {
        label: 'Attacca: puoi pagare {1} per +1/+1', on: 'self-attacks',
        effect: function* (c) {
          if (!c.g.hasTargetsFor([T.creature('')], c.me, c.self, [])) return
          if (!(yield* c.g.payOrNot(c.me, 1, 'Ant-Man: metti un segnalino +1/+1 su una creatura bersaglio'))) return
          // riflessiva "When you do" (603.12): va in pila, con il suo bersaglio
          c.g.reflexive(c.self, c.me, 'Segnalino +1/+1 su una creatura bersaglio', function* (r) {
            const x = r.tObj(0)
            if (isOn(x)) r.g.addCounters(x!, '+1/+1', 1)
          }, { targets: [T.creature('Ant-Man: segnalino +1/+1 su una creatura bersaglio')] })
        },
      },
      {
        label: 'Metti un segnalino +1/+1: pedina Insetto 1/1', on: 'counters', oncePerTurn: true,
        if: (g, self, ev) => {
          if (ev.t !== 'counters' || ev.kind !== '+1/+1') return false
          const o = g.get(ev.obj)
          if (!o || !g.isCreature(o)) return false
          // chi mette il segnalino: il controllore della magia/abilità che risolve (altrimenti chi controlla la creatura)
          const who = g.resolving ? g.resolving.controller : o.controller
          return who === self.controller
        },
        effect: function* (c) { c.g.createToken(c.me, 'Insect') },
      },
    ],
    ai: { value: 3.5, role: 'engine' },
  },

  'Arc Reactor': {
    improvise: true,
    entersTapped: true,
    activated: [{ label: '{T}: aggiungi {C}{C}{C}', cost: { tap: true }, mana: { produce: ['C'], amount: () => 3 }, effect: function* () {} }],
    ai: { value: 3, role: 'ramp' },
  },

  'Arnim Zola, Bio-Fanatic': {
    activated: [{
      label: '{3}, {T}: pedina Villain 2/1 tappata', cost: { mana: '{3}', tap: true },
      can: (g, self) => g.zoneObjs(self.controller, 'graveyard').filter(o => g.def(o).types.includes('Creature')).length >= 2,
      effect: function* (c) { villainToken(c.g, c.me, 1, true) },
      ai: { role: 'token', when: 'endOfOppTurn' },
    }],
    ai: { value: 3, role: 'engine' },
  },

  'Atlantis Attacks': {
    teamwork: 4,
    spell: {
      modes: { options: ['Un giocatore bersaglio crea un Leviatano 6/5 con anti-malocchio', 'Fai tornare uno o due permanenti non terra bersaglio in mano'], min: 1, max: 1, teamworkAll: true },
      targets: [
        mode(T.player('Giocatore che crea il Leviatano'), 0),
        mode({ ...T.permanent('Uno o due permanenti non terra da far tornare in mano', (g, o) => !g.isType(o, 'Land')), min: 1, max: 2 }, 1),
      ],
      effect: function* (c) {
        if (c.modes.includes(0)) { const t = c.t(0); if (t && t.kind === 'player') c.g.createToken(t.p, 'Leviathan') }
        if (c.modes.includes(1)) for (const t of c.targets[1] ?? []) { if (t.kind !== 'obj') continue; const o = c.g.get(t.id); if (isOn(o)) c.g.bounce(o!) }
      },
      ai: { role: 'bounce', when: 'main1', note: 'Leviatano per te; con lavoro di squadra anche il rimbalzo degli avversari' },
    },
    ai: { value: 4 },
  },

  'Avengers Assemble!': {
    statics: (_g, self) => [{ affects: (g, o) => o.controller === self.controller && g.isCreature(o) && g.hasSub(o, 'Hero'), pt: [2, 2] }],
    triggers: [{
      label: 'Fine turno: se un Eroe ha attaccato o è entrato, peschi', on: 'step', intervening: true,
      if: (g, self, ev) => ev.t === 'step' && ev.step === 'end' && (g.players[self.controller].attackedWithHero || g.players[self.controller].heroEnteredThisTurn),
      effect: function* (c) { yield* c.g.draw(c.me, 1) },
    }],
    ai: { value: 4, role: 'pump', when: 'combat', note: 'Lampo: si può lanciare in combattimento' },
  },

  'Avengers Tower': {
    activated: [
      { label: 'Aggiungi {C}', cost: { tap: true }, mana: { produce: ['C'] }, effect: function* () {} },
      { label: 'Aggiungi un mana di qualsiasi colore (solo Eroi)', cost: { tap: true }, mana: { produce: ['any'], restrict: 'hero' }, effect: function* () {} },
      {
        label: '{4}, {T}: guarda le prime tre, prendi un Eroe', cost: { mana: '{4}', tap: true },
        effect: function* (c) { yield* c.g.lookPick(c.me, 3, o => c.g.hasSub(o, 'Hero'), 'hand', { prompt: 'Puoi rivelare una carta Eroe e prenderla', src: c.self }) },
        ai: { role: 'draw', when: 'endOfOppTurn' },
      },
    ],
    ai: { value: 1 },
  },

  'Avengers: Under Siege': {
    chapters: [
      function* (c) { villainToken(c.g, c.me, 2) },
      function* (c) {
        for (const o of c.g.creatures()) if (!c.g.hasSub(o, 'Villain')) c.g.dealDamage(c.self, { kind: 'obj', id: o.id }, 2)
        c.g.dealDamage(c.self, { kind: 'player', p: c.opp }, 2)
      },
      function* (c) {
        const n = c.g.battlefield(c.me).filter(o => c.g.hasSub(o, 'Villain')).length
        if (n) c.g.createToken(c.me, 'Treasure', n)
      },
    ],
    ai: { value: 4, role: 'token' },
  },

  'Baron Helmut Zemo': {
    triggers: [
      {
        label: 'Lanci una magia nera dalla mano: trama', on: 'cast',
        if: (_g, self, ev) => ev.t === 'cast' && ev.player === self.controller && ev.fromHand && ev.item.kind === 'spell' && ev.item.sourceDef.colors.includes('B'),
        effect: function* (c) { yield* c.g.connive(c.self) },
      },
      {
        // segna (senza andare in pila) che Zemo ha attaccato in questo turno, per Boast
        label: 'Zemo ha attaccato', on: 'attacks',
        if: (g, self, ev) => { if (ev.t === 'attacks' && ev.attackers.includes(self.id)) self.mem.attackedTurn = g.turnNo; return false },
        effect: function* () {},
      },
    ],
    activated: [{
      label: 'Boast: esilia carte nere (15+ simboli {B}) e lancia fino a tre copie gratis', oncePerTurn: true,
      can: (g, self) => self.mem.attackedTurn === g.turnNo &&
        g.zoneObjs(self.controller, 'graveyard').filter(o => g.def(o).colors.includes('B')).reduce((s, o) => s + blackSymbols(g.def(o).cost), 0) >= 15,
      cost: {
        custom: {
          label: 'Esilia carte nere dal cimitero con 15 o più simboli di mana nero',
          can: () => true,
          pay: function* (g, self, item) {
            const p = self.controller
            const black = g.zoneObjs(p, 'graveyard').filter(o => g.def(o).colors.includes('B'))
            let pick = yield* g.chooseObjs(p, 'Boast: scegli carte nere da esiliare (almeno 15 simboli {B})', black, 1, black.length, self)
            let tot = pick.reduce((s, o) => s + blackSymbols(g.def(o).cost), 0)
            // completa da solo se la scelta non basta
            for (const o of black.filter(o => !pick.includes(o)).sort((a, b) => blackSymbols(g.def(b).cost) - blackSymbols(g.def(a).cost))) {
              if (tot >= 15) break
              pick = [...pick, o]; tot += blackSymbols(g.def(o).cost)
            }
            if (tot < 15) return false
            const ex: number[] = []
            for (const o of pick) { const e = g.exile(o); if (e) ex.push(e.id) }
            item.extra.zemoExiled = ex
            return true
          },
        },
      },
      effect: function* (c) {
        const g = c.g
        const ids = (c.item.extra.zemoExiled as number[] | undefined) ?? []
        let cast = 0
        for (;;) {
          if (cast >= 3) break
          const cands = ids.map(id => g.get(id)).filter((o): o is Obj => !!o && o.zone === 'exile' && !g.def(o).types.includes('Land'))
          if (!cands.length) break
          const [o] = yield* g.chooseObjs(c.me, `Boast: lancia una copia senza pagare (${cast}/3), o nessuna`, cands, 0, 1, c.self)
          if (!o) break
          // si lancia una copia della carta (707.12): la carta vera resta in esilio; la copia di un permanente entra come pedina
          ids.splice(ids.indexOf(o.id), 1)
          if (!(yield* g.castCopyOfCard(c.me, o, { free: true }))) continue
          cast++
        }
      },
      ai: { role: 'threat', when: 'combat' },
    }],
    ai: { value: 4, role: 'engine' },
  },

  'Baron Strucker, HYDRA Overlord': {
    costReduction: (g, _self, card) => (g.hasSub(card, 'Villain') ? 1 : 0),
    triggers: [{
      label: 'Un altro Villain entra: puoi farlo tramare (una volta per turno)', on: 'etb',
      if: (g, self, ev) => anotherEnters('Villain')(g, self, ev) && self.mem.conniveTurn !== g.turnNo,
      effect: function* (c) {
        if (c.self.mem.conniveTurn === c.g.turnNo) return
        const ev = c.ev as Extract<GameEvent, { t: 'etb' }>
        if (!(yield* c.g.yesNo(c.me, `Baron Strucker: far tramare ${c.g.def(ev.obj).name}?`, c.self))) return
        c.self.mem.conniveTurn = c.g.turnNo
        yield* c.g.connive(c.g.get(ev.obj.id) ?? ev.obj)
      },
    }],
    ai: { value: 3.5, role: 'engine' },
  },

  'Black Panther, Vanguard': {
    triggers: [{
      label: 'Un altro Eroe non pedina entra', on: 'etb',
      if: (g, self, ev) => anotherEnters('Hero')(g, self, ev) && ev.t === 'etb' && !ev.obj.token,
      modes: { options: ['Crea una pedina Soldato 1/1 bianca', 'Le tue creature prendono +1/+1 fino a fine turno'], min: 1, max: 1 },
      effect: function* (c) {
        if (c.modes.includes(0)) c.g.createToken(c.me, 'Soldier')
        if (c.modes.includes(1)) for (const o of c.g.creatures(c.me)) c.g.grant(o, { pt: [1, 1] })
      },
    }],
    ai: { value: 4, role: 'engine' },
  },

  'Black Widow, Double Agent': {
    triggers: [{
      label: 'Attacca da sola: attacco improvviso e minaccia', on: 'attacks', if: (_g, self, ev) => attacksAlone(self, ev),
      effect: function* (c) {
        const ev = c.ev as Extract<GameEvent, { t: 'attacks' }>
        const a = c.g.get(ev.attackers[0])
        if (isOn(a)) c.g.grant(a!, { kw: ['first strike', 'menace'] })
      },
    }],
    ai: { value: 3.5, role: 'threat' },
  },

  'Black Widow, Super Spy': {
    triggers: [{
      label: 'Danno a un giocatore: esilia fino a una non terra', on: 'combatDamagePlayer',
      if: (_g, self, ev) => ev.t === 'combatDamagePlayer' && ev.source === self.id,
      effect: function* (c) {
        const g = c.g
        const ev = c.ev as Extract<GameEvent, { t: 'combatDamagePlayer' }>
        const victim = ev.player
        let found: Obj | undefined
        const shown: number[] = []
        while (g.players[victim].library.length) {
          const top = g.get(g.players[victim].library[0])!
          const e = g.exile(top)
          if (!e) break
          shown.push(e.cardId)
          if (!g.isType(e, 'Land')) { found = e; break }
        }
        if (shown.length) g.pushFx({ t: 'reveal', player: victim, cards: shown, text: 'esiliata' })
        const me = live(g, c.self)
        let counter = false
        if (me) counter = yield* g.yesNo(c.me, 'Black Widow: metti un segnalino +1/+1 su di lei? (altrimenti puoi lanciare la carta esiliata in questo turno)', c.self)
        if (counter && me) { g.addCounters(me, '+1/+1', 1); return }
        if (found) g.allowPlay(found, c.me, g.turnNo, { anyMana: true, thisTurnOnly: true })
      },
    }],
    ai: { value: 3, role: 'threat' },
  },

  'Blazing Crescendo': {
    spell: {
      targets: [T.creature('Creatura che prende +3/+1')],
      effect: function* (c) {
        const t = c.tObj()
        if (isOn(t)) c.g.grant(t!, { pt: [3, 1] })
        const top = c.g.players[c.me].library[0]
        if (top === undefined) return
        const e = c.g.exile(c.g.get(top)!)
        if (e) { c.g.pushFx({ t: 'reveal', player: c.me, cards: [e.cardId], text: 'esiliata' }); c.g.allowPlay(e, c.me, c.g.endOfNextTurn(c.me)) }
      },
      ai: { role: 'pump', hold: true, when: 'combat' },
    },
    ai: { value: 2 },
  },

  'Brave Brawler': {
    activated: [{
      label: 'Power-up {4}{W}: due segnalini +1/+1', powerUp: true, cost: { mana: '{4}{W}' },
      effect: function* (c) { const me = live(c.g, c.self); if (me) c.g.addCounters(me, '+1/+1', 2) },
      ai: { role: 'pump', when: 'main1' },
    }],
    ai: { value: 2, role: 'threat' },
  },

  'Bruce Banner': {
    activated: [
      {
        label: '{X}{X}, {T}: peschi X carte', cost: { mana: '{X}{X}', tap: true }, x: true, sorcery: true,
        effect: function* (c) { if (c.x > 0) yield* c.g.draw(c.me, c.x) },
        ai: { role: 'draw', when: 'main2' },
      },
      {
        label: '{2}{R}{R}{G}{G}: trasforma Bruce Banner', cost: { mana: '{2}{R}{R}{G}{G}' }, sorcery: true,
        effect: function* (c) { const me = live(c.g, c.self); if (me && !me.transformed) c.g.transform(me) },
        ai: { role: 'threat', when: 'main1' },
      },
    ],
    ai: { value: 3, role: 'engine' },
  },
  'The Incredible Hulk': {
    triggers: [{
      label: 'Rabbia: +1/+1; se attacca, stappa e combattimento extra', on: 'damage',
      if: (_g, self, ev) => ev.t === 'damage' && ev.target.kind === 'obj' && ev.target.id === self.id,
      effect: function* (c) {
        const me = live(c.g, c.self)
        if (!me) return
        c.g.addCounters(me, '+1/+1', 1)
        if (c.g.isAttacking(me)) { c.g.untap(me); c.g.addCombat() }
      },
    }],
    ai: { value: 8, role: 'threat' },
  },

  'Bullseye, Death Dealer': {
    etb: {
      label: 'Puoi sacrificare un artefatto o scartare una non terra: 2 danni',
      effect: function* (c) {
        const g = c.g
        if (!bullseyeOptions(g, c.me).length) return
        if (!(yield* g.yesNo(c.me, 'Bullseye: sacrifichi un artefatto o scarti una carta non terra per infliggere 2 danni?', c.self))) return
        if (!(yield* bullseyePay(g, c.me, 1, c.self))) return
        // riflessiva "When you do": va in pila, l'avversario può rispondere
        g.reflexive(c.self, c.me, '2 danni a qualsiasi bersaglio', function* (r) { const t = r.t(); if (t) r.g.dealDamage(r.self, t, 2) },
          { targets: [T.any('Bullseye infligge 2 danni a un bersaglio')] })
      },
    },
    activated: [{
      label: '{3}, {T}, sacrifica un artefatto o scarta una non terra: 2 danni', cost: {
        mana: '{3}', tap: true,
        custom: {
          label: 'Sacrifica un artefatto o scarta una carta non terra',
          can: (g, self) => bullseyeOptions(g, self.controller).length > 0,
          uses: (g, self) => bullseyeOptions(g, self.controller),
          pay: function* (g, self, _item, allowed) { return yield* bullseyePay(g, self.controller, 1, self, allowed) },
        },
      },
      targets: [T.any('Bullseye infligge 2 danni a un bersaglio')],
      effect: function* (c) { const t = c.t(); if (t) c.g.dealDamage(c.self, t, 2) },
      ai: { role: 'burn', when: 'endOfOppTurn' },
    }],
    ai: { value: 3.5, role: 'removal' },
  },

  "Captain America's Shield": {
    equip: 2,
    statics: (_g, self) => [{ affects: (_g2, o) => o.id === self.attachedTo, pt: [0, 8], addKeywords: ['vigilance'] }],
    triggers: [{
      label: 'La creatura equipaggiata attacca: tappa una creatura avversaria', on: 'attacks',
      if: (_g, self, ev) => ev.t === 'attacks' && self.attachedTo !== undefined && ev.attackers.includes(self.attachedTo),
      targets: [T.creatureOpp('Tappa una creatura del giocatore in difesa')],
      effect: function* (c) { const t = c.tObj(); if (isOn(t)) c.g.tap(t!) },
    }],
    ai: { value: 3, role: 'protect' },
  },

  'Captain America, Super-Soldier': {
    entersWith: { shield: 1 },
    playerHexproof: (_g, self) => (self.counters.shield ?? 0) > 0,
    statics: (_g, self) => (self.counters.shield ?? 0) > 0
      ? [{ affects: (g, o) => o.id !== self.id && o.controller === self.controller && g.isCreature(o) && g.hasSub(o, 'Hero'), addKeywords: ['hexproof'] }]
      : [],
    ai: { value: 4, role: 'protect' },
  },

  'Captain America, Wings of Freedom': {
    triggers: [{
      label: 'Attacca: gli altri tuoi Eroi prendono +X/+X (X = sua costituzione)', on: 'self-attacks',
      effect: function* (c) {
        const me = live(c.g, c.self)
        // se ha lasciato il campo si usa la costituzione all'ultimo momento noto (608.2h)
        const x = me ? c.g.toughness(me) : c.g.lki(c.self).toughness
        for (const o of c.g.creatures(c.me)) if (o.id !== c.self.id && c.g.hasSub(o, 'Hero')) c.g.grant(o, { pt: [x, x] })
      },
    }],
    ai: { value: 3.5, role: 'threat' },
  },

  'Castle Doom': {
    activated: [
      { label: 'Aggiungi {C}', cost: { tap: true }, mana: { produce: ['C'] }, effect: function* () {} },
      { label: 'Aggiungi un mana di qualsiasi colore (solo magie artefatto)', cost: { tap: true }, mana: { produce: ['any'], restrict: 'artifact' }, effect: function* () {} },
      {
        label: '{3}, {T}, sacrifica un artefatto: pedina Doombot 3/3', cost: {
          mana: '{3}', tap: true,
          custom: {
            label: 'Sacrifica un artefatto',
            can: (g, self) => g.battlefield(self.controller).some(o => g.isType(o, 'Artifact')),
            uses: (g, self) => g.battlefield(self.controller).filter(o => g.isType(o, 'Artifact')),
            pay: function* (g, self, _item, allowed) {
              const arts = allowed ?? g.battlefield(self.controller).filter(o => g.isType(o, 'Artifact'))
              if (!arts.length) return false
              const [o] = yield* g.chooseObjs(self.controller, 'Sacrifica un artefatto', arts, 1, 1, self)
              if (!o) return false
              g.sacrifice(o)
              return true
            },
          },
        },
        sorcery: true,
        effect: function* (c) { c.g.createToken(c.me, 'Doombot') },
        ai: { role: 'token', when: 'main2', note: 'Sacrifica Tesori o Indizi' },
      },
    ],
    ai: { value: 1 },
  },

  'Cloak and Dagger, Entwined': {
    etb: {
      label: 'L\'avversario rivela la mano: puoi esiliare una carta non terra o la creatura scelta',
      targets: [
        T.opponent('Avversario bersaglio'),
        opt(T.creatureOpp('Fino a una creatura bersaglio che controlla')),
      ],
      effect: function* (c) {
        const g = c.g
        const t = c.t(0)
        const opp = t && t.kind === 'player' ? t.p : undefined
        const cr = c.tObj(1)
        const hand = opp !== undefined ? g.zoneObjs(opp, 'hand') : []
        if (opp !== undefined && hand.length) g.pushFx({ t: 'reveal', player: opp, cards: hand.map(o => o.cardId), text: 'mano rivelata' })
        const opts = [...hand.filter(o => !g.isType(o, 'Land')), ...(isOn(cr) && (opp === undefined || cr!.controller === opp) ? [cr!] : [])]
        if (!opts.length) return
        const [o] = yield* g.chooseObjs(c.me, 'Puoi esiliare una carta non terra dalla sua mano o la creatura scelta', opts, 0, 1, c.self)
        const me = live(g, c.self)
        if (o && me) g.exileUntilLeaves(me, o)
      },
    },
    ai: { value: 4, role: 'removal' },
  },

  'Construct a Cosmic Cube': {
    triggers: [
      {
        label: 'Peschi la seconda carta: pedina Villain e segnalino piano', on: 'draw',
        if: (_g, self, ev) => ev.t === 'draw' && ev.player === self.controller && ev.nthThisTurn === 2,
        effect: function* (c) {
          villainToken(c.g, c.me)
          const me = live(c.g, c.self)
          if (me) c.g.addCounters(me, 'plan', 1)
        },
      },
      {
        label: 'Settimo segnalino piano: sacrificalo e controlli il prossimo turno dell\'avversario', on: 'counters',
        if: (_g, self, ev) => ev.t === 'counters' && ev.obj === self.id && ev.kind === 'plan' && ev.total >= 7 && ev.total - ev.n < 7,
        effect: function* (c) {
          const me = live(c.g, c.self)
          if (!me) return
          c.g.sacrifice(me)
          // "When you do": riflessiva in pila con un avversario bersaglio; vale il suo prossimo turno vero, anche dopo turni extra
          c.g.reflexive(c.self, c.me, 'Controlli il prossimo turno dell\'avversario bersaglio', function* (r) {
            const x = r.t()
            if (!x || x.kind !== 'player') return
            r.g.controlNextTurn(x.p, r.me)
            r.g.say(`${r.g.players[r.me].name} controllerà il prossimo turno di ${r.g.players[x.p].name}`)
          }, { targets: [T.opponent('Avversario di cui controlli il prossimo turno')] })
        },
      },
    ],
    ai: { value: 3, role: 'engine', note: 'Pesca due carte per turno' },
  },

  'Cosmic Cube': {
    triggers: [{
      label: 'Attacchi: guarda le prime sei e lancia una magia gratis', on: 'attacks',
      if: (_g, self, ev) => ev.t === 'attacks' && ev.player === self.controller,
      effect: function* (c) {
        const g = c.g
        const top = g.players[c.me].library.slice(0, 6).map(id => g.get(id)!)
        const attackers = (g.combat?.attackers ?? []).map(id => g.get(id)).filter((o): o is Obj => isOn(o) && o!.controller === c.me && g.isCreature(o!))
        const maxP = attackers.reduce((m, o) => Math.max(m, g.power(o)), 0)
        const cands = top.filter(o => !g.def(o).types.includes('Land') && g.def(o).cmc <= maxP)
        // si vedono tutte e sei; quelle non lanciabili sono spente
        const ids = yield* g.choose(c.me, `Cosmic Cube: puoi lanciare una magia con valore di mana ${maxP} o meno senza pagarla${cands.length ? '' : ' · nessuna adatta'}`,
          top.map(o => ({ id: o.id, label: g.def(o).name, obj: o.id, disabled: !cands.includes(o) })), 0, Math.min(1, cands.length), c.self)
        const o = ids.length ? g.get(ids[0]) : undefined
        if (o && cands.includes(o)) yield* g.castSpell(c.me, o, undefined, { free: true })
        const rest = top.filter(o => o.zone === 'library')
        for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(g.rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]] }
        for (const o of rest) g.moveTo(o, 'library', { bottom: true })
      },
    }],
    ai: { value: 4, role: 'engine' },
  },

  'Crossbones, Malicious Mercenary': {
    triggers: [{
      label: 'Un altro Villain entra: +1/+1 e 2 danni a ogni avversario', on: 'etb', oncePerTurn: true,
      if: anotherEnters('Villain'),
      effect: function* (c) {
        const me = live(c.g, c.self)
        if (me) c.g.addCounters(me, '+1/+1', 1)
        c.g.dealDamage(me ?? c.self, { kind: 'player', p: c.opp }, 2)
      },
    }],
    ai: { value: 4, role: 'threat' },
  },

  'Cruel Alliance': {
    teamwork: 2,
    spell: {
      targets: [{
        prompt: 'Esilia una creatura bersaglio (valore di mana 3 o meno senza lavoro di squadra)',
        filter: (g, me, t, src) => {
          if (t.kind !== 'obj') return false
          const o = g.get(t.id)
          if (!o || o.zone !== 'battlefield' || !g.isCreature(o)) return false
          if (g.manaValue(o) <= 3) return true
          const tw = src.mem.teamwork as boolean | undefined
          // prima della scelta (verifica di lanciabilità) basta che il lavoro di squadra sia possibile
          if (tw === undefined) return src.zone === 'hand' && g.creatures(me).filter(x => !x.tapped).reduce((s, x) => s + Math.max(0, g.power(x)), 0) >= 2
          return tw
        },
      } as TargetSpec],
      effect: function* (c) {
        const t = c.tObj()
        if (isOn(t)) c.g.exile(t!)
        if (c.teamwork) c.g.gainLife(c.me, 3)
      },
      ai: { role: 'removal', when: 'main1', note: 'Con lavoro di squadra esilia qualsiasi creatura' },
    },
    ai: { value: 3.5 },
  },

  'Daredevil, Man Without Fear': {
    seeTop: true,   // Radar Sense: puoi guardare la prima carta del grimorio in qualsiasi momento (la mostra l'interfaccia)
    triggers: [{
      label: 'Attacchi: puoi esiliare la prima carta del grimorio', on: 'attacks', optional: true,
      if: (_g, self, ev) => ev.t === 'attacks' && ev.player === self.controller,
      effect: function* (c) {
        const g = c.g
        const id = g.players[c.me].library[0]
        if (id === undefined) return
        const e = g.exile(g.get(id)!)
        if (!e) return
        g.pushFx({ t: 'reveal', player: c.me, cards: [e.cardId], text: 'esiliata' })
        if (g.hasSub(e, 'Hero')) { const me = live(g, c.self); if (me) g.grant(me, { pt: [2, 1] }) }
        g.allowPlay(e, c.me, g.turnNo, { thisTurnOnly: true })
      },
    }],
    ai: { value: 4, role: 'threat' },
  },

  'Dark Deed': {
    spell: {
      targets: [T.creature('Creatura che prende -4/-4')],
      effect: function* (c) { const t = c.tObj(); if (isOn(t)) c.g.grant(t!, { pt: [-4, -4] }) },
      ai: { role: 'removal', hold: true, when: 'response' },
    },
    ai: { value: 3 },
  },
}

export default scripts
