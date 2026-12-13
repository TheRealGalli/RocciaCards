/* Arena · audio: ricette degli effetti per tipo di mossa, colorate dal profilo del mazzo (stili/<stile>.ts).
   Una ricetta base per tipo (sotto), poi il profilo può aggiungere un tocco firmato (`extra`) o sostituirla (`replace`).
   Prima scelta: le one-shot registrate (sfxBank.ts, SFX.md): strati di campioni per tipo (SBASE qui sotto, `samples` nei
   profili). La sintesi resta il ripiego finché i file non sono pronti o se mancano: stili/index.ts avvolge ogni ricetta.

   Regole di mix dei colpi (stanno sopra la musica, che si abbassa da sola: DUCK):
   - attacco netto (click/rumore di 3–10 ms) + corpo intonato + coda breve: il colpo si sente subito e poi lascia spazio;
   - rumori acuti brevi (≤ 0,15 s) e filtrati: niente sibili lunghi fra 2 e 5 kHz, che stancano dopo cento mosse;
   - la potenza (k, 0,3..2; da ArenaFX arriva 0,5..1,3) cambia la FORMA, non solo il volume: più corpo, più grave,
     coda più lunga e filtro più aperto; il guadagno cresce meno che in proporzione (pw()). */
import { arp, bell, boom, noise, st, tone, type Voice } from './synth'
import { playLayers, type SLayer } from './sfxBank'

export const SFX_KINDS = ['cast', 'resolve', 'countered', 'etb', 'attack', 'block', 'damage', 'die', 'exile', 'counter', 'lifegain', 'lifeloss', 'reveal', 'land', 'token'] as const
export type SfxKind = (typeof SFX_KINDS)[number]
/** flight: la carta giocata vola al suo posto (il soffio cresce e arriva a terra dopo FLIGHT_LAND_S) */
export const UI_KINDS = ['pick', 'drop', 'cancel', 'deny', 'button', 'select', 'flight'] as const
export type UiKind = (typeof UI_KINDS)[number]
/** secondi fra l'inizio del volo di una carta (ArenaFX, mossa 'summon': 0,85 s × 0,72) e il suo arrivo */
export const FLIGHT_LAND_S = 0.6

export type Recipe = (v: Voice, p: Profile, power: number) => void
export type Profile = {
  /** tonica del mazzo in Hz (la stessa della musica, intorno alla 3ª ottava) */
  root: number
  /** forma d'onda di base */
  wave: OscillatorType
  /** accordo firma in semitoni sopra la tonica (per campane, arpeggi, vita) */
  chord: number[]
  /** rumore di base */
  noise: 'white' | 'pink' | 'brown'
  /** rapporto FM dei metalli (non intero = metallo, intero = campana) */
  metal: number
  /** saturazione 0..1 */
  grit: number
  /** mandata al riverbero 0..1 */
  space: number
  /** passa-basso generale (Hz): mazzi scuri / lo-fi più bassi */
  bright: number
  /** bitcrush su tutto (Ultron) */
  crush?: number
  /** peso dei tonfi 0..1.5 */
  weight: number
  extra?: Partial<Record<SfxKind, Recipe>>
  replace?: Partial<Record<SfxKind, Recipe>>
  /** id dello stile (lo mette stili/index.ts): dice quale pacco di campioni scaricare */
  id?: string
  /** strati di campioni per tipo (sostituiscono SBASE per quel tipo); id del pacco del mazzo o `c-*` del pacco comune */
  samples?: Partial<Record<SfxKind, SLayer[]>>
}

/* ---------- campioni: gli strati di base (pacco `comune`) ---------- */

/** danno: tre gradini per potenza (medio, pesante, letale con il kick Trillium) */
export const DMG: SLayer[] = [{ id: 'c-impact', max: 0.6 }, { id: 'c-impact-heavy', min: 0.6, max: 0.9 }, { id: 'c-lethal', min: 0.9 }]
export const SBASE: Record<SfxKind, SLayer[]> = {
  cast: [{ id: 'c-cast' }],
  resolve: [{ id: 'c-resolve', g: 0.9 }],
  countered: [{ id: 'c-countered' }],
  etb: [{ id: 'c-land', g: 0.85 }, { id: 'c-resolve', g: 0.45, at: 0.03 }],
  attack: [{ id: 'c-whoosh', g: 0.8 }, { id: 'c-impact', at: 0.17, g: 0.75 }],
  block: [{ id: 'c-block' }],
  damage: DMG,
  die: [{ id: 'c-die' }],
  exile: [{ id: 'c-exile' }],
  counter: [{ id: 'c-counter' }],
  lifegain: [{ id: 'c-lifegain' }],
  lifeloss: [{ id: 'c-lifeloss' }],
  reveal: [{ id: 'c-reveal' }],
  land: [{ id: 'c-land' }],
  token: [{ id: 'c-token' }, { id: 'c-card', g: 0.6 }],
}

