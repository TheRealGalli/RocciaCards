/* Scarlet Witch & Vision · Fa diesis minore armonico (come la scena `witch`). Magia del caos: vortici di campane stonate
   (rapporto FM 3,17), glide col vibrato, carillon da sitcom che si scarica, e sotto il ronzio sintetico di Vision. */
import { bell, noise, tone } from '../synth'
import { DMG, type Profile } from '../sfx'

const FA = 185 // Fa#3, la tonica della musica
const s = (semi: number) => FA * Math.pow(2, semi / 12)

const p: Profile = {
  root: FA, wave: 'triangle', chord: [0, 3, 7, 11], noise: 'pink', metal: 3.17, grit: 0.15, space: 0.55, bright: 12000, weight: 0.9,
  extra: {
    // vortice di campane stonate che gira da un lato all'altro (5ª, 7ª maggiore, 9ª minore: armonico)
    cast(v, _p, k) { [7, 11, 13, 19].forEach((x, i) => bell(v, { f: s(12 + x), ratio: 3.17, index: 1.4, d: 0.6, g: 0.03 * k, delay: 0.04 + i * 0.06, pan: Math.sin(i * 1.9) * 0.7, rev: 0.6 })) },
    // la mano rossa: glide che sale col vibrato largo
    attack(v, _p, k) { tone(v, { f: s(0), f2: s(19), glide: 0.25, type: 'triangle', a: 0.02, d: 0.28, g: 0.05 * k, vib: [7, 60], lp: 3000, rev: 0.4 }) },
    // Vision: scudo sintetico, seno puro con battimento + bip
    block(v, _p, k) { tone(v, { f: s(24), type: 'sine', d: 0.25, g: 0.04 * k, detune: 7 }); tone(v, { f: s(24), type: 'sine', d: 0.25, g: 0.04 * k, detune: -7, delay: 0.005 }) },
    // esagramma che si spezza: armonica stonata che cade di un tritono
    damage(v, _p, k) { tone(v, { f: s(18), f2: s(12), glide: 0.22, type: 'sine', d: 0.3, g: 0.04 * k, vib: [9, 50], rev: 0.4, delay: 0.02 }) },
    // il carillon si scarica: tre lamelle che rallentano e calano
    die(v, _p, k) { [12, 11, 7].forEach((x, i) => bell(v, { f: s(24 + x), f2: s(23 + x), ratio: 4, index: 1, d: 0.35 + i * 0.1, g: 0.03 * k, delay: 0.06 + i * (0.12 + i * 0.05), rev: 0.5 })) },
    // la realtà si piega: glide che scende di due ottave col vibrato
    exile(v, _p, k) { tone(v, { f: s(24), f2: s(0), glide: 0.6, type: 'triangle', a: 0.05, d: 0.6, g: 0.05 * k, vib: [11, 80], rev: 0.6 }) },
    // entra in campo: glide col vibrato + ronzio di Vision
    etb(v, _p, k) { tone(v, { f: s(12), f2: s(19), glide: 0.4, type: 'sine', a: 0.05, d: 0.4, g: 0.04 * k, vib: [6, 45], rev: 0.5 }); tone(v, { f: s(-12), type: 'sawtooth', a: 0.05, d: 0.35, g: 0.025 * k, lp: 600, detune: 12 }) },
    // rivelate: «ding ding» da sitcom, appena stonato
    reveal(v, _p, k) { bell(v, { f: s(31), ratio: 4, index: 0.8, d: 0.4, g: 0.04 * k, delay: 0.05, rev: 0.4 }); bell(v, { f: s(26) * 1.01, ratio: 4, index: 0.8, d: 0.5, g: 0.04 * k, delay: 0.2, rev: 0.4 }) },
    // neutralizzata: nebbia rossa che si ritira
    countered(v, _p, k) { noise(v, { d: 0.35, a: 0.05, g: 0.06 * k, color: 'pink', bp: 2400, bp2: 400, q: 2.5, rev: 0.5 }) },
  },
}
// campioni registrati (SFX.md): strati per tipo; i tipi assenti usano gli strati comuni, la sintesi qui sopra è il ripiego
p.samples = {
  cast: [{ id: 'witch-hex' }],
  resolve: [{ id: 'witch-chaos', g: 0.7 }],
  etb: [{ id: 'witch-vision' }, { id: 'c-land', g: 0.6 }],
  attack: [{ id: 'c-whoosh', g: 0.5 }, { id: 'witch-burst', at: 0.05 }],
  damage: [{ id: 'witch-burst', g: 0.6 }, ...DMG],
  exile: [{ id: 'witch-chaos' }, { id: 'c-exile', g: 0.5 }],
  countered: [{ id: 'witch-hex', g: 0.6 }, { id: 'c-countered' }],
  reveal: [{ id: 'witch-vision' }],
}
export default p
