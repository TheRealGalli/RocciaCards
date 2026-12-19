/* Arena · il motore delle regole di Magic per i mazzi di RocciaCards.
   Un'istanza di Game è una partita. `run()` è un generatore: fa yield delle Decision e riceve le risposte.
   Regole coperte: mulligan London, turno completo con priorità e pila, combattimento con attacco primo/doppio, travolgere,
   tocco letale, legame vitale, minaccia, volare/raggiungere, anti-malocchio, protezione dal danno, indistruttibile, ward,
   prodezza, segnalini (+1/+1, scudo, stordimento, finalità, saga, piano), regola delle leggende, pedine, Equipaggiamenti,
   Aure, Veicoli, carte bifronti, costi ridotti, improvvisare, lavoro di squadra, Power-up, copie di magie, turni extra.
   Le carte sono descritte in cards/*.ts con l'interfaccia CardScript (types.ts). */
import type {
  Action, Activated, Answer, CardDef, CardScript, Color, Continuous, Counters, Ctx, Decision, Effect, Flags, Gen, GameEvent,
  ManaAbility, ModeSpec, Obj, Option, PlayerId, StackItem, Step, Target, TargetSpec, Trigger, UntilEot, Zone,
} from './types'
import { cardDef, TOKENS, autoLandScript } from './carddb'
import { parseCost, reduceBy, reduceGeneric, solve, maxX, type ParsedCost, type Source, type SpendCtx } from './mana'
import { SCRIPTS } from './cards'

/* ---------- utilità ---------- */
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const COLORS: Color[] = ['W', 'U', 'B', 'R', 'G']
const EMPTY: CardScript = {}
const ALL_CREATURE_TYPES = '*AllCreatureTypes'
const NONCREATURE_SUBTYPES = new Set(['Equipment', 'Vehicle', 'Aura', 'Saga', 'Plan', 'Clue', 'Food', 'Treasure', 'Arcane', 'Plains', 'Island', 'Swamp', 'Mountain', 'Forest'])
const AUTO_CACHE = new WeakMap<CardDef, CardScript>()   // script generati per le terre semplici, calcolati una volta

export type PlayerState = {
  id: PlayerId
  name: string
  deckId: string
  life: number
  library: number[]          // indice 0 = in cima
  hand: number[]
  graveyard: number[]        // ultimo = in cima
  exile: number[]
  landsPlayed: number
  drawsThisTurn: number
  discardsThisTurn: number
  drewFromEmpty: boolean
  lost: boolean
  attackedThisTurn: boolean
  attackedWithHero: boolean
  heroEnteredThisTurn: boolean
  mulligans: number
  mem: Record<string, unknown>
}

export type Fx =
  | { t: 'zone'; card: number; obj: number; from: Zone; to: Zone; player: PlayerId; name: string }
  | { t: 'damage'; from: number; to: Target; n: number; combat: boolean }
  | { t: 'life'; player: PlayerId; n: number }
  | { t: 'tap'; obj: number; tapped: boolean }
  | { t: 'counter'; obj: number; kind: string; n: number }
  | { t: 'cast'; item: number; player: PlayerId; name: string; card: number }
  | { t: 'ability'; item: number; player: PlayerId; name: string; source: number; label: string }
  | { t: 'resolve'; item: number; name: string; countered?: boolean }
  | { t: 'attack'; attackers: number[]; player: PlayerId }
  | { t: 'block'; blocker: number; attacker: number }
  | { t: 'step'; step: Step; active: PlayerId; turn: number }
  | { t: 'target'; item: number; target: Target }
  | { t: 'buff'; obj: number; text: string }
  | { t: 'shuffle'; player: PlayerId }
  | { t: 'reveal'; player: PlayerId; cards: number[]; text: string }
  | { t: 'end'; winner: PlayerId | 'draw' }
  /* esito di una magia o abilità risolta (stesso racconto di sayOutcome, in forma strutturata: per le animazioni delle giocate grosse) */
  | { t: 'outcome'; item: number; player: PlayerId; name: string; card: number; kind: StackItem['kind']; types: string[]; x: number; entered: FxEntered[]; pumped: FxPumped[]; removed: FxRemoved[]; life: number[] }
export type FxEntered = { obj: number; card: number; name: string; creature: boolean; token: boolean; p: number; t: number; plus: number; haste: boolean }
export type FxPumped = { obj: number; card: number; name: string; p0: number; t0: number; p: number; t: number; plus: number }
export type FxRemoved = { card: number; name: string; creature: boolean }
export type FxEntry = Fx & { seq: number }

type Pending = { tr: Trigger; src: Obj; controller: PlayerId; ev: GameEvent; builtin?: boolean }
type Delayed = { when: 'nextEnd' | 'nextUpkeep'; controller: PlayerId; label: string; src: Obj; effect: Effect; turn: number }
type Link = { src: number; exiled: number; to?: Zone }    // esiliata "finché la fonte non lascia il campo" (to: zona di ritorno, default dal tipo)
type MayPlay = { obj: number; player: PlayerId; untilTurn: number; free?: boolean; anyMana?: boolean; thisTurnOnly?: boolean }
export type Combat = { attackers: number[]; defender: PlayerId; blocks: Map<number, number[]>; blocked: Set<number>; firstStrikeDone: boolean; dealtFirst: Set<number> }

export type GameOptions = { seed?: number; names?: [string, string]; decks: [string[], string[]]; deckIds?: [string, string]; first?: PlayerId; human?: PlayerId[] }

export class Game {
  rng: () => number
  seed: number
  objs = new Map<number, Obj>()
  players: [PlayerState, PlayerState]
  bf: number[] = []                           // id dei permanenti in campo, in ordine di arrivo
  stack: StackItem[] = []                     // ultimo = in cima
  turnNo = 0
  active: PlayerId = 0
  starting: PlayerId = 0
  private _step: Step = 'untap'
  get step(): Step { return this._step }
  set step(v: Step) { if (v !== this._step) this.pool = [[], []]; this._step = v }   // la riserva di mana si svuota a ogni passo
  pool: [(Color | 'C')[], (Color | 'C')[]] = [[], []]   // mana in riserva (avanzato da fonti che danno più mana, come Doc Samson)
  delayedTriggers: { on: GameEvent['t']; if?: (g: Game, ev: GameEvent) => boolean; once: boolean; untilTurn?: number; controller: PlayerId; src: Obj; label: string; effect: Effect; targets?: TargetSpec[] }[] = []
  priorityPlayer: PlayerId = 0
  eot: UntilEot[] = []
  pending: Pending[] = []
  delayed: Delayed[] = []
  links: Link[] = []
  mayPlays: MayPlay[] = []
  combat: Combat | null = null
  winner: PlayerId | 'draw' | null = null
  extraTurns: PlayerId[] = []
  extraCombats = 0
  controlTurn: { of: PlayerId; by: PlayerId; turn?: number; pending?: boolean } | null = null
  log: string[] = []
  fx: FxEntry[] = []
  turnFlags: Record<string, unknown> = {}     // memoria per turno (azzerata a ogni turno)
  resolving: StackItem | null = null          // magia/abilità che sta risolvendo (chi "mette" i segnalini: Ant-Man)
  private nextId = 1
  private nextCard = 1
  private fxSeq = 0
  private inTypes = 0
  private inKw = 0

  constructor(o: GameOptions) {
    this.seed = o.seed ?? Math.floor(Math.random() * 2 ** 31)
    this.rng = mulberry32(this.seed)
    const mk = (id: PlayerId): PlayerState => ({
      id, name: o.names?.[id] ?? (id === 0 ? 'Tu' : 'Bot'), deckId: o.deckIds?.[id] ?? '', life: 20, library: [], hand: [], graveyard: [], exile: [],
      landsPlayed: 0, drawsThisTurn: 0, discardsThisTurn: 0, drewFromEmpty: false, lost: false, attackedThisTurn: false, attackedWithHero: false,
      heroEnteredThisTurn: false, mulligans: 0, mem: {},
    })
    this.players = [mk(0), mk(1)]
    for (const p of [0, 1] as PlayerId[]) {
      for (const name of o.decks[p]) {
        const obj = this.newObj(cardDef(name), p, 'library')
        this.players[p].library.push(obj.id)
      }
      this.shuffle(p)
    }
    this.starting = o.first ?? (this.rng() < 0.5 ? 0 : 1)
  }

  /* ================= oggetti e caratteristiche ================= */
  private newObj(def: CardDef, owner: PlayerId, zone: Zone, token = false, cardId?: number): Obj {
    const o: Obj = {
      id: this.nextId++, cardId: cardId ?? this.nextCard++, name: def.name, owner, controller: owner, zone, def, transformed: false, token,
      tapped: false, damage: 0, deathtouched: false, counters: {}, enteredTurn: this.turnNo, activatedThisTurn: {}, mem: {},
    }
    this.objs.set(o.id, o)
    return o
  }
  get(id: number | undefined): Obj | undefined { return id === undefined ? undefined : this.objs.get(id) }
  opp(p: PlayerId): PlayerId { return (1 - p) as PlayerId }
  player(p: PlayerId) { return this.players[p] }

  /* faccia attuale (trasformata / copia) */
  def(o: Obj): CardDef {
    let d = o.isCopy ?? o.def
    if (o.transformed && o.def.back) d = o.def.back
    return d
  }
  script(o: Obj): CardScript {
    const d = this.def(o)
    const known = SCRIPTS[d.name]
    if (known) return known
    let auto = AUTO_CACHE.get(d)
    if (auto === undefined) { auto = autoLandScript(d) ?? EMPTY; AUTO_CACHE.set(d, auto) }
    return auto
  }
  /* ha perso tutte le abilità (The Wondrous Wasp) */
  lostAbilities(o: Obj): boolean {
    if (o.zone !== 'battlefield') return false
    return this.continuousFor(o).some(c => c.loseAll)
  }
  private activeScript(o: Obj): CardScript { return this.lostAbilities(o) ? EMPTY : this.script(o) }

  /* tutti gli effetti continui che toccano `o` */
  continuousFor(o: Obj): Continuous[] {
    const out: Continuous[] = []
    for (const id of this.bf) {
      const s = this.objs.get(id)!
      const sc = this.script(s)
      if (!sc.statics) continue
      for (const c of sc.statics(this, s)) if (c.affects(this, o)) out.push(c)
    }
    for (const e of this.eot) if (e.affects(this, o)) out.push(e)
    return out
  }

  types(o: Obj): string[] {
    const d = this.def(o)
    const base = [...d.types, ...d.subtypes, ...d.supertypes]
    if (o.copyNotLegendary) { const i = base.indexOf('Legendary'); if (i >= 0) base.splice(i, 1) }
    if (this.inTypes > 0 || o.zone !== 'battlefield') return base
    this.inTypes++
    try {
      const cs = this.continuousFor(o)
      const add = cs.flatMap(c => c.addTypes ?? [])
      if (cs.some(c => c.allCreatureTypes)) add.push(ALL_CREATURE_TYPES)
      return add.length ? [...new Set([...base, ...add])] : base
    } finally { this.inTypes-- }
  }
  isType(o: Obj, t: string): boolean { return this.types(o).includes(t) }
  hasSub(o: Obj, t: string): boolean {
    const ty = this.types(o)
    return ty.includes(t) || (ty.includes(ALL_CREATURE_TYPES) && ty.includes('Creature') && !NONCREATURE_SUBTYPES.has(t))
  }
  isCreature(o: Obj) { return this.isType(o, 'Creature') }
  isLegendary(o: Obj) { return this.isType(o, 'Legendary') }
  colors(o: Obj): Color[] { return this.def(o).colors }
  manaValue(o: Obj): number { return o.token && !o.isCopy ? 0 : this.def(o).cmc }

  keywords(o: Obj): string[] {
    const d = this.def(o)
    if (o.zone !== 'battlefield') return d.keywords
    if (this.inKw > 0) return d.keywords
    this.inKw++
    try {
      const cs = this.continuousFor(o)
      const lost = cs.some(c => c.loseAll)
      const k = new Set(lost ? [] : d.keywords)
      for (const c of cs) for (const a of c.addKeywords ?? []) k.add(a)
      if ((o.counters['double strike'] ?? 0) > 0) k.add('double strike')
      if (this.flags(o).hexproof) k.add('hexproof')
      return [...k]
    } finally { this.inKw-- }
  }
  has(o: Obj, kw: string): boolean { return this.keywords(o).includes(kw) }

  flags(o: Obj): Flags {
    const f: Flags = { cantBlock: false, cantAttack: false, unblockable: false, onlyHasteBlock: false, mustAttack: false, assignByToughness: false, hexproof: false }
    if (o.zone !== 'battlefield') return f
    for (const c of this.continuousFor(o)) if (c.flags) Object.assign(f, Object.fromEntries(Object.entries(c.flags).filter(([, v]) => v)))
    const sc = this.activeScript(o)
    if (sc.selfFlags) Object.assign(f, Object.fromEntries(Object.entries(sc.selfFlags(this, o)).filter(([, v]) => v)))
    if (sc.attacksEachCombat) f.mustAttack = true
    return f
  }

  pt(o: Obj): [number, number] {
    const d = this.def(o)
    let p = d.power ?? 0, t = d.toughness ?? 0
    if (o.zone !== 'battlefield') return [p, t]
    const cs = this.continuousFor(o)
    for (const c of cs) if (c.setPT) { p = c.setPT[0]; t = c.setPT[1] }
    for (const c of cs) if (c.pt) { const [a, b] = typeof c.pt === 'function' ? c.pt(this, o) : c.pt; p += a; t += b }
    const sc = this.activeScript(o)
    if (sc.selfPT) { const [a, b] = sc.selfPT(this, o); p += a; t += b }
    const plus = o.counters['+1/+1'] ?? 0, minus = o.counters['-1/-1'] ?? 0
    return [p + plus - minus, t + plus - minus]
  }
  power(o: Obj) { return this.pt(o)[0] }
  toughness(o: Obj) { return this.pt(o)[1] }

  battlefield(p?: PlayerId): Obj[] { return this.bf.map(id => this.objs.get(id)!).filter(o => p === undefined || o.controller === p) }
  creatures(p?: PlayerId): Obj[] { return this.battlefield(p).filter(o => this.isCreature(o)) }
  zoneObjs(p: PlayerId, z: 'library' | 'hand' | 'graveyard' | 'exile'): Obj[] { return this.players[p][z].map(id => this.objs.get(id)!) }
  attachedTo(o: Obj): Obj[] { return this.battlefield().filter(a => a.attachedTo === o.id) }
  isAttacking(o: Obj) { return !!this.combat?.attackers.includes(o.id) }
  isBlocking(o: Obj) { return !!this.combat && [...this.combat.blocks.values()].some(b => b.includes(o.id)) }
  /* 302.6: una creatura può attaccare o usare {T}/{Q} solo se il suo controllore la controlla ininterrottamente dall'inizio del suo turno più recente
     (non basta "non è entrata in questo turno": una creatura lanciata nel tuo turno è ancora malata durante il turno dell'avversario) */
  summoningSick(o: Obj) { return this.isCreature(o) && o.enteredTurn >= this.turnStarted[o.controller] && !this.has(o, 'haste') }
  turnStarted: [number, number] = [0, 0]      // numero del turno in cui è iniziato il turno più recente di ciascun giocatore
  playerHexproof(p: PlayerId): boolean {
    return this.battlefield(p).some(o => { const sc = this.activeScript(o); return !!sc.playerHexproof?.(this, o) })
  }
  isMain() { return this.step === 'main1' || this.step === 'main2' }
  /* "fino alla fine del tuo prossimo turno" → numero del turno globale alla cui pulizia scade */
  endOfNextTurn(p: PlayerId) { return this.active === p ? this.turnNo + 2 : this.turnNo + 1 }

