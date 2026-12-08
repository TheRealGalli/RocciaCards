/* Modello del "motore": trasforma una Scene (decks/types.ts) in unità con posizione fissa sul tavolo
   e in "atti" già risolti e validati. Tutto ciò che non torna (slug sconosciuti, passi malformati) viene saltato.
   Coordinate: un piano virtuale W×H (px) inclinato in 3D; ogni Box è centrato in (x, y).
   Scene "da partita vera" (turno, terre, mani, vite…): il modello simula anche lo stato di gioco atto per atto. */
import type { Scene, SceneStep } from '../decks/types'

export const W = 1100, H = 660
export type Box = { x: number; y: number; w: number; h: number }
export type Kind = 'card' | 'their' | 'token'
export type Side = 'noi' | 'opp'
export type Unit = {
  key: string; slug: string; kind: Kind; box: Box
  side: Side
  born: number          // -1 = già in campo a inizio scena, altrimenti indice dell'atto che la fa entrare
  order: number         // ordine di ingresso iniziale
  rest: number          // piccola rotazione "a riposo"
  from?: string         // pedine: unità sorgente
  tokIdx?: number       // pedine: indice dentro il loro atto
  name?: string
  flipOf?: string       // retro di una carta bifronte: chiave del fronte (stessa posizione)
  chips: number         // segnalini totali ricevuti nella scena
  tapped0?: boolean     // già tappata a inizio scena
  spell?: boolean       // magia: lanciata resta "in pila" al centro, poi va al cimitero
}
export type Act =
  | { do: 'enter'; u: string; note?: string; flip?: string }
  | { do: 'tap'; u: string; note?: string }
  | { do: 'counter'; u: string; n: number; base: number; note?: string }
  | { do: 'buff'; u: string; text: string; stat: boolean; idx: number; note?: string }
  | { do: 'hit'; from: string; to: string; n: number; back?: number; note?: string }
  | { do: 'life'; who: Side; n: number; from?: string; note?: string }   // from: chi la causa (per il raggio verso la vita avversaria)
  | { do: 'draw'; n: number; base: number; note?: string }
  | { do: 'token'; u: string[]; note?: string }
  | { do: 'destroy'; u: string; flip?: string; bounce?: boolean; note?: string }   // bounce: rientra più avanti nella scena (esilio/rimbalzo)
  | { do: 'copy'; u: string; note?: string }
  | { do: 'mana'; n: number; base: number; note?: string }
  /* partita vera */
  | { do: 'turn'; who: Side; n: number; note?: string }                          // n = numero del turno che comincia
  | { do: 'land'; who: Side; idx: number; note?: string }                        // idx = posto della nuova terra nella fila
  | { do: 'cast'; u?: string; who: Side; cost: number; lands: number[]; reveal?: boolean; note?: string }  // lands = terre che tappa; reveal = mostrata dalla mano senza lancio
  | { do: 'pay'; who: Side; n: number; lands: number[]; from?: string; note?: string }
  | { do: 'attack'; u: string; vig: boolean; until: number; note?: string }       // until = atto che chiude il combattimento (-1 = mai)
  | { do: 'block'; u: string; on: string; until: number; note?: string }
  | { do: 'untap'; u: string; note?: string }
  | { do: 'bin'; u: string; note?: string }

/** stato di gioco dopo un atto (st[0] = inizio scena, st[i + 1] = dopo l'atto i) */
export type GState = { turn: number; who: Side; hand: { noi: number; opp: number }; lands: { noi: boolean[]; opp: boolean[] } }
export type Game = {
  vs: string; who0: Side; life0: { noi: number; opp: number }
  st: GState[]
  landMax: { noi: number; opp: number }; handMax: { noi: number; opp: number }
  hand: { noi: Box; opp: Box }; grave: { noi: Box; opp: Box }; landRow: { noi: Box; opp: Box }
}

export type Prep = {
  title: string; line: string; result: string
  units: Unit[]; acts: Act[]
  draws: number; pips: number; lives: boolean
  oppBox: Box; usBox: Box; pile: Box
  mana: { x: number; y: number }   // angolo in alto a sinistra della riserva di mana (passo 'mana')
  game: Game | null
  len: number        // battute: intro + atti + risultato
}

