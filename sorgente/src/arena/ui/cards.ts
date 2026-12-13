/* Arena · da oggetti del motore a immagini e testi per l'interfaccia. */
import { img, slug } from '../../data'
import type { Game } from '../engine/game'
import type { Obj, Step } from '../engine/types'
import { deckById } from '../data/decks'
import { THEMES } from '../../decks/themes'
import type { Theme } from '../../decks/types'
import type { CSSProperties } from 'react'

export const BACK = img('card-back')
const NO_ART = new Set<string>()
/* pedine il cui nome nel motore non coincide con l'immagine del set */
const ALIAS: Record<string, string> = { robot: 'robot-villain' }
const art = (s: string) => ALIAS[s] ?? s

/* slug dell'immagine della faccia visibile */
export function faceSlug(g: Game, o: Obj): string {
  if (o.isCopy) return art(slug(o.isCopy.name))
  if (o.transformed && o.def.back) return slug(o.def.name) + '-back'
  return art(slug(g.def(o).name))
}
export const hasArt = (s: string) => !NO_ART.has(s)
/* facce da mostrare nello zoom (le bifronti con entrambe) */
export function zoomFaces(o: Obj): string[] {
  const s = art(slug(o.isCopy?.name ?? o.def.name))
  return o.def.back && !o.isCopy ? [s, s + '-back'] : [s]
}

export const themeOf = (id: string): Theme => deckById(id)?.theme ?? THEMES[id] ?? THEMES.doom
const VAR: Record<string, string> = { bg: 'bg', bg2: 'bg2', surface: 'surface', surface2: 'surface2', line: 'line', line2: 'line2', red: 'red', red2: 'red2', redDeep: 'red-deep', gold: 'gold', gold2: 'gold2', arc: 'arc', arc2: 'arc2' }
/* variabili CSS del tema di un mazzo, da mettere su un contenitore */
export function themeVars(id: string, only?: string[]): CSSProperties {
  const t = themeOf(id) as unknown as Record<string, string>
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(t)) if (VAR[k] && (!only || only.includes(k))) out['--' + VAR[k]] = v
  return out as CSSProperties
}

export const STEP_SHORT: Record<Step, string> = {
  untap: 'Stap', upkeep: 'Mantenim.', draw: 'Pescata', main1: 'Princ. 1', begincombat: 'Inizio comb.', attackers: 'Attacco',
  blockers: 'Blocchi', firststrike: 'Attacco improvviso', damage: 'Danni', endcombat: 'Fine comb.', main2: 'Princ. 2', end: 'Finale', cleanup: 'Pulizia',
}
export const PHASES: { k: string; label: string; steps: Step[] }[] = [
  { k: 'beg', label: 'Inizio', steps: ['untap', 'upkeep', 'draw'] },
  { k: 'm1', label: 'Princ. 1', steps: ['main1'] },
  { k: 'cb', label: 'Combatt.', steps: ['begincombat', 'attackers', 'blockers', 'firststrike', 'damage', 'endcombat'] },
  { k: 'm2', label: 'Princ. 2', steps: ['main2'] },
  { k: 'end', label: 'Fine', steps: ['end', 'cleanup'] },
]

const COUNTER_IT: Record<string, string> = { '+1/+1': '+1/+1', shield: 'Scudo', stun: 'Stordim.', finality: 'Finalità', lore: 'Sapere', plan: 'Piano', 'double strike': 'Doppio attacco', '-1/-1': '-1/-1' }
export const counterLabel = (k: string) => COUNTER_IT[k] ?? k

/* il turno contato come a Magic, in coppia: il tuo e quello dell'avversario fanno lo stesso turno */
export const round = (turnNo: number) => Math.max(1, Math.ceil(turnNo / 2))
