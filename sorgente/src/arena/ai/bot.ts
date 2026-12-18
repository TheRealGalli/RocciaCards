/* Il bot dell'arena. CONTRATTO (usato dall'interfaccia): createBot(p, opts) → Decider.
   Plays fair: it only reads public information (battlefield, graveyards, exile, stack, hand sizes, life totals, its own hand)
   plus the public decklists/profiles. It never looks at the opponent's hand or at any library order.
   Pieces: knowledge.ts (card roles from ai hints, profiles and Oracle text), eval.ts (values, combat model), combat.ts (attacks/blocks). */
import { defaultAssign, defaultOrder } from '../engine/defaults'
import type { Action, Activated, Answer, Decision, Obj, Option, PlayerId, StackItem, Target, TargetSpec } from '../engine/types'
import type { Game } from '../engine/game'
import type { Decider } from '../tools/driver'
import type { DeckProfile } from './profiles'
import { abilityRoles, guessDeck, know, parseText, pkey, profile, promptPolarity, rolesPolarity, type CardKnow, type Polarity, type Role } from './knowledge'
import { BOT_FEAT, couldBlock, creatureValue, damageThrough, dmgPerHit, flagsQ, hasK, permValue, resetCache, simFight, type Mods, type ValueCtx } from './eval'
import type { ParsedCost } from '../engine/mana'
import { planAttack, planBlocks } from './combat'

const size = (c: ParsedCost) => c.generic + c.colored.length + c.hybrid.length

export type BotOptions = { deckId?: string; oppDeckId?: string; seed?: number }

/* errors caught inside the bot (the bot then falls back to a safe answer): read by the simulator */
export const BOT_ERRORS: string[] = []
/* optional decision trace for debugging (set BOT_TRACE.on = true) */
export const BOT_TRACE = { on: false, lines: [] as string[] }

const ALLCTX = { hero: true, villain: true, artifactSpell: true, isSpell: true, isAbility: true, artifactSource: true }
type Matchup = { stance: 'race' | 'control' | 'midrange'; killFirst: string[]; holdRemovalFor: string[] }
type Intent = { src: number; card?: number; roles: Set<Role>; k?: CardKnow; forced?: number[]; modes?: number[]; pol?: Polarity; ab?: Activated }
type Cand = { a: Action; score: number; intent: Intent; key: string }

export function createBot(p: PlayerId, opts: BotOptions = {}): Decider {
  const b = new Brain(p, opts)
  return (g, d) => {
    try {
      return b.decide(g, d)
    } catch (e) {
      if (BOT_ERRORS.length < 200) BOT_ERRORS.push(((e as Error).stack ?? String(e)).split('\n').slice(0, 5).join(' | '))
      return fallback(d)
    }
  }
}

function fallback(d: Decision): Answer {
  switch (d.kind) {
    case 'priority': return { a: 'pass' }
    case 'mulligan': return true
    case 'bottom': return d.hand.slice(0, d.n)
    case 'targets': case 'choose': return d.options.slice(0, d.min).map(o => o.id)
    case 'yesno': return false
    case 'number': return d.min
    case 'attackers': return []
    case 'blockers': return []
    case 'order': return defaultOrder(d)
    case 'assignDamage': return defaultAssign(d)
  }
}

class Brain {
  me: PlayerId
  opts: BotOptions
  prof?: DeckProfile
  oppProf?: DeckProfile
  oppDeck?: string
  seenOpp = new Set<string>()
  intent?: Intent
  acts = new Map<string, number>()      // activations / attempts this turn
  turnSeen = -1
  lastSig = ''
  lastKey = ''
  failed = new Set<string>()
  vcCache?: ValueCtx
  castable = new Set<number>()
  constructor(p: PlayerId, o: BotOptions) { this.me = p; this.opts = o }

  /* ================= context ================= */
  setup(g: Game) {
    const me = this.me, opp = g.opp(me)
    if (!this.prof) this.prof = profile(this.opts.deckId ?? g.players[me].deckId)
    if (!this.oppDeck) {
      this.oppDeck = this.opts.oppDeckId ?? (g.players[opp].deckId || undefined)
      if (this.oppDeck) { this.oppProf = profile(this.oppDeck); this.vcCache = undefined }
    }
    if (g.turnNo !== this.turnSeen) { this.turnSeen = g.turnNo; this.acts.clear(); this.failed.clear(); this.intent = undefined }
    // revealed opposing cards (public zones only)
    const before = this.seenOpp.size
    for (const o of g.battlefield(opp)) this.seenOpp.add(pkey(g.def(o).name))
    for (const z of ['graveyard', 'exile'] as const) for (const o of g.zoneObjs(opp, z)) this.seenOpp.add(pkey(g.def(o).name))
    for (const s of g.stack) if (s.controller === opp) this.seenOpp.add(pkey(s.sourceDef.name))
    if (!this.oppDeck && this.seenOpp.size !== before) {
      const gd = guessDeck(this.seenOpp)
      if (gd) { this.oppDeck = gd; this.oppProf = profile(gd); this.vcCache = undefined }
    }
  }
  get matchup(): Matchup {
    const m = this.oppDeck ? this.prof?.vs[this.oppDeck] : undefined
    const st = m?.stance ?? (this.prof?.archetype === 'aggro' || this.prof?.archetype === 'tempo' ? 'race' : this.prof?.archetype === 'control' ? 'control' : 'midrange')
    return { stance: st, killFirst: m?.killFirst ?? [], holdRemovalFor: m?.holdRemovalFor ?? [] }
  }
  get vc(): ValueCtx {
    if (this.vcCache) return this.vcCache
    const key = new Set<string>([...(this.prof?.keyCards ?? []), ...(this.oppProf?.keyCards ?? [])])
    const kill = new Map<string, number>()
    this.matchup.killFirst.forEach((n, i) => kill.set(n, i))
    for (const n of this.oppProf?.threatsToOpp ?? []) if (!kill.has(n)) kill.set(n, 4)
    this.vcCache = { key, kill }
    return this.vcCache
  }
  get aggression(): number { return Math.min(1, (this.prof?.aggression ?? 0.5) + 0.15) }
  val(g: Game, o: Obj) { return permValue(g, o, this.vc) }
  vmemo = new Map<number, number>()
  cval(g: Game, o: Obj) {
    let v = this.vmemo.get(o.id)
    if (v === undefined) { v = creatureValue(g, o, this.vc); this.vmemo.set(o.id, v) }
    return v
  }
  knowOf(g: Game, o: Obj): CardKnow { const sc = g.script(o); return know(g.def(o), sc.ai, sc.spell?.ai) }
  avail(g: Game, p: PlayerId = this.me) { return g.manaSources(p, ALLCTX, false).reduce((s, x) => s + x.amount, 0) }
  landsOnBf(g: Game, p: PlayerId = this.me) { return g.battlefield(p).filter(o => g.isType(o, 'Land')).length }

  /* Daredevil in campo che può attaccare: la prima carta del grimorio si conosce e, se esiliata, si gioca solo in questo turno */
  daredevilReady(g: Game): boolean {
    return g.active === this.me && g.battlefield(this.me).some(o => g.def(o).name === 'Daredevil, Man Without Fear' && !o.tapped && !g.summoningSick(o))
  }
  topCard(g: Game): Obj | undefined { const id = g.players[this.me].library[0]; return id === undefined ? undefined : g.get(id) }
  /* dopo il combattimento si potrà giocare la prima carta? terra: se non abbiamo ancora giocato la terra; magia: se la mana basta */
  canPlayTopAfterCombat(g: Game): boolean {
    const top = this.topCard(g)
    if (!top) return false
    if (g.isType(top, 'Land')) return g.players[this.me].landsPlayed < 1
    return g.canPay(this.me, g.spellCost(this.me, top), 0, g.spendCtxSpell(top), g.improviseFor(this.me, top))
  }
  /* giocabile da esilio/cimitero solo fino a fine turno: o adesso o mai più */
  expiring(g: Game, o: Obj): boolean {
    if (o.zone === 'hand') return false
    const mp = g.mayPlayOf(this.me, o)
    return !!mp && mp.untilTurn <= g.turnNo
  }

  /* ================= dispatcher ================= */
  decide(g: Game, d: Decision): Answer {
    this.setup(g)
    this.vmemo.clear()
    resetCache()
    if ((d.kind === 'choose' || d.kind === 'targets') && d.options.some(o => o.disabled)) d = { ...d, options: d.options.filter(o => !o.disabled) }
    if (d.player !== this.me) return this.passive(g, d)   // controlling the opponent's turn (Cosmic Cube plan)
    switch (d.kind) {
      case 'mulligan': return this.mulligan(g, d.hand, d.taken)
      case 'bottom': return this.bottom(g, d.hand, d.n)
      case 'priority': return this.priority(g, d.actions)
      case 'targets': return this.targets(g, d)
      case 'choose': {
        const r = this.choose(g, d)
        if (BOT_TRACE.on) BOT_TRACE.lines.push(`  [P${this.me} t${g.turnNo} CHOOSE "${d.prompt}" (${d.min}-${d.max}) of ${d.options.map(o => o.label).join(' / ')}] => ${r.map(i => d.options.find(o => o.id === i)?.label).join(', ')}`)
        return r
      }
      case 'yesno': {
        const r = this.yesno(g, d.prompt, d.source)
        if (BOT_TRACE.on) BOT_TRACE.lines.push(`  [P${this.me} t${g.turnNo} YESNO "${d.prompt}"] => ${r}`)
        return r
      }
      case 'number': return this.number(g, d)
      case 'attackers': return this.attackers(g, d.options, d.mustAttack)
      case 'blockers': return planBlocks(g, this.me, d.attackers, d.options, this.matchup.stance, this.vc, o => this.cval(g, o))
      case 'order': return this.order(g, d)
      case 'assignDamage': return this.assignDamage(g, d)
    }
  }
  /* decisions for the other player (we control their turn): do as little as possible */
  passive(_g: Game, d: Decision): Answer {
    switch (d.kind) {
      case 'priority': return { a: 'pass' }
      case 'attackers': return []
      case 'blockers': return []
    case 'order': return defaultOrder(d)
    case 'assignDamage': return defaultAssign(d)
      case 'yesno': return false
      case 'number': return d.min
      case 'targets': case 'choose': return d.options.slice(0, d.min).map(o => o.id)
      default: return fallback(d)
    }
  }