  /* ================= registro ed effetti visivi ================= */
  say(text: string) { this.log.push(text); if (this.log.length > 400) this.log.shift() }
  pushFx(f: Fx) { this.fx.push({ ...f, seq: ++this.fxSeq } as FxEntry); if (this.fx.length > 600) this.fx.shift() }
  buff(o: Obj, text: string) { this.pushFx({ t: 'buff', obj: o.id, text }) }

  /* ================= decisioni ================= */
  *ask(d: Decision): Gen<Answer> {
    // turno controllato da un altro giocatore (Construct a Cosmic Cube): decide chi controlla
    const by = this.controlTurn && this.controlTurn.turn === this.turnNo && d.player === this.controlTurn.of ? this.controlTurn.by : d.player
    ;(d as Decision & { by?: PlayerId }).by = by
    return yield d
  }
  *yesNo(p: PlayerId, prompt: string, source?: Obj): Gen<boolean> {
    return !!(yield* this.ask({ kind: 'yesno', player: p, prompt, source: source?.id }))
  }
  *choose(p: PlayerId, prompt: string, labels: (string | Option)[], min = 1, max = 1, source?: Obj): Gen<number[]> {
    const options: Option[] = labels.map((l, i) => typeof l === 'string' ? { id: i, label: l } : l)
    const usable = options.filter(o => !o.disabled)
    if (options.length === 0) return []
    min = Math.min(min, usable.length); max = Math.min(max, usable.length)
    if (usable.length === options.length && min === options.length && max === options.length) return options.map(o => o.id)
    const a = yield* this.ask({ kind: 'choose', player: p, prompt, options, min, max, source: source?.id })
    const ids = Array.isArray(a) ? [...new Set((a as number[]).filter(x => usable.some(o => o.id === x)))] : []
    return ids.length >= min ? ids.slice(0, max) : usable.slice(0, min).map(o => o.id)
  }
  /* scelta di oggetti (non è un bersaglio: niente anti-malocchio) */
  *chooseObjs(p: PlayerId, prompt: string, objs: Obj[], min = 1, max = 1, source?: Obj): Gen<Obj[]> {
    const ids = yield* this.choose(p, prompt, objs.map(o => ({ id: o.id, label: this.def(o).name, obj: o.id })), min, max, source)
    return ids.map(id => this.objs.get(id)!).filter(Boolean)
  }
  *chooseNumber(p: PlayerId, prompt: string, min: number, max: number, source?: Obj): Gen<number> {
    if (max <= min) return min
    const a = yield* this.ask({ kind: 'number', player: p, prompt, min, max, source: source?.id })
    const n = typeof a === 'number' ? a : min
    return Math.max(min, Math.min(max, Math.floor(n)))
  }

  /* ================= bersagli ================= */
  /* " → su X, Y" per il registro */
  targetsText(ts: Target[][]): string { const l = ts.flat().map(t => this.targetLabel(t)); return l.length ? ` → su ${l.join(', ')}` : '' }
  targetLabel(t: Target): string {
    if (t.kind === 'player') return this.players[t.p].name
    if (t.kind === 'stack') { const it = this.stack.find(s => s.id === t.id); return it ? it.sourceName : '?' }
    const o = this.objs.get(t.id); return o ? this.def(o).name : '?'
  }
  /* può essere bersaglio di qualcosa controllato da `me`? (anti-malocchio, protezione) */
  targetable(t: Target, me: PlayerId): boolean {
    if (t.kind === 'player') return !(t.p !== me && this.playerHexproof(t.p))
    if (t.kind === 'stack') return this.stack.some(s => s.id === t.id)
    const o = this.objs.get(t.id)
    if (!o) return false
    if (o.zone === 'battlefield' && o.controller !== me && this.has(o, 'hexproof')) return false
    return true
  }
  candidates(spec: TargetSpec, me: PlayerId, src: Obj, chosen: Target[] = [], exclude = false): Target[] {
    const out: Target[] = []
    const zones = spec.zones ?? ['battlefield']
    const push = (t: Target) => { if (!(exclude && chosen.some(c => sameTarget(c, t))) && this.targetable(t, me) && spec.filter(this, me, t, src, chosen)) out.push(t) }
    if (spec.players) for (const p of [0, 1] as PlayerId[]) push({ kind: 'player', p })
    for (const z of zones) {
      if (z === 'battlefield') for (const id of this.bf) push({ kind: 'obj', id })
      else if (z === 'stack') for (const s of this.stack) push({ kind: 'stack', id: s.id })
      else if (z === 'graveyard' || z === 'hand' || z === 'exile' || z === 'library') for (const p of [0, 1] as PlayerId[]) for (const id of this.players[p][z]) push({ kind: 'obj', id })
    }
    return out
  }
  stillLegal(t: Target, spec: TargetSpec, me: PlayerId, src: Obj, others: Target[]): boolean {
    if (t.kind === 'obj') {
      const o = this.objs.get(t.id)
      if (!o || !(spec.zones ?? ['battlefield']).includes(o.zone)) return false
    }
    if (t.kind === 'stack' && !this.stack.some(s => s.id === t.id)) return false
    return this.targetable(t, me) && spec.filter(this, me, t, src, others.filter(x => !sameTarget(x, t)))
  }
  /* scelta interattiva dei bersagli per una lista di TargetSpec. null = impossibile (manca un bersaglio obbligatorio) */
  *pickTargets(p: PlayerId, specs: TargetSpec[], src: Obj, modes: number[]): Gen<Target[][] | null> {
    const out: Target[][] = []
    const all: Target[] = []
    for (const spec of specs) {
      if (spec.mode !== undefined && !modes.includes(spec.mode)) { out.push([]); continue }
      const min = spec.min ?? 1, max = spec.max ?? 1
      const picked: Target[] = []
      // bersagli multipli dello stesso gruppo: si chiedono tutti insieme
      const cands = this.candidates(spec, p, src, all, !!spec.distinct)
      if (cands.length < min) return null
      if (max === 0) { out.push([]); continue }
      const options = cands.map((t, i) => ({ id: i, label: this.targetLabel(t), target: t, obj: t.kind === 'obj' ? t.id : undefined }))
      const a = yield* this.ask({ kind: 'targets', player: p, prompt: spec.prompt, options, min, max: Math.min(max, cands.length), source: src.id })
      let ids = Array.isArray(a) ? (a as number[]).filter(i => i >= 0 && i < cands.length) : []
      ids = [...new Set(ids)].slice(0, max)
      if (ids.length < min) ids = options.slice(0, min).map(o => o.id)
      for (const i of ids) { picked.push(cands[i]); all.push(cands[i]) }
      out.push(picked)
    }
    return out
  }
  hasTargetsFor(specs: TargetSpec[], p: PlayerId, src: Obj, modes: number[]): boolean {
    const chosen: Target[] = []
    for (const s of specs) {
      if (s.mode !== undefined && !modes.includes(s.mode)) continue
      const c = this.candidates(s, p, src, chosen, !!s.distinct)
      if (c.length < (s.min ?? 1)) return false
      chosen.push(...c.slice(0, s.min ?? 1))
    }
    return true
  }

  /* ================= zone ================= */
  shuffle(p: PlayerId) {
    const a = this.players[p].library
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
    this.pushFx({ t: 'shuffle', player: p })
  }
  private detach(o: Obj) {
    const p = this.players[o.owner]
    const rm = (arr: number[]) => { const i = arr.indexOf(o.id); if (i >= 0) arr.splice(i, 1) }
    if (o.zone === 'battlefield') rm(this.bf)
    else if (o.zone === 'stack') { const i = this.stack.findIndex(s => s.kind === 'spell' && s.sourceId === o.id); if (i >= 0) this.stack.splice(i, 1) }
    else if (o.zone === 'library' || o.zone === 'hand' || o.zone === 'graveyard' || o.zone === 'exile') { rm(p[o.zone]); rm(this.players[this.opp(o.owner)][o.zone]) }
  }
  /* sposta un oggetto in un'altra zona: nasce un oggetto nuovo (id nuovo). Ritorna il nuovo oggetto (o undefined se una pedina sparisce). */
  moveTo(o: Obj, zone: Zone, opts: { bottom?: boolean; position?: number; tapped?: boolean; controller?: PlayerId; transformed?: boolean; counters?: Counters; silent?: boolean } = {}): Obj | undefined {
    const from = o.zone
    if (from === zone && zone !== 'library') return o
    const last: Obj = { ...o, counters: { ...o.counters } }
    // valori "all'ultimo momento noto" utili agli script
    last.mem = { ...o.mem, lastPower: from === 'battlefield' ? this.power(o) : this.def(o).power, lastToughness: from === 'battlefield' ? this.toughness(o) : this.def(o).toughness, lastTypes: this.types(o), lastController: o.controller }
    o.mem.lastPower = last.mem.lastPower; o.mem.lastToughness = last.mem.lastToughness; o.mem.lastController = o.controller
    this.detach(o)
    o.zone = 'gone'
    // Equipaggiamenti attaccati si staccano; Aure finiscono al cimitero con le azioni di stato
    if (from === 'battlefield') for (const a of this.battlefield()) if (a.attachedTo === o.id) a.attachedTo = undefined
    let n: Obj | undefined
    if (o.token && from !== 'stack' && zone !== 'battlefield') {
      n = undefined
    } else if (o.mem.isSpellCopy) {
      n = undefined
    } else {
      n = this.newObj(o.def, o.owner, zone, o.token, o.cardId)
      if (o.token && o.isCopy) { n.isCopy = o.isCopy; n.copyNotLegendary = o.copyNotLegendary }
      if (zone === 'battlefield') {
        n.controller = opts.controller ?? o.owner
        n.transformed = !!opts.transformed
        n.enteredTurn = this.turnNo
        const sc = this.script(n)
        const et = typeof sc.entersTapped === 'function' ? sc.entersTapped(this, n) : sc.entersTapped
        n.tapped = !!(opts.tapped || et)
        this.bf.push(n.id)
      } else if (zone === 'stack') {
        n.controller = opts.controller ?? o.controller
      } else if (zone !== 'gone') {
        const arr = this.players[o.owner][zone as 'library' | 'hand' | 'graveyard' | 'exile']
        if (zone === 'library') {
          if (opts.bottom) arr.push(n.id)
          else if (opts.position !== undefined) arr.splice(Math.min(opts.position, arr.length), 0, n.id)
          else arr.unshift(n.id)
        } else arr.push(n.id)
      }
    }
    this.pushFx({ t: 'zone', card: o.cardId, obj: n?.id ?? o.id, from, to: zone, player: o.owner, name: this.def(last).name })
    if (from === 'battlefield') {
      // le carte esiliate "finché questa non lascia il campo" tornano
      for (const l of this.links.filter(l => l.src === o.id)) {
        this.links.splice(this.links.indexOf(l), 1)
        const ex = this.objs.get(l.exiled)
        if (ex && ex.zone === 'exile' && l.to) this.moveTo(ex, l.to)
        else if (ex && ex.zone === 'exile') this.moveTo(ex, ex.def.types.includes('Land') || ex.def.types.some(t => ['Creature', 'Artifact', 'Enchantment'].includes(t)) ? 'battlefield' : 'graveyard')
      }
      this.eot = this.eot.filter(e => !(e.until === 'whileSource' && e.sourceId === o.id))
      this.emit({ t: 'ltb', obj: o, from, to: zone, last })
    } else if (from === 'stack' || from === 'hand' || from === 'library' || from === 'graveyard' || from === 'exile') {
      if (zone !== 'stack') this.emit({ t: 'ltb', obj: o, from, to: zone, last })
    }
    if (n && zone === 'battlefield') {
      const sc = this.script(n)
      if (sc.entersWith) for (const [k, v] of Object.entries(sc.entersWith)) this.addCounters(n, k, v, true)
      if (opts.counters) for (const [k, v] of Object.entries(opts.counters)) this.addCounters(n, k, v, true)
      if (this.hasSub(n, 'Hero') && this.isCreature(n)) this.players[n.controller].heroEnteredThisTurn = true
      this.emit({ t: 'etb', obj: n })
      // Saga: segnalino sapere quando entra
      if (this.hasSub(n, 'Saga')) this.addCounters(n, 'lore', 1)
    }
    if (n && zone === 'graveyard') this.emit({ t: 'toGraveyard', obj: n, from })
    return n
  }

  /* ================= azioni di gioco usate dagli script ================= */
  *draw(p: PlayerId, n = 1): Gen<Obj[]> {
    const out: Obj[] = []
    for (let i = 0; i < n; i++) {
      const pl = this.players[p]
      if (!pl.library.length) { pl.drewFromEmpty = true; break }
      const o = this.objs.get(pl.library[0])!
      const h = this.moveTo(o, 'hand', { silent: true })!
      out.push(h)
      pl.drawsThisTurn++
      this.emit({ t: 'draw', player: p, nthThisTurn: pl.drawsThisTurn })
    }
    return out
  }
  /* versione senza scelte (pescare non chiede mai nulla) */
  drawNow(p: PlayerId, n = 1): Obj[] {
    const it = this.draw(p, n); let r = it.next(); while (!r.done) r = it.next(undefined as unknown as Answer); return r.value
  }
  mill(p: PlayerId, n: number): Obj[] {
    const out: Obj[] = []
    for (let i = 0; i < n; i++) { const id = this.players[p].library[0]; if (id === undefined) break; const g = this.moveTo(this.objs.get(id)!, 'graveyard'); if (g) out.push(g) }
    return out
  }
  *discard(p: PlayerId, n: number, prompt = 'Scarta', filter?: (o: Obj) => boolean, random = false): Gen<Obj[]> {
    const hand = this.zoneObjs(p, 'hand').filter(o => !filter || filter(o))
    if (!hand.length || n <= 0) return []
    let pick: Obj[]
    if (random) { pick = []; const h = [...hand]; for (let i = 0; i < n && h.length; i++) pick.push(h.splice(Math.floor(this.rng() * h.length), 1)[0]) }
    else pick = yield* this.chooseObjs(p, `${prompt} (${Math.min(n, hand.length)})`, hand, Math.min(n, hand.length), Math.min(n, hand.length))
    const out: Obj[] = []
    for (const o of pick) {
      const last = { ...o }
      const g = this.moveTo(o, 'graveyard')
      this.players[p].discardsThisTurn++
      this.emit({ t: 'discard', player: p, obj: last })
      if (g) out.push(g)
    }
    return out
  }
  gainLife(p: PlayerId, n: number) {
    if (n <= 0) return
    this.players[p].life += n
    this.pushFx({ t: 'life', player: p, n })
    this.emit({ t: 'lifegain', player: p, n })
  }
  loseLife(p: PlayerId, n: number) {
    if (n <= 0) return
    this.players[p].life -= n
    this.pushFx({ t: 'life', player: p, n: -n })
  }
  /* segnalini: passano dalle sostituzioni (Doc Samson). silent = "entra con" */
  addCounters(o: Obj, kind: string, n: number, _entering = false): number {
    if (n <= 0 || o.zone !== 'battlefield') return 0
    for (const s of this.battlefield()) {
      const sc = this.activeScript(s)
      if (sc.modifyCounters) n = sc.modifyCounters(this, s, o, kind, n)
    }
    if (n <= 0) return 0
    const before = o.counters[kind] ?? 0
    o.counters[kind] = before + n
    // +1/+1 e -1/-1 si annullano
    if ((kind === '+1/+1' || kind === '-1/-1') && o.counters['+1/+1'] && o.counters['-1/-1']) {
      const m = Math.min(o.counters['+1/+1'], o.counters['-1/-1']); o.counters['+1/+1'] -= m; o.counters['-1/-1'] -= m
    }
    this.pushFx({ t: 'counter', obj: o.id, kind, n })
    this.emit({ t: 'counters', obj: o.id, kind, n, total: o.counters[kind] ?? 0 })
    if (kind === 'lore') this.sagaChapters(o, before, before + n)
    return n
  }
  removeCounters(o: Obj, kind: string, n: number): number {
    const have = o.counters[kind] ?? 0
    const m = Math.min(have, n)
    o.counters[kind] = have - m
    if (m) this.pushFx({ t: 'counter', obj: o.id, kind, n: -m })
    return m
  }
  tap(o: Obj, forCost: 'teamwork' | 'crew' | 'tap' | 'mana' | 'improvise' | 'effect' | 'attack' = 'effect') {
    if (o.tapped) return false
    o.tapped = true
    this.pushFx({ t: 'tap', obj: o.id, tapped: true })
    this.emit({ t: 'tapped', obj: o.id, forCost })
    return true
  }
  untap(o: Obj) { if (!o.tapped) return; o.tapped = false; this.pushFx({ t: 'tap', obj: o.id, tapped: false }) }

