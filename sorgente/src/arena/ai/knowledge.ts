/* Arena bot · what the bot "knows" about cards: roles (from the card's ai hint, the deck profiles and the Oracle text),
   damage/pump numbers parsed from the text, and how to tell harmful effects from beneficial ones. Pure functions, cached. */
import type { Activated, AiHint, CardDef } from '../engine/types'
import { PROFILES, type CardRole, type DeckProfile } from './profiles'

export type Role = CardRole | 'pump' | 'bounce' | 'tempo'
export const HARM_ROLES: Role[] = ['removal', 'burn', 'bounce', 'tempo']
export const HELP_ROLES: Role[] = ['pump', 'trick', 'protect']

/* ---------- names: profiles key double-faced cards as "Front // Back" ---------- */
const FACE_KEY = new Map<string, string>()
for (const pr of Object.values(PROFILES)) {
  const keys = [...Object.keys(pr.roles), ...Object.keys(pr.priority), ...pr.keyCards]
  for (const k of keys) if (k.includes(' // ')) for (const f of k.split(' // ')) FACE_KEY.set(f, k)
}
export const pkey = (name: string) => FACE_KEY.get(name) ?? name
export const sameCard = (a: string, b: string) => pkey(a) === pkey(b)

/* all profile roles for a card name, from any deck (decklists are public on the site) */
const ROLE_CACHE = new Map<string, Set<Role>>()
export function profileRoles(name: string): Set<Role> {
  const k = pkey(name)
  let r = ROLE_CACHE.get(k)
  if (r) return r
  r = new Set<Role>()
  for (const pr of Object.values(PROFILES)) for (const x of pr.roles[k] ?? []) r.add(x)
  ROLE_CACHE.set(k, r)
  return r
}
export const deckOfCard = (name: string): string[] => {
  const k = pkey(name)
  return Object.values(PROFILES).filter(p => k in p.roles || k in p.priority).map(p => p.id)
}

/* ---------- Oracle text parsing ---------- */
export type TextInfo = {
  roles: Set<Role>
  dmg: number            // "deals N damage" (0 = none)
  minus: number          // "-N/-N"
  pump: [number, number] // "+P/+T"
  powerDamage: number    // 1 = "damage equal to its power" / fights, 2 = twice its power
  destroy: boolean
  exile: boolean
  flicker: boolean       // exile your own creature and return it
  counter: boolean
  keywordsGranted: string[]
  draws: number
}
const TEXT_CACHE = new Map<string, TextInfo>()
const NUM: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, x: 3 }