  /* ================= mulligan ================= */
  mulligan(g: Game, hand: number[], taken: number): boolean {
    if (taken >= 3) return true
    const objs = hand.map(id => g.get(id)!)
    const lands = objs.filter(o => g.isType(o, 'Land')).length
    const m = this.prof?.mulligan ?? { minLands: 2, maxLands: 5 }
    const cheap = objs.filter(o => !g.isType(o, 'Land') && g.def(o).cmc <= 3).length
    if (taken === 0) {
      if (lands >= m.minLands && lands <= m.maxLands) return lands > 2 || cheap >= 1
      if (lands === m.minLands - 1 && lands >= 1 && m.keepIf?.some(n => objs.some(o => pkey(g.def(o).name) === n))) return true
      return false
    }
    if (taken === 1) return lands >= 2 && lands <= 5
    return lands >= 1 && lands <= 5
  }
  bottom(g: Game, hand: number[], n: number): number[] {
    const objs = hand.map(id => g.get(id)!)
    const keepN = hand.length - n
    const wantLands = keepN >= 6 ? 3 : keepN >= 4 ? 3 : 2
    const out: number[] = []
    const rest = [...objs]
    for (let i = 0; i < n; i++) {
      const lands = rest.filter(o => g.isType(o, 'Land'))
      let pick: Obj
      if (lands.length > wantLands) pick = lands[lands.length - 1]
      else {
        const spells = rest.filter(o => !g.isType(o, 'Land'))
        if (!spells.length) pick = rest[rest.length - 1]
        else pick = spells.sort((a, b) => this.handScore(g, a) - this.handScore(g, b))[0]
      }
      out.push(pick.id); rest.splice(rest.indexOf(pick), 1)
    }
    return out
  }
  /* how much we want to keep a card in hand (higher = keep) */
  handScore(g: Game, o: Obj): number {
    const d = g.def(o)
    const lands = this.landsOnBf(g)
    if (d.types.includes('Land')) {
      const inHand = g.zoneObjs(this.me, 'hand').filter(x => g.isType(x, 'Land')).length
      return lands + inHand <= 4 ? 8 : lands >= 6 ? 0.5 : 3
    }
    const pr = this.prof?.priority[pkey(d.name)] ?? 4
    let s = pr * 0.6 + 2
    if (d.cmc > lands + 3) s -= (d.cmc - lands - 3) * 1.2
    if (d.supertypes.includes('Legendary') && g.battlefield(this.me).some(x => g.def(x).name === d.name)) s -= 4
    if (d.supertypes.includes('Legendary') && g.zoneObjs(this.me, 'hand').filter(x => g.def(x).name === d.name).length > 1) s -= 1.5
    return s
  }

  /* ================= priority ================= */
  sig(g: Game) {
    const me = this.me
    return `${g.turnNo}|${g.step}|${g.stack.length}|${g.bf.length}|${g.players[me].hand.length}|${g.players[me].graveyard.length}|${g.battlefield(me).filter(o => o.tapped).length}|${g.players[me].life}`
  }
  priority(g: Game, actions: Action[]): Action {
    const sig = this.sig(g)
    if (this.lastKey && sig === this.lastSig) this.failed.add(this.lastKey)
    this.lastKey = ''
    const stepKey = `${g.turnNo}|${g.step}`
    const n = (this.acts.get('step:' + stepKey) ?? 0) + 1
    this.acts.set('step:' + stepKey, n)
    if (n > 25) return { a: 'pass' }
    const myMain = g.active === this.me && g.isMain() && g.stack.length === 0
    // Daredevil sta per attaccare e in cima c'è una terra: la terra del turno si gioca dopo il combattimento, dall'esilio (una carta in più)
    const ddTop = myMain && g.step === 'main1' && this.daredevilReady(g) ? this.topCard(g) : undefined
    const waitLand = !!ddTop && g.isType(ddTop, 'Land') && g.players[this.me].landsPlayed < 1
    if (myMain && !waitLand) {
      // una terra esiliata che scade a fine turno va prima di quelle in mano
      const exLand = actions.find(a => a.a === 'land' && (() => { const o = g.get(a.obj); return !!o && this.expiring(g, o) })())
      if (exLand) return exLand
      const land = this.chooseLand(g, actions)
      if (land) return land
    }
    const cands: Cand[] = []
    this.castable = new Set(actions.filter(a => a.a === 'cast').map(a => (a as { obj: number }).obj))
    for (const a of actions) {
      if (a.a === 'cast') { const c = this.evalCast(g, a); if (c) cands.push(c) }
      else if (a.a === 'activate') { const c = this.evalActivate(g, a); if (c) cands.push(c) }
    }
    // carte da esilio che scadono a fine turno: nella seconda fase principale è l'ultima occasione, si giocano
    if (myMain && g.step === 'main2') for (const a of actions) {
      if (a.a !== 'cast') continue
      const o = g.get(a.obj)
      if (!o || !this.expiring(g, o)) continue
      const c = cands.find(x => x.a === a)
      if (c) c.score += 3
      else {
        // il bersaglio si sceglie secondo il tipo di carta: un danno va all'avversario, un aiuto a noi
        const k = this.knowOf(g, o), sc = g.script(o), specs: TargetSpec[] = sc.spell?.targets ?? (sc.aura ? [sc.aura] : [])
        const ts = specs.length ? this.bestForSpecs(g, specs, o, k) : 1
        if (ts !== null && ts > 0) cands.push({ a, score: 4 + g.def(o).cmc * 0.5, key: `cast:${o.cardId}:${a.alt ?? ''}`, intent: { src: o.id, card: o.cardId, roles: k.roles, k, pol: rolesPolarity(k.roles) } })
      }
    }
    // Daredevil: in cima c'è una magia; prima del combattimento si tiene da parte la mana per giocarla dopo
    let okAll = cands
    if (ddTop && !g.isType(ddTop, 'Land')) {
      const need = size(g.spellCost(this.me, ddTop))
      const have = this.avail(g)
      if (need <= have) okAll = cands.filter(c => c.a.a !== 'cast' || have - size(g.spellCost(this.me, g.get((c.a as { obj: number }).obj)!)) >= need)
    }
    const ok = okAll.filter(c => c.score > 0 && !this.failed.has(c.key))
    if (BOT_TRACE.on && (g.step === 'main1' || g.step === 'end' || ok.length)) {
      const nm = (id: number) => { const o = g.get(id); return o ? g.def(o).name : '?' }
      BOT_TRACE.lines.push(`  [P${this.me} t${g.turnNo} ${g.step} stack${g.stack.length}] hand: ${g.players[this.me].hand.map(nm).join(', ')} | mana ${this.avail(g)} | acts: ${actions.filter(a => a.a !== 'pass').map(a => a.a === 'land' ? 'L' : (a.a + ':' + nm((a as { obj: number }).obj))).join(', ')} | cands: ${cands.map(c => c.key.split(':')[0] + ':' + nm((c.a as { obj: number }).obj) + '=' + c.score.toFixed(1)).join(', ')}`)
    }
    if (!ok.length) return { a: 'pass' }
    ok.sort((x, y) => y.score - x.score)
    let best = ok[0]
    // una carta da esilio che scade si gioca prima di quelle in mano: quelle restano, questa si perderebbe
    const exp = myMain && g.step === 'main2' ? ok.find(c => c.a.a === 'cast' && (() => { const o = g.get((c.a as { obj: number }).obj); return !!o && this.expiring(g, o) })()) : undefined
    if (exp) best = exp
    else if (BOT_FEAT.plan && myMain && best.a.a === 'cast') {
      const planned = this.planMain(g, ok)
      if (planned === 'pass') {
        const other = ok.find(c => c.a.a !== 'cast')
        if (!other) return { a: 'pass' }
        best = other
      } else if (planned) best = planned
    }
    this.intent = best.intent
    this.lastKey = best.key
    this.lastSig = sig
    this.acts.set(best.key, (this.acts.get(best.key) ?? 0) + 1)
    return best.a
  }

