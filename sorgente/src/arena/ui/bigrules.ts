/* Arena · «giocate grosse»: quali esiti di una magia o abilità meritano l'animazione in grande (BigPlay.tsx).
   Dati puri (niente React): li usa anche il controllore della partita per allungare la pausa (bigHold).
   Si guarda solo l'evento fx 'outcome' (esito di ciò che si è risolto dalla pila): terre, creature lanciate normalmente,
   combattimento e danni piccoli non passano mai di qui, così l'animazione resta rara e conta.
   Regole (la prima che vale):
   · summon — una creatura NON pedina messa in campo da un effetto (rianimare, cercare e mettere in campo, Vision Quest...)
              con forza ≥ 4, oppure ≥ 3 segnalini +1/+1, oppure rapidità e forza ≥ 3
   · wipe   — 3 o più creature lasciano il campo
   · army   — 3 o più pedine creatura, o pedine per forza totale ≥ 6 (da un'abilità innescata: almeno 4 pedine)
   · pump   — 4+ segnalini +1/+1 su una creatura; oppure, da una magia o abilità attivata, +4 di forza a una creatura
              o 3+ creature per +6 di forza in tutto (un innesco ripetuto come l'attacco di Captain America non conta)
   · trasformazioni: no (hanno già il loro momento firmato)
   · life   — un giocatore guadagna o perde 6 o più punti vita */
import type { FxEntered, FxEntry, FxPumped } from '../engine/game'

export type Outcome = Extract<FxEntry, { t: 'outcome' }>
export type BigKind = 'summon' | 'wipe' | 'army' | 'pump' | 'life'
export type Big = {
  kind: BigKind
  f: Outcome
  star?: FxEntered              // summon: la creatura arrivata
  tokens?: FxEntered[]          // army
  pump?: FxPumped               // pump: la creatura più cresciuta
  team?: number                 // pump: quante creature sono cresciute
  dead?: number                 // wipe: creature uscite
  who?: number; dl?: number     // life: giocatore e variazione
}

/* durata piena (ms, a velocità 1): magia in grande, esito, assestamento sul campo */
export const BIG_T = { cast: 650, result: 1150, settle: 450 }
export const BIG_MS = BIG_T.cast + BIG_T.result + BIG_T.settle
export const BIG_MS_REDUCED = 1200

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function bigPlay(f: FxEntry): Big | null {
  if (f.t !== 'outcome') return null
  const stars = f.entered.filter(e => e.creature && !e.token && (e.p >= 4 || e.plus >= 3 || (e.haste && e.p >= 3)))
  if (stars.length) return { kind: 'summon', f, star: stars.reduce((a, b) => (b.p + b.t > a.p + a.t ? b : a)) }
  const dead = f.removed.filter(r => r.creature).length
  if (dead >= 3) return { kind: 'wipe', f, dead }
  // le abilità innescate che si ripetono (entra in campo, attacca...) contano solo quando sono davvero enormi
  const trig = f.kind === 'trigger'
  const toks = f.entered.filter(e => e.creature && e.token)
  if (toks.length >= (trig ? 4 : 3) || (!trig && toks.length && toks.reduce((n, e) => n + e.p, 0) >= 6)) return { kind: 'army', f, tokens: toks }
  const up = f.pumped.filter(p => p.p > p.p0 || p.plus > 0)
  if (up.length) {
    const best = up.reduce((a, b) => (b.p - b.p0 > a.p - a.p0 ? b : a))
    const total = up.reduce((n, p) => n + Math.max(0, p.p - p.p0), 0)
    if (best.plus >= 4 || (!trig && (best.p - best.p0 >= 4 || (up.length >= 3 && total >= 6)))) return { kind: 'pump', f, pump: best, team: up.length }
  }
  let who = -1, dl = 0
  f.life.forEach((d, i) => { if (Math.abs(d) > Math.abs(dl)) { who = i; dl = d } })
  if (Math.abs(dl) >= 6) return { kind: 'life', f, who, dl }
  return null
}

/* pausa che il controllore concede dopo l'evento (a velocità 1; il controllore moltiplica per la sua velocità) */
export function bigHold(f: FxEntry): number {
  if (f.t !== 'outcome' || !bigPlay(f)) return 0
  return reduced() ? BIG_MS_REDUCED : BIG_MS + 150
}
