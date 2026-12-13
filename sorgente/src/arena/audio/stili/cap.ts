/* Wings & Shield (Captain America) · Si bemolle maggiore. Fanfara di ottoni, rullante da parata,
   lo scudo di vibranio che canta (FM inarmonico lungo), le ali di Falcon (soffi che passano). */
import { arp, bell, noise, st, tone } from '../synth'
import { DMG, type Profile } from '../sfx'

/** squillo di ottone: sega con filtro che si apre e un filo di vibrato */
const brass = (v: Parameters<typeof tone>[0], f: number, delay: number, d: number, g: number, pan = 0) =>
  tone(v, { f, type: 'sawtooth', a: 0.02, d, g, lp: 900, lp2: 2600, q: 1.1, vib: [5.5, 6], delay, pan, rev: 0.25 })

/** rullo di rullante: colpetti ravvicinati che crescono */
const roll = (v: Parameters<typeof noise>[0], n: number, gap: number, g: number, delay = 0) => {
  for (let i = 0; i < n; i++) noise(v, { d: 0.05, g: g * (0.5 + 0.5 * i / Math.max(1, n - 1)), bp: 3800, q: 0.9, hp: 900, delay: delay + i * gap })
}

const p: Profile = {
  root: 233.08, wave: 'sawtooth', chord: [0, 4, 7, 12], noise: 'pink', metal: 2.76, grit: 0.15, space: 0.3, bright: 11000, weight: 1,
  extra: {
    // carica: piccolo squillo di fanfara (testa di m_cap: 0 0 4 7)
    cast(v, p, k) {
      ;[0, 0, 4, 7].forEach((s, i) => brass(v, st(p.root, s), i * 0.07 + (i > 0 ? 0.05 : 0), 0.12, 0.035 * k))
    },
    // lo scudo che canta: due parziali inarmoniche lunghe + clang
    block(v, p, k) {
      bell(v, { f: p.root * 2, ratio: 2.76, index: 2.5, d: 1.2, g: 0.08 * k, rev: 0.45 })
      bell(v, { f: p.root * 3.01, ratio: 1.41, index: 0.8, d: 0.9, g: 0.035 * k, pan: 0.25, rev: 0.4 })
      noise(v, { d: 0.05, g: 0.07 * k, bp: 5200, q: 2 })
    },
    // lancio dello scudo: rullante + ali (soffio che passa da sinistra a destra) + rimbalzo metallico
    attack(v, p, k) {
      noise(v, { d: 0.09, g: 0.12 * k, bp: 2200, q: 0.9, delay: 0.1 })
      noise(v, { d: 0.28, a: 0.09, g: 0.06 * k, color: 'pink', bp: 700, bp2: 3200, q: 1.1, pan: -0.5 })
      noise(v, { d: 0.22, a: 0.05, g: 0.045 * k, color: 'pink', bp: 3000, bp2: 900, q: 1.1, pan: 0.5, delay: 0.16 })
      bell(v, { f: p.root * 4, ratio: 2.76, index: 1.4, d: 0.35, g: 0.03 * k, pan: 0.4, delay: 0.3, rev: 0.4 })
    },
    // entrata: rullo da parata che sfocia nell'accordo
    etb(v, _p, k) { roll(v, 6, 0.035, 0.05 * k) },
    // vita: tromba che sale sull'arpeggio maggiore
    lifegain(v, p, k) {
      arp(v, st(p.root, 12), [0, 4, 7, 12], 0.09, (f, delay, i) => brass(v, f, delay, i === 3 ? 0.4 : 0.12, 0.03 * k, (i - 1.5) * 0.2))
    },
    // rivelazione: ali che si aprono (soffio largo)
    reveal(v, _p, k) { noise(v, { d: 0.5, a: 0.2, g: 0.05 * k, color: 'pink', bp: 500, bp2: 2600, q: 0.7, rev: 0.35 }) },
  },
}
// campioni registrati (SFX.md): strati per tipo; i tipi assenti usano gli strati comuni, la sintesi qui sopra è il ripiego
p.samples = {
  cast: [{ id: 'cap-wings' }, { id: 'c-cast', g: 0.5 }],
  attack: [{ id: 'cap-throw' }, { id: 'c-impact', at: 0.4, g: 0.6 }],
  block: [{ id: 'cap-block' }],
  etb: [{ id: 'cap-snare' }, { id: 'cap-shield', at: 0.05, g: 0.6 }],
  resolve: [{ id: 'cap-shield', g: 0.7 }, { id: 'c-resolve', g: 0.5 }],
  damage: [{ id: 'cap-shield', g: 0.5 }, ...DMG],
  lifegain: [{ id: 'cap-shield', g: 0.6 }, { id: 'c-lifegain' }],
  die: [{ id: 'cap-snare', g: 0.7 }, { id: 'c-die' }],
}
export default p