  chooseLand(g: Game, actions: Action[]): Action | undefined {
    const lands = actions.filter((a): a is { a: 'land'; obj: number } => a.a === 'land')
    if (!lands.length) return undefined
    const me = this.me
    const have = new Set<string>()
    for (const o of g.battlefield(me)) if (g.isType(o, 'Land')) for (const c of landColors(g.def(o).text)) have.add(c)
    const hand = g.zoneObjs(me, 'hand').filter(o => !g.isType(o, 'Land'))
    const need = new Map<string, number>()
    for (const o of hand) for (const m of g.def(o).cost.matchAll(/\{([WUBRG])(?:\/([WUBRG]))?\}/g)) { need.set(m[1], (need.get(m[1]) ?? 0) + 1); if (m[2]) need.set(m[2], (need.get(m[2]) ?? 0) + 0.5) }
    const nLands = this.landsOnBf(g)
    const avail = this.avail(g)
    const wantNow = hand.some(o => g.def(o).cmc === avail + 1 || (g.def(o).cmc <= avail + 1 && g.def(o).cmc > avail))
    let best: Action | undefined, bs = -Infinity
    for (const a of lands) {
      const o = g.get(a.obj)!
      const d = g.def(o)
      const cols = landColors(d.text)
      let s = 0
      for (const c of cols) if (!have.has(c)) s += 2 * (need.get(c) ?? 0) + 0.5
      const tapped = /enters tapped/i.test(d.text) && !/unless/i.test(d.text)
      if (tapped) s += wantNow ? -4 : 1.5
      if (/Activate only if this land entered this turn or if you control a basic land/.test(d.text) && !g.battlefield(me).some(x => g.def(x).supertypes.includes('Basic'))) s += nLands === 0 ? 1 : -1
      if (d.supertypes.includes('Basic')) s += 0.2
      if (s > bs) { bs = s; best = a }
    }
    return best
  }

  /* ----- casting ----- */
  evalCast(g: Game, a: { a: 'cast'; obj: number; alt?: string }): Cand | undefined {
    const o = g.get(a.obj)
    if (!o) return undefined
    const me = this.me, opp = g.opp(me)
    const d = g.def(o)
    const k = this.knowOf(g, o)
    const sc = g.script(o)
    const key = `cast:${o.cardId}:${a.alt ?? ''}`
    const myTurn = g.active === me
    const step = g.step
    const top = g.stack[g.stack.length - 1]
    const pk = pkey(d.name)
    const prio = this.prof?.priority[pk] ?? 4
    const hint = sc.spell?.ai ?? sc.ai
    const intent: Intent = { src: o.id, card: o.cardId, roles: k.roles, k }
    const mk = (score: number, extra: Partial<Intent> = {}): Cand => ({ a, score, key, intent: { ...intent, ...extra } })
    const isPerm = k.permanent
    const specs: TargetSpec[] = sc.spell?.targets ?? (sc.aura ? [sc.aura] : [])

    if (a.alt === 'sneak') {
      if (!g.combat) return undefined
      const unb = g.combat.attackers.map(id => g.get(id)!).filter(x => x && !g.combat!.blocked.has(x.id) && x.controller === me && !x.token)
      if (!unb.some(x => g.manaValue(x) <= 3)) return undefined
      return mk(7)
    }
    // legend rule: never cast a second copy of a legend we already control
    if (isPerm && d.supertypes.includes('Legendary') && g.battlefield(me).some(x => g.def(x).name === d.name || sameFace(g, x, d.name))) return undefined

    // ----- the stack is not empty: responses -----
    if (top) {
      if (top.controller === me) return undefined
      if (k.counter && top.kind === 'spell') {
        const v = this.itemThreat(g, top)
        let bar = this.prof?.archetype === 'control' ? 3 : 4
        // our last counter: keep it for a real threat while the opponent still has unseen big threats and we are not under pressure
        const counters = g.zoneObjs(me, 'hand').filter(h => this.knowOf(g, h).counter).length
        if (BOT_FEAT.holdAnswers && counters <= 1 && this.unseenThreats(g) > 0 && g.players[me].life > 8 && this.boardPressure(g) < 4) bar += 1.5
        if (v >= bar) return mk(10 + v, { forced: [top.id], pol: 'harm' })
        return undefined
      }
      // protect my creature from a harmful item
      const victim = this.threatenedByItem(g, top)
      if (victim && k.instant && (k.helpful || k.flicker) && this.canSave(g, k, victim, top)) return mk(9 + this.cval(g, victim) * 0.3, { forced: [victim.id], pol: 'help' })
      // kill their creature in response to their pump
      if (k.instant && k.harmful && top.kind === 'spell') {
        const tk = know(top.sourceDef)
        if (tk.helpful) {
          const tgt = top.targets.flat().map(t => t.kind === 'obj' ? g.get(t.id) : undefined).find(x => x && x.zone === 'battlefield' && x.controller === opp && g.isCreature(x))
          if (tgt && this.killable(g, k, tgt) && this.legalFor(g, specs, o, tgt)) return mk(8, { forced: [tgt.id], pol: 'harm' })
        }
      }
      return undefined
    }
    if (k.counter && !isPerm) return undefined

    const main = g.isMain()
    const faceOk = k.dmg > 0 && k.roles.has('burn') && specs.some(s => s.players) && !g.playerHexproof(opp)
    const lethalBurn = faceOk && (k.dmg >= g.players[opp].life || (BOT_FEAT.reach && this.burnReach(g) >= g.players[opp].life))
    if (lethalBurn) return mk(50, { forced: [], pol: 'harm' })

    // ----- combat tricks and combat removal -----
    if (g.combat && step === 'blockers' && k.instant && !isPerm) {
      const t = this.combatTrick(g, k, o, specs)
      if (t) return mk(6 + t.gain, { forced: [t.target], pol: t.pol })
    }

    // ----- permanents -----
    if (isPerm) {
      const flashHold = k.instant && (hint?.hold || this.prof?.holdUp.some(n => n === pk) || hint?.when === 'endOfOppTurn' || hint?.when === 'response')
      const etb = this.etbScore(g, o)
      if (etb !== null && etb < -0.5) return undefined
      const etbBonus = Math.max(0, etb ?? 0) * 0.5
      if (sc.aura) {
        const best = this.bestForSpecs(g, [sc.aura], o, k)
        if (best === null || best <= 0) return undefined
      }
      if (myTurn && main) {
        if (flashHold && !(step === 'main2' && this.avail(g) - d.cmc >= 0 && g.turnNo > 8)) return undefined
        if (hint?.when === 'main2' && step === 'main1') return undefined
        if (this.breaksReserve(g, o, prio)) return undefined
        const curve = this.curveBonus(g, pk)
        const cmcW = d.cmc * 0.8
        const creatureFirst = k.creature && step === 'main1' ? 0.5 : 0
        return mk(3 + cmcW + prio * 0.3 + curve + etbBonus + creatureFirst)
      }
      if (!myTurn && k.instant) {
        const ambush = /dealt damage this turn/.test(d.text)
        if (ambush && (step === 'damage' || step === 'endcombat') && (etb ?? 0) > 1) return mk(6 + (etb ?? 0))
        if (/tapped creature/.test(d.text) && g.combat && step === 'attackers' && (etb ?? 0) > 1.5) return mk(6 + (etb ?? 0))
        if (step === 'end' && !ambush) return mk(4 + d.cmc * 0.5 + etbBonus)
      }
      return undefined
    }

    // ----- instants and sorceries -----
    const sorcery = !k.instant
    if (sorcery && !(myTurn && main)) return undefined
    const pol = rolesPolarity(k.roles)
    const tscore = specs.length ? this.bestForSpecs(g, specs, o, k, sc.spell?.modes ? true : false) : 0
    if (tscore === null) return undefined
    const modes = this.pickModes(g, o)
    if (k.roles.has('removal') || k.roles.has('burn') || k.roles.has('bounce') || pol === 'harm') {
      if (tscore <= 0.5) return undefined
      const holdFor = this.holdingFor(g, k)
      if (sorcery) return tscore >= 1.5 && !holdFor(tscore) ? mk(5 + tscore, { modes }) : undefined
      // instant removal
      if (myTurn && step === 'main1' && (tscore >= 5 || this.prof?.archetype === 'aggro') && !holdFor(tscore)) return mk(5 + tscore, { modes })
      if (!myTurn && g.combat && step === 'attackers' && g.combat.attackers.length) {
        const best = this.bestAttackerTarget(g, k, specs, o)
        if (best && best.v >= 2.5) return mk(6 + best.v, { forced: [best.id], pol: 'harm', modes })
      }
      if (!myTurn && step === 'end' && tscore >= 1.5) return mk(4 + tscore, { modes })
      if (myTurn && step === 'main2' && tscore >= 3 && g.turnNo > 10 && !holdFor(tscore)) return mk(3 + tscore, { modes })
      return undefined
    }
    if (k.helpful && !k.roles.has('draw') && !k.roles.has('token')) {
      if (sorcery && tscore > 0.5) return mk(3 + tscore * 0.5, { modes })
      return undefined   // instant tricks only in combat / as responses
    }
    if (k.roles.has('draw') || k.roles.has('ramp') || k.roles.has('token') || k.roles.has('utility') || true) {
      if (specs.length && tscore <= 0) return undefined
      if (sorcery) {
        if (/Multiversal Incursion/.test(d.name) && g.creatures(me).filter(c => !c.token).length < 2) return undefined
        if (this.breaksReserve(g, o, prio)) return undefined
        return mk(3 + d.cmc * 0.6 + prio * 0.2 + this.curveBonus(g, pk), { modes })
      }
      // instant non-combat spells (draw...): at the end of the opponent's turn, or late in my turn with nothing else
      if (!myTurn && step === 'end') return mk(4 + d.cmc * 0.4, { modes })
      if (myTurn && step === 'main2' && !this.prof?.holdUp.includes(pk) && g.zoneObjs(me, 'hand').length <= 2) return mk(2, { modes })
    }
    return undefined
  }