/** prova i campioni per un tipo di mossa: prima gli strati del mazzo, poi quelli comuni; false = usa la sintesi */
export function playKind(v: Voice, p: Profile, kind: SfxKind, k: number): boolean {
  const style = p.id ?? 'menu', x = pw(k), g = gk(k)
  if (playLayers(v, style, p.root, p.samples?.[kind], x, g)) return true
  return playLayers(v, style, p.root, SBASE[kind], x, g)
}
const ui1 = (v: Voice, p: Profile, id: string, g = 1, rate?: number) => playLayers(v, p.id ?? 'menu', p.root, [{ id, g, rate }], 0.5, 1)

/** quanto abbassare la musica sotto ogni tipo di effetto (0..1) e per quanto (s) */
export const DUCK: Record<SfxKind, [number, number]> = {
  cast: [0.25, 0.35], resolve: [0.15, 0.25], countered: [0.3, 0.4], etb: [0.2, 0.3], attack: [0.3, 0.4], block: [0.25, 0.3],
  damage: [0.45, 0.5], die: [0.35, 0.5], exile: [0.3, 0.45], counter: [0.08, 0.15], lifegain: [0.15, 0.3], lifeloss: [0.25, 0.35],
  reveal: [0.2, 0.5], land: [0.08, 0.15], token: [0.12, 0.2],
}

/* ---------- attrezzi comuni (anche per gli stili/) ---------- */

/** potenza della ricetta (k 0,3..2) → 0..1 (0 = colpo leggero, 1 = il più forte che manda ArenaFX) */
export const pw = (k: number) => Math.max(0, Math.min(1, (k - 0.5) / 0.8))
/** guadagno che cresce meno della potenza: i colpi forti sono più pieni, non solo più forti */
export const gk = (k: number) => 0.62 + 0.5 * pw(k)

/** click d'attacco: rumore di pochi millisecondi (il «tac» che rende un colpo netto); hp alto = più secco */
export function click(v: Voice, o: { g: number; hp?: number; lp?: number; d?: number; delay?: number; pan?: number }) {
  noise(v, { d: o.d ?? 0.012, a: 0.0008, g: o.g, color: 'white', hp: o.hp ?? 1200, lp: o.lp ?? 9000, delay: o.delay, pan: o.pan })
}

/** soffio d'aria: rumore passa-banda che scorre da `from` a `to` Hz e cresce verso la fine (`swell` 0..1 = quota di salita) */
export function whoosh(v: Voice, o: { d: number; g: number; from: number; to: number; swell?: number; q?: number; color?: 'white' | 'pink' | 'brown'; pan?: number; rev?: number; delay?: number }) {
  const sw = Math.max(0.05, Math.min(0.95, o.swell ?? 0.6))
  noise(v, { d: o.d * (1 - sw), a: o.d * sw, g: o.g, color: o.color ?? 'pink', bp: o.from, bp2: o.to, q: o.q ?? 1.1, pan: o.pan, rev: o.rev, delay: o.delay })
}

/** tonfo con battente: seno che cade + click filtrato; `drive` per i mazzi ruvidi */
export function thump(v: Voice, o: { f?: number; f2?: number; d: number; g: number; drive?: number; delay?: number; rev?: number; tick?: number; tickHp?: number }) {
  boom(v, { f: o.f ?? 150, f2: o.f2 ?? 45, d: o.d, g: o.g, delay: o.delay, drive: o.drive, rev: o.rev })
  if ((o.tick ?? 0.3) > 0) click(v, { g: o.g * (o.tick ?? 0.3), hp: o.tickHp ?? 1500, lp: 6000, delay: o.delay })
}

