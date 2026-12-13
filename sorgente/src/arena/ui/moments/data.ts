/* Arena · "momenti" firmati dei mazzi: quali carte li fanno scattare e con che parole.
   Dati puri (niente React): li legge anche il controllore della partita per allungare la pausa (momentHold).
   Le carte chiave vengono da ai/profiles.ts (ruoli threat/finisher e keyCards) e dalle carte "volto" dei mazzi. */
import type { FxEntry } from '../../engine/game'

export type Key = { title: string; sub: string; kind?: 'hero' | 'spell' }
/* nome Oracle (faccia attuale) → momento; il mazzo che lo gioca dà lo stile */
export const KEYS: Record<string, Record<string, Key>> = {
  stark: {
    'Iron Man, Master of Machines': { title: 'Iron Man', sub: 'Il signore delle macchine è online' },
    'The Invincible Iron Man': { title: 'Iron Man', sub: 'Tony indossa l’armatura' },
    'I Am Iron Man': { title: 'Io sono Iron Man', sub: 'Qualche domanda?', kind: 'spell' },
  },
  doom: {
    'Doctor Doom': { title: 'Doctor Doom', sub: 'Latveria si inginocchia' },
    'The Masters of Evil': { title: 'Masters of Evil', sub: 'I signori del male si riuniscono' },
    'Doom Reigns Supreme': { title: 'Doom regna', sub: 'Il piano ha inizio', kind: 'spell' },
  },
  cap: {
    'Captain America, Wings of Freedom': { title: 'Captain America', sub: 'Le ali della libertà' },
    'Captain America, Super-Soldier': { title: 'Captain America', sub: 'Il super-soldato scende in campo' },
    'Avengers Assemble!': { title: 'Avengers, uniti!', sub: 'La squadra risponde alla chiamata', kind: 'spell' },
  },
  thunderbolts: {
    'The Sentry, Golden Guardian': { title: 'The Sentry', sub: 'Il guardiano d’oro si accende' },
    'Thunderbolts Conspiracy': { title: 'Thunderbolts', sub: 'La cospirazione è in moto', kind: 'spell' },
    'Avengers Assemble!': { title: 'Avengers, uniti!', sub: 'Gli ex cattivi in prima linea', kind: 'spell' },
  },
  hulk: {
    'Hulk, Gamma Goliath': { title: 'Hulk', sub: 'Il golia gamma si scatena' },
    'The Incredible Hulk': { title: 'Hulk', sub: 'Banner perde il controllo' },
    'World War Hulk': { title: 'World War Hulk', sub: 'La guerra arriva sulla Terra', kind: 'spell' },
    'HULK SMASH!': { title: 'Hulk spacca!', sub: 'Un colpo solo', kind: 'spell' },
  },
  quantum: {
    'The Astonishing Ant-Man': { title: 'Ant-Man', sub: 'Dal regno quantico, a grandezza piena' },
    'Kang the Conqueror': { title: 'Kang', sub: 'Il conquistatore esce dal tempo' },
    'Giant-Sized Flying Ant': { title: 'Formica gigante', sub: 'Particelle Pym al massimo' },
  },
  kitchen: {
    'Daredevil, Man Without Fear': { title: 'Daredevil', sub: 'L’uomo senza paura sente tutto' },
    'The Kingpin of Crime': { title: 'Kingpin', sub: 'Hell’s Kitchen ha un padrone' },
    'Luke Cage, Power Man': { title: 'Luke Cage', sub: 'Pelle indistruttibile, pugni pesanti' },
  },
  hydra: {
    'Baron Strucker, HYDRA Overlord': { title: 'Baron Strucker', sub: 'Il signore di HYDRA ordina' },
    'Baron Helmut Zemo': { title: 'Baron Zemo', sub: 'Il piano è già cominciato' },
    'Madame Hydra': { title: 'Madame Hydra', sub: 'Taglia una testa, ne crescono due' },
    'The Masters of Evil': { title: 'Masters of Evil', sub: 'HYDRA chiama a raccolta' },
    'Cosmic Cube': { title: 'Cubo Cosmico', sub: 'Il potere assoluto è di HYDRA', kind: 'spell' },
  },
  thor: {
    'Thor Odinson': { title: 'Thor', sub: 'Il figlio di Odino scende da Asgard' },
    'Thor, God of Thunder': { title: 'Thor', sub: 'Il dio del tuono risponde' },
    'The Mighty Thor, Jane Foster': { title: 'Mighty Thor', sub: 'Jane Foster solleva il martello' },
    'Mjölnir, Hammer of Thor': { title: 'Mjölnir', sub: 'Chi ne è degno', kind: 'spell' },
  },
  wakanda: {
    'Black Panther, Hope Enduring': { title: 'Black Panther', sub: 'Il re indossa l’abito' },
    'Black Panther, Vanguard': { title: 'Black Panther', sub: 'L’avanguardia del Wakanda' },
    'Okoye, Dora Milaje Leader': { title: 'Okoye', sub: 'Le Dora Milaje sono pronte' },
  },
  witch: {
    'The Scarlet Witch': { title: 'Scarlet Witch', sub: 'La magia del caos si risveglia' },
    'The Vision': { title: 'Visione', sub: 'La gemma della mente si accende' },
    'Atlantis Attacks': { title: 'Atlantide attacca', sub: 'L’oceano si alza', kind: 'spell' },
    'Multiversal Incursion': { title: 'Incursione', sub: 'Il multiverso si spacca', kind: 'spell' },
  },
  ultron: {
    'Ultron, Artificial Malevolence': { title: 'Ultron', sub: 'Nessun filo mi lega' },
    'The Vision': { title: 'Visione', sub: 'Il corpo perfetto, rubato' },
    'Vision Quest': { title: 'Vision Quest', sub: 'Il programma si aggiorna', kind: 'spell' },
  },
  shield: {
    'Nick Fury, Agent of S.H.I.E.L.D.': { title: 'Nick Fury', sub: 'Il direttore ha un piano' },
    'S.H.I.E.L.D. Helicarrier': { title: 'Helicarrier', sub: 'La base volante decolla', kind: 'spell' },
    'Avengers Assemble!': { title: 'Avengers, uniti!', sub: 'Iniziativa Avengers attivata', kind: 'spell' },
  },
  thanos: {
    'Thanos, the Mad Titan': { title: 'Thanos', sub: 'Io sono inevitabile' },
    'Super-Skrull': { title: 'Super-Skrull', sub: 'Quattro poteri in uno' },
    'Cosmic Cube': { title: 'Cubo Cosmico', sub: 'Una gemma per il guanto', kind: 'spell' },
  },
}