  /* does casting this leave too little mana for a counter/removal we want to hold? */
  breaksReserve(g: Game, o: Obj, prio: number): boolean {
    if (!this.prof || prio >= 8) return false
    if (this.prof.archetype !== 'control' && this.prof.archetype !== 'tempo') return false
    if (!g.creatures(this.me).length) return false
    const hold = g.zoneObjs(this.me, 'hand').filter(h => h.id !== o.id && g.canPay(this.me, g.spellCost(this.me, h), 0, g.spendCtxSpell(h), g.improviseFor(this.me, h)) && this.prof!.holdUp.includes(pkey(g.def(h).name)))
    const hk = hold.filter(h => { const k = this.knowOf(g, h); return k.counter || (k.instant && k.harmful) })
    if (!hk.length) return false
    const reserve = Math.min(...hk.map(h => g.def(h).cmc))
    return this.avail(g) - g.def(o).cmc < reserve
  }
  /* ----- turn planning (two turns): which of the spells we would cast now fit together in this turn's mana,
     what to keep open for the opponent's turn, and what is left for next turn. Returns the spell to cast first. ----- */
  planMain(g: Game, ok: Cand[]): Cand | 'pass' | undefined {
    const me = this.me
    const t0 = performance.now()
    const size = (c: ParsedCost) => c.generic + c.colored.length + c.hybrid.length
    type It = { c?: Cand; o: Obj; cost: ParsedCost; n: number; v: number; hold?: boolean }
    const items: It[] = []
    for (const c of ok) {
      if (c.a.a !== 'cast' || c.a.alt || c.score >= 20) continue
      const o = g.get(c.a.obj)
      if (!o) continue
      const cost = g.spellCost(me, o)
      if (cost.x) continue
      // a creature cast now attacks and blocks a turn earlier
      const tempo = g.isCreature(o) || this.knowOf(g, o).creature ? 1.5 : 0
      items.push({ c, o, cost, n: size(cost), v: c.score + tempo })
      if (items.length >= 7) break
    }
    if (items.length < 2 && !(items.length === 1 && this.prof?.holdUp.length)) return undefined
    const avail = this.avail(g)
    if (items.reduce((s, x) => s + x.n, 0) <= avail && !this.prof?.holdUp.length) return undefined   // everything fits: order by score
    // instants worth keeping mana open for (counters, instant removal, flash threats from the profile)
    const inItems = new Set(items.map(x => x.o.id))
    const hand = g.zoneObjs(me, 'hand').filter(h => !g.isType(h, 'Land'))
    for (const h of hand) {
      if (inItems.has(h.id) || items.length >= 9) continue
      const k = this.knowOf(g, h)
      if (!k.instant) continue
      const pk = pkey(g.def(h).name)
      const held = this.prof?.holdUp.includes(pk)
      const answer = k.counter || (k.harmful && (k.destroy || k.exile || k.dmg >= 3 || k.roles.has('removal')))
      if (!answer && !(held && k.creature)) continue
      const cost = g.spellCost(me, h)
      const prio = this.prof?.priority[pk] ?? 4
      const control = this.prof?.archetype === 'control' || this.prof?.archetype === 'tempo'
      const threat = this.boardPressure(g)
      const oppCreatures = g.creatures(g.opp(me)).length
      const v = (k.counter ? 2.5 : 1.8) + prio * 0.15 + (control ? 2 : 0) + (held ? 0.5 : 0) + Math.min(2, threat * 0.4) + (k.harmful && !k.counter && oppCreatures ? 0.5 : 0)
      items.push({ o: h, cost, n: size(cost) + cost.x, v, hold: true })
    }
    // next turn: mana we will have, and what is left in hand (non-castable-now cards with a proxy value)
    const next = this.manaNextTurn(g)
    const restHand = hand.filter(h => !items.some(x => x.o.id === h.id)).map(h => ({ n: g.def(h).cmc, v: 0.5 * (3 + g.def(h).cmc * 0.8 + (this.prof?.priority[pkey(g.def(h).name)] ?? 4) * 0.3) }))
    const nextBest = (pool: { n: number; v: number }[]) => {
      const dp = new Array(next + 1).fill(0)
      for (const x of pool) { if (x.n > next) continue; for (let m = next; m >= x.n; m--) dp[m] = Math.max(dp[m], dp[m - x.n] + x.v + x.n * 0.3) }
      return dp[next]
    }
    // one answer held per opposing turn (two for control decks)
    const maxHolds = this.prof?.archetype === 'control' ? 2 : 1
    const subsets: { mask: number; s: number }[] = []
    const N = items.length
    for (let mask = 1; mask < 1 << N; mask++) {
      let n = 0, v = 0, holds = 0
      const left: { n: number; v: number }[] = [...restHand]
      for (let i = 0; i < N; i++) {
        if (mask & (1 << i)) { n += items[i].n; v += items[i].v; if (items[i].hold) holds++ }
        else if (!items[i].hold) left.push({ n: items[i].n, v: items[i].v * 0.5 })
      }
      if (n > avail || holds > maxHolds) continue
      subsets.push({ mask, s: v + n * 0.35 + 0.6 * nextBest(left) })
      if (performance.now() - t0 > 8) break
    }
    subsets.sort((a, b) => b.s - a.s)
    for (const sub of subsets.slice(0, 12)) {
      const chosen = items.filter((_, i) => sub.mask & (1 << i))
      const merged: ParsedCost = { generic: 0, colored: [], hybrid: [], x: 0 }
      for (const x of chosen) { merged.generic += x.cost.generic; merged.colored.push(...x.cost.colored); merged.hybrid.push(...x.cost.hybrid) }
      if (chosen.length > 1 && !g.canPay(me, merged, 0, ALLCTX, false)) continue
      const first = chosen.filter(x => !x.hold).sort((a, b) => b.v - a.v)[0]
      if (BOT_TRACE.on) BOT_TRACE.lines.push(`  [P${me} t${g.turnNo} PLAN mana ${avail}/${next}] ${chosen.map(x => (x.hold ? 'hold ' : '') + g.def(x.o).name).join(' + ')}`)
      return first?.c ?? 'pass'
    }
    return undefined
  }
  /* mana we expect to have next turn: mana permanents (no sacrifice) + a land drop if we hold a land */
  manaNextTurn(g: Game): number {
    const me = this.me
    let n = 0
    for (const o of g.battlefield(me)) {
      const ab = g.abilitiesOf(o).find(a => a.mana && !a.cost.mana && !a.mana.sacSelf && (!a.zone || a.zone === 'battlefield'))
      if (ab) n += 1
    }
    if (g.zoneObjs(me, 'hand').some(h => g.isType(h, 'Land'))) n += 1
    return n
  }
  /* opposing threats (profile) that we have not seen yet in public zones */
  unseenThreats(g: Game): number {
    const names = new Set([...(this.oppProf?.threatsToOpp ?? []), ...this.matchup.holdRemovalFor, ...this.matchup.killFirst])
    let n = 0
    for (const x of names) if (!this.seenOpp.has(x)) n++
    void g
    return n
  }
  /* how much the opponent's board threatens us (damage per turn through our untapped-next-turn blockers / our life, ×10) */
  boardPressure(g: Game): number {
    const me = this.me, opp = g.opp(me)
    const atk = g.creatures(opp).filter(c => !hasK(g, c, 'defender') && !flagsQ(g, c).cantAttack)
    const dmg = damageThrough(g, atk, g.creatures(me), (b, a) => couldBlock(g, b, a))
    return (dmg / Math.max(1, g.players[me].life)) * 10
  }
  curveBonus(g: Game, pk: string): number {
    const turn = this.landsOnBf(g)
    const c = this.prof?.curve.find(x => x.turn === turn)
    return c?.prefer.includes(pk) ? 1.5 : 0
  }
  /* save premium removal for the matchup's must-answer cards */
  holdingFor(g: Game, k: CardKnow) {
    const m = this.matchup
    return (bestScore: number) => {
      if (!(k.destroy || k.exile)) return false
      if (!m.holdRemovalFor.length) {
        // no matchup note: keep the last premium removal off small targets while the opponent still has big threats to show
        const removalInHand = g.zoneObjs(this.me, 'hand').filter(h => { const kk = this.knowOf(g, h); return kk.harmful && (kk.destroy || kk.exile) }).length
        return BOT_FEAT.holdAnswers && removalInHand <= 1 && bestScore < 3.5 && this.unseenThreats(g) > 0 && g.players[this.me].life > 10 && this.boardPressure(g) < 3
      }
      const opp = g.opp(this.me)
      const onBoard = g.battlefield(opp).some(o => m.holdRemovalFor.includes(pkey(g.def(o).name)))
      if (onBoard) return false
      const removalInHand = g.zoneObjs(this.me, 'hand').filter(h => { const kk = this.knowOf(g, h); return kk.harmful && (kk.destroy || kk.exile) }).length
      return removalInHand <= 1 && bestScore < 6 && g.players[this.me].life > 8
    }
  }