/* Durata (s, a velocità 1) di ogni battuta. */
export const DUR: Record<string, number> = {
  intro: 1.0, enter: 1.05, tap: 0.7, counter: 0.9, buff: 0.85, hit: 1.15, life: 0.8, draw: 0.95, token: 1.0, destroy: 1.0, copy: 1.0, mana: 0.8, result: 1.1, flip: 1.1,
  turn: 1.1, land: 0.8, cast: 1.2, reveal: 1.0, pay: 0.75, attack: 0.9, block: 0.9, untap: 0.6, bin: 0.8,
}

const str = (v: unknown): v is string => typeof v === 'string' && v.length > 0
const num = (v: unknown, d: number, lo: number, hi: number) => { const n = typeof v === 'number' && isFinite(v) ? Math.round(v) : d; return Math.max(lo, Math.min(hi, n)) }
const side = (v: unknown, d: Side): Side => (v === 'noi' || v === 'opp' ? v : d)
const STAT = /^\d+\s*\/\s*\d+$/
const TOKEN_REF = ['enter', 'tap', 'counter', 'buff', 'destroy', 'copy', 'cast', 'reveal', 'attack', 'block', 'untap', 'bin'] as const
const GAME_STEPS = new Set(['turn', 'land', 'cast', 'reveal', 'pay', 'attack', 'block', 'untap', 'bin'])

/* geometria del tavolo "da partita" */
const G_OUR_Y = 368, G_OPP_Y = 140, G_STACK: Box = { x: 560, y: 252, w: 124, h: 173 }
export const LAND = { w: 46, h: 64, step: 60, x0: 200 }

