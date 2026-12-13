/* Thor (Asgard) · La minore. Tuono e fulmine: crepitii elettrici, schiocco del fulmine, rombo lungo, Mjolnir.
   Lo schiocco è brevissimo (20 ms) e il rombo è tutto sotto i 900 Hz: si sente grande senza ferire. */
import { bell, boom, noise, tone } from '../synth'
import { click, gk, pw, whoosh, type Profile } from '../sfx'
/** crepitio elettrico: scatti irregolari (fissi) */
const crackle = (v: Parameters<typeof click>[0], g: number, n: number, delay = 0) => {
  const gaps = [0, 0.031, 0.07, 0.083, 0.124, 0.17, 0.188, 0.23]
  for (let i = 0; i < Math.min(n, gaps.length); i++) click(v, { g: g * (i % 3 === 1 ? 0.6 : 1), hp: 2200 + (i % 4) * 700, lp: 9000, d: 0.004 + (i % 2) * 0.004, delay: delay + gaps[i], pan: ((i * 5) % 5 - 2) * 0.2 })
}
const p: Profile = {
  root: 110, wave: 'sawtooth', chord: [0, 7, 12, 15], noise: 'pink', metal: 1.5, grit: 0.3, space: 0.45, bright: 11000, weight: 1.2,
  extra: {
    // il martello si carica di elettricità
    cast(v, _p, k) { crackle(v, 0.06 * gk(k), 5, 0.05) },
    // fulmine (schiocco + scarica che cade) e tuono che rotola
    damage(v, _p, k) {
      const x = pw(k), g = gk(k)
      click(v, { g: 0.22 * g, hp: 1500, lp: 10000, d: 0.02 })
      tone(v, { f: 2600, f2: 180, glide: 0.08, type: 'square', d: 0.08, g: 0.03 * g, lp: 5000 })
      noise(v, { d: 0.9 + 0.6 * x, a: 0.05, g: 0.13 * g, color: 'brown', lp: 900, lp2: 110, delay: 0.03, rev: 0.4 })
    },
    // Mjolnir: il fendente e il martello che cade
    attack(v, _p, k) { whoosh(v, { d: 0.16, g: 0.06 * gk(k), from: 300, to: 1600, swell: 0.8 }); boom(v, { f: 125, f2: 58, d: 0.22, g: 0.2 * gk(k), delay: 0.18, drive: 0.3 }) },
    // il martello para: campana grave
    block(v, _p, k) { bell(v, { f: 220, ratio: 1.5, index: 4, d: 0.4, g: 0.06 * gk(k), rev: 0.35 }) },
    // entra in campo: tuono lontano
    etb(v, _p, k) { noise(v, { d: 0.6, a: 0.06, g: 0.06 * gk(k), color: 'brown', lp: 700, lp2: 120, delay: 0.05, rev: 0.4 }) },
    // risolve: due scintille
    resolve(v, _p, k) { crackle(v, 0.035 * gk(k), 2, 0.02) },
  },
}
// campioni registrati (SFX.md): strati per tipo; i tipi assenti usano gli strati comuni, la sintesi qui sopra è il ripiego
p.samples = {
  cast: [{ id: 'thor-crackle' }, { id: 'c-cast', g: 0.5 }],
  attack: [{ id: 'thor-throw' }, { id: 'thor-lightning', at: 0.15, g: 0.8 }],
  damage: [{ id: 'thor-lightning' }, { id: 'thor-hammer', min: 0.45 }, { id: 'thor-thunder', min: 0.75, at: 0.05, g: 0.8 }],
  etb: [{ id: 'thor-hammer', g: 0.7 }, { id: 'thor-crackle', g: 0.5 }],
  block: [{ id: 'thor-hammer', g: 0.8 }],
  die: [{ id: 'thor-thunder', g: 0.7 }, { id: 'c-die', g: 0.5 }],
  resolve: [{ id: 'thor-crackle', g: 0.6 }, { id: 'c-resolve', g: 0.7 }],
  lifeloss: [{ id: 'thor-thunder', g: 0.5 }, { id: 'c-lifeloss' }],
}
export default p