  /* ----- activated abilities ----- */
  evalActivate(g: Game, a: { a: 'activate'; obj: number; ability: number }): Cand | undefined {
    const o = g.get(a.obj)
    if (!o) return undefined
    const ab = g.abilitiesOf(o)[a.ability]
    if (!ab || ab.mana) return undefined
    const me = this.me
    const key = `act:${o.cardId}:${a.ability}`
    const used = this.acts.get(key) ?? 0
    if (used >= 1) return undefined
    const roles = abilityRoles(ab)
    const intent: Intent = { src: o.id, card: o.cardId, roles, ab }
    const mk = (score: number, extra: Partial<Intent> = {}): Cand => ({ a, score, key, intent: { ...intent, ...extra } })
    const myTurn = g.active === me
    const step = g.step
    const stackEmpty = g.stack.length === 0
    const label = ab.label.toLowerCase()
    const zone = ab.zone ?? 'battlefield'
    const myMain1 = myTurn && step === 'main1' && stackEmpty
    const oppEnd = !myTurn && step === 'end' && stackEmpty
    if (!stackEmpty) return undefined
    if (ab.cost.life && g.players[me].life - ab.cost.life <= 8) return undefined
    const specs = typeof ab.targets === 'function' ? ab.targets(g, o) : ab.targets ?? []

    // landcycling and other hand abilities
    if (zone === 'hand') {
      if (/cycling|ciclo/i.test(ab.label)) {
        const landsInHand = g.zoneObjs(me, 'hand').filter(x => g.isType(x, 'Land')).length
        const lands = this.landsOnBf(g)
        const d = g.def(o)
        if (landsInHand === 0 && (lands < 5 || d.cmc > lands + 2) && (myMain1 || oppEnd || (myTurn && step === 'main2'))) return mk(6)
        return undefined
      }
      // e.g. "discard this card: search for a Plan" (tutor)
      if (myTurn && step === 'main2' && g.def(o).cmc > this.landsOnBf(g) + 1) return mk(2)
      return undefined
    }
    if (zone === 'graveyard') return (myMain1 || (myTurn && step === 'main2')) ? mk(4) : undefined

    // equip
    if (/equipaggia/.test(label) && !/equipaggio/.test(label)) {
      if (!myMain1) return undefined
      const holder = o.attachedTo !== undefined ? g.get(o.attachedTo) : undefined
      const best = g.creatures(me).filter(c => c.id !== holder?.id && !g.has(c, 'defender')).sort((x, y) => this.cval(g, y) - this.cval(g, x))[0]
      if (!best) return undefined
      if (holder && holder.zone === 'battlefield' && this.cval(g, holder) + 2 > this.cval(g, best)) return undefined
      return mk(3.5, { forced: [best.id], pol: 'help' })
    }
    // crew
    if (/equipaggio/.test(label)) {
      if (!(myTurn && (step === 'main1' || step === 'begincombat') && stackEmpty)) return undefined
      if (o.enteredTurn === g.turnNo || o.tapped) return undefined
      const n = +(label.match(/\d+/)?.[0] ?? 1)
      const spare = g.creatures(me).filter(c => !c.tapped && c.id !== o.id && (g.summoningSick(c) || g.has(c, 'defender') || g.power(c) < n)).reduce((s, c) => s + Math.max(0, g.power(c)), 0)
      if (spare < n) return undefined
      return mk(3)
    }
    // power-up and transform: strong sorcery-speed upgrades
    if (ab.powerUp || /trasform/.test(label)) {
      if (!(myTurn && g.isMain())) return undefined
      if (/Thanos/.test(g.def(o).name)) {
        const best = this.snapBest(g, o)
        if (best.gain <= 0) return undefined
      }
      return mk(step === 'main1' ? 4.5 : 4)
    }
    // harmful targeted abilities (pingers, fight, removal)
    const pol = rolesPolarity(roles)
    if (specs.length) {
      const fake = { ...this.knowOf(g, o), roles: roles.size ? roles : this.knowOf(g, o).roles } as CardKnow
      const best = this.bestForSpecs(g, specs, o, fake, !!ab.modes)
      if (best === null || best <= 0.5) return undefined
      if (ab.sorcery && !(myTurn && g.isMain())) return undefined
      if (pol === 'harm' || roles.has('removal')) {
        if (myMain1 || oppEnd || (myTurn && step === 'main2')) return mk(3 + best)
        return undefined
      }
      if (ab.cost.tap && g.isCreature(o)) return oppEnd || (myTurn && step === 'main2' && g.has(o, 'vigilance')) ? mk(2 + best * 0.3) : undefined
      return myTurn && (step === 'main1' || step === 'main2') ? mk(2 + best * 0.3) : undefined
    }
    // untargeted: draw / tokens / utility. Tapping creatures is done at the end of the opponent's turn.
    if (ab.cost.sacSelf) {
      const isToken = o.token
      if (/vita|life/.test(label) || roles.has('utility')) return g.players[me].life <= 10 && (oppEnd || (myTurn && step === 'main2')) ? mk(1.5) : undefined
      if (!isToken && !roles.has('draw')) return undefined
      return oppEnd || (myTurn && step === 'main2' && this.avail(g) >= 3) ? mk(1.8) : undefined
    }
    if (ab.cost.tap && g.isCreature(o)) return oppEnd ? mk(2) : undefined
    if (ab.cost.removeCounters) return (o.counters[ab.cost.removeCounters.kind] ?? 0) > 0 && (oppEnd || (myTurn && step === 'main2')) ? mk(1.5) : undefined
    if (ab.x) return myTurn && step === 'main2' ? mk(2) : undefined
    if (ab.onlyYourTurn || ab.sorcery) return myTurn && g.isMain() ? mk(step === 'main2' ? 2 : 1.5) : undefined
    if (/\+\d+\/\+\d+/.test(label) && !g.combat) return undefined
    return oppEnd || (myTurn && step === 'main2') ? mk(1.2) : undefined
  }

  /* ================= stack helpers ================= */
  itemThreat(g: Game, it: StackItem): number {
    const me = this.me
    const d = it.sourceDef
    const k = know(d)
    let v = it.manaValue * 0.7
    if (d.types.includes('Creature')) v = 1 + (d.power ?? 0) + (d.toughness ?? 0) * 0.5 + d.cmc * 0.3
    if (this.vc.kill.has(pkey(d.name))) v += 3
    if (this.oppProf?.keyCards.includes(pkey(d.name))) v += 2
    for (const t of it.targets.flat()) {
      if (t.kind === 'obj') { const o = g.get(t.id); if (o && o.controller === me && k.harmful) v += this.val(g, o) }
      if (t.kind === 'player' && t.p === me && k.dmg) v += k.dmg >= g.players[me].life ? 100 : k.dmg * 0.4
    }
    if (/Whenever|At the beginning/.test(d.text) && !d.types.includes('Creature') && !d.types.includes('Instant') && !d.types.includes('Sorcery')) v += 1.5
    return v
  }
  threatenedByItem(g: Game, it: StackItem): Obj | undefined {
    const me = this.me
    const k = know(it.sourceDef)
    const labelHarm = /danni|danno|distrugg|esilia|-\d/.test(it.label.toLowerCase())
    if (!k.harmful && !labelHarm) return undefined
    for (const t of it.targets.flat()) {
      if (t.kind !== 'obj') continue
      const o = g.get(t.id)
      if (o && o.zone === 'battlefield' && o.controller === me && g.isCreature(o) && this.cval(g, o) >= 3) return o
    }
    return undefined
  }
  canSave(g: Game, mine: CardKnow, victim: Obj, it: StackItem): boolean {
    const th = know(it.sourceDef)
    if (mine.keywordsGranted.includes('hexproof') || mine.flicker) return true
    if (mine.keywordsGranted.includes('indestructible') && !th.exile && !th.minus && !th.roles.has('bounce')) return true
    const t = g.toughness(victim) - victim.damage
    if (th.dmg && !th.destroy && !th.exile) return t + mine.pump[1] > th.dmg && t <= th.dmg
    if (th.minus && !th.destroy) return t + mine.pump[1] > th.minus && t <= th.minus
    return false
  }
  killable(g: Game, k: CardKnow, x: Obj): boolean {
    if (!g.isCreature(x)) return k.destroy || k.exile || k.roles.has('bounce')
    if (k.exile || k.roles.has('bounce')) return true
    const ind = g.has(x, 'indestructible')
    const shield = (x.counters.shield ?? 0) > 0
    // contano anche i danni già in arrivo: una nostra magia in pila che la bersaglia (Lightning Strike, poi l'innescato di Thor)
    const t = g.toughness(x) - x.damage - (k.dmg ? this.incoming(g, x) : 0)
    if (k.minus) return t <= k.minus
    if (ind) return false
    if (k.destroy) return !shield
    if (k.dmg) return !shield && t <= k.dmg
    if (k.powerDamage) {
      const myBest = Math.max(0, ...g.creatures(this.me).map(c => g.power(c)))
      return !shield && t <= myBest * k.powerDamage
    }
    return true
  }
  /* danno che una nostra magia in pila infliggerà a x */
  incoming(g: Game, x: Obj): number {
    let n = 0
    for (const it of g.stack) if (it.controller === this.me && it.kind === 'spell' && it.targets.flat().some(t => t.kind === 'obj' && t.id === x.id)) n += know(it.sourceDef).dmg ?? 0
    return n
  }
  /* Thor, God of Thunder in campo: ogni nostra magia non creatura porta con sé altro danno pari al suo valore di mana */
  thorBonus(g: Game, src: Obj): number {
    if (!g.battlefield(this.me).some(o => g.def(o).name === 'Thor, God of Thunder')) return 0
    return g.isCreature(src) || g.def(src).types.includes('Creature') ? 0 : g.manaValue(src)
  }
  legalFor(g: Game, specs: TargetSpec[], src: Obj, x: Obj): boolean {
    return specs.some(s => g.candidates(s, this.me, src).some(t => t.kind === 'obj' && t.id === x.id))
  }

