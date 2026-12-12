/* Dati condivisi del sito. Un mazzo alla volta è "attivo": setDeck() cambia questi valori e App rimonta le sezioni.
   Le immagini stanno in public/img: carta intera `<slug>.jpg`, solo illustrazione `art-<slug>.jpg`. */
import type { Deck, Entry, Star, Theme } from './decks/types'
import { THEMES } from './decks/themes'
export type { Deck, Entry, Star }

export const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const img = (s: string) => `img/${s}.webp`
export const art = (s: string) => `img/art-${s}.webp`
export const thumb = (s: string) => `img/b-${s}.webp`      // miniatura per le bolle del cambio mazzo
export const LOGO = 'img/logo-roccia.webp'

export const BRAND = { site: 'RocciaCards.com', group: 'Roccia Industries' }

const mods = import.meta.glob<{ default: Deck }>('./decks/*.ts', { eager: true })
const ORDER = ['stark', 'doom', 'cap', 'thunderbolts', 'hulk', 'quantum', 'kitchen', 'hydra', 'thor', 'wakanda', 'witch', 'ultron', 'shield', 'thanos']
export const DECKS: Deck[] = Object.entries(mods)
  .filter(([p]) => !/types|themes/.test(p)).map(([, m]) => m.default).filter(Boolean)
  .map(d => ({ ...d, theme: d.theme ?? THEMES[d.id] ?? THEMES.doom }))
  .sort((a, b) => (ORDER.indexOf(a.id) + 99) % 99 - (ORDER.indexOf(b.id) + 99) % 99)

export let D: Deck = DECKS[0]
export let THEME: Theme = D.theme!
export let FX: string = D.fx ?? D.id   // stile degli effetti (colpi, glifi, font, titolo): un mazzo nuovo può prendere quello di un mazzo esistente
export let DECK = { name: '', format: 'Standard', colors: '', set: 'Marvel Super Heroes', tagline: '', pitch: '', cards: 75, main: 60, side: 15, rotation: '2027' }
export let LIST: Deck['list'] = []
export let STARS: Star[] = []
export let LINEAGE: Deck['lineage']['items'] = []
export let PLAY: Deck['play'] = []
export let SIDE_GUIDE: Deck['sideGuide'] = []
let BACKS: Record<string, string> = {}

export function setDeck(id: string) {
  D = DECKS.find(d => d.id === id) ?? DECKS[0]
  THEME = D.theme!
  FX = D.fx ?? D.id
  DECK = { ...DECK, name: D.name, colors: D.colors, tagline: D.tagline, pitch: D.pitch }
  LIST = D.list; STARS = D.stars; LINEAGE = D.lineage.items; PLAY = D.play; SIDE_GUIDE = D.sideGuide
  BACKS = {}
  D.list.forEach(g => g.cards.forEach(c => { if (c.back) BACKS[slug(c.name)] = c.back }))
  D.stars.forEach(s => { if (s.back) BACKS[s.slug] = s.back })
  return D
}
setDeck(DECKS[0].id)

/* Facce da mostrare nello zoom: le carte a due facce si aprono con entrambe. */
export const faces = (s: string): string[] => {
  if (BACKS[s]) return [s, BACKS[s]]
  const front = Object.keys(BACKS).find(k => BACKS[k] === s)
  return front ? [front, s] : [s]
}
export const listText = () => LIST.map(g => (g.title === 'Sideboard' ? '\nSideboard\n' : '') + g.cards.map(c => `${c.n} ${c.name}`).join('\n')).join('\n')

/* Colore esadecimale -> rgba, per canvas e componenti che non leggono le variabili CSS. */
export const rgba = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})` }

/* Lingua delle carte nella confezione: cambia solo il prezzo (foto, scatola 3D e animazioni restano in inglese).
   L'inglese è il prezzo base `sale`. L'italiano costa di più all'acquisto: +20% sui mazzi sotto i 50 €, +15% sopra,
   sempre con ,80 finale. Un mazzo può fissare il suo prezzo italiano con `saleIt`. */
export type Lang = 'en' | 'it'
export const priceOf = (d: Deck, l: Lang) =>
  l === 'en' ? d.sale : d.saleIt ?? Math.round(d.sale * (d.sale < 50 ? 1.2 : 1.15) - .8) + .8
let lang: Lang = 'en'
const langSubs = new Set<() => void>()
export const getLang = () => lang
export const setLang = (l: Lang) => { if (l !== lang) { lang = l; langSubs.forEach(f => f()) } }
export const onLang = (f: () => void) => { langSubs.add(f); return () => { langSubs.delete(f) } }

export const PRODUCT = {
  features: [
    ['75 carte', 'Le 60 del mazzo e le 15 di sideboard, esattamente come nella lista.'],
    ['Come appena sbustate', 'Carte nuove, mai giocate.'],
    ['Sigillato', 'Nella confezione RocciaCards, come un mazzo appena uscito.'],
    ['Prezzo fisso', 'Un prezzo per lingua, inglese o italiano, uguale per tutti. Lista pronta per la rotazione di gennaio 2027.'],
  ],
}
