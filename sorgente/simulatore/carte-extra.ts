/* Carte del set che i mazzi del sito non usano: le aggiunge al motore dell'arena SOLO dentro il simulatore
   (registri CARDS e SCRIPTS e una regola in più su Game), senza toccare i file dell'arena.
   Testo Oracle in dati/extra-oracle.json (Scryfall). Importare questo file prima di creare partite. */
import EXTRA from './dati/extra-oracle.json'
import { CARDS } from '../src/arena/engine/carddb'
import { SCRIPTS } from '../src/arena/engine/cards'
import { Game } from '../src/arena/engine/game'
import type { CardDef, CardScript, Color, Obj, PlayerId } from '../src/arena/engine/types'

type Raw = { name: string; mana_cost?: string; cmc: number; type_line: string; oracle_text?: string; power?: string; toughness?: string; layout?: string
  card_faces?: { name: string; mana_cost?: string; type_line: string; oracle_text?: string; power?: string; toughness?: string }[] }

const EVERGREEN = ['flying', 'vigilance', 'trample', 'first strike', 'double strike', 'deathtouch', 'lifelink', 'haste', 'menace', 'reach', 'hexproof', 'indestructible', 'defender', 'flash', 'prowess']
const SUPER = ['Legendary', 'Basic', 'Snow']
const colorsOf = (cost: string): Color[] => [...new Set([...cost.matchAll(/\{([^}]+)\}/g)].flatMap(m => m[1].split('/')).filter(c => 'WUBRG'.includes(c)))] as Color[]
function def(name: string, cost: string, cmc: number, typeLine: string, text: string, p?: string, t?: string, colors?: Color[]): CardDef {
  const [l, r = ''] = typeLine.split(' — ')
  const words = l.split(' ').filter(Boolean)
  const kws = new Set<string>(); let prowess = 0, ward: number | undefined
  for (const raw of text.split('\n')) {
    const parts = raw.replace(/\s*\([^)]*\)/g, '').trim().split(/,\s*/)
    if (!parts.every(x => EVERGREEN.includes(x.toLowerCase()) || /^ward \{\d+\}$/i.test(x))) continue
    for (const x of parts) { const k = x.toLowerCase(); const w = /^ward \{(\d+)\}$/.exec(k); if (w) { ward = +w[1]; continue } if (k === 'prowess') prowess++; kws.add(k) }
  }
  return { name, cost, cmc, supertypes: words.filter(w => SUPER.includes(w)), types: words.filter(w => !SUPER.includes(w)), subtypes: r.split(' ').filter(Boolean),
    colors: colors ?? colorsOf(cost), power: p !== undefined ? +p : undefined, toughness: t !== undefined ? +t : undefined,
    keywords: [...kws], ward, prowess: prowess || undefined, text } as CardDef
}
for (const r of EXTRA as Raw[]) {
  if (r.card_faces) {
    const [a, b] = r.card_faces
    const front = def(a.name, a.mana_cost ?? '', r.cmc, a.type_line, a.oracle_text ?? '', a.power, a.toughness)
    const tl = (a.oracle_text ?? '').split('\n').find(x => x.includes('Transform')) ?? ''
    front.back = def(b.name, '', r.cmc, b.type_line, b.oracle_text ?? '', b.power, b.toughness, colorsOf(tl))
    CARDS[r.name] = front; CARDS[a.name] = front
  } else CARDS[r.name] = def(r.name, r.mana_cost ?? '', r.cmc, r.type_line, r.oracle_text ?? '', r.power, r.toughness)
}

const live = (g: Game, o: Obj) => { const x = g.get(o.id); return x && x.zone === 'battlefield' ? x : undefined }
const indestructibleCounter: CardScript['statics'] = (_g, self) => [{ affects: (_g2, o) => o.id === self.id && (o.counters?.indestructible ?? 0) > 0, addKeywords: ['indestructible'] }]