  /* ================= target scoring ================= */
  scoreTarget(g: Game, t: Target, pol: Polarity, k: CardKnow | undefined, prompt = ''): number {
    const me = this.me, opp = g.opp(me)
    if (t.kind === 'player') {
      const isOpp = t.p === opp
      if (pol === 'harm') {
        if (!isOpp) return -10
        const dmg = k?.dmg ?? 2
        if (dmg >= g.players[opp].life && k?.dmg) return 100
        // this burn plus what is left in hand is lethal: all to the face
        if (BOT_FEAT.reach && k?.dmg && k.roles.has('burn') && dmg + this.burnReach(g, this.intent?.src) >= g.players[opp].life) return 90
        return 0.3 + dmg * (0.25 + this.aggression * 0.5) + (g.players[opp].life <= 8 ? 1.5 : 0) + (this.matchup.stance === 'race' ? 0.8 : 0)
      }
      if (/leviatano|crea/.test(prompt.toLowerCase())) return isOpp ? -5 : 5
      return isOpp ? -3 : 3
    }
    if (t.kind === 'stack') {
      const it = g.stack.find(s => s.id === t.id)
      if (!it) return -1
      if (pol === 'help' || it.controller === me) return it.controller === me ? 3 : -3
      return this.itemThreat(g, it)
    }
    const o = g.get(t.id)
    if (!o) return -1
    if (o.zone !== 'battlefield') {
      // graveyard / hand / exile: prefer our own cards, the best one
      const mine = o.owner === me
      if (pol === 'harm') return mine ? -1 : this.val(g, o)
      return mine ? this.val(g, o) : 0.2
    }
    const mine = o.controller === me
    const v = this.val(g, o)
    if (pol === 'harm') {
      if (mine) return -v - 2
      let f = 1
      if (k && g.isCreature(o) && !this.killable(g, k, o)) f = /tappa|tap/.test(prompt.toLowerCase()) ? 0.5 : 0.12
      if (k && (k.destroy || k.dmg || k.minus) && !k.exile && g.has(o, 'indestructible')) f = 0.02
      // muore già per una nostra magia in pila: colpirla di nuovo è danno sprecato
      if (g.isCreature(o) && this.incoming(g, o) >= g.toughness(o) - o.damage) f = 0.03
      if (g.isType(o, 'Land')) f *= 0.3
      if (/tappa/.test(prompt.toLowerCase()) && o.tapped) f = 0.05
      return v * f
    }
    // help
    if (!mine) return -v - 1
    let s = v
    if (g.isCreature(o)) {
      if (g.combat && (g.isAttacking(o) || g.isBlocking(o))) s += 3
      if (k?.powerDamage) s = g.power(o) * 2 + v * 0.2 - (g.toughness(o) <= 2 ? 0.5 : 0)
      if (g.has(o, 'defender')) s -= 2
      if (k?.flicker) return -1     // flicker only as a response (forced target)
      if (/fino a fine turno|until end of turn/.test(prompt) && !g.combat) s -= 2
    } else s = v * 0.5
    return s
  }

  polarityFor(g: Game, prompt: string, srcId: number | undefined): { pol: Polarity; k?: CardKnow } {
    const it = this.intentFor(g, srcId)
    const src = srcId !== undefined ? g.get(srcId) : undefined
    const k = it?.k ?? (src ? this.knowOf(g, src) : undefined)
    let pol = promptPolarity(prompt)
    if (pol === 'unknown' && it?.pol) pol = it.pol
    if (pol === 'unknown' && it?.roles) pol = rolesPolarity(it.roles)
    if (pol === 'unknown' && k) pol = rolesPolarity(k.roles)
    if (pol === 'unknown' && src) {
      const ti = parseText(g.def(src).text)
      pol = rolesPolarity(ti.roles)
    }
    return { pol, k }
  }

  /* best total score of the required target groups (null = no acceptable target) */
  bestForSpecs(g: Game, specs: TargetSpec[], src: Obj, k: CardKnow, modal = false): number | null {
    let total = 0
    const byMode = new Map<number | undefined, number>()
    for (const s of specs) {
      const cands = g.candidates(s, this.me, src)
      let pol = promptPolarity(s.prompt)
      if (pol === 'unknown') pol = rolesPolarity(k.roles)
      if (pol === 'unknown') pol = 'harm'
      const best = cands.length ? Math.max(...cands.map(t => this.scoreTarget(g, t, pol, k, s.prompt))) : -Infinity
      const min = s.min ?? 1
      // a required harmful target that we cannot really hurt makes the spell/mode not worth it
      const weak = pol === 'harm' && min > 0 && best < 1
      const contrib = best === -Infinity || weak ? (min > 0 ? -Infinity : 0) : (min > 0 ? best : Math.max(0, best))
      if (modal && s.mode !== undefined) byMode.set(s.mode, (byMode.get(s.mode) ?? 0) + contrib)
      else total += contrib
    }
    if (modal && byMode.size) total += Math.max(...byMode.values())
    if (!Number.isFinite(total)) return null
    return total
  }

  bestAttackerTarget(g: Game, k: CardKnow, specs: TargetSpec[], src: Obj): { id: number; v: number } | undefined {
    if (!g.combat) return undefined
    let best: { id: number; v: number } | undefined
    for (const id of g.combat.attackers) {
      const x = g.get(id)
      if (!x || x.controller === this.me || !this.killable(g, k, x) || !this.legalFor(g, specs, src, x)) continue
      const v = this.cval(g, x) + dmgPerHit(g, x) * 0.3
      if (!best || v > best.v) best = { id, v }
    }
    return best
  }

  etbScore(g: Game, o: Obj): number | null {
    const sc = g.script(o)
    if (!sc.etb?.targets || typeof sc.etb.targets === 'function') return null
    const k = this.knowOf(g, o)
    return this.bestForSpecs(g, sc.etb.targets, o, k) ?? -1
  }

  /* pump / protection / removal after blocks: returns target and value gained */
  combatTrick(g: Game, k: CardKnow, src: Obj, specs: TargetSpec[]): { target: number; gain: number; pol: Polarity } | undefined {
    const cb = g.combat!
    const me = this.me, opp = g.opp(me)
    const fights: { a: Obj; bl: Obj[] }[] = []
    for (const id of cb.attackers) {
      const a = g.get(id)
      if (!a || a.zone !== 'battlefield') continue
      fights.push({ a, bl: (cb.blocks.get(id) ?? []).map(b => g.get(b)!).filter(b => b && b.zone === 'battlefield') })
    }
    const outcome = (mods?: Mods) => {
      let s = 0, toOpp = 0, toMe = 0
      for (const f of fights) {
        const r = simFight(g, f.a, f.bl, mods)
        const aMine = f.a.controller === me
        if (r.attackerDies && !mods?.get(f.a.id)?.gone) s += aMine ? -this.cval(g, f.a) : this.cval(g, f.a)
        for (const b of r.deadBlockers) s += b.controller === me ? -this.cval(g, b) : this.cval(g, b)
        if (!f.bl.length || r.toPlayer) { if (aMine) toOpp += f.bl.length ? r.toPlayer : r.attackerDealt; else toMe += f.bl.length ? r.toPlayer : r.attackerDealt }
      }
      return { s, toOpp, toMe }
    }
    const base = outcome()
    let best: { target: number; gain: number; pol: Polarity } | undefined
    const inCombat = fights.flatMap(f => [f.a, ...f.bl])
    const oppLife = g.players[opp].life, myLife = g.players[me].life
    const consider = (x: Obj, mods: Mods, pol: Polarity, extra = 0) => {
      if (!this.legalFor(g, specs, src, x)) return
      const r = outcome(mods)
      let gain = r.s - base.s + extra
      if (r.toOpp >= oppLife && base.toOpp < oppLife) gain += 50
      if (base.toMe >= myLife && r.toMe < myLife) gain += 50
      if (gain >= 1.5 && (!best || gain > best.gain)) best = { target: x.id, gain, pol }
    }
    for (const x of inCombat) {
      if (x.controller === me && (k.helpful || k.keywordsGranted.length)) {
        const kw = [...k.keywordsGranted]
        const mods: Mods = new Map([[x.id, { p: k.pump[0] + (kw.includes('double strike') ? 0 : 0), t: k.pump[1], kw }]])
        consider(x, mods, 'help')
      }
      if (x.controller === opp && k.harmful && this.killable(g, k, x)) {
        const mods: Mods = new Map([[x.id, { gone: true }]])
        if (k.minus && !this.killable(g, k, x)) continue
        consider(x, mods, 'harm', this.cval(g, x) * 0.5)
      }
    }
    return best
  }

  /* the intent that produced this decision (the source may have changed id moving to the stack / battlefield) */
  intentFor(g: Game, srcId: number | undefined): Intent | undefined {
    const it = this.intent
    if (!it || srcId === undefined) return undefined
    if (it.src === srcId) return it
    const o = g.get(srcId)
    return o && it.card !== undefined && o.cardId === it.card ? it : undefined
  }