/** sbriciolamento: piccole raffiche di rumore a intervalli irregolari (fissi: sempre uguali) */
export function crumble(v: Voice, o: { n: number; g: number; lp: number; delay?: number; spread?: number; color?: 'white' | 'pink' | 'brown' }) {
  const gaps = [0, 0.037, 0.081, 0.112, 0.16, 0.197, 0.251, 0.29, 0.338, 0.402]
  for (let i = 0; i < Math.min(o.n, gaps.length); i++) {
    noise(v, { d: 0.025 + (i % 3) * 0.012, a: 0.001, g: o.g * (1 - i / (o.n + 2)), color: o.color ?? 'pink', bp: o.lp * (0.5 + (i % 4) * 0.18), q: 1.5, delay: (o.delay ?? 0) + gaps[i] * (o.spread ?? 1), pan: ((i * 37) % 7 - 3) * 0.1 })
  }
}

const f = (p: Profile, s: number) => st(p.root, s)
const c3 = (p: Profile) => p.chord.slice(0, 3)

export const BASE: Record<SfxKind, Recipe> = {
  // lancio: carica che sale (forma del mazzo, filtro che si apre) + soffio, chiusa da una scintilla breve
  cast(v, p, k) {
    const x = pw(k), g = gk(k)
    tone(v, { f: f(p, 0), f2: f(p, 24), glide: 0.3, type: p.wave, a: 0.02, d: 0.3, g: 0.13 * g, lp: 800, lp2: 2600 + 2400 * x, q: 2.2, drive: p.grit, rev: p.space * 0.6 })
    whoosh(v, { d: 0.32, g: 0.07 * g, from: 450, to: 3200 + 1500 * x, swell: 0.75, q: 1.4, color: p.noise === 'brown' ? 'pink' : p.noise, rev: p.space * 0.5 })
    bell(v, { f: f(p, 24), ratio: 2, index: 0.9, d: 0.22, g: 0.04 * g, delay: 0.29, rev: p.space })
  },
  // risolve: scintilla di campane sull'accordo firma, posata su un tonfo morbido
  resolve(v, p, k) {
    const g = gk(k)
    arp(v, f(p, 12), c3(p), 0.035, (fr, delay, i) => bell(v, { f: fr, ratio: 2, index: 1.1, d: 0.45, g: 0.06 * g, delay, pan: (i - 1) * 0.3, rev: p.space }))
    boom(v, { f: f(p, 12), f2: f(p, 0), d: 0.12, g: 0.1 * g * p.weight })
  },
  // neutralizzata: scarica che cade e si strozza, campana stonata, tonfo
  countered(v, p, k) {
    const g = gk(k)
    tone(v, { f: f(p, 31), f2: f(p, -5), glide: 0.26, type: 'square', d: 0.28, g: 0.075 * g, lp: 3500, lp2: 250, drive: 0.4 })
    noise(v, { d: 0.18, g: 0.09 * g, color: 'white', lp: 5000, lp2: 200 })
    bell(v, { f: f(p, 18), ratio: 1.414, index: 2.5, d: 0.25, g: 0.04 * g, delay: 0.03 })
    thump(v, { f: 120, f2: 48, d: 0.2, g: 0.26 * g * p.weight, delay: 0.22, tick: 0.2 })
  },
  // entra in campo: la carta arriva in volo (soffio breve che si chiude), tonfo, accordo che si accende
  etb(v, p, k) {
    const x = pw(k), g = gk(k)
    whoosh(v, { d: 0.07, g: 0.07 * g, from: 2400, to: 500, swell: 0.55, q: 0.9, color: 'pink' })
    thump(v, { f: f(p, 12), f2: f(p, -12), d: 0.18 + 0.1 * x, g: 0.28 * g * p.weight, drive: p.grit * 0.5, delay: 0.035, tick: 0.35 })
    arp(v, f(p, 12), c3(p), 0.028, (fr, delay, i) => tone(v, { f: fr, type: 'triangle', a: 0.004, d: 0.32, g: 0.045 * g, delay: 0.06 + delay, pan: (i - 1) * 0.25, rev: p.space }))
  },
  // attacco: fendente d'aria + ringhio, e il colpo che arriva
  attack(v, p, k) {
    const x = pw(k), g = gk(k)
    whoosh(v, { d: 0.24, g: 0.16 * g, from: 300, to: 2600 + 1200 * x, swell: 0.7, q: 1, color: p.noise === 'brown' ? 'pink' : p.noise, rev: p.space * 0.3 })
    tone(v, { f: f(p, -12), f2: f(p, -5), glide: 0.18, type: 'sawtooth', a: 0.03, d: 0.2, g: 0.08 * g, lp: 700 + 500 * x, drive: p.grit })
    thump(v, { f: 130, f2: 50, d: 0.1 + 0.08 * x, g: 0.18 * g * p.weight, delay: 0.17, tick: 0.25 })
  },
  // blocco: urto metallico (FM inarmonico, due parziali) + click + tonfo
  block(v, p, k) {
    const g = gk(k)
    bell(v, { f: f(p, 12), ratio: p.metal, index: 3, d: 0.22, g: 0.1 * g, rev: p.space * 0.5 })
    bell(v, { f: f(p, 19) * 1.01, ratio: p.metal * 1.13, index: 2, d: 0.12, g: 0.05 * g, pan: 0.2 })
    click(v, { g: 0.22 * g, hp: 2000, lp: 7000, d: 0.02 })
    boom(v, { f: 160, f2: 70, d: 0.12, g: 0.24 * g * p.weight })
  },
  // danno: battente, tonfo pieno, crepa breve; con la potenza il tonfo scende e si allunga, la crepa si apre
  damage(v, p, k) {
    const x = pw(k), g = gk(k)
    click(v, { g: 0.3 * g, hp: 1000, lp: 5000 + 3000 * x, d: 0.008 })
    boom(v, { f: 175, f2: 42 - 6 * x, d: 0.24 + 0.26 * x, g: 0.4 * g * p.weight, drive: 0.3 + p.grit })
    noise(v, { d: 0.07 + 0.07 * x, g: 0.14 * g, color: 'white', hp: 900, lp: 5000 + 2500 * x, lp2: 1200, rev: p.space * 0.4 })
    tone(v, { f: f(p, 7), f2: f(p, -5), glide: 0.14, type: p.wave, d: 0.15, g: 0.05 * g, lp: 1800, drive: p.grit })
    if (x > 0.55) boom(v, { f: 70, f2: 34, d: 0.35 + 0.3 * x, g: 0.16 * (x - 0.4) * p.weight, delay: 0.02 })
  },
  // muore: discesa e sbriciolamento
  die(v, p, k) {
    const x = pw(k), g = gk(k)
    tone(v, { f: f(p, 12), f2: f(p, -12), glide: 0.5, type: p.wave, a: 0.01, d: 0.55, g: 0.09 * g, lp: 2200, lp2: 200, drive: p.grit, rev: p.space * 0.5 })
    thump(v, { f: 110, f2: 45, d: 0.16, g: 0.16 * g * p.weight, tick: 0.15 })
    crumble(v, { n: 5 + Math.round(3 * x), g: 0.07 * g, lp: 2200, delay: 0.1, color: p.noise === 'white' ? 'pink' : p.noise })
  },
  // esiliata: risucchio d'aria che sale e svanisce in alto, con un «pop» di chiusura
  exile(v, p, k) {
    const g = gk(k)
    whoosh(v, { d: 0.5, g: 0.11 * g, from: 400, to: 5000, swell: 0.85, q: 1.3, color: 'pink', rev: p.space * 0.8 })
    tone(v, { f: f(p, 12), f2: f(p, 36), glide: 0.45, type: 'sine', a: 0.38, d: 0.12, g: 0.05 * g, rev: p.space * 0.8 })
    bell(v, { f: f(p, 36), ratio: 2, index: 0.5, d: 0.18, g: 0.03 * g, delay: 0.46, rev: p.space })
  },
  // segnalino: pizzico breve verso l'alto
  counter(v, p, k) {
    const g = gk(k)
    tone(v, { f: f(p, 19), f2: f(p, 24), glide: 0.035, type: 'triangle', d: 0.09, g: 0.065 * g })
    click(v, { g: 0.04 * g, hp: 3000, lp: 8000, d: 0.006 })
  },
  // vita guadagnata: arpeggio di campane maggiore su un respiro caldo
  lifegain(v, p, k) {
    const g = gk(k)
    arp(v, f(p, 12), [0, 4, 7, 12], 0.06, (fr, delay, i) => bell(v, { f: fr, ratio: 2, index: 0.8, d: 0.45, g: 0.055 * g, delay, pan: (i - 1.5) * 0.25, rev: p.space + 0.1 }))
    tone(v, { f: f(p, 0), type: 'sine', a: 0.08, d: 0.4, g: 0.05 * g, rev: p.space })
  },
  // vita persa: pulsazione grave con tremolo
  lifeloss(v, p, k) {
    const g = gk(k)
    tone(v, { f: f(p, -12), type: 'sine', a: 0.01, d: 0.34, g: 0.2 * g, vib: [9, 40] })
    tone(v, { f: f(p, -9), type: 'triangle', a: 0.01, d: 0.3, g: 0.07 * g, lp: 800 })
    thump(v, { f: 90, f2: 45, d: 0.12, g: 0.12 * g * p.weight, tick: 0.12 })
  },
  // rivelate: un respiro d'accordo che si apre, con un luccichio in cima
  reveal(v, p, k) {
    const g = gk(k)
    c3(p).forEach((s, i) => tone(v, { f: f(p, s), type: p.wave, a: 0.32, d: 0.55, hold: 0.1, g: 0.032 * g, lp: 600, lp2: 3200, detune: (i - 1) * 8, pan: (i - 1) * 0.4, rev: p.space + 0.2 }))
    bell(v, { f: f(p, 24 + (p.chord[1] ?? 7)), ratio: 3, index: 0.6, d: 0.35, g: 0.025 * g, delay: 0.3, rev: p.space + 0.2 })
  },
  // terra: tonfo di legno (colpo passa-banda) e polvere
  land(v, p, k) {
    const g = gk(k)
    boom(v, { f: 115, f2: 55, d: 0.12, g: 0.2 * g * p.weight })
    noise(v, { d: 0.035, a: 0.001, g: 0.07 * g, color: 'pink', bp: 750, q: 2.5 })
    noise(v, { d: 0.12, a: 0.01, g: 0.04 * g, color: 'brown', lp: 700, delay: 0.015 })
  },
  // pedina: pop
  token(v, p, k) {
    const g = gk(k)
    tone(v, { f: f(p, 12), f2: f(p, 31), glide: 0.045, type: 'sine', d: 0.08, g: 0.1 * g })
    click(v, { g: 0.05 * g, hp: 2500, lp: 8000, d: 0.01 })
    boom(v, { f: 220, f2: 110, d: 0.06, g: 0.08 * g * p.weight, delay: 0.005 })
  },
}