export function prepScene(sc: Scene, seed = 0): Prep | null {
  if (!sc || typeof sc !== 'object') return null
  const raw: SceneStep[] = Array.isArray(sc.steps) ? sc.steps.filter(s => s && typeof s === 'object') : []
  const ours = [...new Set((Array.isArray(sc.ours) ? sc.ours : []).filter(str))]
  const theirs = [...new Set((Array.isArray(sc.theirs) ? sc.theirs : []).filter(str))].filter(s => !ours.includes(s))
  const game = ['vs', 'turn', 'who', 'lands', 'oppLands', 'life', 'hand', 'oppHand', 'tapped', 'landsTapped', 'oppLandsTapped'].some(k => (sc as Record<string, unknown>)[k] != null)
    || raw.some(s => GAME_STEPS.has(String(s.do)))

  // slug usati solo come immagine di pedina: non occupano un posto in campo
  const asCard = new Set<string>()
  raw.forEach(s => {
    const r = s as Record<string, unknown>
    if ((TOKEN_REF as readonly string[]).includes(String(r.do)) && str(r.card)) asCard.add(r.card)
    if (r.do === 'hit') { if (str(r.from)) asCard.add(r.from); if (str(r.to)) asCard.add(r.to) }
    if (r.do === 'block' && str(r.on)) asCard.add(r.on)
  })
  const tokOnly = new Set(raw.filter(s => s.do === 'token' && str((s as { card?: unknown }).card)).map(s => (s as { card: string }).card).filter(c => ours.includes(c) && !asCard.has(c)))

  // carte bifronte: destroy X seguito subito da enter X-back -> il retro prende il posto del fronte
  const flipBack = new Map<string, string>()   // back slug -> front slug
  raw.forEach((s, i) => {
    const n = raw[i + 1]
    if (s.do === 'destroy' && n?.do === 'enter' && str(s.card) && n.card === s.card + '-back') flipBack.set(n.card, s.card)
  })
  // magie: lanciate e poi mandate al cimitero -> niente posto in campo, stanno in pila
  const spells = new Set<string>()
  raw.forEach((s, i) => {
    if ((s.do !== 'cast' && s.do !== 'reveal') || !str(s.card)) return
    if (s.do === 'reveal' || raw.slice(i + 1).some(n => n.do === 'bin' && (n as { card?: unknown }).card === s.card)) spells.add(s.card)
  })
  const castBy = new Map<string, Side>()
  raw.forEach(s => { if ((s.do === 'cast' || s.do === 'reveal') && str(s.card) && !castBy.has(s.card)) castBy.set(s.card, side(s.who, theirs.includes(s.card) ? 'opp' : 'noi')) })

  const field = ours.filter(s => !tokOnly.has(s) && !flipBack.has(s) && !spells.has(s)).slice(0, 7)
  const oppField = theirs.filter(s => !spells.has(s)).slice(0, 5)
  const units: Unit[] = []
  const byKey = new Map<string, Unit>()
  const rnd = (i: number) => { const v = Math.sin((i + seed * 13.7) * 91.17) * 43758.5; return v - Math.floor(v) }
  const tapped0 = new Set(Array.isArray(sc.tapped) ? sc.tapped.filter(str) : [])
  const n = field.length
  const cw = game ? (n <= 4 ? 140 : n === 5 ? 132 : n === 6 ? 124 : 112) : n <= 4 ? 176 : n === 5 ? 152 : 128
  const ch = cw * 680 / 488, gap = game ? 16 : n <= 5 ? 26 : 16, cx = game ? 540 : W / 2
  field.forEach((s, i) => {
    const x = cx + (i - (n - 1) / 2) * (cw + gap)
    const u: Unit = { key: 'o:' + s, slug: s, kind: 'card', side: 'noi', box: { x, y: game ? G_OUR_Y : 352, w: cw, h: ch }, born: -1, order: i, rest: (rnd(i) - 0.5) * 3, chips: 0, tapped0: tapped0.has(s) || undefined }
    units.push(u); byKey.set(u.key, u)
  })
  flipBack.forEach((front, back) => {
    const f = byKey.get('o:' + front)
    if (!f || !ours.includes(back)) return
    const u: Unit = { ...f, key: 'o:' + back, slug: back, flipOf: f.key, born: 999, chips: 0 }
    units.push(u); byKey.set(u.key, u)
  })
  const tx = game || oppField.length > 2 ? oppField.map((_, i) => 560 + (i - (oppField.length - 1) / 2) * 124) : oppField.length === 1 ? [790] : [300, 800]
  oppField.forEach((s, i) => {
    const u: Unit = { key: 't:' + s, slug: s, kind: 'their', side: 'opp', box: game ? { x: tx[i], y: G_OPP_Y, w: 108, h: 151 } : { x: tx[i], y: 112, w: oppField.length > 2 ? 104 : 112, h: oppField.length > 2 ? 145 : 156 }, born: -1, order: field.length + i, rest: (rnd(i + 9) - 0.5) * 4, chips: 0, tapped0: tapped0.has(s) || undefined }
    units.push(u); byKey.set(u.key, u)
  })
  // magie in pila: al centro del tavolo, una sopra l'altra
  ;[...spells].forEach((s, i) => {
    const opp = castBy.get(s) === 'opp' || theirs.includes(s)
    if (!ours.includes(s) && !theirs.includes(s)) return
    const u: Unit = { key: (opp ? 't:' : 'o:') + s, slug: s, kind: opp ? 'their' : 'card', side: opp ? 'opp' : 'noi', box: { ...G_STACK, x: G_STACK.x + i * 26, y: G_STACK.y + i * 10 }, born: 999, order: 0, rest: (rnd(i + 20) - 0.5) * 5, chips: 0, spell: true }
    units.push(u); byKey.set(u.key, u)
  })

  const tokens: Unit[] = []
  const tokBySlug = new Map<string, string>()
  const resolve = (s: unknown): string | null => {
    if (!str(s)) return null
    if (byKey.has('o:' + s)) return 'o:' + s
    if (byKey.has('t:' + s)) return 't:' + s
    return tokBySlug.get(s) ?? null
  }

  const acts: Act[] = []
  const entered = new Set<string>()
  // regola: una carta la cui PRIMA comparsa è enter/cast/reveal/token non parte in campo; tutte le altre sì
  const seen = new Set<string>()
  const born = (k: string, at: number) => { const u = byKey.get(k); if (u && !u.flipOf && (!seen.has(k) || u.born === 999)) u.born = at }
  const lastActor = (): string | null => {
    for (let i = acts.length - 1; i >= 0; i--) { const a = acts[i] as { u?: unknown; from?: unknown }; if (typeof a.u === 'string') return a.u; if (typeof a.from === 'string') return a.from }
    return null
  }
  let draws = 0, pips = 0, lives = game, buffIdx = 0
  for (let i = 0; i < raw.length; i++) {
    const s = raw[i] as SceneStep & Record<string, unknown>
    const note = str(s.note) ? s.note : undefined
    const at = acts.length
    switch (s.do) {
      case 'enter': {
        const k = resolve(s.card); if (!k) break
        const u = byKey.get(k)!
        if (u.flipOf) { acts.push({ do: 'enter', u: k, note, flip: u.flipOf }); entered.add(k); u.born = at; break }
        born(k, at)
        entered.add(k); acts.push({ do: 'enter', u: k, note }); break
      }
      case 'tap': { const k = resolve(s.card); if (k) acts.push({ do: 'tap', u: k, note }); break }
      case 'counter': {
        const k = resolve(s.card); if (!k) break
        const u = byKey.get(k)!, n = num(s.n, 1, 1, 10)
        acts.push({ do: 'counter', u: k, n, base: u.chips, note }); u.chips += n; break
      }
      case 'buff': {
        const k = resolve(s.card); if (!k || !str(s.text)) break
        const text = s.text.trim().slice(0, 22)
        acts.push({ do: 'buff', u: k, text, stat: STAT.test(text), idx: buffIdx++, note }); break
      }
      case 'hit': {
        const f = resolve(s.from), t = s.to === 'opp' ? 'opp' : resolve(s.to)
        if (!f || !t || f === t) break
        const n = num(s.n, 1, 0, 99)
        // combattimento: due hit consecutivi a specchio diventano uno scambio
        const nx = raw[i + 1] as Record<string, unknown> | undefined
        if (t !== 'opp' && nx?.do === 'hit' && resolve(nx.from) === t && resolve(nx.to) === f) {
          acts.push({ do: 'hit', from: f, to: t, n, back: num(nx.n, 1, 0, 99), note: note ?? (str(nx.note) ? nx.note : undefined) }); i++
        } else acts.push({ do: 'hit', from: f, to: t, n, note })
        if (t === 'opp') lives = true
        break
      }
      case 'life': {
        if (s.who !== 'noi' && s.who !== 'opp') break
        const n = num(s.n, 0, -99, 99), src = s.who === 'opp' && n < 0 ? lastActor() : null
        acts.push({ do: 'life', who: s.who, n, from: src && src !== 'opp' ? src : undefined, note }); lives = true; break
      }
      case 'draw': { const n = num(s.n, 1, 1, 6); acts.push({ do: 'draw', n, base: draws, note }); draws += n; break }
      case 'mana': { const n = Math.abs(num(s.n, 1, -8, 8)) || 1; acts.push({ do: 'mana', n, base: pips, note }); pips += n; break }
      case 'token': {
        if (!str(s.card) || !ours.includes(s.card)) break
        const n = num(s.n, 1, 1, 5), from = lastActor()
        const keys: string[] = []
        for (let j = 0; j < n; j++) {
          const key = `k:${tokens.length}`
          const u: Unit = { key, slug: s.card, kind: 'token', side: 'noi', box: game ? { x: 0, y: 535, w: 70, h: 98 } : { x: 0, y: 552, w: 82, h: 114 }, born: at, order: 0, rest: (rnd(tokens.length + 30) - 0.5) * 6, from: from ?? undefined, tokIdx: j, name: str(s.name) ? s.name.slice(0, 24) : undefined, chips: 0 }
          tokens.push(u); keys.push(key)
          if (!tokBySlug.has(s.card)) tokBySlug.set(s.card, key)
        }
        acts.push({ do: 'token', u: keys, note }); break
      }
      case 'destroy': {
        const k = resolve(s.card); if (!k) break
        const nx = raw[i + 1]
        const back = nx?.do === 'enter' && str(nx.card) && nx.card === s.card + '-back' ? resolve(nx.card) : null
        const bu = back ? byKey.get(back) : undefined
        if (back && bu?.flipOf === k) {   // carta bifronte: un solo atto "flip"
          bu.born = at; entered.add(back)
          acts.push({ do: 'destroy', u: k, flip: back, note: str(nx.note) ? nx.note : note }); i++; break
        }
        const again = raw.slice(i + 1).some(n => (n.do === 'enter' || n.do === 'cast') && resolve((n as { card?: unknown }).card) === k)
        acts.push({ do: 'destroy', u: k, bounce: again || undefined, note }); break
      }
      case 'copy': { const k = resolve(s.card); if (k) acts.push({ do: 'copy', u: k, note }); break }
      /* ---- partita vera ---- */
      case 'turn': acts.push({ do: 'turn', who: side(s.who, 'noi'), n: 0, note }); break
      case 'land': acts.push({ do: 'land', who: side(s.who, 'noi'), idx: 0, note }); break
      case 'cast': case 'reveal': {
        const k = resolve(s.card), u = k ? byKey.get(k) : undefined
        const who = side(s.who, u?.side ?? 'noi')
        if (k) { born(k, at); entered.add(k) }
        acts.push({ do: 'cast', u: k ?? undefined, who, cost: s.do === 'cast' ? num(s.cost, 0, 0, 16) : 0, lands: [], reveal: s.do === 'reveal' || undefined, note }); break
      }
      case 'pay': { const who = side(s.who, 'noi'); acts.push({ do: 'pay', who, n: num(s.n, 1, 0, 16), lands: [], from: lastActor() ?? undefined, note }); break }
      case 'attack': { const k = resolve(s.card); if (k) acts.push({ do: 'attack', u: k, vig: !!s.vig, until: -1, note }); break }
      case 'block': { const k = resolve(s.card), on = resolve(s.on); if (k && on && k !== on) acts.push({ do: 'block', u: k, on, until: -1, note }); break }
      case 'untap': { const k = resolve(s.card); if (k) acts.push({ do: 'untap', u: k, note }); break }
      case 'bin': { const k = resolve(s.card); if (k) acts.push({ do: 'bin', u: k, note }); break }
      default: break
    }
    for (const f of ['card', 'from', 'to', 'on']) { const k = resolve(s[f]); if (k) seen.add(k) }
  }
  // carte "in pila" mai lanciate: restano invisibili; quelle mai entrate restano in campo dall'inizio
  units.forEach(u => { if (u.born === 999 && !u.flipOf && !u.spell) u.born = -1 })
  // il combattimento finisce al turno successivo
  acts.forEach((a, i) => {
    if (a.do !== 'attack' && a.do !== 'block') return
    a.until = acts.findIndex((b, j) => j > i && b.do === 'turn')
  })
  // pedine: in fila sotto al campo
  const N = tokens.length
  tokens.forEach((u, j) => { u.box.x = Math.max(190, Math.min(850, W / 2 + (j - (N - 1) / 2) * (game ? 84 : 112))) })
  units.push(...tokens)
  if (!units.length && !acts.length) return null

  return {
    title: str(sc.title) ? sc.title : '', line: str(sc.line) ? sc.line : '', result: str(sc.result) ? sc.result : '',
    units, acts, draws, pips: Math.min(pips, 10), lives,
    oppBox: game ? { x: 92, y: 112, w: 130, h: 96 } : { x: 550, y: 100, w: 150, h: 120 },
    usBox: { x: 92, y: game ? 512 : 560, w: 130, h: 96 }, pile: { x: 1052, y: game ? 470 : 352, w: game ? 72 : 84, h: game ? 100 : 117 },
    mana: game ? { x: 640, y: 478 } : { x: lives ? 170 : 40, y: 575 },
    game: game ? simulate(sc, acts) : null,
    len: acts.length + 2,
  }
}