  /* ================= other decisions ================= */
  targets(g: Game, d: Extract<Decision, { kind: 'targets' }>): number[] {
    const it = this.intentFor(g, d.source)
    const chosen: number[] = []
    if (it?.forced?.length) {
      for (const f of it.forced) {
        const op = d.options.find(o => o.target && (o.target.kind === 'player' ? false : o.target.id === f))
        if (op && !chosen.includes(op.id) && chosen.length < d.max) chosen.push(op.id)
      }
      if (chosen.length) it.forced = it.forced.filter(f => !d.options.some(o => o.target && o.target.kind !== 'player' && o.target.id === f))
    }
    const { pol: p0, k: k0 } = this.polarityFor(g, d.prompt, d.source)
    let pol = p0, k = k0
    const srcO = d.source !== undefined ? g.get(d.source) : undefined
    if (srcO && k?.dmg && srcO.controller === this.me && g.def(srcO).name !== 'Thor, God of Thunder') {
      // la magia e l'innescato di Thor colpiranno insieme: si sceglie un bersaglio che muore con la somma
      const bonus = this.thorBonus(g, srcO)
      if (bonus) k = { ...k, dmg: k.dmg + bonus }
    } else if (srcO && g.def(srcO).name === 'Thor, God of Thunder' && !/cimitero/i.test(d.prompt)) {
      // l'innescato di Thor: il danno è il valore di mana della nostra magia appena lanciata
      const spell = [...g.stack].reverse().find(it => it.kind === 'spell' && it.controller === this.me)
      if (spell) { k = { ...(k ?? know(g.def(srcO))), dmg: spell.sourceDef.cmc }; pol = 'harm' }
    }
    if (pol === 'unknown') {
      // all options on one side: if it's the opponent's stuff it is probably harmful
      const sides = new Set(d.options.map(o => o.target ? targetSide(g, o.target) : -1))
      pol = sides.size === 1 && sides.has(g.opp(this.me)) ? 'harm' : 'help'
    }
    const scored = d.options.filter(o => !chosen.includes(o.id)).map(o => ({ o, s: o.target ? this.scoreTarget(g, o.target, pol, k, d.prompt) : 0 })).sort((a, b) => b.s - a.s)
    for (const x of scored) {
      if (chosen.length >= d.max) break
      if (x.s > 0.6 || chosen.length < d.min) chosen.push(x.o.id)
    }
    if (BOT_TRACE.on) {
      const src = d.source !== undefined ? g.get(d.source) : undefined
      BOT_TRACE.lines.push(`  [P${this.me} t${g.turnNo} TARGET ${src ? g.def(src).name : '?'}: "${d.prompt}" pol=${pol}] => ${chosen.map(i => { const o = d.options.find(x => x.id === i)!; const t = o.target!; return o.label + (t.kind === 'obj' ? '(P' + (g.get(t.id)?.controller) + ')' : t.kind === 'player' ? '(player' + t.p + ')' : '') }).join(', ')}`)
    }
    return chosen
  }

  /* ordine: carte in cima al grimorio dalla più utile; innescate nell'ordine dato */
  order(g: Game, d: Extract<Decision, { kind: 'order' }>): number[] {
    if (/profetizza|sorveglia/i.test(d.prompt) && /cima/i.test(d.prompt)) {
      const sc = d.options.map(o => { const x = o.obj !== undefined ? g.get(o.obj) : undefined; return { id: o.id, s: x ? this.handScore(g, x) : 0 } })
      return sc.sort((a, b) => b.s - a.s).map(x => x.id)
    }
    return defaultOrder(d)
  }
  /* ripartizione del danno: uccide prima i bloccanti di maggior valore; con travolgere il resto va al giocatore */
  assignDamage(g: Game, d: Extract<Decision, { kind: 'assignDamage' }>): number[] {
    const n = d.blockers.length
    const out = new Array(d.trample ? n + 1 : n).fill(0)
    let rem = d.amount
    const ranked = d.blockers.map((b, i) => { const x = g.get(b.id); return { i, lethal: b.lethal, v: x ? this.val(g, x) : 0 } })
      .sort((a, b) => (b.v / Math.max(1, b.lethal)) - (a.v / Math.max(1, a.lethal)))
    for (const r of ranked) { if (rem >= r.lethal) { out[r.i] = r.lethal; rem -= r.lethal } }
    if (rem > 0) {
      if (d.trample && d.blockers.every((b, i) => out[i] >= b.lethal)) out[n] += rem
      else {
        // danno avanzato: sul bloccante non ancora ucciso più vicino al letale, altrimenti sul primo
        const left = ranked.filter(r => out[r.i] < r.lethal).sort((a, b) => a.lethal - b.lethal)[0]
        out[(left ?? ranked[0]).i] += rem
      }
    }
    return out
  }
  choose(g: Game, d: Extract<Decision, { kind: 'choose' }>): number[] {
    const p = d.prompt.toLowerCase()
    const me = this.me
    const objs = d.options.map(o => (o.obj !== undefined ? g.get(o.obj) : undefined))
    const pickN = (scored: { o: Option; s: number }[], n: number) => scored.sort((a, b) => b.s - a.s).slice(0, n).map(x => x.o.id)
    if (objs.every(Boolean) && d.options.length) {
      const os = d.options.map((o, i) => ({ o, x: objs[i]! }))
      // discard: worst cards
      if (/scarta|discard/.test(p) && !/puoi/.test(p)) return pickN(os.map(({ o, x }) => ({ o, s: -this.handScore(g, x) })), d.min)
      if (/profetizza|fondo/.test(p)) return os.filter(({ x }) => this.unwanted(g, x)).slice(0, d.max).map(({ o }) => o.id)
      if (/sorveglia|surveil/.test(p)) return os.filter(({ x }) => this.unwanted(g, x)).slice(0, d.max).map(({ o }) => o.id)
      if (/lavoro di squadra|equipaggio|tappa creature/.test(p)) {
        const n = +(p.match(/(\d+)/)?.[1] ?? 1)
        const ranked = os.map(({ o, x }) => ({ o, x, s: this.tapCost(g, x) })).sort((a, b) => a.s - b.s)
        const out: number[] = []
        let tot = 0
        for (const r of ranked) { if (tot >= n) break; if (g.power(r.x) <= 0) continue; out.push(r.o.id); tot += g.power(r.x) }
        return out.length >= d.min ? out : ranked.slice(0, d.min).map(r => r.o.id)
      }
      if (/sacrific/.test(p)) return pickN(os.map(({ o, x }) => ({ o, s: -this.val(g, x) - (x.token ? 0 : 1) })), d.min)
      if (/sneak|riprendi in mano un attaccante/.test(p)) return pickN(os.map(({ o, x }) => ({ o, s: -this.val(g, x) - (x.token ? 5 : 0) })), d.min)
      // searching lands: the colour we need
      if (os.every(({ x }) => g.isType(x, 'Land'))) {
        const s = os.map(({ o, x }) => ({ o, s: this.landNeed(g, x) }))
        return pickN(s, Math.max(d.min, Math.min(d.max, 1)))
      }
      const oppSide = os.filter(({ x }) => (x.zone === 'battlefield' ? x.controller : x.owner) !== me)
      if (oppSide.length === os.length) {
        // choosing among the opponent's things: harmful effect (Cloak and Dagger…)
        return pickN(os.map(({ o, x }) => ({ o, s: this.val(g, x) })), Math.max(d.min, Math.min(d.max, 1)))
      }
      // our own cards to take / put on the battlefield / cast: the best ones
      const n = d.max
      const s = os.map(({ o, x }) => ({ o, s: (x.zone === 'battlefield' ? this.val(g, x) : this.handScore(g, x) + this.val(g, x) * 0.3) * ((x.zone === 'battlefield' ? x.controller : x.owner) === me ? 1 : -1) }))
      const pos = s.filter(x => x.s > 0)
      const ids = pickN(pos, n)
      if (ids.length < d.min) return pickN(s, d.min)
      return ids
    }
    // labels: modes, parity…
    const it = this.intentFor(g, d.source)
    if (it?.modes?.length && it.modes.every(m => d.options.some(o => o.id === m)) && it.modes.length >= d.min) return it.modes.slice(0, d.max)
    const labels = d.options.map(o => o.label.toLowerCase())
    if (labels.some(l => /\b(pari|even)\b/.test(l)) && labels.some(l => /dispari|odd/.test(l))) {
      const src = d.source !== undefined ? g.get(d.source) : undefined
      const best = this.snapBest(g, src)
      const want = best.parity
      const o = d.options.find(o => want === 'odd' ? /dispari|odd/.test(o.label.toLowerCase()) : /\b(pari|even)\b/.test(o.label.toLowerCase()))
      return [o?.id ?? d.options[0].id]
    }
    const scored = d.options.map(o => ({ o, s: modeScore(o.label, g, this.me) }))
    scored.sort((a, b) => b.s - a.s)
    const n = Math.max(d.min, scored.filter(x => x.s > 0).length)
    return scored.slice(0, Math.min(d.max, Math.max(d.min, n))).map(x => x.o.id)
  }

  /* Thanos: which parity destroys the most opposing value */
  snapBest(g: Game, src?: Obj): { parity: 'odd' | 'even'; gain: number } {
    const res = { odd: 0, even: 0 }
    for (const c of g.creatures()) {
      if (src && c.id === src.id) continue
      if (g.has(c, 'indestructible') || (c.counters.shield ?? 0) > 0) continue
      const mv = g.manaValue(c)
      const v = this.cval(g, c) * (c.controller === this.me ? -1 : 1)
      if (mv % 2 === 0) res.even += v; else res.odd += v
    }
    return res.odd >= res.even ? { parity: 'odd', gain: res.odd } : { parity: 'even', gain: res.even }
  }

  unwanted(g: Game, o: Obj): boolean {
    const lands = this.landsOnBf(g)
    const handLands = g.zoneObjs(this.me, 'hand').filter(x => g.isType(x, 'Land')).length
    if (g.isType(o, 'Land')) return lands + handLands >= 5
    const d = g.def(o)
    if (lands + handLands < 3 && d.cmc >= 4) return true
    return d.cmc > lands + handLands + 3
  }
  landNeed(g: Game, land: Obj): number {
    const have = new Set<string>()
    for (const o of g.battlefield(this.me)) if (g.isType(o, 'Land')) for (const c of landColors(g.def(o).text)) have.add(c)
    for (const o of g.zoneObjs(this.me, 'hand')) if (g.isType(o, 'Land')) for (const c of landColors(g.def(o).text)) have.add(c)
    let s = 0
    const cols = landColors(g.def(land).text)
    for (const o of g.zoneObjs(this.me, 'hand')) for (const m of g.def(o).cost.matchAll(/\{([WUBRG])\}/g)) if (cols.includes(m[1]) && !have.has(m[1])) s += 2
    for (const c of cols) if (!have.has(c)) s += 0.5
    return s
  }
  /* cost of tapping this creature now (teamwork / crew) */
  tapCost(g: Game, c: Obj): number {
    const myTurn = g.active === this.me
    let s = this.cval(g, c)
    if (g.summoningSick(c)) s -= 4
    if (g.has(c, 'defender') && myTurn) s -= 3
    if (myTurn && (g.step === 'main2' || g.step === 'end')) s -= 2
    if (myTurn && g.step === 'main1' && !g.summoningSick(c)) s += 2
    if (!myTurn && !g.combat) s += 1
    return s
  }

