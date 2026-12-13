/* Quantum Realm (Ant-Man) · Re lidio. Rimpicciolire e ingrandire: glide estremi, bolle che salgono, pizzichi che scivolano.
   Gigante = tonfo che parte alto e sprofonda; minuscolo = seno che schizza in alto e svanisce. */
import { bell, boom, noise, tone } from '../synth'
import type { Profile } from '../sfx'

const p: Profile = {
  root: 293.66, wave: 'triangle', chord: [0, 4, 6, 11], noise: 'pink', metal: 3, grit: 0.05, space: 0.35, bright: 14000, weight: 0.85,
  extra: {
    // si rimpicciolisce: zoom che precipita dall'acuto + scia di bolle
    cast(v, p, k) {
      tone(v, { f: p.root * 8, f2: p.root / 2, glide: 0.4, type: 'sine', d: 0.4, g: 0.05 * k, rev: 0.4 })
      for (let i = 0; i < 3; i++) tone(v, { f: p.root * (4 + i * 1.5), f2: p.root * (8 + i * 3), glide: 0.04, type: 'sine', d: 0.05, g: 0.03 * k, delay: 0.2 + i * 0.05, pan: (i - 1) * 0.4 })
    },
    // si ingrandisce: dal minuscolo al gigante, poi il passo che fa tremare
    etb(v, p, k) {
      tone(v, { f: p.root * 4, f2: p.root / 4, glide: 0.3, type: 'triangle', d: 0.3, g: 0.06 * k, lp: 3000, lp2: 400 })
      boom(v, { f: 90, f2: 36, d: 0.3, g: 0.18 * k, delay: 0.26 })
    },
    // scatto di scala: sibilo che cambia dimensione a metà del colpo
    attack(v, p, k) { noise(v, { d: 0.22, g: 0.07 * k, color: 'white', bp: 6000, bp2: 400, q: 2.5 }); tone(v, { f: p.root * 2, f2: p.root * 6, glide: 0.08, type: 'sine', d: 0.1, g: 0.035 * k, delay: 0.12 }) },
    // colpo da gigante: tonfo che parte alto e sprofonda
    damage(v, p, k) { tone(v, { f: p.root, f2: p.root / 8, glide: 0.35, type: 'sine', d: 0.35, g: 0.08 * Math.min(1.5, k), lp: 1500 }) },
    // rimpicciolito fino a sparire: seno che sale oltre l'udibile
    exile(v, p, k) { tone(v, { f: p.root * 2, f2: p.root * 32, glide: 0.5, type: 'sine', a: 0.02, d: 0.5, g: 0.04 * k, rev: 0.5 }) },
    die(v, p, k) { tone(v, { f: p.root * 3, f2: p.root * 12, glide: 0.3, type: 'sine', d: 0.3, g: 0.035 * k, delay: 0.1, rev: 0.4 }) },
    // bolle
    counter(v, p, k) { for (let i = 0; i < 3; i++) tone(v, { f: p.root * (3 + i), f2: p.root * (4 + i), glide: 0.03, type: 'sine', d: 0.05, g: 0.04 * k, delay: i * 0.04 }) },
    token(v, p, k) { tone(v, { f: p.root * 2, f2: p.root * 4, glide: 0.03, type: 'sine', d: 0.06, g: 0.05 * k, delay: 0.03 }) },
    // vita: campanella lidia (la #4 che luccica)
    lifegain(v, p, k) { bell(v, { f: p.root * 4 * Math.pow(2, 6 / 12), ratio: 3, index: 0.7, d: 0.6, g: 0.035 * k, delay: 0.26, rev: 0.5 }) },
  },
}
// campioni registrati (SFX.md): strati per tipo; i tipi assenti usano gli strati comuni, la sintesi qui sopra è il ripiego
p.samples = {
  cast: [{ id: 'quantum-shrink' }],
  resolve: [{ id: 'quantum-bubble' }],
  etb: [{ id: 'quantum-grow' }],
  attack: [{ id: 'quantum-ants' }, { id: 'c-whoosh', g: 0.5 }, { id: 'c-impact', at: 0.17, g: 0.7 }],
  die: [{ id: 'quantum-shrink' }, { id: 'c-die', g: 0.5 }],
  exile: [{ id: 'quantum-realm' }, { id: 'c-exile', g: 0.5 }],
  token: [{ id: 'quantum-bubble' }],
  counter: [{ id: 'quantum-bubble', g: 0.7 }],
  reveal: [{ id: 'quantum-realm' }],
}
export default p
