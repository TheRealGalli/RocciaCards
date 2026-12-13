/* Arena · banca dati delle carte: testo Oracle (data/oracle.json, scaricato da Scryfall) → CardDef.
   Gli script delle carte stanno in cards/*.ts; le terre semplici (base e doppie) sono generate qui dal testo. */
import ORACLE from '../data/oracle.json'
import type { CardDef, CardScript, Color } from './types'

type Raw = {
  name: string; mana_cost?: string; cmc: number; type_line: string; oracle_text?: string; power?: string; toughness?: string
  colors?: string[]; keywords?: string[]; layout?: string
  card_faces?: { name: string; mana_cost?: string; type_line: string; oracle_text?: string; power?: string; toughness?: string }[]
}

const EVERGREEN = ['flying', 'vigilance', 'trample', 'first strike', 'double strike', 'deathtouch', 'lifelink', 'haste', 'menace', 'reach',
  'hexproof', 'indestructible', 'defender', 'flash', 'prowess']
const SUPER = ['Legendary', 'Basic', 'Snow']
const COLOR_OF: Record<string, Color> = { W: 'W', U: 'U', B: 'B', R: 'R', G: 'G' }

function splitType(line: string) {
  const [l, r = ''] = line.split(' — ')
  const words = l.split(' ').filter(Boolean)
  return { supertypes: words.filter(w => SUPER.includes(w)), types: words.filter(w => !SUPER.includes(w)), subtypes: r.split(' ').filter(Boolean) }
}

const colorsOfCost = (cost: string): Color[] => {
  const s = new Set<Color>()
  for (const m of cost.matchAll(/\{([^}]+)\}/g)) for (const ch of m[1].split('/')) if (COLOR_OF[ch]) s.add(COLOR_OF[ch])
  return [...s]
}

/* parole chiave dalla prima riga di parole chiave del testo (es. "Flying, vigilance, prowess, prowess") */
function keywordsOf(text: string): { keywords: string[]; ward?: number; prowess?: number } {
  const kws = new Set<string>()
  let ward: number | undefined, prowess = 0
  for (const rawLine of text.split('\n')) {
    const line = rawLine.replace(/\s*\([^)]*\)/g, '').trim()
    const parts = line.split(/,\s*/)
    const all = parts.every(p => EVERGREEN.includes(p.toLowerCase()) || /^ward \{\d+\}$/i.test(p))
    if (!all) continue
    for (const p of parts) {
      const k = p.toLowerCase()
      const w = /^ward \{(\d+)\}$/.exec(k)
      if (w) { ward = +w[1]; continue }
      if (k === 'prowess') prowess++
      kws.add(k)
    }
  }
  return { keywords: [...kws], ward, prowess: prowess || undefined }
}

function face(name: string, cost: string, cmc: number, typeLine: string, text: string, power?: string, toughness?: string, colors?: Color[]): CardDef {
  const t = splitType(typeLine)
  const k = keywordsOf(text)
  return {
    name, cost, cmc, ...t,
    colors: colors ?? colorsOfCost(cost),
    power: power !== undefined && power !== '*' ? +power : undefined,
    toughness: toughness !== undefined && toughness !== '*' ? +toughness : undefined,
    keywords: k.keywords, ward: k.ward, prowess: k.prowess, text,
  }
}

export const CARDS: Record<string, CardDef> = {}
for (const r of ORACLE as Raw[]) {
  if (r.card_faces && (r.layout === 'transform' || r.layout === 'modal_dfc')) {
    const [a, b] = r.card_faces
    const front = face(a.name, a.mana_cost ?? '', r.cmc, a.type_line, a.oracle_text ?? '', a.power, a.toughness)
    // la faccia posteriore ha il colore dell'indicatore: usiamo i colori della carta intera
    // colore della faccia trasformata: quello della carta più quello del costo di trasformazione (Hulk rosso-verde, Iron Man blu-rosso, Black Panther bianco-blu)
    const transformLine = (a.oracle_text ?? '').split('\n').find(l => l.includes('Transform')) ?? ''
    const backColors = [...new Set([...colorsOfCost(transformLine)])]
    const back = face(b.name, '', r.cmc, b.type_line, b.oracle_text ?? '', b.power, b.toughness, backColors.length ? backColors : front.colors)
    front.back = back
    CARDS[r.name] = front
    CARDS[a.name] = front
  } else {
    CARDS[r.name] = face(r.name, r.mana_cost ?? '', r.cmc, r.type_line, r.oracle_text ?? '', r.power, r.toughness)
  }
}