export function parseText(text: string): TextInfo {
  const hit = TEXT_CACHE.get(text)
  if (hit) return hit
  const t = text.toLowerCase().replace(/\([^)]*\)/g, '')
  const roles = new Set<Role>()
  const dm = /deals? (\d+) damage/.exec(t)
  const dmg = dm ? +dm[1] : 0
  const mm = /gets -(\d+)\/-(\d+)/.exec(t)
  const minus = mm ? +mm[2] : 0
  const pm = /gets \+(\d+)\/\+(\d+)/.exec(t)
  let pump: [number, number] = pm ? [+pm[1], +pm[2]] : [0, 0]
  if (/\+1\/\+1 counter on target/.test(t)) pump = [pump[0] + 1, pump[1] + 1]
  if (/double target creature's power/.test(t)) pump = [Math.max(pump[0], 3), Math.max(pump[1], 3)]
  const powerDamage = /twice its power/.test(t) ? 2 : /fights|damage equal to (its|his|her) power/.test(t) ? 1 : 0
  const destroy = /destroy target/.test(t)
  const flicker = /exile (up to one )?target creature you control/.test(t) && /return/.test(t)
  const exile = !flicker && /exile (up to one )?target (creature|nonland|tapped|nontoken)/.test(t)
  const counter = /counter target (spell|.*spell)/.test(t)
  const kwg: string[] = []
  for (const k of ['double strike', 'first strike', 'indestructible', 'hexproof', 'lifelink', 'deathtouch', 'flying', 'trample', 'vigilance'])
    if (new RegExp(`gains? [^.]*${k}`).test(t)) kwg.push(k)
  const drm = /draws? (a|one|two|three|four|x) cards?/.exec(t)
  const draws = drm ? NUM[drm[1]] ?? 1 : 0
  if (counter) roles.add('counter')
  if (dmg && /(any target|target creature|target attacking|to target)/.test(t)) roles.add('burn')
  if (destroy || exile || minus || powerDamage || /second from the top|on the bottom/.test(t)) roles.add('removal')
  if (/return (one or two )?target nonland permanents? to (its|their) owners?'? hands?/.test(t)) roles.add('bounce')
  if (pump[0] || pump[1] || kwg.length) roles.add('pump')
  if (kwg.includes('hexproof') || kwg.includes('indestructible') || flicker) roles.add('protect')
  if (draws) roles.add('draw')
  if (/create .*token/.test(t)) roles.add('token')
  const info: TextInfo = { roles, dmg, minus, pump, powerDamage, destroy, exile, flicker, counter, keywordsGranted: kwg, draws }
  TEXT_CACHE.set(text, info)
  return info
}

/* hint role → our role */
export const hintRoles = (h?: AiHint): Role[] => {
  if (!h?.role) return []
  const r = h.role
  if (r === 'pump') return ['pump']
  return [r as Role]
}

export type CardKnow = TextInfo & {
  def: CardDef
  instant: boolean        // instant or flash
  permanent: boolean
  creature: boolean
  hint?: AiHint
  spellHint?: AiHint
  harmful: boolean
  helpful: boolean
}
const KNOW = new Map<string, CardKnow>()
export function know(def: CardDef, scriptAi?: AiHint, spellAi?: AiHint): CardKnow {
  const k = def.name
  const hit = KNOW.get(k)
  if (hit) return hit
  const ti = parseText(def.text)
  const roles = new Set<Role>(ti.roles)
  for (const r of profileRoles(def.name)) roles.add(r)
  for (const r of hintRoles(spellAi)) roles.add(r)
  for (const r of hintRoles(scriptAi)) roles.add(r)
  const permanent = def.types.some(t => ['Creature', 'Artifact', 'Enchantment', 'Planeswalker', 'Battle', 'Land'].includes(t))
  const res: CardKnow = {
    ...ti, roles, def,
    instant: def.types.includes('Instant') || def.keywords.includes('flash'),
    permanent, creature: def.types.includes('Creature'),
    hint: scriptAi, spellHint: spellAi,
    harmful: HARM_ROLES.some(r => roles.has(r)),
    helpful: HELP_ROLES.some(r => roles.has(r)),
  }
  KNOW.set(k, res)
  return res
}

export function abilityRoles(ab: Activated): Set<Role> {
  const r = new Set<Role>(hintRoles(ab.ai))
  const l = ab.label.toLowerCase()
  if (/equipaggia/.test(l)) r.add('pump')
  if (/danni|danno|distruggi|esilia|combatte/.test(l)) r.add('removal')
  if (/pesca|peschi|trama|indaga/.test(l)) r.add('draw')
  if (/pedina|crea/.test(l)) r.add('token')
  return r
}

/* ---------- polarity of a targeting prompt (Italian prompts written by the card scripts, plus English text) ---------- */
export type Polarity = 'harm' | 'help' | 'unknown'
export function promptPolarity(prompt: string): Polarity {
  const p = prompt.toLowerCase()
  if (/neutralizza|da neutralizzare/.test(p)) return 'harm'
  if (/stappa/.test(p)) return 'help'
  if (/\btua\b|\btuo\b|\btue\b|\btuoi\b|che controlli/.test(p) && !/avversari/.test(p)) return 'help'
  if (/avversari|in difesa|distruggi|esilia una creatura|danni|danno|combattere|-\d\/-\d|subisce|tappa una|non può bloccare|perde/.test(p)) return 'harm'
  if (/\btua\b|\btuo\b|\btue\b|\btuoi\b|che controlli|\+\d|segnalin|anti-malocchio|indistruttibil|riprendi|equipaggia|attaccare|pesca|guadagna|indaga|trama|dal (tuo )?cimitero/.test(p)) return 'help'
  return 'unknown'
}
export function rolesPolarity(roles: Set<Role>): Polarity {
  const h = HARM_ROLES.some(r => roles.has(r)), b = HELP_ROLES.some(r => roles.has(r)) || roles.has('draw')
  if (h && !b) return 'harm'
  if (b && !h) return 'help'
  return 'unknown'
}

/* ---------- profiles ---------- */
export const profile = (id?: string): DeckProfile | undefined => (id ? PROFILES[id] : undefined)
export function guessDeck(seen: Iterable<string>): string | undefined {
  const score = new Map<string, number>()
  for (const n of seen) {
    const decks = deckOfCard(n)
    if (!decks.length) continue
    for (const d of decks) score.set(d, (score.get(d) ?? 0) + 1 / decks.length)
  }
  let best: string | undefined, bs = 0
  for (const [d, s] of score) if (s > bs) { bs = s; best = d }
  return bs >= 1.5 ? best : undefined
}