/* simula turno, mani e terre atto per atto (le terre tappate per pagare sono scelte qui, una volta sola) */
function simulate(sc: Scene, acts: Act[]): Game {
  const who0 = side(sc.who, 'noi')
  const life0 = { noi: num(sc.life?.noi, 20, -99, 999), opp: num(sc.life?.opp, 20, -99, 999) }
  // mani: se non dichiarate, quante bastano a non andare sotto zero (minimo 3)
  const need = { noi: 0, opp: 0 }, run = { noi: 0, opp: 0 }
  acts.forEach(a => {
    if (a.do === 'draw') run.noi += a.n
    if (a.do === 'cast' || a.do === 'land') { run[a.who]--; need[a.who] = Math.max(need[a.who], -run[a.who]) }
  })
  const h0 = { noi: typeof sc.hand === 'number' ? num(sc.hand, 0, 0, 12) : Math.max(3, need.noi), opp: typeof sc.oppHand === 'number' ? num(sc.oppHand, 0, 0, 12) : Math.max(3, need.opp) }
  const l0 = { noi: num(sc.lands, 0, 0, 14), opp: num(sc.oppLands, 0, 0, 14) }
  // a inizio scena le terre di chi ha il turno sono stappate; quelle dell'altro pure (si stappano nel suo turno)
  const t0 = { noi: num(sc.landsTapped, 0, 0, l0.noi), opp: num(sc.oppLandsTapped, 0, 0, l0.opp) }
  const row = (n: number, t: number) => Array.from({ length: n }, (_, j) => j >= n - t)   // le tappate in fondo alla fila
  let s: GState = { turn: num(sc.turn, 0, 0, 99), who: who0, hand: { ...h0 }, lands: { noi: row(l0.noi, t0.noi), opp: row(l0.opp, t0.opp) } }
  const st: GState[] = [s]
  const handMax = { ...h0 }, landMax = { noi: l0.noi, opp: l0.opp }
  const tapN = (row: boolean[], n: number) => { const out: number[] = []; for (let j = 0; j < row.length && out.length < n; j++) if (!row[j]) { row[j] = true; out.push(j) } return out }
  acts.forEach((a, i) => {
    const t: GState = { turn: s.turn, who: s.who, hand: { ...s.hand }, lands: { noi: [...s.lands.noi], opp: [...s.lands.opp] } }
    switch (a.do) {
      case 'turn':
        if (a.who === who0 && (s.who !== who0 || i > 0)) t.turn++
        t.who = a.who; a.n = t.turn
        t.lands[a.who] = t.lands[a.who].map(() => false)
        break
      case 'land': a.idx = t.lands[a.who].length; t.lands[a.who].push(false); t.hand[a.who] = Math.max(0, t.hand[a.who] - 1); break
      case 'cast': a.lands = tapN(t.lands[a.who], a.cost); t.hand[a.who] = Math.max(0, t.hand[a.who] - 1); break
      case 'pay': a.lands = tapN(t.lands[a.who], a.n); break
      case 'draw': t.hand.noi += a.n; break
      default: break
    }
    handMax.noi = Math.max(handMax.noi, t.hand.noi); handMax.opp = Math.max(handMax.opp, t.hand.opp)
    landMax.noi = Math.max(landMax.noi, t.lands.noi.length); landMax.opp = Math.max(landMax.opp, t.lands.opp.length)
    st.push(t); s = t
  })
  return {
    vs: str(sc.vs) ? sc.vs.slice(0, 60) : '', who0, life0, st,
    landMax, handMax: { noi: Math.min(9, handMax.noi), opp: Math.min(9, handMax.opp) },
    hand: { noi: { x: 880, y: 574, w: 88, h: 123 }, opp: { x: 960, y: 34, w: 46, h: 64 } },
    grave: { noi: { x: 1070, y: 600, w: 0, h: 0 }, opp: { x: 1070, y: 40, w: 0, h: 0 } },
    landRow: { noi: { x: 50, y: 616, w: LAND.w, h: LAND.h }, opp: { x: LAND.x0, y: 28, w: LAND.w, h: LAND.h } },
  }
}

