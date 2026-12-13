/* S.H.I.E.L.D. · Sol minore. Spionaggio tattico: radio che gracchia, sonar in eco, otturatori, colpi silenziati,
   spazzata del radar, raffica di dati cifrati. Timbro asciutto e preciso (quadra filtrata, poco riverbero). */
import { bell, noise, tone } from '../synth'
import { DMG, type Profile } from '../sfx'

/** ping del sonar: campana FM quasi pura con tre ritorni d'eco che calano (dal centro verso i lati) */
const sonar = (v: Parameters<typeof bell>[0], f: number, g: number, delay = 0) => {
  for (let i = 0; i < 3; i++) bell(v, { f, ratio: 1, index: 0.35, d: 0.55, g: g * Math.pow(0.45, i), delay: delay + i * 0.19, pan: i === 0 ? 0 : (i % 2 ? 0.35 : -0.35), rev: 0.35 })
}

const p: Profile = {
  root: 196, wave: 'square', chord: [0, 3, 7, 10], noise: 'white', metal: 3.01, grit: 0.12, space: 0.18, bright: 9000, weight: 0.8,
  extra: {
    // radio: gracchio di squelch + doppio bip «in ascolto»
    cast(v, _p, k) {
      noise(v, { d: 0.06, g: 0.05 * k, bp: 1800, q: 2.5 })
      tone(v, { f: 1568, type: 'square', d: 0.035, g: 0.025 * k, lp: 3200, delay: 0.07 })
      tone(v, { f: 1568, type: 'square', d: 0.035, g: 0.025 * k, lp: 3200, delay: 0.14 })
    },
    // sonar che trova il bersaglio
    resolve(v, _p, k) { sonar(v, 784, 0.06 * k) },
    // agente in posizione: click radio + due bip che salgono («ricevuto»)
    etb(v, _p, k) {
      noise(v, { d: 0.012, g: 0.06 * k, hp: 3000 })
      tone(v, { f: 1175, type: 'square', d: 0.04, g: 0.022 * k, lp: 3000, delay: 0.05 })
      tone(v, { f: 1568, type: 'square', d: 0.05, g: 0.022 * k, lp: 3000, delay: 0.11 })
    },
    // colpo silenziato + otturatore (scatto doppio)
    attack(v, _p, k) {
      noise(v, { d: 0.05, g: 0.1 * k, bp: 900, q: 1.5, delay: 0.04 })
      noise(v, { d: 0.012, g: 0.1 * k, hp: 2500, delay: 0.12 })
      noise(v, { d: 0.012, g: 0.08 * k, hp: 2500, delay: 0.17 })
    },
    // scudo tattico: urto smorzato + bip di conferma
    block(v, _p, k) { tone(v, { f: 2093, type: 'sine', d: 0.06, g: 0.025 * k, delay: 0.1 }) },
    // spazzata del radar: soffio stretto che gira + ping sul bersaglio
    reveal(v, _p, k) {
      noise(v, { d: 0.45, a: 0.15, g: 0.05 * k, bp: 600, bp2: 4000, q: 6, pan: -0.3 })
      sonar(v, 1175, 0.04 * k, 0.4)
    },
    // estrazione: raffica di dati cifrati (bip quadri rapidi che salgono)
    exile(v, _p, k) {
      const steps = [0, 7, 3, 10, 5, 12, 8, 15]
      steps.forEach((s, i) => tone(v, { f: 784 * Math.pow(2, s / 12), type: 'square', d: 0.025, g: 0.018 * k, lp: 4000, delay: 0.03 + i * 0.035 }))
    },
    // allarme di vita: due toni da sala operativa
    lifeloss(v, _p, k) {
      tone(v, { f: 932, type: 'square', d: 0.08, g: 0.02 * k, lp: 2500, delay: 0.05 })
      tone(v, { f: 880, type: 'square', d: 0.1, g: 0.02 * k, lp: 2500, delay: 0.17 })
    },
  },
}
// campioni registrati (SFX.md): strati per tipo; i tipi assenti usano gli strati comuni, la sintesi qui sopra è il ripiego
p.samples = {
  cast: [{ id: 'shield-radio' }, { id: 'c-cast', g: 0.5 }],
  resolve: [{ id: 'shield-sonar' }],
  etb: [{ id: 'shield-jet', g: 0.7 }, { id: 'c-land', at: 0.1, g: 0.6 }],
  attack: [{ id: 'c-whoosh', g: 0.4 }, { id: 'shield-silenced' }],
  block: [{ id: 'shield-shutter' }, { id: 'c-block', g: 0.7 }],
  reveal: [{ id: 'shield-sonar' }, { id: 'c-reveal', g: 0.5 }],
  counter: [{ id: 'shield-radio', g: 0.8 }],
  token: [{ id: 'shield-shutter' }],
  damage: [{ id: 'shield-silenced' }, ...DMG],
}
export default p
