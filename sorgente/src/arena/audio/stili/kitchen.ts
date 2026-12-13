/* Street Justice (Hell's Kitchen, Daredevil) · Sol diesis minore. Strada di notte, lo-fi: pugni secchi, rullante boom-bap,
   «senso radar» (ping di sonar in eco), battito, sirena lontana. Gli stessi colori della scena `kitchen` della colonna. */
import { bell, boom, noise, tone } from '../synth'
import type { Profile } from '../sfx'
const p: Profile = {
  root: 103.83, wave: 'triangle', chord: [0, 3, 7, 10], noise: 'pink', metal: 2.4, grit: 0.45, space: 0.2, bright: 5500, weight: 1.2,
  extra: {
    // senso radar: un ping di sonar che si ripete e si allontana
    cast(v, p, k) { [0, 0.19, 0.38].forEach((d, i) => bell(v, { f: p.root * 8, ratio: 1, index: 0.35, d: 0.4, g: (0.05 / (i + 1)) * k, delay: 0.05 + d, pan: i % 2 ? 0.3 : -0.3, rev: 0.35 })) },
    // rullante boom-bap: pelle tonale + cordiera sul colpo
    attack(v, _p, k) {
      tone(v, { f: 210, f2: 170, glide: 0.04, type: 'triangle', d: 0.07, g: 0.1 * k, delay: 0.12 })
      noise(v, { d: 0.13, g: 0.13 * k, bp: 2100, q: 0.9, hp: 700, delay: 0.12, rev: 0.15 })
    },
    // pugno secco: tonfo corto e schiocco di pelle
    damage(v, _p, k) { boom(v, { f: 130, f2: 55, d: 0.1, g: 0.3 * k, drive: 0.6 }); noise(v, { d: 0.05, g: 0.17 * k, bp: 1600, q: 0.8 }) },
    // parata: avambraccio contro avambraccio
    block(v, _p, k) { boom(v, { f: 180, f2: 90, d: 0.06, g: 0.2 * k }); noise(v, { d: 0.04, g: 0.12 * k, bp: 1100, q: 1.2 }) },
    // vita persa: due battiti di cuore
    lifeloss(v, _p, k) { boom(v, { f: 95, f2: 55, d: 0.12, g: 0.28 * k }); boom(v, { f: 85, f2: 50, d: 0.14, g: 0.22 * k, delay: 0.2 }) },
    // rivelate: sirena lontana che ulula
    reveal(v, p, k) { tone(v, { f: p.root * 6, f2: p.root * 8, glide: 0.45, type: 'sine', a: 0.12, d: 0.55, hold: 0.1, g: 0.03 * k, vib: [3, 120], lp: 1800, pan: -0.4, rev: 0.5 }) },
  },
}
// campioni registrati (SFX.md): strati per tipo; i tipi assenti usano gli strati comuni, la sintesi qui sopra è il ripiego
p.samples = {
  cast: [{ id: 'kitchen-siren', g: 0.8 }, { id: 'c-cast', g: 0.4 }],
  attack: [{ id: 'kitchen-club' }, { id: 'kitchen-punch', at: 0.12 }],
  damage: [{ id: 'kitchen-punch', max: 0.5 }, { id: 'kitchen-punch2', min: 0.5 }, { id: 'kitchen-crack', min: 0.7 }, { id: 'c-impact-heavy', min: 0.85, g: 0.7 }],
  block: [{ id: 'kitchen-club', g: 0.8 }, { id: 'kitchen-punch2', g: 0.6 }],
  etb: [{ id: 'kitchen-snare' }, { id: 'c-land', g: 0.6 }],
  die: [{ id: 'kitchen-crack' }, { id: 'c-die', g: 0.6 }],
  resolve: [{ id: 'kitchen-snare', g: 0.7 }, { id: 'c-resolve', g: 0.5 }],
}
export default p
