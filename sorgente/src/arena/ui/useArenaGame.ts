/* Arena · controllore della partita.
   Tiene il Game e il generatore run(): risponde da solo alle decisioni del bot, si ferma su quelle del giocatore (0)
   e fa una pausa dopo ogni evento visibile (g.fx), così l'interfaccia può animarlo prima della mossa successiva.
   React si aggiorna da un contatore di versione (lo stato vero resta nel Game). */
import { defaultAssign, defaultOrder } from '../engine/defaults'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Game, type FxEntry } from '../engine/game'
import type { Action, Answer, Decision, PlayerId } from '../engine/types'
import { createBot } from '../ai/bot'
import { deckById, mainList } from '../data/decks'
import type { Decider } from '../tools/driver'
import { momentHold } from './moments/data'
import { bigHold } from './bigrules'

export type Setup = { me: string; opp: string; seed: number }
export type ArenaError = { msg: string; seed: number; fatal: boolean }
export type StopMode = 'smart' | 'all'

export const who = (d: Decision) => ((d as Decision & { by?: PlayerId }).by ?? d.player) as PlayerId

/* risposta di ripiego se il bot sbaglia: la più prudente per ogni tipo di decisione */
export function safeAnswer(d: Decision): Answer {
  switch (d.kind) {
    case 'priority': return { a: 'pass' }
    case 'mulligan': return true
    case 'bottom': return d.hand.slice(0, d.n)
    case 'targets': case 'choose': return d.options.slice(0, d.min).map(o => o.id)
    case 'yesno': return false
    case 'number': return d.min
    case 'attackers': return d.mustAttack
    case 'blockers': return []
    case 'order': return defaultOrder(d)
    case 'assignDamage': return defaultAssign(d)
  }
}

/* quanto aspettare (ms) dopo un gruppo di eventi, perché le animazioni si vedano */
function pace(fx: FxEntry[], bot: boolean): number {
  let ms = 0, big = 0
  for (const f of fx) big = Math.max(big, bigHold(f))   // giocata grossa (BigPlay): prende il posto dei momenti firmati
  for (const f of fx) {
    if (!big) ms = Math.max(ms, momentHold(f))   // momenti firmati dei mazzi (moments/): entrata di un eroe chiave, magia simbolo
    switch (f.t) {
      case 'cast': case 'ability': ms = Math.max(ms, bot ? 1050 : 650); break
      case 'damage': ms = Math.max(ms, 1350); break
      case 'attack': ms = Math.max(ms, 950); break
      case 'block': ms = Math.max(ms, 650); break
      case 'zone':
        if (f.to === 'battlefield') ms = Math.max(ms, bot ? 600 : 380)
        else if (f.from === 'battlefield') ms = Math.max(ms, 650)
        else if (f.to === 'graveyard' || f.to === 'exile') ms = Math.max(ms, 300)
        break
      case 'life': ms = Math.max(ms, 550); break
      case 'counter': case 'buff': ms = Math.max(ms, 420); break
      case 'resolve': ms = Math.max(ms, f.countered ? 850 : 300); break
      case 'step': if (f.step === 'untap') ms = Math.max(ms, 900); break
      case 'reveal': ms = Math.max(ms, 1500); break
    }
  }
  // l'avversario: ogni sua mossa vera resta in scena abbastanza da leggerla (nuvoletta) e da sentire il colpo
  if (bot && fx.some(f => f.t === 'cast' || f.t === 'ability' || f.t === 'attack' || (f.t === 'zone' && f.to === 'battlefield'))) ms = Math.max(ms, 1600)
  // le mosse dell'avversario restano in scena il 50% in più: si fa in tempo a leggerle e a capirle
  return Math.max(big, Math.min(bot ? 2600 : 1700, ms) * (bot ? 1.5 : 1))
}


/* le risposte vere a velocità istantanea: istantanei e lampo, abilità delle tue carte.
   Non contano le pedine da sacrificare (Indizio, Cibo, Tesoro): si possono usare nel tuo turno, ma non sono un motivo per fermarsi */