const c01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const win = (l: number, a: number, b: number) => c01((l - a) / (b - a))
const eo = (t: number) => 1 - (1 - t) ** 3

/** spostamento di combattimento (attacco/blocco) di un'unità alla testina P: funzione pura, usata da tavolo ed effetti */
export function combatOffset(prep: Prep, k: string, P: number): { dx: number; dy: number; z: number } {
  let dx = 0, dy = 0, z = 0
  for (let i = 0; i < prep.acts.length; i++) {
    const a = prep.acts[i]
    if ((a.do !== 'attack' && a.do !== 'block') || a.u !== k) continue
    const l = c01(P - 1 - i)
    if (l <= 0) break
    const back = a.until >= 0 ? eo(win(c01(P - 1 - a.until), 0.05, 0.5)) : 0, m = eo(win(l, 0.05, 0.6)) * (1 - back)
    if (m <= 0) continue
    const u = prep.units.find(x => x.key === k)
    if (!u) continue
    const far = u.side === 'opp'
    if (a.do === 'attack') { dy += (far ? 40 : -55) * m; z += 30 * m }
    else {
      const t = prep.units.find(x => x.key === a.on)
      if (t) { dx += (t.box.x - u.box.x) * m; dy += (far ? 22 : -28) * m; z += 20 * m }
    }
  }
  return { dx, dy, z }
}

export const actDur = (a: Act | undefined, kind: 'intro' | 'result' | 'act') =>
  kind !== 'act' || !a ? DUR[kind === 'act' ? 'tap' : kind] : a.do === 'destroy' && a.flip ? DUR.flip : DUR[a.do] ?? 0.9

/* Ripiego minimo se un mazzo non ha ancora scene: la carta-motore entra e cresce. */
export function fallbackScene(e: { title: [string, string]; card: string; items: { slug: string }[] }): Scene {
  const it = e.items.slice(0, 2).map(i => i.slug).filter(s => s !== e.card)
  return {
    title: e.title.join(' '), line: '', ours: [e.card, ...it], result: e.title[1],
    steps: [{ do: 'enter', card: e.card }, ...it.flatMap(s => [{ do: 'enter' as const, card: s }, { do: 'buff' as const, card: e.card, text: '+1' }])],
  }
}