  /* danno: passa per raddoppi (Mjölnir), prevenzioni (Black Panther), segnalini scudo, Wolverine. Ritorna il danno inflitto. */
  dealDamage(src: Obj, target: Target, n: number, combat = false): number {
    if (n <= 0) return 0
    const srcLive = src.zone === 'battlefield' ? src : src
    for (const s of this.battlefield()) { const sc = this.activeScript(s); if (sc.modifyDamageDealt) n = sc.modifyDamageDealt(this, s, srcLive, n) }
    if (n <= 0) return 0
    if (target.kind === 'player') {
      const pl = this.players[target.p]
      pl.life -= n
      this.pushFx({ t: 'damage', from: src.id, to: target, n, combat })
      this.pushFx({ t: 'life', player: target.p, n: -n })
    } else if (target.kind === 'obj') {
      const v = this.objs.get(target.id)
      if (!v || v.zone !== 'battlefield' || !this.isCreature(v)) return 0
      for (const s of this.battlefield()) { const sc = this.activeScript(s); if (sc.modifyDamageTaken) n = sc.modifyDamageTaken(this, s, v, n) }
      if (n <= 0) return 0
      if ((v.counters.shield ?? 0) > 0) { this.removeCounters(v, 'shield', 1); this.buff(v, 'scudo'); return 0 }
      const vs = this.activeScript(v)
      vs.onDamaged?.(this, v, n)
      v.damage += n
      if (this.has(src, 'deathtouch')) v.deathtouched = true
      this.pushFx({ t: 'damage', from: src.id, to: target, n, combat })
    } else return 0
    src.dealtDamageTurn = this.turnNo
    if (this.has(src, 'lifelink')) this.gainLife(src.controller, n)
    this.emit({ t: 'damage', source: src.id, target, n, combat })
    if (combat && target.kind === 'player') this.emit({ t: 'combatDamagePlayer', source: src.id, player: target.p, n })
    return n
  }
  fight(a: Obj, b: Obj) {
    if (a.zone !== 'battlefield' || b.zone !== 'battlefield' || !this.isCreature(a) || !this.isCreature(b) || a.id === b.id) return
    const pa = this.power(a), pb = this.power(b)
    this.dealDamage(a, { kind: 'obj', id: b.id }, pa)
    this.dealDamage(b, { kind: 'obj', id: a.id }, pb)
  }
  /* distruggi: indistruttibile e segnalini scudo lo impediscono */
  destroy(o: Obj): boolean {
    if (o.zone !== 'battlefield') return false
    if (this.has(o, 'indestructible')) return false
    if ((o.counters.shield ?? 0) > 0) { this.removeCounters(o, 'shield', 1); return false }
    return this.die(o)
  }
  /* va al cimitero dal campo (con il segnalino finalità va in esilio) */
  private die(o: Obj): boolean {
    if ((o.counters.finality ?? 0) > 0) { this.moveTo(o, 'exile'); return true }
    this.moveTo(o, 'graveyard')
    return true
  }
  sacrifice(o: Obj) { if (o.zone === 'battlefield') this.die(o) }
  exile(o: Obj): Obj | undefined { return this.moveTo(o, 'exile') }
  bounce(o: Obj): Obj | undefined { return this.moveTo(o, 'hand') }
  /* esilia `o` finché `src` resta in campo (Web Up, Super Villain Lockup, Cloak and Dagger) */
  exileUntilLeaves(src: Obj, o: Obj, returnTo?: Zone) {
    if (src.zone !== 'battlefield') return
    const from = o.zone
    const e = this.moveTo(o, 'exile')
    // una carta esiliata dalla mano torna in mano (Cloak and Dagger); dal campo torna in campo
    if (e) this.links.push({ src: src.id, exiled: e.id, to: returnTo ?? (from === 'hand' ? 'hand' : undefined) })
  }
  /* esilia e fa tornare all'inizio della prossima sottofase finale (Wiccan, S.H.I.E.L.D. Flying Car) */
  flicker(src: Obj, o: Obj, returnNow = false, tapped = false) {
    const owner = o.owner
    const e = this.moveTo(o, 'exile')
    if (!e) return
    if (returnNow) { this.moveTo(e, 'battlefield', { tapped, controller: owner }); return }
    this.delay('nextEnd', src.controller, `${this.def(e).name} torna in campo`, src, function* (c) {
      const x = c.g.objs.get(e.id)
      if (x && x.zone === 'exile') c.g.moveTo(x, 'battlefield', { controller: x.owner })
    })
  }
  delay(when: 'nextEnd' | 'nextUpkeep', controller: PlayerId, label: string, src: Obj, effect: Effect) {
    this.delayed.push({ when, controller, label, src, effect, turn: this.turnNo })
  }
  createToken(p: PlayerId, name: string | CardDef, n = 1, opts: { tapped?: boolean; attacking?: boolean; counters?: Counters } = {}): Obj[] {
    const def = typeof name === 'string' ? TOKENS[name] : name
    if (!def) throw new Error('Pedina sconosciuta: ' + name)
    const out: Obj[] = []
    for (let i = 0; i < n; i++) {
      const t = this.newObj(def, p, 'library', true)
      this.objs.delete(t.id)
      t.zone = 'gone'
      this.objs.set(t.id, t)
      const placed = this.placeToken(t, p, opts)
      out.push(placed)
    }
    return out
  }
  private placeToken(t: Obj, p: PlayerId, opts: { tapped?: boolean; attacking?: boolean; counters?: Counters }) {
    t.zone = 'battlefield'; t.controller = p; t.enteredTurn = this.turnNo; t.tapped = !!opts.tapped
    this.bf.push(t.id)
    this.pushFx({ t: 'zone', card: t.cardId, obj: t.id, from: 'gone', to: 'battlefield', player: p, name: this.def(t).name })
    if (opts.counters) for (const [k, v] of Object.entries(opts.counters)) this.addCounters(t, k, v, true)
    if (opts.attacking && this.combat && this.active === p) this.combat.attackers.push(t.id)
    if (this.hasSub(t, 'Hero') && this.isCreature(t)) this.players[p].heroEnteredThisTurn = true
    this.emit({ t: 'etb', obj: t })
    return t
  }
  /* pedina copia di un permanente (Multiversal Incursion, Ultron) */
  createTokenCopy(p: PlayerId, of: Obj, opts: { notLegendary?: boolean; addTypes?: string[]; setPT?: [number, number]; tapped?: boolean } = {}): Obj {
    const base = this.def(of)
    let def: CardDef = { ...base, token: true }
    if (opts.notLegendary) def = { ...def, supertypes: def.supertypes.filter(s => s !== 'Legendary') }
    if (opts.addTypes) def = { ...def, types: [...new Set([...def.types, ...opts.addTypes.filter(t => ['Creature', 'Artifact'].includes(t))])], subtypes: [...new Set([...def.subtypes, ...opts.addTypes.filter(t => !['Creature', 'Artifact'].includes(t))])] }
    if (opts.setPT) def = { ...def, power: opts.setPT[0], toughness: opts.setPT[1] }
    const t = this.newObj(def, p, 'gone', true)
    t.isCopy = def
    return this.placeToken(t, p, { tapped: opts.tapped })
  }
  investigate(p: PlayerId) { this.createToken(p, 'Clue') }
  attach(eq: Obj, to: Obj | undefined) {
    if (eq.zone !== 'battlefield') return
    if (!to || to.zone !== 'battlefield' || !this.isCreature(to) || to.id === eq.id) { eq.attachedTo = undefined; return }
    eq.attachedTo = to.id
    this.buff(to, this.def(eq).name)
  }
  transform(o: Obj) {
    if (!o.def.back || o.zone !== 'battlefield') return
    o.transformed = !o.transformed
    o.name = this.def(o).name
    this.buff(o, 'si trasforma')
  }
  /* effetto "fino alla fine del turno" su un oggetto */
  grant(o: Obj, e: { pt?: [number, number]; setPT?: [number, number]; kw?: string[]; types?: string[]; flags?: Partial<Flags>; loseAll?: boolean }, until: 'eot' | 'whileSource' = 'eot', source?: Obj) {
    const id = o.id
    this.eot.push({ affects: (_g, x) => x.id === id, pt: e.pt, setPT: e.setPT, addKeywords: e.kw, addTypes: e.types, flags: e.flags, loseAll: e.loseAll, until, sourceId: source?.id, turn: this.turnNo })
    const txt = [e.pt ? `${e.pt[0] >= 0 ? '+' : ''}${e.pt[0]}/${e.pt[1] >= 0 ? '+' : ''}${e.pt[1]}` : '', ...(e.kw ?? [])].filter(Boolean).join(' ')
    if (txt) this.buff(o, txt)
  }
  untilEot(c: Continuous) { this.eot.push({ ...c, until: 'eot', turn: this.turnNo }) }
  /* permesso di giocare una carta da esilio/cimitero */
  allowPlay(o: Obj, p: PlayerId, untilTurn: number, opts: { free?: boolean; anyMana?: boolean; thisTurnOnly?: boolean } = {}) {
    this.mayPlays.push({ obj: o.id, player: p, untilTurn, ...opts })
  }
  cleanupFns: (() => void)[] = []
  /* effetto da annullare nella sottofase di pulizia ("fino a fine turno" non esprimibile come effetto continuo) */
  atCleanup(fn: () => void) { this.cleanupFns.push(fn) }
  /* abilità innescata riflessa ("quando lo fai, …", 603.12): va in pila subito dopo la risoluzione in corso, l'avversario può rispondere */
  reflexive(src: Obj, controller: PlayerId, label: string, effect: Effect, opts: { targets?: TargetSpec[]; modes?: ModeSpec } = {}) {
    const ev: GameEvent = { t: 'step', step: this.step, active: this.active }
    this.pending.push({ src, controller, ev, tr: { label, on: 'step', targets: opts.targets, modes: opts.modes, effect } })
  }
  /* innescata ritardata su un evento (603.7): es. Loki "quando lanci la prossima magia istantaneo o stregoneria in questo turno" */
  delayedOn(on: GameEvent['t'], controller: PlayerId, src: Obj, label: string, effect: Effect, opts: { if?: (g: Game, ev: GameEvent) => boolean; once?: boolean; thisTurnOnly?: boolean; targets?: TargetSpec[] } = {}) {
    this.delayedTriggers.push({ on, controller, src, label, effect, if: opts.if, once: opts.once ?? true, untilTurn: opts.thisTurnOnly === false ? undefined : this.turnNo + 1, targets: opts.targets })
  }
  /* controlla il prossimo turno di `of` (Construct a Cosmic Cube): vale anche se prima ci sono turni extra */
  controlNextTurn(of: PlayerId, by: PlayerId) { this.controlTurn = { of, by, pending: true } }
  /* lancia una copia di una carta (707.12): la copia sta in pila come magia copia; se è un permanente entra come pedina */
  *castCopyOfCard(p: PlayerId, card: Obj, opts: { free?: boolean } = { free: true }): Gen<boolean> {
    const c = this.newObj(this.def(card), p, 'exile', false)
    this.allowPlay(c, p, this.turnNo + 1, { free: opts.free, thisTurnOnly: true })
    const before = this.stack.length
    const ok = this.canCast(p, c) && (yield* this.castSpell(p, c, undefined, { free: opts.free }))
    if (!ok) { if (c.zone === 'exile') { this.players[c.owner].exile = this.players[c.owner].exile.filter(id => id !== c.id); c.zone = 'gone' } this.objs.delete(c.id); return false }
    // la magia in pila è una copia: se neutralizzata sparisce, se è un permanente entra come pedina
    const it = this.stack.length > before ? this.stack[before] : undefined
    const so = it && this.objs.get(it.sourceId)
    if (so) so.mem.isSpellCopy = true
    return true
  }
  /* forza/costituzione all'ultimo momento noto (608.2h): se l'oggetto ha lasciato il campo usa i valori che aveva */
  lki(o: Obj): { power: number; toughness: number } {
    if (o.zone === 'battlefield') return { power: this.power(o), toughness: this.toughness(o) }
    return { power: (o.mem.lastPower as number | undefined) ?? this.def(o).power ?? 0, toughness: (o.mem.lastToughness as number | undefined) ?? this.def(o).toughness ?? 0 }
  }
  /* il giocatore può guardare la prima carta del suo grimorio (Daredevil, Iron Lad)? */
  canSeeTop(p: PlayerId): boolean { return this.battlefield(p).some(o => !!this.activeScript(o).seeTop) }
  extraTurn(p: PlayerId) { this.extraTurns.push(p) }
  addCombat() { this.extraCombats++ }