export function responses(g: Game, d: Extract<Decision, { kind: 'priority' }>): Action[] {
  const me = d.player
  return d.actions.filter(a => {
    if (a.a === 'cast') {
      // una magia che fa male (rimozione, danno, rimbalzo) conta solo se può colpire qualcosa dell'avversario:
      // Dark Deed senza creature avversarie potrebbe bersagliare solo le tue, quindi non è un motivo per fermarsi
      const o = g.objs.get(a.obj)
      const sp = o ? g.script(o).spell : undefined
      const role = sp?.ai?.role
      if (!o || !sp?.targets?.length || !(role === 'removal' || role === 'burn' || role === 'bounce')) return true
      return sp.targets.some(spec => g.candidates(spec, me, o).some(t => t.kind === 'player' ? t.p !== me : g.objs.get(t.id)?.controller !== me))
    }
    if (a.a !== 'activate') return false
    const o = g.objs.get(a.obj), ab = o && g.abilitiesOf(o)[a.ability]
    return !!ab && !ab.mana && !(o!.token && ab.cost.sacSelf)
  })
}

export class ArenaController {
  g: Game
  setup: Setup
  pending: Decision | null = null
  error: ArenaError | null = null
  version = 0
  stopMode: StopMode = 'smart'
  passUntilTurn = -1            // "passa fino al prossimo turno": turno oltre il quale si torna a fermarsi
  speed = 1                      // moltiplicatore delle pause
  private it: Generator<Decision, void, Answer>
  private cur: IteratorResult<Decision, void>
  private bot: Decider
  private seenFx = 0
  private timer = 0
  private dead = false
  private subs = new Set<() => void>()
  private lastAuto = ''

  constructor(setup: Setup) {
    this.setup = setup
    const a = deckById(setup.me)!, b = deckById(setup.opp)!
    this.g = new Game({ seed: setup.seed, decks: [mainList(a), mainList(b)], deckIds: [a.id, b.id], names: ['Tu', b.name], human: [0] })
    this.bot = createBot(1, { deckId: b.id, oppDeckId: a.id, seed: setup.seed + 1 })
    this.it = this.g.run()
    this.seenFx = 0
    this.cur = { done: false, value: undefined as unknown as Decision }
    try { this.cur = this.it.next() } catch (e) { this.fail(e, true) }
  }
  start() { this.dead = false; if (!this.pending) this.schedule(this.version ? 60 : 350) }

  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  getVersion = () => this.version
  private bump() { this.version++; this.subs.forEach(f => f()) }
  dispose() { this.dead = true; clearTimeout(this.timer) }

  get done() { return !!this.cur.done || this.g.winner !== null || (!!this.error && this.error.fatal) }

  private fail(e: unknown, fatal: boolean) {
    const msg = e instanceof Error ? (e.stack ?? e.message) : String(e)
    console.error('[arena] errore', 'seed', this.setup.seed, e)
    this.error = { msg: msg.split('\n').slice(0, 4).join('\n'), seed: this.setup.seed, fatal }
  }
  dismissError() { if (this.error && !this.error.fatal) { this.error = null; this.bump() } }

