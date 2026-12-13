/* HYDRA · Si bemolle minore col tritono. Marcia fredda: sibili di serpente, rullante militare, ottoni bassi a tritono,
   «taglia una testa, ne crescono due». */
import { boom, noise, st, tone } from '../synth'
import type { Profile } from '../sfx'
const TRI = Math.SQRT2 // tritono = sei semitoni
const p: Profile = {
  root: 116.54, wave: 'sawtooth', chord: [0, 3, 6, 12], noise: 'pink', metal: 2.41, grit: 0.4, space: 0.3, bright: 8500, weight: 1.1,
  extra: {
    // sibilo che si avvicina + rullata militare in crescendo
    cast(v, _p, k) {
      noise(v, { d: 0.4, a: 0.12, g: 0.07 * k, hp: 4800, lp: 10000, pan: -0.3, rev: 0.2 })
      for (let i = 0; i < 6; i++) noise(v, { d: 0.025, g: (0.025 + i * 0.012) * k, bp: 2600, q: 1.5, delay: 0.06 + i * 0.045 })
    },
    // frusta del tentacolo + colpo di rullante
    attack(v, _p, k) {
      noise(v, { d: 0.14, a: 0.01, g: 0.12 * k, bp: 3800, bp2: 500, q: 2.5 })
      noise(v, { d: 0.08, g: 0.14 * k, bp: 2200, q: 1, delay: 0.15 })
      boom(v, { f: 220, f2: 160, d: 0.06, g: 0.12 * k, delay: 0.15 })
    },
    // ottoni bassi a tritono: lo stemma che entra in campo
    etb(v, p, k) {
      tone(v, { f: p.root, type: 'sawtooth', a: 0.02, d: 0.45, g: 0.06 * k, lp: 900, lp2: 300, drive: 0.4, delay: 0.05 })
      tone(v, { f: p.root * TRI, type: 'sawtooth', a: 0.02, d: 0.45, g: 0.045 * k, lp: 900, lp2: 300, detune: 6, delay: 0.05 })
    },
    // lamiera a strisce di pericolo
    block(v, p, k) { tone(v, { f: st(p.root, 18), f2: st(p.root, 12), glide: 0.12, type: 'square', d: 0.14, g: 0.035 * k, lp: 2200 }) },
    // grancassa da marcia sotto il colpo
    damage(v, _p, k) { boom(v, { f: 95, f2: 45, d: 0.45, g: 0.22 * Math.min(1.5, k), delay: 0.02 }) },
    // taglia una testa: sibilo, poi ne crescono due (due teste a tritono che salgono, sfasate)
    die(v, p, k) {
      noise(v, { d: 0.3, a: 0.04, g: 0.07 * k, hp: 4500, delay: 0.25 })
      tone(v, { f: p.root * 2, f2: p.root * 3, glide: 0.18, type: 'sawtooth', a: 0.02, d: 0.2, g: 0.04 * k, lp: 2400, pan: -0.4, delay: 0.42 })
      tone(v, { f: p.root * 2 * TRI, f2: p.root * 3 * TRI, glide: 0.18, type: 'sawtooth', a: 0.02, d: 0.2, g: 0.04 * k, lp: 2400, pan: 0.4, delay: 0.52 })
    },
    // ne crescono due: doppio pop a tritono
    token(v, p, k) {
      tone(v, { f: p.root * 4, f2: p.root * 2 * TRI, glide: 0.1, type: 'sawtooth', d: 0.12, g: 0.045 * k, lp: 2500, pan: -0.3 })
      tone(v, { f: p.root * 4 * TRI, f2: p.root * 4, glide: 0.1, type: 'sawtooth', d: 0.12, g: 0.04 * k, lp: 2500, pan: 0.3, delay: 0.08 })
    },
  },
}
// campioni registrati (SFX.md): strati per tipo; i tipi assenti usano gli strati comuni, la sintesi qui sopra è il ripiego
p.samples = {
  cast: [{ id: 'hydra-hiss' }, { id: 'c-cast', g: 0.5 }],
  etb: [{ id: 'hydra-march' }, { id: 'hydra-cock', at: 0.1, g: 0.6 }],
  attack: [{ id: 'hydra-cock', g: 0.7 }, { id: 'hydra-march', at: 0.14 }],
  token: [{ id: 'hydra-heads' }],
  damage: [{ id: 'hydra-march', max: 0.6 }, { id: 'hydra-tank', min: 0.6 }, { id: 'c-impact-heavy', min: 0.6, max: 0.9, g: 0.7 }, { id: 'c-lethal', min: 0.9 }],
  block: [{ id: 'hydra-cock' }, { id: 'c-block', g: 0.7 }],
  die: [{ id: 'hydra-hiss', g: 0.7 }, { id: 'c-die' }],
  resolve: [{ id: 'hydra-heads', g: 0.6 }],
}
export default p
