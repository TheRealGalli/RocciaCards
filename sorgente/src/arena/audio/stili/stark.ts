/* Stark Tech (Iron Man) · Mi minore. Tecnologia: repulsori che si caricano e sparano, servomotori, HUD, scudo d'energia.
   Il fischio di carica sale ma resta sotto i 4 kHz e breve; il colpo di repulsore è un «tsiu» quadro filtrato su un tonfo. */
import { bell, noise, tone } from '../synth'
import { DMG, click, gk, pw, whoosh, type Profile } from '../sfx'
const p: Profile = {
  root: 164.81, wave: 'sawtooth', chord: [0, 7, 12, 19], noise: 'white', metal: 2.76, grit: 0.25, space: 0.25, bright: 12000, weight: 1,
  extra: {
    // fischio di carica del repulsore
    cast(v, _p, k) { tone(v, { f: 700, f2: 3600, glide: 0.3, type: 'sine', a: 0.06, d: 0.24, g: 0.035 * gk(k), vib: [32, 18] }) },
    // colpo di repulsore: scarica quadra che cade + soffio luminoso
    attack(v, _p, k) {
      const x = pw(k), g = gk(k)
      tone(v, { f: 2200, f2: 260, glide: 0.16, type: 'square', d: 0.18, g: 0.04 * g, lp: 4200, lp2: 600, delay: 0.1 })
      noise(v, { d: 0.12 + 0.06 * x, a: 0.004, g: 0.05 * g, bp: 2600, bp2: 700, q: 2, delay: 0.1 })
    },
    // servo + doppio bip HUD
    etb(v, _p, k) {
      const g = gk(k)
      tone(v, { f: 220, f2: 660, glide: 0.1, type: 'square', d: 0.09, g: 0.025 * g, lp: 2200 })
      bell(v, { f: 1320, ratio: 3, index: 0.5, d: 0.1, g: 0.026 * g, delay: 0.13 })
      bell(v, { f: 1760, ratio: 3, index: 0.5, d: 0.14, g: 0.022 * g, delay: 0.2 })
    },
    // scudo d'energia: ronzio passa-banda che si chiude
    block(v, _p, k) { noise(v, { d: 0.18, g: 0.05 * gk(k), bp: 2800, bp2: 800, q: 3 }); tone(v, { f: 330, type: 'sawtooth', d: 0.16, g: 0.03 * gk(k), lp: 1400, vib: [40, 30] }) },
    // l'armatura incassa: ping metallico breve
    damage(v, _p, k) { bell(v, { f: 880, ratio: 2.76, index: 2.5, d: 0.16, g: 0.035 * gk(k), delay: 0.01 }); click(v, { g: 0.06 * gk(k), hp: 3000, lp: 9000, d: 0.006 }) },
    // HUD: conferma a due toni
    resolve(v, _p, k) { tone(v, { f: 1320, type: 'sine', d: 0.05, g: 0.025 * gk(k), delay: 0.12 }); tone(v, { f: 1976, type: 'sine', d: 0.07, g: 0.02 * gk(k), delay: 0.17 }) },
    // reattore ARC: ronzio che sale
    lifegain(v, _p, k) { tone(v, { f: 330, f2: 660, glide: 0.3, type: 'sine', a: 0.05, d: 0.35, g: 0.035 * gk(k), vib: [60, 12] }) },
    // la carta viene smontata: servo che scende
    die(v, _p, k) { tone(v, { f: 520, f2: 140, glide: 0.25, type: 'square', d: 0.22, g: 0.022 * gk(k), lp: 1500 }); whoosh(v, { d: 0.2, g: 0.03 * gk(k), from: 3000, to: 600, swell: 0.2, q: 2 }) },
  },
}
// campioni registrati (SFX.md): strati per tipo; i tipi assenti usano gli strati comuni, la sintesi qui sopra è il ripiego
p.samples = {
  cast: [{ id: 'stark-charge' }, { id: 'c-cast', g: 0.45 }],
  attack: [{ id: 'c-whoosh', g: 0.55 }, { id: 'stark-repulsor', at: 0.1 }],
  etb: [{ id: 'stark-servo' }, { id: 'c-land', g: 0.6 }, { id: 'stark-hud', at: 0.3, g: 0.8 }],
  block: [{ id: 'stark-shield' }, { id: 'c-block', g: 0.6 }],
  damage: [{ id: 'stark-armor', g: 0.7 }, ...DMG],
  resolve: [{ id: 'stark-hud' }, { id: 'c-resolve', g: 0.55 }],
  die: [{ id: 'stark-servo', rate: 0.8, g: 0.7 }, { id: 'c-die' }],
  counter: [{ id: 'stark-hud', g: 0.8 }],
  lifegain: [{ id: 'stark-shield', g: 0.5 }, { id: 'c-lifegain' }],
}
export default p