/* stile di ogni mazzo: font del sito (i mazzi nuovi prendono quello del mazzo di cui riusano lo stile), parola d'urto, glifi */
export type Style = { font: string; upper: boolean; word: string; glyphs: string; hero: string }
export const STYLES: Record<string, Style> = {
  stark: { font: 'Deck Stark', upper: true, word: 'ONLINE', glyphs: '0123456789ABCDEF<>[]/=', hero: 'iron-man-master-of-machines' },
  doom: { font: 'Deck Doom', upper: false, word: 'KNEEL', glyphs: 'ΨΩΞΦΔΣΛΠΘ', hero: 'doctor-doom' },
  cap: { font: 'Deck Shield', upper: true, word: 'CLANG', glyphs: '*+·-=/|', hero: 'captain-america-wings-of-freedom' },
  thunderbolts: { font: 'Deck Thunderbolts', upper: false, word: 'ZZAK', glyphs: '#!/\\|=', hero: 'the-sentry-golden-guardian' },
  hulk: { font: 'Deck Hulk', upper: true, word: 'SMASH', glyphs: '#@%&X!', hero: 'hulk-gamma-goliath' },
  quantum: { font: 'Deck Stark', upper: true, word: 'GROW', glyphs: '·.:oO<>()', hero: 'the-astonishing-ant-man' },
  kitchen: { font: 'Deck Thunderbolts', upper: false, word: 'CRACK', glyphs: '/\\|=-+', hero: 'daredevil-man-without-fear' },
  hydra: { font: 'Deck Hydra', upper: true, word: 'HAIL HYDRA', glyphs: '~$%§&#=', hero: 'baron-strucker-hydra-overlord' },
  thor: { font: 'Deck Thor', upper: false, word: 'KRAK', glyphs: 'ϟΛΨ/\\|^*', hero: 'thor-odinson' },
  wakanda: { font: 'Deck Shield', upper: true, word: 'WAKANDA', glyphs: '+.:#[]·', hero: 'king-t-challa-back' },
  witch: { font: 'Deck Witch', upper: true, word: 'CHAOS', glyphs: 'χψξζλ*+~', hero: 'the-scarlet-witch' },
  ultron: { font: 'Deck Stark', upper: true, word: 'PURGE', glyphs: '01<>[]/=#', hero: 'ultron-artificial-malevolence' },
  shield: { font: 'Deck Shield', upper: true, word: 'CLEAR', glyphs: '+.:#[]·', hero: 'nick-fury-agent-of-s-h-i-e-l-d' },
  thanos: { font: 'Deck Thanos', upper: true, word: 'SNAP', glyphs: '*·.:+°Ω', hero: 'thanos-the-mad-titan' },
}
export const styleOf = (deck: string) => STYLES[deck] ? deck : 'stark'

export const keyFor = (deck: string, name: string): Key | undefined => KEYS[deck]?.[name]
/* istantanei e stregonerie: il momento scatta quando si risolvono (gli altri quando entrano in campo) */
export const ON_RESOLVE = new Set(['I Am Iron Man', 'HULK SMASH!', 'Atlantis Attacks', 'Multiversal Incursion', 'Vision Quest'])
const ANY = new Set(Object.values(KEYS).flatMap(k => Object.keys(k)))

/* durate (ms) */
export const DUR = { hero: 1650, spell: 1450, end: 2600 }

/* pausa in più che il controllore concede dopo un evento che può far partire un momento (stima: il nome basta) */
export function momentHold(f: FxEntry): number {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 0
  if (f.t === 'zone' && f.to === 'battlefield' && ANY.has(f.name) && !ON_RESOLVE.has(f.name)) return DUR.hero - 150
  if (f.t === 'buff' && f.text === 'si trasforma') return DUR.hero - 150
  if (f.t === 'resolve' && !f.countered && ON_RESOLVE.has(f.name)) return DUR.spell - 150
  return 0
}
