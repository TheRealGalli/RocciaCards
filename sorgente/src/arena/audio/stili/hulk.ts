/* Gamma Rage (Hulk) · Re minore. Peso: tonfi enormi, terra che trema, ruggito, roccia che si spacca.
   Il grave pesante sta fra 60 e 150 Hz (i portatili lo rendono), il sub sotto i 45 Hz solo nei colpi forti. */
import { boom, noise, tone } from '../synth'
import { click, crumble, gk, pw, thump, type Profile } from '../sfx'
const p: Profile = {
  root: 73.42, wave: 'sawtooth', chord: [0, 7, 12, 19], noise: 'brown', metal: 1.73, grit: 0.6, space: 0.2, bright: 6000, weight: 1.5,
  extra: {
    // ruggito: sega saturata col vibrato rapido, più un ringhio di rumore
    attack(v, p, k) {
      const x = pw(k), g = gk(k)
      tone(v, { f: p.root * 2, f2: p.root * 1.3, glide: 0.4, type: 'sawtooth', a: 0.04, d: 0.36 + 0.12 * x, g: 0.1 * g, lp: 900 + 500 * x, drive: 0.8, vib: [28, 60] })
      noise(v, { d: 0.3, a: 0.05, g: 0.05 * g, color: 'pink', bp: 600, q: 1.5, delay: 0.02 })
    },
    // terra che trema: il colpo forte scuote il tavolo
    damage(v, _p, k) {
      const x = pw(k), g = gk(k)
      boom(v, { f: 95, f2: 34, d: 0.5 + 0.3 * x, g: 0.26 * g, drive: 0.5 })
      noise(v, { d: 0.45 + 0.3 * x, a: 0.02, g: 0.1 * g, color: 'brown', lp: 420, delay: 0.03 })
      crumble(v, { n: 3 + Math.round(4 * x), g: 0.05 * g, lp: 1400, delay: 0.08, color: 'pink' })
    },
    // passo enorme
    etb(v, _p, k) { thump(v, { f: 85, f2: 38, d: 0.32, g: 0.22 * gk(k), drive: 0.4, tick: 0.2, tickHp: 800 }) },
    // roccia che si spacca
    block(v, _p, k) { click(v, { g: 0.12 * gk(k), hp: 700, lp: 3500, d: 0.02 }); crumble(v, { n: 4, g: 0.05 * gk(k), lp: 1600, delay: 0.03, spread: 0.6 }) },
    // rabbia che monta
    cast(v, p, k) { tone(v, { f: p.root, f2: p.root * 2, glide: 0.3, type: 'sawtooth', a: 0.05, d: 0.25, g: 0.06 * gk(k), lp: 600, lp2: 1600, drive: 0.9 }) },
    // crolla come un masso
    die(v, _p, k) { thump(v, { f: 70, f2: 32, d: 0.4, g: 0.18 * gk(k), tick: 0.15, tickHp: 700, delay: 0.12 }) },
  },
}
// campioni registrati (SFX.md): strati per tipo; i tipi assenti usano gli strati comuni, la sintesi qui sopra è il ripiego
p.samples = {
  cast: [{ id: 'hulk-roar', g: 0.8 }, { id: 'c-cast', g: 0.4 }],
  attack: [{ id: 'c-whoosh', g: 0.7 }, { id: 'hulk-grunt', g: 0.8 }, { id: 'c-impact', at: 0.17 }],
  etb: [{ id: 'hulk-stomp' }, { id: 'hulk-grunt', at: 0.05, g: 0.6 }],
  damage: [{ id: 'c-impact', max: 0.5 }, { id: 'hulk-stomp', max: 0.5, g: 0.6 }, { id: 'hulk-smash', min: 0.5, max: 0.9 }, { id: 'hulk-smash', min: 0.9 }, { id: 'c-lethal', min: 0.9, g: 0.7 }],
  block: [{ id: 'hulk-stomp', g: 0.8 }, { id: 'c-block', g: 0.7 }],
  die: [{ id: 'hulk-rubble' }, { id: 'c-die', g: 0.6 }],
  land: [{ id: 'hulk-stomp', g: 0.5 }],
}
export default p