export const cardDef = (name: string): CardDef => {
  const d = CARDS[name]
  if (!d) throw new Error('Carta sconosciuta: ' + name)
  return d
}

/* ---------- pedine ---------- */
const tok = (name: string, typeLine: string, power?: number, toughness?: number, colors: Color[] = [], keywords: string[] = [], text = ''): CardDef => ({
  ...face(name, '', 0, typeLine, text), power, toughness, colors, keywords, token: true,
})
export const TOKENS: Record<string, CardDef> = {
  Villain: tok('Villain', 'Creature — Villain', 2, 1, ['B'], ['menace'], 'Menace'),
  Soldier: tok('Soldier', 'Creature — Soldier', 1, 1, ['W']),
  Insect: tok('Insect', 'Creature — Insect', 1, 1, ['G']),
  Doombot: tok('Doombot', 'Artifact Creature — Robot Villain', 3, 3),
  Robot: tok('Robot', 'Artifact Creature — Robot Villain', 2, 2),
  Wall: tok('Wall', 'Creature — Wall', 0, 4, [], ['defender'], 'Defender'),
  Leviathan: tok('Leviathan', 'Creature — Leviathan', 6, 5, ['U'], ['hexproof'], 'Hexproof'),
  'The Void': tok('The Void', 'Legendary Creature — Horror Villain', 5, 5, ['B'], ['flying', 'indestructible'], 'Flying, indestructible\nThe Void attacks each combat if able.'),
  Treasure: tok('Treasure', 'Artifact — Treasure', undefined, undefined, [], [], '{T}, Sacrifice this token: Add one mana of any color.'),
  Food: tok('Food', 'Artifact — Food', undefined, undefined, [], [], '{2}, {T}, Sacrifice this token: You gain 3 life.'),
  Clue: tok('Clue', 'Artifact — Clue', undefined, undefined, [], [], '{2}, Sacrifice this token: Draw a card.'),
  'Sturdy Shield': tok('Sturdy Shield', 'Artifact — Equipment', undefined, undefined, [], [], 'Equipped creature gets +1/+2.\nEquip {2}'),
}
/* immagine da usare per una pedina (slug di un file in img/): se manca, l'interfaccia disegna una pedina generica */
export const TOKEN_ART: Record<string, string> = {}

/* ---------- terre semplici generate dal testo ---------- */
export function autoLandScript(def: CardDef): CardScript | undefined {
  if (!def.types.includes('Land')) return undefined
  const text = def.text
  const basic: Record<string, string> = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' }
  const sub = def.subtypes.find(s => basic[s])
  if (def.supertypes.includes('Basic') && sub) {
    return { activated: [{ label: `Aggiungi {${basic[sub]}}`, cost: { tap: true }, mana: { produce: [basic[sub]] }, effect: function* () {} }] }
  }
  // "This land enters tapped. When this land enters, you gain 1 life. {T}: Add {U} or {B}."
  const dual = /^This land enters tapped\.\nWhen this land enters, you gain 1 life\.\n\{T\}: Add \{(\w)\} or \{(\w)\}\.$/.exec(text)
  if (dual) {
    return {
      entersTapped: true,
      etb: { label: 'Guadagni 1 punto vita', effect: function* (c) { c.g.gainLife(c.me, 1) } },
      activated: [{ label: `Aggiungi {${dual[1]}} o {${dual[2]}}`, cost: { tap: true }, mana: { produce: [dual[1] + dual[2]] }, effect: function* () {} }],
    }
  }
  // "{T}: Add {C}. {T}: Add {G} or {W}. Activate only if this land entered this turn or if you control a basic land."
  const slow = /^\{T\}: Add \{C\}\.\n\{T\}: Add \{(\w)\} or \{(\w)\}\. Activate only if this land entered this turn or if you control a basic land\.$/.exec(text)
  if (slow) {
    return {
      activated: [
        { label: 'Aggiungi {C}', cost: { tap: true }, mana: { produce: ['C'] }, effect: function* () {} },
        {
          label: `Aggiungi {${slow[1]}} o {${slow[2]}}`, cost: { tap: true },
          mana: { produce: [slow[1] + slow[2]], can: (g, self) => self.enteredTurn === g.turnNo || g.battlefield(self.controller).some(o => g.isType(o, 'Land') && g.def(o).supertypes.includes('Basic')) },
          effect: function* () {},
        },
      ],
    }
  }
  return undefined
}