/** suoni dell'interfaccia: brevi e discreti, intonati sulla tonica del mazzo */
export const UI: Record<UiKind, Recipe> = {
  pick(v, p) { if (ui1(v, p, 'c-pick', 0.8)) return; click(v, { g: 0.03, hp: 2500, lp: 7000, d: 0.006 }); tone(v, { f: f(p, 12), f2: f(p, 19), glide: 0.05, type: 'triangle', d: 0.07, g: 0.05 }) },
  drop(v, p) { if (ui1(v, p, 'c-drop')) return; boom(v, { f: 140, f2: 70, d: 0.08, g: 0.15 }); click(v, { g: 0.05, hp: 2000, lp: 6000, d: 0.01 }); tone(v, { f: f(p, 7), type: 'triangle', d: 0.06, g: 0.025, delay: 0.01 }) },
  cancel(v, p) { if (ui1(v, p, 'c-pick', 0.6, 0.8)) return; tone(v, { f: f(p, 19), f2: f(p, 12), glide: 0.06, type: 'triangle', d: 0.07, g: 0.04 }) },
  deny(v, p) { if (ui1(v, p, 'c-deny')) return; tone(v, { f: 150, type: 'square', d: 0.06, g: 0.045, lp: 800 }); tone(v, { f: 140, type: 'square', d: 0.08, g: 0.045, lp: 800, delay: 0.09 }) },
  button(v, p) { if (ui1(v, p, 'c-tick')) return; click(v, { g: 0.05, hp: 3000, lp: 8000, d: 0.01 }); tone(v, { f: 1700, type: 'sine', d: 0.025, g: 0.022 }) },
  select(v, p) { if (ui1(v, p, 'c-card')) return; tone(v, { f: f(p, 12), type: 'triangle', d: 0.12, g: 0.05 }); tone(v, { f: f(p, 19), type: 'triangle', d: 0.16, g: 0.04, delay: 0.05 }) },
  // volo della carta giocata: soffio che cresce fino all'arrivo (FLIGHT_LAND_S), dove parte l'etb (campione c-flight: culmine a 0,6 s)
  flight(v, p) {
    if (ui1(v, p, 'c-flight')) return
    whoosh(v, { d: FLIGHT_LAND_S + 0.04, g: 0.06, from: 600, to: 2200, swell: 0.9, q: 0.9, color: 'pink', rev: p.space * 0.5 })
    tone(v, { f: f(p, 12), f2: f(p, 24), glide: FLIGHT_LAND_S, type: 'sine', a: FLIGHT_LAND_S * 0.8, d: 0.08, g: 0.018, rev: p.space * 0.5 })
  },
}