  /* ----- biblioteca ----- */
  *scry(p: PlayerId, n: number, src?: Obj): Gen<void> {
    const top = this.players[p].library.slice(0, n).map(id => this.objs.get(id)!)
    if (!top.length) return
    const bottom = yield* this.chooseObjs(p, `Profetizza ${top.length}: scegli le carte da mettere in fondo`, top, 0, top.length, src)
    const keep = top.filter(o => !bottom.includes(o))
    const topOrder = yield* this.orderObjs(p, 'Profetizza: ordina le carte da lasciare in cima (la prima resta in cima)', keep, src)
    const botOrder = yield* this.orderObjs(p, 'Profetizza: ordina le carte da mettere in fondo (la prima va più in alto)', bottom, src)
    for (const o of botOrder) this.moveTo(o, 'library', { bottom: true })
    this.restack(p, topOrder)
  }
  /* rimette in cima al grimorio, nell'ordine dato (il primo in cima) */
  restack(p: PlayerId, objs: Obj[]) {
    const lib = this.players[p].library
    const ids = objs.filter(o => o.zone === 'library').map(o => o.id)
    this.players[p].library = [...ids, ...lib.filter(id => !ids.includes(id))]
  }
  /* chiede un ordine; con 0-1 carte non chiede nulla */
  *orderObjs(p: PlayerId, prompt: string, objs: Obj[], src?: Obj): Gen<Obj[]> {
    if (objs.length < 2) return objs
    const a = yield* this.ask({ kind: 'order', player: p, prompt, options: objs.map(o => ({ id: o.id, label: this.def(o).name, obj: o.id })), source: src?.id })
    const ids = Array.isArray(a) ? [...new Set((a as number[]).filter(id => objs.some(o => o.id === id)))] : []
    for (const o of objs) if (!ids.includes(o.id)) ids.push(o.id)
    return ids.map(id => objs.find(o => o.id === id)!)
  }
  *surveil(p: PlayerId, n: number, src?: Obj): Gen<void> {
    const top = this.players[p].library.slice(0, n).map(id => this.objs.get(id)!)
    if (!top.length) return
    const gy = yield* this.chooseObjs(p, `Sorveglia ${top.length}: scegli le carte da mettere nel cimitero`, top, 0, top.length, src)
    const keep = top.filter(o => !gy.includes(o))
    for (const o of gy) this.moveTo(o, 'graveyard')
    this.restack(p, yield* this.orderObjs(p, 'Sorveglia: ordina le carte da lasciare in cima (la prima resta in cima)', keep, src))
  }
  /* trama: pesca, scarta; se ha scartato una carta non terra, +1/+1 su `o` */
  *connive(o: Obj): Gen<void> {
    const p = o.zone === 'battlefield' ? o.controller : o.owner
    yield* this.draw(p, 1)
    const d = yield* this.discard(p, 1, 'Trama: scarta una carta')
    if (d.length && !this.isType(d[0], 'Land')) {
      const live = this.objs.get(o.id)
      if (live && live.zone === 'battlefield') this.addCounters(live, '+1/+1', 1)
    }
  }
  /* cerca nel grimorio */
  *search(p: PlayerId, filter: (o: Obj) => boolean, dest: 'hand' | 'battlefield' | 'top', opts: { tapped?: boolean; prompt?: string; max?: number; src?: Obj } = {}): Gen<Obj[]> {
    const lib = this.zoneObjs(p, 'library').filter(filter)
    const pick = lib.length ? yield* this.chooseObjs(p, opts.prompt ?? 'Cerca nel grimorio', lib, 0, Math.min(opts.max ?? 1, lib.length), opts.src) : []
    const out: Obj[] = []
    for (const o of pick) {
      if (dest === 'top') { this.detach(o); o.zone = 'library'; out.push(o); continue }
      const n = this.moveTo(o, dest, { tapped: opts.tapped })
      if (n) out.push(n)
    }
    this.shuffle(p)
    if (dest === 'top') for (const o of out) this.players[p].library.unshift(o.id)
    if (out.length) this.pushFx({ t: 'reveal', player: p, cards: out.map(o => o.cardId), text: 'cercata' })
    return out
  }
  /* guarda le prime n, puoi prenderne fino a `max` che soddisfano filter (in mano o in campo), il resto in fondo */
  *lookPick(p: PlayerId, n: number, filter: (o: Obj) => boolean, dest: 'hand' | 'battlefield', opts: { max?: number; prompt?: string; src?: Obj; randomBottom?: boolean } = {}): Gen<Obj[]> {
    const top = this.players[p].library.slice(0, n).map(id => this.objs.get(id)!)
    const ok = top.filter(filter)
    // si vedono sempre tutte le carte guardate; quelle che non si possono prendere sono spente
    const prompt = (opts.prompt ?? 'Prendine una') + (ok.length ? '' : ' · nessuna adatta, vanno in fondo')
    const ids = top.length ? yield* this.choose(p, `${prompt} (prime ${top.length} carte)`,
      top.map(o => ({ id: o.id, label: this.def(o).name, obj: o.id, disabled: !ok.includes(o) })), 0, Math.min(opts.max ?? 1, ok.length), opts.src) : []
    const pick = ids.map(id => this.objs.get(id)!).filter(o => o && ok.includes(o))
    const out: Obj[] = []
    for (const o of pick) { const m = this.moveTo(o, dest); if (m) out.push(m) }
    const rest = top.filter(o => !pick.includes(o) && o.zone === 'library')
    if (opts.randomBottom) for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]] }
    for (const o of rest) this.moveTo(o, 'library', { bottom: true })
    if (out.length) this.pushFx({ t: 'reveal', player: p, cards: out.map(o => o.cardId), text: 'presa' })
    return out
  }

  /* ----- pila ----- */
  counterItem(item: StackItem) {
    const i = this.stack.indexOf(item)
    if (i < 0) return
    this.stack.splice(i, 1)
    this.pushFx({ t: 'resolve', item: item.id, name: item.sourceName, countered: true })
    this.say(`${item.sourceName} è neutralizzata`)
    if (item.kind === 'spell') {
      const o = this.objs.get(item.sourceId)
      if (o && o.zone === 'stack') {
        // le copie (e le pedine "copia" lanciate da Zemo) spariscono; chi deve finire in esilio ci va anche se neutralizzata
        if (item.copy || o.mem.isSpellCopy || o.token) { o.zone = 'gone'; this.objs.delete(o.id) }
        else this.moveTo(o, item.extra.exileAfter ? 'exile' : 'graveyard')
      }
    }
  }
  /* copia una magia o un'abilità in pila; il controllore può scegliere nuovi bersagli */
  *copyItem(item: StackItem, p: PlayerId, newTargets = true): Gen<StackItem> {
    const c: StackItem = { ...item, id: this.nextId++, controller: p, copy: true, targets: item.targets.map(g => [...g]), extra: { ...item.extra } }
    if (item.kind === 'spell') {
      const src = this.objs.get(item.sourceId)
      const o = this.newObj(src?.def ?? item.sourceDef, p, 'stack', false)
      o.mem.isSpellCopy = true
      c.sourceId = o.id
    }
    if (newTargets) {
      const specs = this.specsOf(c)
      if (specs.length && (yield* this.yesNo(p, `Scegli nuovi bersagli per la copia di ${item.sourceName}?`))) {
        const src = this.objs.get(c.sourceId) ?? this.objs.get(item.sourceId)!
        const t = yield* this.pickTargets(p, specs, src, c.modes)
        if (t) c.targets = t
      }
    }
    this.stack.push(c)
    this.pushFx({ t: 'cast', item: c.id, player: p, name: c.sourceName + ' (copia)', card: item.sourceCardId })
    this.say(`${this.players[p].name} copia ${item.sourceName}`)
    for (const g of c.targets) for (const t of g) this.emit({ t: 'targeted', target: t, item: c })
    return c
  }
  specsOf(item: StackItem): TargetSpec[] {
    const t = item.extra.specs as TargetSpec[] | undefined
    return t ?? []
  }
  /* "a meno che il suo controllore non paghi {N}" */
  *payOrNot(p: PlayerId, n: number, why: string): Gen<boolean> {
    const cost = parseCost(`{${n}}`)
    const ctx: SpendCtx = { hero: false, villain: false, artifactSpell: false, isSpell: false, isAbility: true, artifactSource: false }
    if (!this.canPay(p, cost, 0, ctx, false)) return false
    if (!(yield* this.yesNo(p, `Paghi {${n}}? ${why}`))) return false
    return this.pay(p, cost, 0, ctx, false)
  }

  /* ================= mana ================= */
  manaSources(p: PlayerId, ctx: SpendCtx, improvise: boolean, exclude: number[] = []): Source[] {
    const out: Source[] = []
    this.pool[p].forEach((c, i) => out.push({ objId: -1 - i, abilityIdx: -1, colors: [c], amount: 1, cost: 0 }))
    for (const o of this.battlefield(p)) {
      if (exclude.includes(o.id) || o.tapped) continue
      const abs = this.abilitiesOf(o)
      const colors = new Set<Color | 'C'>()
      let amount = 1, cost = 1, restrict: Source['restrict'], sac = false, idx = -1
      abs.forEach((ab, i) => {
        if (!ab.mana || ab.zone && ab.zone !== 'battlefield') return
        const m = ab.mana
        if (m.can && !m.can(this, o)) return
        if (ab.cost.tap && this.summoningSick(o)) return
        if (ab.cost.mana) return
        const allowed = !m.restrict || (m.restrict === 'hero' ? ctx.hero : m.restrict === 'villain' ? ctx.villain : m.restrict === 'artifact' ? ctx.artifactSpell : ctx.artifactSpell || ctx.isAbility)
        if (!allowed) return
        for (const opt of m.produce) {
          if (opt === 'any') COLORS.forEach(c => colors.add(c))
          else for (const ch of opt) colors.add(ch as Color | 'C')
        }
        if (m.amount) amount = Math.max(amount, m.amount(this, o))
        if (m.sacSelf) sac = true
        idx = i
      })
      if (colors.size && amount > 0) {
        cost = this.isType(o, 'Land') ? 1 : sac ? 6 : this.isCreature(o) ? 3 : 2
        out.push({ objId: o.id, abilityIdx: idx, colors: [...colors], amount, restrict, cost })
        // un Tesoro con improvisare: per il generico conviene tapparlo e tenerlo, non sacrificarlo (il risolutore usa una sola delle due)
        if (sac && improvise && this.isType(o, 'Artifact')) out.push({ objId: o.id, abilityIdx: -1, colors: ['C'], amount: 1, cost: 4, improvise: true })
      } else if (improvise && this.isType(o, 'Artifact')) {
        out.push({ objId: o.id, abilityIdx: -1, colors: ['C'], amount: 1, cost: this.isCreature(o) ? 5 : 4, improvise: true })
      }
      // un artefatto che produce mana può anche improvvisare: il risolutore usa comunque la fonte di mana (equivalente)
    }
    return out
  }
  canPay(p: PlayerId, cost: ParsedCost, x: number, ctx: SpendCtx, improvise: boolean, exclude: number[] = []): boolean {
    if (!cost.generic && !cost.colored.length && !cost.hybrid.length && !(cost.x && x)) return true
    return !!solve(cost, x, this.manaSources(p, ctx, improvise, exclude), ctx)
  }
  pay(p: PlayerId, cost: ParsedCost, x: number, ctx: SpendCtx, improvise: boolean, exclude: number[] = []): boolean {
    if (!cost.generic && !cost.colored.length && !cost.hybrid.length && !(cost.x && x)) return true
    const sol = solve(cost, x, this.manaSources(p, ctx, improvise, exclude), ctx)
    if (!sol) return false
    const usedPool: number[] = []
    const extra: (Color | 'C')[] = []
    for (const u of sol.uses) {
      if (u.src.objId < 0) { usedPool.push(-1 - u.src.objId); continue }
      const o = this.objs.get(u.src.objId)
      if (!o) continue
      if (u.src.improvise) { this.tap(o, 'improvise'); continue }
      const ab = this.abilitiesOf(o)[u.src.abilityIdx]
      if (ab?.cost.tap) this.tap(o, 'mana')
      if (ab?.mana?.sacSelf) this.sacrifice(o)
      // il mana prodotto in più resta nella riserva fino alla fine del passo (106.4)
      for (let i = u.n; i < u.src.amount; i++) extra.push(u.color)
    }
    this.pool[p] = this.pool[p].filter((_, i) => !usedPool.includes(i))
    this.pool[p].push(...extra)
    return true
  }
  spendCtxSpell(o: Obj): SpendCtx {
    return { hero: this.hasSub(o, 'Hero'), villain: this.hasSub(o, 'Villain'), artifactSpell: this.isType(o, 'Artifact'), isSpell: true, isAbility: false, artifactSource: false }
  }
  spendCtxAbility(src: Obj): SpendCtx {
    return { hero: this.hasSub(src, 'Hero'), villain: this.hasSub(src, 'Villain'), artifactSpell: false, isSpell: false, isAbility: true, artifactSource: this.isType(src, 'Artifact') }
  }
  /* costo effettivo di una magia (riduzioni comprese) */
  spellCost(p: PlayerId, o: Obj, alt?: string): ParsedCost {
    const sc = this.script(o)
    let c = parseCost(alt === 'sneak' && sc.sneak ? sc.sneak : this.def(o).cost)
    // "la prossima magia … di questo turno può essere lanciata senza pagare il suo costo" (World War Hulk I): turnFlags[`freeCast:${p}`]
    const fc = this.turnFlags[`freeCast:${p}`] as ((g: Game, o: Obj) => boolean) | undefined
    if (fc && alt !== 'sneak' && fc(this, o)) return parseCost('')
    let red = sc.selfCostReduction?.(this, p) ?? 0
    for (const s of this.battlefield(p)) { const ss = this.activeScript(s); if (ss.costReduction) red += ss.costReduction(this, s, o) }
    c = reduceGeneric(c, red)
    // "mana di qualsiasi tipo può essere speso" (Black Widow, Super Spy): i simboli colorati diventano generici
    if (this.mayPlayOf(p, o)?.anyMana) c = { generic: c.generic + c.colored.length + c.hybrid.length, colored: [], hybrid: [], x: c.x }
    return c
  }
  improviseFor(p: PlayerId, o: Obj): boolean {
    const sc = this.script(o)
    if (sc.improvise) return true
    return this.battlefield(p).some(s => !!this.activeScript(s).grantsImprovise?.(this, s, o))
  }
  abilityCost(o: Obj, ab: Activated): ParsedCost {
    let c = parseCost(ab.cost.mana ?? '')
    if (ab.powerUp && o.enteredTurn === this.turnNo) c = reduceBy(c, parseCost(this.def(o).cost))
    let red = 0
    for (const s of this.battlefield(o.controller)) { const ss = this.activeScript(s); if (ss.abilityCostReduction) red += ss.abilityCostReduction(this, s, o, ab) }
    return reduceGeneric(c, red)
  }

  /* ================= abilità attivate ================= */
  abilitiesOf(o: Obj): Activated[] {
    const sc = o.zone === 'battlefield' ? this.activeScript(o) : this.script(o)
    const out: Activated[] = [...(sc.activated ?? [])]
    const g = this
    if (o.zone === 'battlefield' && (sc.equip !== undefined || sc.equipWorthy !== undefined)) {
      const worthy = sc.equipWorthy !== undefined
      const n = worthy ? sc.equipWorthy! : sc.equip!
      out.push({
        label: `${worthy ? 'Equipaggia (degno)' : 'Equipaggia'} {${n}}`, cost: { mana: `{${n}}` }, sorcery: true,
        targets: [{ prompt: 'Equipaggia una tua creatura', filter: (gg, me, t, src) => {
          if (t.kind !== 'obj') return false
          const c = gg.get(t.id)!
          if (!gg.isCreature(c) || c.controller !== me || c.id === src.attachedTo) return false
          return !worthy || gg.isWorthy(c)
        } }],
        effect: function* (c) { const t = c.tObj(); if (t && c.self.zone === 'battlefield' && c.self.controller === c.me) g.attach(c.self, t) },
        ai: { role: 'pump' },
      })
    }
    if (o.zone === 'battlefield' && sc.crew !== undefined) {
      const n = sc.crew
      out.push({
        label: `Equipaggio ${n}`,
        cost: {
          custom: {
            label: `Tappa creature con forza totale ${n} o più`,
            can: (gg, self) => gg.creatures(self.controller).filter(c => !c.tapped && c.id !== self.id).reduce((s, c) => s + Math.max(0, gg.power(c)), 0) >= n,
            pay: function* (gg, self) { return yield* gg.tapCreaturesForPower(self.controller, n, 'crew', `Equipaggio ${n}: tappa creature con forza totale ${n}`, [self.id]) },
          },
        },
        can: (gg, self) => !gg.isCreature(self),
        effect: function* (c) { if (c.self.zone === 'battlefield') g.grant(c.self, { types: ['Creature', 'Artifact'] }) },
        ai: { role: 'threat' },
      })
    }
    return out
  }
  isWorthy(c: Obj): boolean {
    const col = this.colors(c)
    return this.isLegendary(c) && !this.hasSub(c, 'Villain') && (col.includes('R') || col.includes('W'))
  }
  /* tappa creature con forza totale >= n (lavoro di squadra, equipaggio). false se non ci riesce */
  *tapCreaturesForPower(p: PlayerId, n: number, why: 'teamwork' | 'crew', prompt: string, exclude: number[] = []): Gen<boolean> {
    const avail = this.creatures(p).filter(c => !c.tapped && !exclude.includes(c.id))
    if (avail.reduce((s, c) => s + Math.max(0, this.power(c)), 0) < n) return false
    let pick = yield* this.chooseObjs(p, prompt, avail, 1, avail.length)
    let tot = pick.reduce((s, c) => s + Math.max(0, this.power(c)), 0)
    if (tot < n) {
      // completa da solo con le creature più deboli che bastano
      for (const c of avail.filter(c => !pick.includes(c)).sort((a, b) => this.power(a) - this.power(b))) { if (tot >= n) break; if (this.power(c) <= 0) continue; pick = [...pick, c]; tot += this.power(c) }
    }
    for (const c of pick) this.tap(c, why)
    return true
  }

  /* ================= innesco degli eventi ================= */
  emit(ev: GameEvent) {
    // memoria per turno: "se un artefatto è entrato sotto il tuo controllo in questo turno" (Iron Man, Master of Machines)
    if (ev.t === 'etb' && this.isType(ev.obj, 'Artifact')) this.turnFlags[`artifactEntered:${ev.obj.controller}`] = true
    // innescate ritardate ("quando lanci la prossima…", "alla prossima…"): non dipendono dalla fonte in campo
    for (const d of [...this.delayedTriggers]) {
      if (d.on !== ev.t || (d.if && !d.if(this, ev))) continue
      if (d.once) this.delayedTriggers.splice(this.delayedTriggers.indexOf(d), 1)
      this.pending.push({ src: d.src, controller: d.controller, ev, tr: { label: d.label, on: d.on, targets: d.targets, effect: d.effect } })
    }
    const watchers: Obj[] = this.battlefield()
    if (ev.t === 'ltb' && ev.from === 'battlefield') watchers.push(ev.last)
    for (const p of [0, 1] as PlayerId[]) for (const id of this.players[p].graveyard) { const o = this.objs.get(id)!; if (this.script(o).triggers?.some(t => t.zone === 'graveyard')) watchers.push(o) }
    // "When you cast this spell" (Photon Blast Barrage): la magia in pila osserva il proprio lancio (trigger con zone: 'stack')
    if (ev.t === 'cast') { const so = this.objs.get(ev.item.sourceId); if (so && so.zone === 'stack' && !watchers.includes(so) && this.script(so).triggers?.some(t => t.zone === 'stack')) watchers.push(so) }
    for (const w of watchers) {
      const isLast = ev.t === 'ltb' && w === ev.last
      const sc = isLast ? this.script(w) : w.zone === 'battlefield' ? this.activeScript(w) : this.script(w)
      const trs: Trigger[] = [...(sc.triggers ?? [])]
      if (sc.etb) trs.push({ ...sc.etb, on: 'self-etb' })
      for (const tr of trs) {
        const z = tr.zone ?? 'battlefield'
        if (isLast ? !(tr.on === 'dies' || tr.on === 'ltb') : w.zone !== z) continue
        if (!this.matches(tr, w, ev)) continue
        if (tr.oncePerTurn && w.mem['once:' + tr.label] === this.turnNo) continue
        if (tr.if && !tr.if(this, w, ev)) continue
        if (tr.oncePerTurn) w.mem['once:' + tr.label] = this.turnNo
        this.pending.push({ tr, src: w, controller: isLast ? (w.mem.lastController as PlayerId ?? w.controller) : w.controller, ev })
      }
    }
    // regole incorporate: prodezza, ward
    if (ev.t === 'cast' && !ev.item.copy) {
      const d = ev.item.sourceDef
      if (!d.types.includes('Creature')) {
        for (const o of this.battlefield(ev.player)) {
          const n = this.lostAbilities(o) ? 0 : this.def(o).prowess ?? 0
          for (let i = 0; i < n; i++) this.pending.push({
            builtin: true, src: o, controller: o.controller, ev,
            tr: { label: 'Prodezza', on: 'cast', effect: function* (c) { if (c.self.zone === 'battlefield') c.g.grant(c.self, { pt: [1, 1] }) } },
          })
        }
      }
    }
    if (ev.t === 'targeted' && ev.target.kind === 'obj') {
      const o = this.objs.get(ev.target.id)
      if (o && o.zone === 'battlefield' && o.controller !== ev.item.controller && !this.lostAbilities(o)) {
        const ward = this.def(o).ward
        if (ward) {
          const item = ev.item
          this.pending.push({
            builtin: true, src: o, controller: o.controller, ev,
            tr: { label: `Ward {${ward}}`, on: 'targeted', effect: function* (c) {
              if (!c.g.stack.includes(item)) return
              const paid = yield* c.g.payOrNot(item.controller, ward, `Ward di ${c.g.def(c.self).name}: altrimenti ${item.sourceName} è neutralizzata`)
              if (!paid) c.g.counterItem(item)
            } },
          })
        }
      }
    }
  }
  private matches(tr: Trigger, w: Obj, ev: GameEvent): boolean {
    switch (tr.on) {
      case 'self-etb': return ev.t === 'etb' && ev.obj.id === w.id
      case 'dies': return ev.t === 'ltb' && ev.from === 'battlefield' && ev.to === 'graveyard'
      case 'self-attacks': return ev.t === 'attacks' && ev.attackers.includes(w.id)
      case 'upkeep': return ev.t === 'step' && ev.step === 'upkeep' && ev.active === w.controller
      case 'endstep': return ev.t === 'step' && ev.step === 'end' && ev.active === w.controller
      case 'begincombat': return ev.t === 'step' && ev.step === 'begincombat' && ev.active === w.controller
      case 'precombat-main': return ev.t === 'step' && ev.step === 'main1' && ev.active === w.controller
      default: return ev.t === tr.on
    }
  }
  private sagaChapters(o: Obj, from: number, to: number) {
    const sc = this.activeScript(o)
    if (!sc.chapters) return
    for (let ch = from + 1; ch <= to && ch <= sc.chapters.length; ch++) {
      const i = ch - 1
      const ev: GameEvent = { t: 'counters', obj: o.id, kind: 'lore', n: 1, total: ch }
      this.pending.push({ src: o, controller: o.controller, ev, tr: { label: `Capitolo ${['I', 'II', 'III', 'IV'][i]}`, on: 'counters', targets: sc.chapterTargets?.[i], effect: sc.chapters[i] } })
      o.mem.chapterPending = ((o.mem.chapterPending as number) ?? 0) + 1
    }
  }

  /* mette in pila le abilità innescate in attesa (prima quelle del giocatore attivo, così risolvono per ultime) */
  *flushTriggers(): Gen<boolean> {
    if (!this.pending.length) return false
    const list = this.pending.splice(0)
    // APNAP (603.3b): prima in pila quelle del giocatore attivo; ognuno sceglie l'ordine delle proprie
    const ordered: Pending[] = []
    for (const p of [this.active, (1 - this.active) as PlayerId]) {
      const mine = list.filter(x => x.controller === p)
      if (mine.length > 1 && new Set(mine.map(x => `${x.src.cardId}|${x.tr.label}`)).size > 1) {
        const a = yield* this.ask({ kind: 'order', player: p, prompt: 'Ordina le tue abilità innescate: la prima risolve per prima', options: mine.map((x, i) => ({ id: i, label: `${this.def(x.src).name}: ${x.tr.label}`, obj: x.src.id })) })
        const ids = Array.isArray(a) ? [...new Set((a as number[]).filter(i => i >= 0 && i < mine.length))] : []
        for (let i = 0; i < mine.length; i++) if (!ids.includes(i)) ids.push(i)
        ordered.push(...ids.reverse().map(i => mine[i]))   // la prima scelta va in pila per ultima, così risolve per prima
      } else ordered.push(...mine)
    }
    for (const pd of ordered) {
      const specs = typeof pd.tr.targets === 'function' ? pd.tr.targets(this, pd.src, pd.ev) : pd.tr.targets ?? []
      let modes: number[] = []
      if (pd.tr.modes) {
        const m = typeof pd.tr.modes === 'function' ? pd.tr.modes(this, pd.src, pd.ev) : pd.tr.modes
        const okModes = m.options.map((_, i) => i).filter(i => this.hasTargetsFor(specs.filter(s => s.mode === i), pd.controller, pd.src, [i]))
        if (!okModes.length) continue
        modes = yield* this.choose(pd.controller, `${this.def(pd.src).name}: scegli`, okModes.map(i => ({ id: i, label: m.options[i] })), Math.min(m.min, okModes.length), Math.min(m.max, okModes.length), pd.src)
      }
      let targets: Target[][] = []
      if (specs.length) {
        const t = yield* this.pickTargets(pd.controller, specs, pd.src, modes)
        if (!t) { if (this.hasSub(pd.src, 'Saga')) pd.src.mem.chapterPending = Math.max(0, ((pd.src.mem.chapterPending as number) ?? 1) - 1); continue }
        targets = t
      }
      const item: StackItem = {
        id: this.nextId++, kind: 'trigger', controller: pd.controller, sourceId: pd.src.id, sourceCardId: pd.src.cardId, sourceName: this.def(pd.src).name,
        sourceDef: this.def(pd.src), label: pd.tr.label, targets, modes, x: 0, teamwork: false, copy: false, effect: pd.tr.effect, ev: pd.ev,
        extra: { specs, modeLabels: pd.tr.modes ? (typeof pd.tr.modes === 'function' ? pd.tr.modes(this, pd.src, pd.ev) : pd.tr.modes).options : undefined, optional: pd.tr.optional, intervening: pd.tr.intervening ? pd.tr.if : undefined, saga: !!this.script(pd.src).chapters && pd.tr.label.startsWith('Capitolo') },
        manaValue: 0,
      }
      this.stack.push(item)
      this.pushFx({ t: 'ability', item: item.id, player: pd.controller, name: item.sourceName, source: pd.src.id, label: pd.tr.label })
      for (const g of targets) for (const t of g) { this.pushFx({ t: 'target', item: item.id, target: t }); this.emit({ t: 'targeted', target: t, item }) }
    }
    return true
  }

  /* ================= azioni di stato ================= */
  *stateBased(): Gen<void> {
    for (let guard = 0; guard < 50; guard++) {
      let changed = false
      for (const p of this.players) if (!p.lost && (p.life <= 0 || p.drewFromEmpty)) { p.lost = true; changed = true; this.say(`${p.name} perde`) }
      if (this.players[0].lost || this.players[1].lost) {
        this.winner = this.players[0].lost && this.players[1].lost ? 'draw' : this.players[0].lost ? 1 : 0
        this.pushFx({ t: 'end', winner: this.winner })
        return
      }
      for (const o of this.battlefield()) {
        if (o.zone !== 'battlefield') continue
        if (this.isCreature(o)) {
          const t = this.toughness(o)
          if (t <= 0) { this.die(o); changed = true; continue }
          if (o.damage > 0 && (o.damage >= t || o.deathtouched)) {
            if (this.has(o, 'indestructible')) continue
            if ((o.counters.shield ?? 0) > 0) { this.removeCounters(o, 'shield', 1); o.damage = 0; changed = true; continue }
            this.die(o); changed = true; continue
          }
        }
        if (this.hasSub(o, 'Aura')) {
          const host = this.get(o.attachedTo)
          if (!host || host.zone !== 'battlefield' || !this.isCreature(host)) { this.moveTo(o, 'graveyard'); changed = true; continue }
        }
        if (this.hasSub(o, 'Equipment') && o.attachedTo !== undefined) {
          const host = this.get(o.attachedTo)
          if (!host || host.zone !== 'battlefield' || !this.isCreature(host) || this.isCreature(o)) { o.attachedTo = undefined; changed = true }
        }
        if (this.hasSub(o, 'Saga')) {
          const sc = this.activeScript(o)
          const nCh = sc.chapters?.length ?? 3
          const onStack = this.stack.some(s => s.sourceId === o.id && s.extra.saga) || this.pending.some(pd => pd.src.id === o.id)
          if ((o.counters.lore ?? 0) >= nCh && !onStack) { this.sacrifice(o); changed = true; continue }
        }
      }
      // regola delle leggende: tiene la più recente
      // regola delle leggende (704.5j): il controllore sceglie quale tenere, le altre vanno al cimitero
      for (const p of [0, 1] as PlayerId[]) {
        const groups = new Map<string, Obj[]>()
        for (const o of this.battlefield(p)) if (this.isLegendary(o)) { const nm = this.def(o).name; groups.set(nm, [...(groups.get(nm) ?? []), o]) }
        for (const [nm, list] of groups) {
          if (list.length < 2) continue
          const keep = (yield* this.chooseObjs(p, `Regola delle leggende: quale ${nm} tieni?`, list, 1, 1))[0] ?? list[list.length - 1]
          for (const o of list) if (o !== keep && o.zone === 'battlefield') this.die(o)
          changed = true
        }
      }
      const trig = yield* this.flushTriggers()
      if (!changed && !trig) return
    }
  }

  /* ================= azioni legali ================= */
  legalActions(p: PlayerId): Action[] {
    const out: Action[] = [{ a: 'pass' }]
    if (this.winner !== null) return out
    const myMain = this.active === p && this.isMain() && this.stack.length === 0
    const pl = this.players[p]
    const playable: Obj[] = [...this.zoneObjs(p, 'hand')]
    for (const m of this.mayPlays) if (m.player === p) { const o = this.objs.get(m.obj); if (o && (o.zone === 'exile' || o.zone === 'graveyard') && !playable.includes(o)) playable.push(o) }
    for (const o of playable) {
      if (this.isType(o, 'Land')) { if (myMain && pl.landsPlayed < 1) out.push({ a: 'land', obj: o.id }); continue }
      if (this.canCast(p, o)) out.push({ a: 'cast', obj: o.id })
      if (this.script(o).sneak && this.canCast(p, o, 'sneak')) out.push({ a: 'cast', obj: o.id, alt: 'sneak' })
    }
    const sources: Obj[] = [...this.battlefield(p), ...this.zoneObjs(p, 'hand'), ...this.zoneObjs(p, 'graveyard')]
    for (const o of sources) {
      this.abilitiesOf(o).forEach((ab, i) => { if (!ab.mana && this.canActivate(p, o, ab)) out.push({ a: 'activate', obj: o.id, ability: i }) })
    }
    return out
  }
  mayPlayOf(p: PlayerId, o: Obj): MayPlay | undefined { return this.mayPlays.find(m => m.player === p && m.obj === o.id) }
  canCast(p: PlayerId, o: Obj, alt?: string): boolean { return this.castBlock(p, o, alt) === null }
  /* perché la carta non si può lanciare ora (null = si può): stesse verifiche di canCast, in italiano per l'interfaccia */
  castBlock(p: PlayerId, o: Obj, alt?: string): string | null {
    const d = this.def(o)
    if (d.types.includes('Land')) return 'È una terra'
    const inHand = o.zone === 'hand' && o.owner === p
    const mp = this.mayPlayOf(p, o)
    if (!inHand && !mp) return 'Non puoi lanciarla da qui'
    const sc = this.script(o)
    const instant = d.types.includes('Instant') || d.keywords.includes('flash')
    if (alt === 'sneak') {
      if (!(this.active === p && this.step === 'blockers' && this.combat)) return 'Sneak: solo nel tuo passo di dichiarazione dei bloccanti'
      const unblocked = this.combat.attackers.filter(id => !this.combat!.blocked.has(id) && this.get(id)?.controller === p)
      if (!unblocked.length) return 'Sneak: nessun tuo attaccante non bloccato'
    } else if (!instant && !(this.active === p && this.isMain() && this.stack.length === 0)) return this.active !== p || !this.isMain() ? 'Solo nella tua fase principale' : 'Solo con la pila vuota'
    // bersagli
    const specs = sc.spell?.targets ?? (sc.aura ? [sc.aura] : [])
    if (sc.spell?.modes) {
      const m = sc.spell.modes
      const ok = m.options.map((_, i) => i).filter(i => this.hasTargetsFor(specs.filter(s => s.mode === i), p, o, [i]))
      if (ok.length < Math.min(m.min, 1)) return 'Nessun bersaglio valido ora'
      if (!this.hasTargetsFor(specs.filter(s => s.mode === undefined), p, o, [])) return 'Nessun bersaglio valido ora'
    } else if (!this.hasTargetsFor(specs, p, o, [])) return 'Nessun bersaglio valido ora'
    if (mp?.free) return null
    const cost = this.spellCost(p, o, alt)
    const ctx = this.spendCtxSpell(o)
    if (mp?.anyMana) { ctx.hero = ctx.villain = ctx.artifactSpell = true }
    return this.canPay(p, cost, 0, ctx, this.improviseFor(p, o)) ? null : 'Mana insufficiente'
  }
  canActivate(p: PlayerId, o: Obj, ab: Activated): boolean { return this.activateBlock(p, o, ab) === null }
  /* perché l'abilità non si può attivare ora (null = si può): stesse verifiche di canActivate */
  activateBlock(p: PlayerId, o: Obj, ab: Activated): string | null {
    const zone = ab.zone ?? 'battlefield'
    if (o.zone !== zone) return zone === 'hand' ? 'Si attiva solo dalla mano' : zone === 'graveyard' ? 'Si attiva solo dal cimitero' : 'Si attiva solo in campo'
    if (zone === 'battlefield' ? o.controller !== p : o.owner !== p) return 'Non è tua'
    if (ab.sorcery && !(this.active === p && this.isMain() && this.stack.length === 0)) return this.active !== p || !this.isMain() ? 'Solo nella tua fase principale (come una stregoneria)' : 'Solo con la pila vuota (come una stregoneria)'
    if (ab.onlyYourTurn && this.active !== p) return 'Solo durante il tuo turno'
    if (ab.powerUp && o.usedPowerUp) return 'Power-up già usato'
    if (ab.powerUp && this.turnFlags.noPowerUp) return 'In questo turno non si possono attivare power-up'
    if (ab.oncePerTurn && (o.activatedThisTurn[ab.label] ?? 0) > 0) return 'Già attivata in questo turno'
    if (ab.can && !ab.can(this, o)) return 'Condizione non soddisfatta'
    const c = ab.cost
    if (c.tap && o.tapped) return 'È già tappata'
    if (c.tap && this.summoningSick(o)) return 'Appena arrivata: non può usare {T}'
    if (c.life && this.players[p].life < c.life) return 'Punti vita insufficienti'
    // "remove any number of counters": zero è un numero valido (107.1c), quindi non serve averne
    if (c.custom && !c.custom.can(this, o)) return `Costo non pagabile: ${c.custom.label}`
    const specs = typeof ab.targets === 'function' ? ab.targets(this, o) : ab.targets ?? []
    if (ab.modes) {
      const ok = ab.modes.options.map((_, i) => i).filter(i => this.hasTargetsFor(specs.filter(s => s.mode === i), p, o, [i]))
      if (!ok.length) return 'Nessun bersaglio valido ora'
    } else if (!this.hasTargetsFor(specs, p, o, [])) return 'Nessun bersaglio valido ora'
    if (c.mana) {
      const cost = this.abilityCost(o, ab)
      const ctx = this.spendCtxAbility(o)
      const excl = this.costExclude(o, ab)
      if (c.custom?.uses) {
        // serve almeno una scelta per il costo aggiuntivo che lasci abbastanza mana (un Tesoro non può essere sacrificato due volte)
        if (!c.custom.uses(this, o).some(u => this.canPay(p, cost, 0, ctx, false, u.zone === 'battlefield' ? [...excl, u.id] : excl))) return 'Mana insufficiente'
      } else if (!this.canPay(p, cost, 0, ctx, false, excl)) return 'Mana insufficiente'
    }
    return null
  }
  /* perché il giocatore non può fare nulla con questa carta ora (null = ha almeno un'azione legale). Per l'interfaccia:
     usa esattamente le regole di legalActions. Le abilità di mana non contano: si usano da sole quando si paga. */
  whyNot(p: PlayerId, o: Obj): string | null {
    if (this.legalActions(p).some(a => a.a !== 'pass' && a.a !== 'concede' && a.obj === o.id)) return null
    const reasons: string[] = []
    const mine = o.zone === 'battlefield' ? o.controller === p : o.owner === p || !!this.mayPlayOf(p, o)
    if (!mine) return 'Non è tua'
    if ((o.zone === 'hand' || this.mayPlayOf(p, o)) && o.zone !== 'battlefield') {
      if (this.isType(o, 'Land')) reasons.push(!(this.active === p && this.isMain()) ? 'Le terre solo nella tua fase principale' : this.stack.length ? 'Le terre solo con la pila vuota' : 'Hai già giocato una terra in questo turno')
      else { const r = this.castBlock(p, o); if (r) reasons.push(r) }
    }
    for (const ab of this.abilitiesOf(o)) {
      if (ab.mana || (ab.zone ?? 'battlefield') !== o.zone) continue
      const r = this.activateBlock(p, o, ab)
      if (r) reasons.push(reasons.length ? `${ab.label}: ${r}` : r)
    }
    return reasons[0] ?? (o.zone === 'battlefield' ? 'Nessuna abilità da attivare' : 'Non puoi giocarla ora')
  }
  /* fonti di mana che non possono pagare il costo di mana di questa abilità perché fanno già parte del costo ({T}, sacrifica questo) */
  costExclude(o: Obj, ab: Activated): number[] { return ab.cost.tap || ab.cost.sacSelf ? [o.id] : [] }

  /* ================= lanciare e attivare ================= */
  *perform(p: PlayerId, a: Action): Gen<void> {
    if (a.a === 'concede') { this.players[p].lost = true; return }
    if (a.a === 'land') {
      const o = this.objs.get(a.obj)
      if (!o || this.players[p].landsPlayed >= 1) return
      this.players[p].landsPlayed++
      const mp = this.mayPlayOf(p, o)
      if (mp) this.mayPlays.splice(this.mayPlays.indexOf(mp), 1)
      this.say(`${this.players[p].name} gioca ${this.def(o).name}`)
      this.moveTo(o, 'battlefield', { controller: p })
      return
    }
    if (a.a === 'cast') { const o = this.objs.get(a.obj); if (o && this.canCast(p, o, a.alt)) yield* this.castSpell(p, o, a.alt); return }
    if (a.a === 'activate') {
      const o = this.objs.get(a.obj)
      if (!o) return
      const ab = this.abilitiesOf(o)[a.ability]
      if (ab && this.canActivate(p, o, ab)) yield* this.activate(p, o, ab)
    }
  }

  *castSpell(p: PlayerId, o: Obj, alt?: string, opts: { free?: boolean } = {}): Gen<boolean> {
    const sc = this.script(o)
    const d = this.def(o)
    const mp = this.mayPlayOf(p, o)
    const free = !!(opts.free || mp?.free)
    const ctx = this.spendCtxSpell(o)
    if (mp?.anyMana) { ctx.hero = ctx.villain = ctx.artifactSpell = true }
    const improvise = this.improviseFor(p, o)
    // lavoro di squadra
    let teamwork = false
    let teamTap: Obj[] = []
    if (sc.teamwork) {
      const n = sc.teamwork
      const avail = this.creatures(p).filter(c => !c.tapped)
      if (avail.reduce((s, c) => s + Math.max(0, this.power(c)), 0) >= n && (yield* this.yesNo(p, `Lavoro di squadra ${n}: tappare creature con forza totale ${n}?`, o))) {
        let pick = yield* this.chooseObjs(p, `Lavoro di squadra ${n}: scegli le creature da tappare`, avail, 1, avail.length, o)
        let tot = pick.reduce((s, c) => s + Math.max(0, this.power(c)), 0)
        for (const c of avail.filter(c => !pick.includes(c)).sort((a, b) => this.power(a) - this.power(b))) { if (tot >= n) break; if (this.power(c) > 0) { pick = [...pick, c]; tot += this.power(c) } }
        teamwork = tot >= n
        teamTap = teamwork ? pick : []
      }
    }
    // modi
    const specs = sc.spell?.targets ?? (sc.aura ? [sc.aura] : [])
    let modes: number[] = []
    const m: ModeSpec | undefined = sc.spell?.modes
    if (m) {
      const ok = m.options.map((_, i) => i).filter(i => this.hasTargetsFor(specs.filter(s => s.mode === i), p, o, [i]))
      if (teamwork && m.teamworkAll) modes = ok
      else modes = yield* this.choose(p, `${d.name}: scegli il modo`, ok.map(i => ({ id: i, label: m.options[i] })), Math.min(m.min, ok.length), Math.min(m.max, ok.length), o)
      if (!modes.length) return false
    }
    // X
    let x = 0
    const cost0 = free ? parseCost('') : this.spellCost(p, o, alt)
    if (sc.spell?.x && cost0.x) {
      const teamIds = teamTap.map(c => c.id)
      const mx = maxX(cost0, this.manaSources(p, ctx, improvise, teamIds), ctx)
      x = yield* this.chooseNumber(p, `${d.name}: scegli X`, 0, Math.max(0, mx), o)
    }
    // bersagli
    let targets: Target[][] = []
    if (specs.length) {
      o.mem.teamwork = teamwork   // i filtri dei bersagli possono dipendere dal lavoro di squadra (Cruel Alliance)
      const t = yield* this.pickTargets(p, specs, o, modes)
      delete o.mem.teamwork
      if (!t) return false
      targets = t
    }
    // costi: prima il mana (le creature del lavoro di squadra non vanno usate per il mana)
    if (!free) {
      if (!this.pay(p, cost0, x, ctx, improvise, teamTap.map(c => c.id))) { this.say(`${this.players[p].name} non può pagare ${d.name}`); return false }
    }
    for (const c of teamTap) this.tap(c, 'teamwork')
    // Sneak: riprendi in mano un attaccante non bloccato
    let sneakAttack = false
    if (alt === 'sneak' && this.combat) {
      const unb = this.combat.attackers.map(id => this.get(id)!).filter(a => a && !this.combat!.blocked.has(a.id) && a.controller === p)
      const back = yield* this.chooseObjs(p, 'Sneak: riprendi in mano un attaccante non bloccato', unb, 1, 1, o)
      if (back[0]) { this.combat.attackers = this.combat.attackers.filter(id => id !== back[0].id); this.bounce(back[0]); sneakAttack = true }
    }
    const fromHand = o.zone === 'hand'
    if (mp) this.mayPlays.splice(this.mayPlays.indexOf(mp), 1)
    { const fc = this.turnFlags[`freeCast:${p}`] as ((g: Game, o: Obj) => boolean) | undefined; if (fc && fc(this, o)) delete this.turnFlags[`freeCast:${p}`] }
    const so = this.moveTo(o, 'stack', { controller: p })!
    so.controller = p
    if (sc.teamwork) so.mem.teamwork = teamwork
    const item: StackItem = {
      id: this.nextId++, kind: 'spell', controller: p, sourceId: so.id, sourceCardId: so.cardId, sourceName: d.name, sourceDef: d,
      label: d.name, targets, modes, x, teamwork, copy: false, effect: sc.spell?.effect,
      extra: { specs, sneak: sneakAttack, fromZone: fromHand ? 'hand' : 'other' }, manaValue: d.cmc + (cost0.x ? x * cost0.x : 0),
    }
    this.stack.push(item)
    this.say(`${this.players[p].name} lancia ${d.name}${cost0.x ? ` con X=${x}` : ''}${teamwork ? ' (lavoro di squadra)' : ''}${this.targetsText(targets)}`)
    this.pushFx({ t: 'cast', item: item.id, player: p, name: d.name, card: so.cardId })
    const tc = targets.flat().filter(t => t.kind === 'obj' && this.get(t.id) && this.isCreature(this.get(t.id)!)).map(t => (t as { id: number }).id)
    this.emit({ t: 'cast', item, player: p, fromHand, targetsCreatures: tc })
    for (const g of targets) for (const t of g) { this.pushFx({ t: 'target', item: item.id, target: t }); this.emit({ t: 'targeted', target: t, item }) }
    return true
  }

  *activate(p: PlayerId, o: Obj, ab: Activated): Gen<boolean> {
    const specs = typeof ab.targets === 'function' ? ab.targets(this, o) : ab.targets ?? []
    let modes: number[] = []
    if (ab.modes) {
      const m = ab.modes
      const ok = m.options.map((_, i) => i).filter(i => this.hasTargetsFor(specs.filter(s => s.mode === i), p, o, [i]))
      modes = yield* this.choose(p, `${this.def(o).name}: scegli`, ok.map(i => ({ id: i, label: m.options[i] })), Math.min(m.min, ok.length), Math.min(m.max, ok.length), o)
    }
    const cost = this.abilityCost(o, ab)
    const ctx = this.spendCtxAbility(o)
    let x = 0
    const excl = this.costExclude(o, ab)
    const uses = ab.cost.custom?.uses?.(this, o)
    // X massimo: con un costo "sacrifica un artefatto" almeno una scelta deve restare fuori dal pagamento
    const xMax = () => {
      if (!uses) return maxX(cost, this.manaSources(p, ctx, false, excl), ctx)
      return Math.max(-1, ...uses.map(u => maxX(cost, this.manaSources(p, ctx, false, u.zone === 'battlefield' ? [...excl, u.id] : excl), ctx)))
    }
    if (ab.x && cost.x) x = yield* this.chooseNumber(p, `${this.def(o).name}: scegli X`, 0, Math.max(0, xMax()), o)
    if (ab.cost.removeCounters) x = yield* this.chooseNumber(p, `Quanti segnalini ${ab.cost.removeCounters.kind} rimuovi?`, 0, o.counters[ab.cost.removeCounters.kind] ?? 0, o)
    let targets: Target[][] = []
    if (specs.length) { const t = yield* this.pickTargets(p, specs, o, modes); if (!t) return false; targets = t }
    const item: StackItem = {
      id: this.nextId++, kind: 'ability', controller: p, sourceId: o.id, sourceCardId: o.cardId, sourceName: this.def(o).name, sourceDef: this.def(o),
      label: ab.label, targets, modes, x, teamwork: false, copy: false, effect: ab.effect, extra: { specs, artifactSource: this.isType(o, 'Artifact') }, manaValue: 0,
    }
    // costi (601.2h: in qualsiasi ordine). Se il costo aggiuntivo usa un permanente che potrebbe dare mana, si sceglie prima quello,
    // offrendo solo le scelte che lasciano pagabile il mana; poi si paga il mana con le fonti rimaste
    if (ab.cost.custom && uses) {
      const allowed = ab.cost.mana ? uses.filter(u => this.canPay(p, cost, x, ctx, false, u.zone === 'battlefield' ? [...excl, u.id] : excl)) : uses
      if (!allowed.length) return false
      const ok = yield* ab.cost.custom.pay(this, o, item, allowed); if (!ok) return false
    }
    if (ab.cost.mana && !this.pay(p, cost, x, ctx, false, excl)) return false
    if (ab.cost.custom && !uses) { const ok = yield* ab.cost.custom.pay(this, o, item); if (!ok) return false }
    if (ab.cost.tap) this.tap(o, 'tap')
    if (ab.cost.life) this.loseLife(p, ab.cost.life)
    if (ab.cost.removeCounters) this.removeCounters(o, ab.cost.removeCounters.kind, x)
    if (ab.powerUp) o.usedPowerUp = true
    o.activatedThisTurn[ab.label] = (o.activatedThisTurn[ab.label] ?? 0) + 1
    let self = o
    if (ab.cost.sacSelf) { self = { ...o }; this.sacrifice(o) }
    if (ab.cost.discardSelf) {
      self = { ...o }
      this.moveTo(o, 'graveyard'); this.players[p].discardsThisTurn++; this.emit({ t: 'discard', player: p, obj: self })
      if (/cycling/i.test(ab.label)) this.emit({ t: 'cycle', player: p, obj: self })
    }
    if (ab.cost.exileSelfFromGraveyard) { self = { ...o }; this.moveTo(o, 'exile') }
    item.extra.selfSnapshot = self
    this.stack.push(item)
    this.say(`${this.players[p].name} attiva ${this.def(o).name}: ${ab.label}${this.targetsText(targets)}`)
    this.pushFx({ t: 'ability', item: item.id, player: p, name: item.sourceName, source: o.id, label: ab.label })
    for (const g of targets) for (const t of g) { this.pushFx({ t: 'target', item: item.id, target: t }); this.emit({ t: 'targeted', target: t, item }) }
    return true
  }

  /* ---- racconto: cosa ha prodotto una magia o un'abilità (per il narratore, legato alla carta con →) ---- */
  private snapshot() {
    const bf = new Map<number, string>(), ids = new Set<number>()
    const info = new Map<number, { card: number; cr: boolean; p: number; t: number; plus: number }>()
    for (const o of this.objs.values()) {
      ids.add(o.id)
      if (o.zone !== 'battlefield') continue
      bf.set(o.id, this.def(o).name)
      const cr = this.isCreature(o)
      info.set(o.id, { card: o.cardId, cr, p: cr ? this.power(o) : 0, t: cr ? this.toughness(o) : 0, plus: o.counters['+1/+1'] ?? 0 })
    }
    return { bf, ids, info, life: this.players.map(p => p.life) }
  }
  /* lo stesso esito di sayOutcome come evento fx strutturato (solo se è successo qualcosa) */
  private fxOutcome(item: StackItem, b: ReturnType<Game['snapshot']>) {
    const entered: FxEntered[] = [], pumped: FxPumped[] = [], removed: FxRemoved[] = []
    for (const o of this.objs.values()) {
      if (o.zone !== 'battlefield') continue
      const cr = this.isCreature(o), plus = o.counters['+1/+1'] ?? 0
      const was = b.bf.has(o.id) ? b.info.get(o.id) : undefined
      if (!was) { entered.push({ obj: o.id, card: o.cardId, name: this.def(o).name, creature: cr, token: !!o.token, p: cr ? this.power(o) : 0, t: cr ? this.toughness(o) : 0, plus, haste: cr && this.has(o, 'haste') }); continue }
      if (!cr || !was.cr || b.bf.get(o.id) !== this.def(o).name) continue   // una trasformazione non è un potenziamento
      const p = this.power(o), t = this.toughness(o)
      if (p !== was.p || t !== was.t || plus !== was.plus) pumped.push({ obj: o.id, card: o.cardId, name: this.def(o).name, p0: was.p, t0: was.t, p, t, plus: plus - was.plus })
    }
    for (const [id, name] of b.bf) {
      const o = this.objs.get(id)
      if (o && o.zone === 'battlefield') continue
      const w = b.info.get(id)
      removed.push({ card: w?.card ?? 0, name, creature: !!w?.cr })
    }
    const life = this.players.map((p, i) => p.life - b.life[i])
    if (!entered.length && !pumped.length && !removed.length && !life.some(d => d)) return
    this.pushFx({ t: 'outcome', item: item.id, player: item.controller, name: item.sourceName, card: item.sourceCardId, kind: item.kind, types: item.sourceDef.types, x: item.x, entered, pumped, removed, life })
  }
  private sayOutcome(src: string, b: ReturnType<Game['snapshot']>) {
    const parts: string[] = []
    const group = (xs: string[]) => { const m = new Map<string, number>(); for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1); return [...m].map(([n, k]) => k > 1 ? `${k}× ${n}` : n) }
    const entered: string[] = []
    for (const o of this.objs.values()) {
      if (o.zone !== 'battlefield' || b.bf.has(o.id)) continue
      const d = this.def(o), plus = o.counters['+1/+1'] ?? 0
      let t = d.name
      if (this.isCreature(o)) t += ` ${this.power(o)}/${this.toughness(o)}`
      if (plus) t += ` con ${plus} segnalin${plus > 1 ? 'i' : 'o'} +1/+1`
      if (this.isCreature(o) && !o.token && this.has(o, 'haste')) t += ', può attaccare subito'
      entered.push(t)
    }
    if (entered.length) parts.push(`entra in campo ${group(entered).join(', ')}`)
    const where: Record<string, string[]> = {}
    for (const [id, name] of b.bf) {
      const o = this.objs.get(id)
      if (o && o.zone === 'battlefield') continue
      const n = [...this.objs.values()].find(x => !b.ids.has(x.id) && x.zone !== 'battlefield' && this.def(x).name === name)
      const z = !n ? 'esce dal campo' : n.zone === 'graveyard' ? 'finisce al cimitero' : n.zone === 'exile' ? 'viene esiliata' : n.zone === 'hand' ? 'torna in mano' : n.zone === 'library' ? 'torna nel mazzo' : 'esce dal campo'
      ;(where[z] ??= []).push(name)
    }
    for (const [z, ns] of Object.entries(where)) parts.push(`${group(ns).join(', ')} ${z}`)
    this.players.forEach((p, i) => { const d = p.life - b.life[i]; if (d) parts.push(`${p.name} ${d > 0 ? 'guadagna' : 'perde'} ${Math.abs(d)} vita`) })
    if (parts.length) this.say(`${src} → ${parts.join('; ')}`)
  }

  /* ================= risoluzione ================= */
  *resolveTop(): Gen<void> {
    const item = this.stack[this.stack.length - 1]
    if (!item) return
    const specs = this.specsOf(item)
    const src = (this.objs.get(item.sourceId) ?? item.extra.selfSnapshot ?? null) as Obj | null
    const me = item.controller
    // ricontrolla i bersagli
    const had = item.targets.some(g => g.length)
    const checked = item.targets.map((g, i) => specs[i] ? g.filter(t => this.stillLegal(t, specs[i], me, src ?? this.objs.get(item.sourceId)!, item.targets.flat())) : g)
    const fizzle = had && checked.every(g => !g.length)
    this.stack.pop()
    if (fizzle) {
      this.say(`${item.sourceName} non ha più bersagli validi`)
      this.pushFx({ t: 'resolve', item: item.id, name: item.sourceName, countered: true })
      if (item.kind === 'spell') { const o = this.objs.get(item.sourceId); if (o && o.zone === 'stack') { if (item.copy || o.mem.isSpellCopy) o.zone = 'gone'; else this.moveTo(o, item.extra.exileAfter ? 'exile' : 'graveyard') } }
      if (item.extra.saga) this.sagaDone(item)
      return
    }
    this.pushFx({ t: 'resolve', item: item.id, name: item.sourceName })
    const self = src ?? this.objs.get(item.sourceId)!
    const ctx: Ctx = {
      g: this, self, me, opp: this.opp(me), item, targets: checked, modes: item.modes, x: item.x, teamwork: item.teamwork, ev: item.ev,
      t: (gi = 0, i = 0) => checked[gi]?.[i],
      tObj: (gi = 0, i = 0) => { const t = checked[gi]?.[i]; if (!t || t.kind !== 'obj') return undefined; const o = this.objs.get(t.id); return o && o.zone !== 'gone' ? o : undefined },
    }
    let doIt = true
    if (item.extra.intervening && !(item.extra.intervening as (g: Game, s: Obj, e: GameEvent) => boolean)(this, self, item.ev!)) doIt = false
    if (doIt && item.extra.optional) doIt = yield* this.yesNo(me, `${item.sourceName}: ${item.label}?`, self)
    if (doIt && item.effect) {
      const before = this.snapshot()
      const prevRes = this.resolving
      this.resolving = item
      try { yield* item.effect(ctx) } finally { this.resolving = prevRes }
      this.sayOutcome(item.sourceName, before)
      this.fxOutcome(item, before)
    }
    if (item.extra.saga) this.sagaDone(item)
    if (item.kind === 'spell') {
      const o = this.objs.get(item.sourceId)
      if (o && o.zone === 'stack') {
        const d = this.def(o)
        const permanent = d.types.some(t => ['Creature', 'Artifact', 'Enchantment', 'Land', 'Planeswalker', 'Battle'].includes(t))
        if (o.mem.isSpellCopy && permanent) { o.mem.isSpellCopy = false; o.token = true }   // la copia di una magia permanente entra come pedina
        if (o.mem.isSpellCopy) { o.zone = 'gone'; this.objs.delete(o.id) }
        else if (permanent) {
          const sc = this.script(o)
          const n = this.moveTo(o, 'battlefield', { controller: me, tapped: !!item.extra.sneak })
          if (n && sc.aura) { const host = ctx.tObj(); if (host && host.zone === 'battlefield') n.attachedTo = host.id }
          if (n && item.extra.sneak && this.combat) this.combat.attackers.push(n.id)
        } else this.moveTo(o, item.extra.exileAfter ? 'exile' : 'graveyard')
      }
    }
  }
  private sagaDone(item: StackItem) {
    const s = this.objs.get(item.sourceId)
    if (s) s.mem.chapterPending = Math.max(0, ((s.mem.chapterPending as number) ?? 1) - 1)
  }

  /* ================= priorità ================= */
  *priorityRound(): Gen<void> {
    let p: PlayerId = this.active
    let passes = 0
    for (let guard = 0; guard < 2000; guard++) {
      yield* this.stateBased()
      if (this.winner !== null) return
      this.priorityPlayer = p
      const actions = this.legalActions(p)
      let a: Action = { a: 'pass' }
      if (actions.length > 1) {
        const ans = yield* this.ask({ kind: 'priority', player: p, actions, prompt: this.stack.length ? `In pila: ${this.stack[this.stack.length - 1].sourceName}` : stepName(this.step) })
        if (ans && typeof ans === 'object' && !Array.isArray(ans) && 'a' in ans) a = ans as Action
      }
      if (a.a === 'pass') {
        passes++
        if (passes >= 2) {
          if (!this.stack.length) return
          yield* this.resolveTop()
          passes = 0; p = this.active
          continue
        }
        p = this.opp(p)
        continue
      }
      if (a.a === 'concede') { this.players[p].lost = true; yield* this.stateBased(); return }
      const before = this.stack.length + this.bf.length + this.players[p].hand.length
      yield* this.perform(p, a)
      const after = this.stack.length + this.bf.length + this.players[p].hand.length
      if (before === after && a.a !== 'land') { /* azione annullata: ridà la priorità allo stesso giocatore */ }
      passes = 0
    }
  }

  /* ================= combattimento ================= */
  canAttack(o: Obj, defender: PlayerId): boolean {
    if (!this.isCreature(o) || o.tapped || o.controller !== this.active) return false
    if (this.summoningSick(o)) return false
    if (this.has(o, 'defender') || this.flags(o).cantAttack) return false
    for (const s of this.battlefield()) { const sc = this.activeScript(s); if (sc.attackRestriction && !sc.attackRestriction(this, s, o, defender)) return false }
    return true
  }
  canBlock(b: Obj, a: Obj): boolean {
    if (!this.isCreature(b) || b.tapped || b.controller === a.controller) return false
    if (this.flags(b).cantBlock) return false
    const fa = this.flags(a)
    if (fa.unblockable) return false
    if (fa.onlyHasteBlock && !this.has(b, 'haste')) return false
    if (this.has(a, 'flying') && !this.has(b, 'flying') && !this.has(b, 'reach')) return false
    for (const s of this.battlefield()) { const sc = this.activeScript(s); if (sc.blockRestriction && !sc.blockRestriction(this, s, a, b)) return false }
    return true
  }

  *combatPhase(): Gen<void> {
    const ap = this.active, dp = this.opp(ap)
    this.step = 'begincombat'
    this.pushFx({ t: 'step', step: 'begincombat', active: ap, turn: this.turnNo })
    this.combat = { attackers: [], defender: dp, blocks: new Map(), blocked: new Set(), firstStrikeDone: false, dealtFirst: new Set() }
    this.emit({ t: 'step', step: 'begincombat', active: ap })
    yield* this.priorityRound()
    if (this.winner !== null) return
    // dichiarazione degli attaccanti
    this.step = 'attackers'
    this.pushFx({ t: 'step', step: 'attackers', active: ap, turn: this.turnNo })
    const can = this.creatures(ap).filter(o => this.canAttack(o, dp))
    const must = can.filter(o => this.flags(o).mustAttack).map(o => o.id)
    let chosen: number[] = []
    if (can.length) {
      const a = yield* this.ask({ kind: 'attackers', player: ap, options: can.map(o => o.id), mustAttack: must })
      chosen = Array.isArray(a) ? (a as number[]).filter(id => can.some(o => o.id === id)) : []
      for (const m of must) if (!chosen.includes(m)) chosen.push(m)
      chosen = [...new Set(chosen)]
    }
    if (!chosen.length) { this.combat = null; this.step = 'endcombat'; return }
    for (const id of chosen) { const o = this.get(id)!; if (!this.has(o, 'vigilance')) this.tap(o, 'attack') }
    this.combat.attackers = chosen
    this.players[ap].attackedThisTurn = true
    if (chosen.some(id => this.hasSub(this.get(id)!, 'Hero'))) this.players[ap].attackedWithHero = true
    this.say(`${this.players[ap].name} attacca con ${chosen.map(id => this.def(this.get(id)!).name).join(', ')}`)
    this.pushFx({ t: 'attack', attackers: chosen, player: ap })
    this.emit({ t: 'attacks', attackers: chosen, player: ap })
    yield* this.priorityRound()
    if (this.winner !== null) return
    // bloccanti
    this.step = 'blockers'
    this.pushFx({ t: 'step', step: 'blockers', active: ap, turn: this.turnNo })
    const attackers = this.combat.attackers.map(id => this.get(id)).filter((o): o is Obj => !!o && o.zone === 'battlefield')
    const blockersOpts = this.creatures(dp).map(b => ({ blocker: b.id, canBlock: attackers.filter(a => this.canBlock(b, a)).map(a => a.id) })).filter(x => x.canBlock.length)
    if (attackers.length && blockersOpts.length) {
      const ans = yield* this.ask({ kind: 'blockers', player: dp, attackers: attackers.map(a => a.id), options: blockersOpts })
      const pairs = Array.isArray(ans) ? (ans as unknown[]).filter((x): x is [number, number] => Array.isArray(x) && x.length === 2) : []
      const used = new Set<number>()
      for (const [b, a] of pairs) {
        if (used.has(b)) continue
        const opt = blockersOpts.find(o => o.blocker === b)
        if (!opt || !opt.canBlock.includes(a)) continue
        used.add(b)
        const l = this.combat.blocks.get(a) ?? []
        l.push(b); this.combat.blocks.set(a, l)
      }
      // minaccia: un solo bloccante non basta
      for (const [a, bl] of [...this.combat.blocks]) if (bl.length === 1 && this.has(this.get(a)!, 'menace')) this.combat.blocks.delete(a)
      for (const [a, bl] of this.combat.blocks) {
        this.combat.blocked.add(a)
        for (const b of bl) { this.pushFx({ t: 'block', blocker: b, attacker: a }); this.emit({ t: 'blocks', blocker: b, attacker: a }) }
      }
      if (this.combat.blocks.size) this.say(`${this.players[dp].name} blocca: ${[...this.combat.blocks].map(([a, bl]) => `${bl.map(b => this.def(this.get(b)!).name).join(' + ')} su ${this.def(this.get(a)!).name}`).join('; ')}`)
    }
    yield* this.priorityRound()
    if (this.winner !== null) return
    // danno
    const all = () => [...this.combat!.attackers, ...[...this.combat!.blocks.values()].flat()].map(id => this.get(id)).filter((o): o is Obj => !!o && o.zone === 'battlefield')
    if (all().some(o => this.has(o, 'first strike') || this.has(o, 'double strike'))) {
      this.step = 'firststrike'
      this.pushFx({ t: 'step', step: 'firststrike', active: ap, turn: this.turnNo })
      yield* this.combatDamage(true)
      this.combat.firstStrikeDone = true
      yield* this.priorityRound()
      if (this.winner !== null) return
    }
    if (this.combat) {
      this.step = 'damage'
      this.pushFx({ t: 'step', step: 'damage', active: ap, turn: this.turnNo })
      yield* this.combatDamage(false)
      yield* this.priorityRound()
      if (this.winner !== null) return
    }
    this.step = 'endcombat'
    this.pushFx({ t: 'step', step: 'endcombat', active: ap, turn: this.turnNo })
    yield* this.priorityRound()
    this.combat = null
  }

  private *combatDamage(first: boolean): Gen<void> {
    const cb = this.combat!
    const dealsNow = (o: Obj) => {
      const fs = this.has(o, 'first strike'), ds = this.has(o, 'double strike')
      if (first) return fs || ds
      if (!cb.firstStrikeDone) return true
      return ds || !cb.dealtFirst.has(o.id)
    }
    // Kingpin: solo le creature con costituzione maggiore della forza assegnano danno pari alla costituzione
    const amount = (o: Obj) => { const [p, t] = this.pt(o); return Math.max(0, this.flags(o).assignByToughness && t > p ? t : p) }
    const hits: { src: Obj; to: Target; n: number }[] = []
    for (const aid of cb.attackers) {
      const a = this.get(aid)
      if (!a || a.zone !== 'battlefield' || !this.isCreature(a) || !dealsNow(a)) continue
      if (first) cb.dealtFirst.add(a.id)
      let rem = amount(a)
      if (rem <= 0) continue
      const bl = (cb.blocks.get(aid) ?? []).map(id => this.get(id)).filter((b): b is Obj => !!b && b.zone === 'battlefield' && this.isCreature(b))
      if (!cb.blocked.has(aid)) { hits.push({ src: a, to: { kind: 'player', p: cb.defender }, n: rem }); continue }
      if (!bl.length) { if (this.has(a, 'trample')) hits.push({ src: a, to: { kind: 'player', p: cb.defender }, n: rem }); continue }
      const dt = this.has(a, 'deathtouch'), tr = this.has(a, 'trample')
      // danno letale: tiene conto del danno già assegnato in questo passo (510.1c-d)
      const already = (b: Obj) => hits.filter(h => h.to.kind === 'obj' && h.to.id === b.id).reduce((s, h) => s + h.n, 0)
      const lethalOf = (b: Obj) => dt ? 1 : Math.max(0, this.toughness(b) - b.damage - already(b))
      const info = bl.map(b => ({ id: b.id, lethal: lethalOf(b) }))
      // ripartizione automatica di riferimento: letale a ciascuno nell'ordine, il resto all'ultimo (o al giocatore con travolgere)
      const auto: number[] = []
      let r = rem
      info.forEach((b, i) => { const give = i === info.length - 1 && !tr ? r : Math.min(r, b.lethal); auto.push(give); r -= give })
      if (tr) auto.push(r)
      let split = auto
      // regole attuali (510.1c): l'attaccante divide il danno come vuole tra i bloccanti; con travolgere va al giocatore solo l'eccedenza oltre il letale per tutti
      const choice = bl.length > 1 || (tr && rem > info[0].lethal)
      if (choice) {
        const ans = yield* this.ask({ kind: 'assignDamage', player: a.controller, attacker: a.id, amount: rem, blockers: info, trample: tr, defender: cb.defender })
        const v = Array.isArray(ans) ? (ans as number[]).map(n => Math.max(0, Math.floor(Number(n) || 0))) : []
        const want = tr ? info.length + 1 : info.length
        const ok = v.length === want && v.reduce((s, n) => s + n, 0) === rem && (!tr || v[info.length] === 0 || info.every((b, i) => v[i] >= b.lethal))
        if (ok) split = v
      }
      info.forEach((b, i) => { if (split[i] > 0) hits.push({ src: a, to: { kind: 'obj', id: b.id }, n: split[i] }) })
      if (tr && split[info.length] > 0) hits.push({ src: a, to: { kind: 'player', p: cb.defender }, n: split[info.length] })
    }
    for (const [aid, bl] of cb.blocks) {
      const a = this.get(aid)
      if (!a || a.zone !== 'battlefield') continue
      for (const bid of bl) {
        const b = this.get(bid)
        if (!b || b.zone !== 'battlefield' || !this.isCreature(b) || !dealsNow(b)) continue
        if (first) cb.dealtFirst.add(b.id)
        const n = amount(b)
        if (n > 0) hits.push({ src: b, to: { kind: 'obj', id: aid }, n })
      }
    }
    for (const h of hits) this.dealDamage(h.src, h.to, h.n, true)
  }

  /* ================= turno ================= */
  *runStep(step: Step): Gen<void> {
    this.step = step
    this.pushFx({ t: 'step', step, active: this.active, turn: this.turnNo })
    this.emit({ t: 'step', step, active: this.active })
    if (step === 'end') {
      for (const d of this.delayed.filter(d => d.when === 'nextEnd' && d.turn <= this.turnNo)) {
        this.delayed.splice(this.delayed.indexOf(d), 1)
        this.pending.push({ src: d.src, controller: d.controller, ev: { t: 'step', step: 'end', active: this.active }, tr: { label: d.label, on: 'step', effect: d.effect } })
      }
    }
    if (step === 'upkeep') {
      for (const d of this.delayed.filter(d => d.when === 'nextUpkeep' && d.turn < this.turnNo)) {
        this.delayed.splice(this.delayed.indexOf(d), 1)
        this.pending.push({ src: d.src, controller: d.controller, ev: { t: 'step', step: 'upkeep', active: this.active }, tr: { label: d.label, on: 'step', effect: d.effect } })
      }
    }
    yield* this.priorityRound()
  }

  *takeTurn(ap: PlayerId, extra = false): Gen<void> {
    this.turnNo++
    this.active = ap
    this.turnFlags = {}
    if (this.controlTurn && this.controlTurn.pending && this.controlTurn.of === ap) { this.controlTurn.turn = this.turnNo; this.controlTurn.pending = false }
    this.turnStarted[ap] = this.turnNo
    // Kang the Conqueror: "During that turn, power-up abilities can't be activated" — vale per tutti i giocatori
    if (extra && this.players[ap].mem.extraNoPowerUp) { this.turnFlags.noPowerUp = true; this.players[ap].mem.extraNoPowerUp = false }
    for (const pl of this.players) { pl.landsPlayed = 0; pl.drawsThisTurn = 0; pl.discardsThisTurn = 0; pl.attackedThisTurn = false; pl.attackedWithHero = false; pl.heroEnteredThisTurn = false }
    for (const o of this.battlefield()) o.activatedThisTurn = {}
    this.say(`— Turno ${this.turnNo}: ${this.players[ap].name} —`)
    // stappa
    this.step = 'untap'
    this.pushFx({ t: 'step', step: 'untap', active: ap, turn: this.turnNo })
    for (const o of this.battlefield(ap)) {
      if (!o.tapped) continue
      if ((o.counters.stun ?? 0) > 0) { this.removeCounters(o, 'stun', 1); continue }
      this.untap(o)
    }
    yield* this.runStep('upkeep'); if (this.winner !== null) return
    this.step = 'draw'
    if (!(this.turnNo === 1)) yield* this.draw(ap, 1)
    yield* this.runStep('draw'); if (this.winner !== null) return
    // Saghe: segnalino sapere dopo la pesca
    this.step = 'main1'
    for (const o of this.battlefield(ap)) if (this.hasSub(o, 'Saga')) this.addCounters(o, 'lore', 1)
    yield* this.runStep('main1'); if (this.winner !== null) return
    this.extraCombats = 0
    yield* this.combatPhase(); if (this.winner !== null) return
    while (this.extraCombats > 0) { this.extraCombats--; yield* this.combatPhase(); if (this.winner !== null) return }
    yield* this.runStep('main2'); if (this.winner !== null) return
    yield* this.runStep('end'); if (this.winner !== null) return
    // pulizia
    this.step = 'cleanup'
    const pl = this.players[ap]
    if (pl.hand.length > 7) yield* this.discard(ap, pl.hand.length - 7, 'Fine turno: scarta fino a 7 carte')
    for (const o of this.battlefield()) { o.damage = 0; o.deathtouched = false }
    this.eot = this.eot.filter(e => e.until === 'whileSource')
    for (const fn of this.cleanupFns.splice(0)) fn()
    this.delayedTriggers = this.delayedTriggers.filter(d => d.untilTurn === undefined || d.untilTurn > this.turnNo)
    if (this.controlTurn && this.controlTurn.turn === this.turnNo) this.controlTurn = null
    this.mayPlays = this.mayPlays.filter(m => !m.thisTurnOnly && m.untilTurn > this.turnNo)
    yield* this.stateBased()
  }

  /* ================= partita ================= */
  *mulligans(): Gen<void> {
    for (const p of [this.starting, this.opp(this.starting)] as PlayerId[]) {
      const pl = this.players[p]
      // London (103.5): si può rifare finché si vuole; alla settima volta la mano resterebbe vuota, quindi si tiene per forza
      for (let taken = 0; taken <= 7; taken++) {
        this.drawNow(p, 7)
        pl.drawsThisTurn = 0
        const keep = taken >= 7 ? true : !!(yield* this.ask({ kind: 'mulligan', player: p, hand: [...pl.hand], taken }))
        if (keep) {
          if (taken > 0) {
            const a = yield* this.ask({ kind: 'bottom', player: p, hand: [...pl.hand], n: taken })
            let ids = Array.isArray(a) ? (a as number[]).filter(id => pl.hand.includes(id)) : []
            ids = [...new Set(ids)].slice(0, taken)
            while (ids.length < taken) ids.push(pl.hand.find(id => !ids.includes(id))!)
            for (const id of ids) this.moveTo(this.objs.get(id)!, 'library', { bottom: true })
          }
          pl.mulligans = taken
          // si racconta: se no il mulligan dell'avversario non si vede
          if (taken > 0) this.say(`${pl.name} fa mulligan${taken > 1 ? ` ${taken} volte` : ''}: tiene ${7 - taken} carte`)
          break
        }
        for (const id of [...pl.hand]) this.moveTo(this.objs.get(id)!, 'library', { bottom: true })
        this.shuffle(p)
      }
    }
    // Quicksilver: può iniziare in campo
    for (const p of [this.starting, this.opp(this.starting)] as PlayerId[]) {
      for (const o of this.zoneObjs(p, 'hand')) {
        if (this.script(o).startInPlay && (yield* this.yesNo(p, `Iniziare la partita con ${this.def(o).name} in campo?`, o))) this.moveTo(o, 'battlefield', { controller: p })
      }
    }
    this.pending = []
  }

  *run(): Gen<void> {
    yield* this.mulligans()
    let ap = this.starting
    for (let guard = 0; guard < 200 && this.winner === null; guard++) {
      yield* this.takeTurn(ap)
      if (this.winner !== null) break
      while (this.extraTurns.length && this.winner === null) {
        const p = this.extraTurns.shift()!
        yield* this.takeTurn(p, true)
      }
      ap = this.opp(ap)
    }
    if (this.winner === null) { this.winner = 'draw'; this.pushFx({ t: 'end', winner: 'draw' }) }
  }
}

export const sameTarget = (a: Target, b: Target) => a.kind === b.kind && (a.kind === 'player' ? a.p === (b as { p: PlayerId }).p : (a as { id: number }).id === (b as { id: number }).id)

export const stepName = (s: Step) => ({
  untap: 'Stap', upkeep: 'Mantenimento', draw: 'Pescata', main1: 'Prima fase principale', begincombat: 'Inizio combattimento', attackers: 'Attaccanti',
  blockers: 'Bloccanti', firststrike: 'Danno dell\'attacco improvviso', damage: 'Danno da combattimento', endcombat: 'Fine combattimento', main2: 'Seconda fase principale',
  end: 'Sottofase finale', cleanup: 'Pulizia',
} as Record<Step, string>)[s]

export type { ManaAbility }