const extra: Record<string, CardScript> = {
  /* "Your opponents can't cast spells during your turn": regola aggiunta a Game.castBlock qui sotto */
  'Jennifer Walters': {
    activated: [{ label: 'Trasforma {3}{G}{W}{W}', sorcery: true, cost: { mana: '{3}{G}{W}{W}' }, effect: function* (c) { const me = live(c.g, c.self); if (me) c.g.transform(me) } }],
    ai: { value: 3, role: 'threat', note: 'Nel nostro turno l\'avversario non lancia magie: niente rimozioni istantanee né contromagie' },
  },
  'The Sensational She-Hulk': { ai: { value: 6, role: 'threat' } },
  'Monica Rambeau': {
    activated: [{ label: 'Trasforma {2}{R}{W}{W}', sorcery: true, cost: { mana: '{2}{R}{W}{W}' }, effect: function* (c) { const me = live(c.g, c.self); if (me) c.g.transform(me) } }],
    ai: { value: 4, role: 'threat' },
  },
  'Photon, Living Light': {
    triggers: [{ label: 'Un segnalino +1/+1 su ogni altra creatura', on: 'cast', if: (g, self, ev) => ev.t === 'cast' && ev.player === self.controller && !ev.item.sourceDef.types.includes('Creature'),
      effect: function* (c) { for (const o of c.g.creatures(c.me)) if (o.id !== c.self.id) c.g.addCounters(o, '+1/+1', 1) } }],
    ai: { value: 6, role: 'threat' },
  },
  "Captain Marvel, Earth's Protector": {
    statics: indestructibleCounter,
    activated: [{ label: 'Power-up {5}{W}{W}: +1/+1 e indistruttibile', powerUp: true, cost: { mana: '{5}{W}{W}' },
      effect: function* (c) { const me = live(c.g, c.self); if (me) { c.g.addCounters(me, '+1/+1', 1); c.g.addCounters(me, 'indestructible', 1) } }, ai: { role: 'pump', when: 'main1' } }],
    ai: { value: 6, role: 'threat', note: 'Lampo: si lancia alla fine del turno avversario o come bloccante a sorpresa' },
  },
  'The Mind Stone': {
    activated: [
      { label: 'Aggiungi {W}', cost: { tap: true }, mana: { produce: ['W'] }, effect: function* () {} },
      { label: 'Imbriglia {5}{W}', cost: { mana: '{5}{W}', tap: true }, can: (_g, self) => !self.mem?.harnessed,
        effect: function* (c) { const me = live(c.g, c.self); if (me) (me.mem ??= {}).harnessed = true }, ai: { role: 'utility', when: 'main2' } },
    ],
    triggers: [{ label: '∞: esilia e fa tornare un tuo permanente', on: 'endstep', if: (_g, self) => !!self.mem?.harnessed,
      effect: function* (c) {
        const opts = c.g.battlefield(c.me).filter(o => o.id !== c.self.id && !c.g.isType(o, 'Land'))
        const pick = yield* c.g.chooseObjs(c.me, 'Esilia e fai tornare un tuo permanente', opts, 0, 1, c.self)
        if (pick[0]) c.g.flicker(c.self, pick[0], true)
      } }],
    ai: { value: 3, role: 'ramp', when: 'main1' },
  },
  'Origin of the Avengers': {
    chapters: [
      function* (c) { yield* c.g.scry(c.me, 2, c.self) },
      function* (c) {
        const opts = c.g.zoneObjs(c.me, 'hand').filter(o => c.g.isCreature(o) && c.g.hasSub(o, 'Hero') && c.g.manaValue(o) <= 3)
        const pick = opts.length ? yield* c.g.chooseObjs(c.me, 'Metti in campo un Hero di valore 3 o meno', opts, 0, 1, c.self) : []
        if (pick[0]) c.g.moveTo(pick[0], 'battlefield', { controller: c.me })
        else yield* c.g.draw(c.me, 1)
      },
      function* (c) { for (const o of c.g.creatures(c.me)) c.g.addCounters(o, '+1/+1', 1) },
    ],
    ai: { value: 3, role: 'utility', when: 'main1' },
  },
  'Agent of Atlas': { ai: { value: 2, role: 'threat' } },
}
for (const [n, s] of Object.entries(extra)) SCRIPTS[n] = s

/* Jennifer Walters / She-Hulk: gli avversari non lanciano magie durante il turno del controllore */
const base = Game.prototype.castBlock
Game.prototype.castBlock = function (this: Game, p: PlayerId, o: Obj, alt?: string) {
  if (this.active !== p && this.battlefield(this.active).some(x => ['Jennifer Walters', 'The Sensational She-Hulk'].includes(this.def(x).name))) return 'Jennifer Walters: niente magie nel turno avversario'
  return base.call(this, p, o, alt)
}
export const EXTRA_NAMES = Object.keys(extra)