  private schedule(ms: number) {
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => this.pump(), Math.round(ms * this.speed))
  }

  private feed(a: Answer) {
    try { this.cur = this.it.next(a) } catch (e) { this.fail(e, true); this.cur = { done: true, value: undefined } }
  }

  /* fermarsi su una priorità del giocatore? */
  private wantsStop(d: Extract<Decision, { kind: 'priority' }>): boolean {
    const g = this.g, me = who(d)
    if (this.stopMode === 'all') return true
    const top = g.stack[g.stack.length - 1]
    const oppTop = !!top && top.controller !== me
    // si può rispondere davvero? un istantaneo, una carta con lampo o un'abilità che non sia di mana
    const canRespond = responses(g, d).length > 0
    if (oppTop) return canRespond                                    // l'avversario ha lanciato o attivato qualcosa: ci fermiamo se possiamo rispondere
    if (this.passUntilTurn >= 0) { if (g.turnNo <= this.passUntilTurn) return false; this.passUntilTurn = -1 }
    if (top) return false                                            // in pila c'è roba nostra: la lasciamo risolvere
    const mine = g.active === me
    // carte esiliate che scadono a fine turno (Jessica Jones, Daredevil…) e che si possono giocare adesso: ci si ferma sempre
    if (d.actions.some(a => (a.a === 'cast' || a.a === 'land') && (() => { const o = g.objs.get(a.obj); const mp = o && o.zone !== 'hand' ? g.mayPlayOf(me, o) : undefined; return !!mp && mp.untilTurn <= g.turnNo })())) return true
    if (mine) return g.step === 'main1' || g.step === 'main2'
    // turno avversario: dopo che ha attaccato, dopo i blocchi, e alla sua sottofase finale se abbiamo un istantaneo
    const key = `${g.turnNo}:${g.step}`
    if (!canRespond) return false
    // con qualcosa da giocare a velocità istantanea: all'inizio del suo combattimento, dopo gli attacchi, dopo i blocchi e alla sua sottofase finale
    if (g.step === 'begincombat' || g.step === 'end' || ((g.step === 'attackers' || g.step === 'blockers') && g.combat?.attackers.length)) { if (this.lastAuto === key) return false; this.lastAuto = key; return true }
    return false
  }

  /* avanza finché serve una scelta del giocatore o una pausa per le animazioni */
  private pump() {
    if (this.dead) return
    for (let guard = 0; guard < 4000; guard++) {
      if (this.cur.done || this.g.winner !== null || this.error?.fatal) { this.pending = null; this.bump(); return }
      const d = this.cur.value as Decision
      const bot = who(d) !== 0
      // eventi nuovi da animare?
      const fresh = this.g.fx.filter(f => f.seq > this.seenFx)
      if (fresh.length) {
        this.seenFx = fresh[fresh.length - 1].seq
        const ms = pace(fresh, bot)
        if (ms > 0) { this.pending = null; this.bump(); this.schedule(ms); return }
      }
      if (!bot) {
        if (d.kind === 'priority' && !this.wantsStop(d)) { this.feed({ a: 'pass' }); continue }
        this.pending = d
        this.bump()
        return
      }
      let a: Answer
      try { a = this.bot(this.g, d) } catch (e) { this.fail(e, false); a = safeAnswer(d) }
      if (a === undefined || a === null) a = safeAnswer(d)
      this.feed(a)
    }
    // troppe decisioni di fila senza pause: si lascia respirare il browser
    this.bump(); this.schedule(0)
  }

  answer(a: Answer) {
    if (!this.pending || this.done) return
    this.pending = null
    this.feed(a)
    this.pump()
  }
  pass() { this.answer({ a: 'pass' } as Action) }
  passTurn() {
    this.passUntilTurn = this.g.turnNo
    if (this.pending?.kind === 'priority') this.pass()
  }
  /* l'animazione in corso è finita o è stata saltata (tocco): si riparte subito invece di aspettare tutta la pausa */
  hurry() { if (!this.dead && !this.pending && !this.done) this.schedule(0) }
  setStopMode(m: StopMode) { this.stopMode = m; this.bump() }
  concede() {
    if (this.done) return
    if (this.pending?.kind === 'priority') { this.answer({ a: 'concede' }); return }
    this.g.players[0].lost = true; this.g.winner = 1; this.pending = null; this.bump()
  }
}

/* aggancio React: un controllore per partita (il genitore rimonta con una key nuova per una partita nuova) */
export function useArenaGame(setup: Setup) {
  const [ctl] = useState(() => new ArenaController(setup))
  useEffect(() => {
    ctl.start()
    if (import.meta.env.DEV) (window as unknown as { __arena?: ArenaController }).__arena = ctl   // per i collaudi nel browser
    return () => ctl.dispose()
  }, [ctl])
  const version = useSyncExternalStore(ctl.subscribe, ctl.getVersion)
  return { ctl, g: ctl.g, version }
}