  /* best target score for a teamwork spell without / with teamwork (scripts read src.mem.teamwork in their filters:
     the flag is set only for the duration of the query and restored at once) */
  teamworkTargets(g: Game, src: Obj): { no: number; yes: number } | undefined {
    const sc = g.script(src)
    const specs = sc.spell?.targets
    if (!specs?.length) return undefined
    const k = this.knowOf(g, src)
    const had = Object.prototype.hasOwnProperty.call(src.mem, 'teamwork'), old = src.mem.teamwork
    const run = (v: boolean) => { src.mem.teamwork = v; try { return this.bestForSpecs(g, specs, src, k, !!sc.spell?.modes) ?? -10 } finally { if (had) src.mem.teamwork = old; else delete src.mem.teamwork } }
    return { no: run(false), yes: run(true) }
  }

  yesno(g: Game, prompt: string, source?: number): boolean {
    const p = prompt.toLowerCase()
    const me = this.me
    const life = g.players[me].life
    // Daredevil: vede la prima carta (Radar Sense); la esilia solo se poi la può giocare in questo turno, se no la tiene per pescarla
    if (/esiliare la prima carta/.test(p)) return this.canPlayTopAfterCombat(g)
    if (/lavoro di squadra/.test(p)) {
      const n = +(p.match(/lavoro di squadra (\d+)/)?.[1] ?? 1)
      const src = source !== undefined ? g.get(source) : undefined
      const tw = src ? this.teamworkTargets(g, src) : undefined
      if (tw && tw.yes > tw.no + 0.5) return true
      if (tw && tw.no <= 0 && tw.yes > 0) return true
      const spare = g.creatures(me).filter(c => !c.tapped).filter(c => this.tapCost(g, c) < this.cval(g, c) - 1.5 || (g.active === me && (g.step === 'main2' || g.isAttacking(c)))).reduce((s, c) => s + Math.max(0, g.power(c)), 0)
      if (spare >= n) return true
      // big upgrade (e.g. Cruel Alliance on a big target): accept on our turn after combat
      return g.active === me && g.step === 'main2'
    }
    if (/iniziare la partita/.test(p)) return true
    if (/nuovi bersagli/.test(p)) return true
    if (/punti vita|paghi \d+ vita|pay \d+ life/.test(p) && life <= 8) return false
    if (/paghi \{/.test(p)) {
      if (/estorsione/.test(p)) return true
      return true
    }
    if (/scarti una carta artefatto/.test(p)) return g.zoneObjs(me, 'hand').some(o => g.isType(o, 'Artifact') && this.handScore(g, o) < 5)
    if (/sacrifich|scarti/.test(p)) {
      const hand = g.zoneObjs(me, 'hand')
      const spare = hand.some(o => this.handScore(g, o) < 3.5) || g.battlefield(me).some(o => o.token && g.isType(o, 'Artifact'))
      return spare
    }
    if (/segnalino \+1\/\+1 su di lei/.test(p)) return true
    void source
    return true
  }

  number(g: Game, d: Extract<Decision, { kind: 'number' }>): number {
    const p = d.prompt.toLowerCase()
    // drawing X with Bruce Banner: keep a card-sized margin
    if (/peschi|pesca/.test(p) && g.zoneObjs(this.me, 'library').length < d.max + 3) return Math.max(d.min, Math.min(d.max, g.zoneObjs(this.me, 'library').length - 3))
    return d.max
  }

  attackers(g: Game, options: number[], must: number[]): number[] {
    const opp = g.opp(this.me)
    const res = planAttack(g, this.me, options, must, {
      aggression: this.aggression, stance: this.matchup.stance,
      oppOpenMana: this.avail(g, opp), oppHand: g.players[opp].hand.length, reach: this.burnReach(g),
    }, this.vc, o => this.cval(g, o))
    if (BOT_TRACE.on) {
      const d = (o: Obj) => `${g.def(o).name.split(',')[0]} ${g.power(o)}/${g.toughness(o)}${o.tapped ? 'T' : ''}`
      BOT_TRACE.lines.push(`  [P${this.me} t${g.turnNo} ATTACK] life ${g.players[this.me].life}-${g.players[opp].life} mine: ${options.map(id => d(g.get(id)!)).join(', ')} | theirs: ${g.creatures(opp).map(d).join(', ')} => ${res.map(id => g.def(g.get(id)!).name.split(',')[0]).join(', ')}`)
    }
    return res
  }

  /* direct damage to the opponent we can still cast with the mana we have now (burn that can hit players) */
  burnReach(g: Game, exclude?: number): number {
    const opp = g.opp(this.me)
    if (g.playerHexproof(opp)) return 0
    let mana = this.avail(g), dmg = 0
    const ex = exclude !== undefined ? g.get(exclude) : undefined
    if (ex && ex.zone === 'hand') { const c = g.spellCost(this.me, ex); mana -= c.generic + c.colored.length + c.hybrid.length }
    const burns = g.zoneObjs(this.me, 'hand').filter(h => h.id !== exclude).map(h => ({ h, k: this.knowOf(g, h) }))
      .filter(x => x.k.dmg > 0 && x.k.roles.has('burn') && /any target|target player|target opponent|each opponent/i.test(g.def(x.h).text))
      .sort((a, b) => b.k.dmg / Math.max(1, g.def(b.h).cmc) - a.k.dmg / Math.max(1, g.def(a.h).cmc))
    for (const { h, k } of burns) {
      const c = g.spellCost(this.me, h)
      const n = c.generic + c.colored.length + c.hybrid.length
      if (n <= mana && g.canPay(this.me, c, 0, g.spendCtxSpell(h), g.improviseFor(this.me, h))) { mana -= n; dmg += k.dmg }
    }
    return dmg
  }
  pickModes(g: Game, o: Obj): number[] | undefined {
    const sc = g.script(o)
    const m = sc.spell?.modes
    if (!m) return undefined
    const specs = sc.spell?.targets ?? []
    const k = this.knowOf(g, o)
    const scores = m.options.map((label, i) => {
      const ms = specs.filter(s => s.mode === i)
      if (!g.hasTargetsFor(ms, this.me, o, [i])) return -Infinity
      const b = ms.length ? this.bestForSpecs(g, ms, o, k) : modeScore(label, g, this.me)
      return b === null ? -Infinity : b
    })
    const order = scores.map((s, i) => ({ s, i })).filter(x => x.s > 0).sort((a, b) => b.s - a.s)
    if (!order.length) return undefined
    return order.slice(0, m.max).map(x => x.i)
  }
}

/* ---------- small helpers ---------- */
function landColors(text: string): string[] {
  const out = new Set<string>()
  for (const m of text.matchAll(/Add \{([WUBRGC])\}(?: or \{([WUBRGC])\})?/g)) { out.add(m[1]); if (m[2]) out.add(m[2]) }
  if (/one mana of any color/.test(text) && !/Spend this mana only/.test(text)) ['W', 'U', 'B', 'R', 'G'].forEach(c => out.add(c))
  return [...out]
}
function sameFace(g: Game, x: Obj, name: string) { return pkey(g.def(x).name) === pkey(name) }
function targetSide(g: Game, t: Target): number {
  if (t.kind === 'player') return t.p
  if (t.kind === 'stack') return g.stack.find(s => s.id === t.id)?.controller ?? -1
  const o = g.get(t.id)
  return o ? (o.zone === 'battlefield' ? o.controller : o.owner) : -1
}
function modeScore(label: string, g: Game, me: PlayerId): number {
  const l = label.toLowerCase()
  const opp = g.opp(me)
  let s = 0.5
  const hand = g.zoneObjs(me, 'hand')
  if (/^niente|^nessun|^no\b/.test(l)) s = 0.4
  else if (/doppio attacco/.test(l)) s = g.combat ? 4 : 1
  else if (/indistruttibil/.test(l)) s = g.combat ? 2 : 0.8
  else if (/^scarta|scarti/.test(l)) s = hand.length >= 3 ? 1 : 0.2
  else if (/sacrific/.test(l)) s = g.battlefield(me).some(o => o.token && g.isType(o, 'Artifact')) ? 1 : 0.1
  else if (/distruggi|esilia/.test(l)) s = 5
  else if (/neutralizza/.test(l)) s = 5
  else if (/combatte|infligge danno|danni/.test(l)) s = g.creatures(me).length && g.creatures(opp).length ? 4 : 0
  else if (/-\d\/-\d/.test(l)) s = 3.5
  else if (/leviatano/.test(l)) s = 4.5
  else if (/fai tornare/.test(l)) s = 3
  else if (/pesc/.test(l)) s = 3
  else if (/pedina|crea/.test(l)) s = 3
  else if (/\+\d\/\+\d|segnalin|raddoppia/.test(l)) s = g.creatures(me).length ? 2.5 : 0
  else if (/riprendi|cimitero/.test(l)) s = 2
  else if (/tocco letale/.test(l)) s = 1.5
  else if (/stappa/.test(l)) s = 0.6
  else if (/tappa/.test(l)) s = 1.5
  return s
}
