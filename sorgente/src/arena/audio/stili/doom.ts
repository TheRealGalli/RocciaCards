/* Doom Reigns (Dottor Destino) · Do frigio. Regale e cupo: organo, gong, rune verdi di stregoneria latveriana e armatura di ferro. */
import { arp, bell, boom, noise, tone } from '../synth'
import { DMG, type Profile } from '../sfx'
const p: Profile = {
  root: 130.81, wave: 'square', chord: [0, 1, 7, 12], noise: 'pink', metal: 1.41, grit: 0.2, space: 0.45, bright: 7000, weight: 1.1,
  extra: {
    // accordo d'organo (Do-Sol-Do) + cerchio di rune: campanelle frigie che salgono (Do Reb Sol Do)
    cast(v, p, k) {
      [0, 7, 12].forEach((s, i) => tone(v, { f: p.root * Math.pow(2, (s - 12) / 12), type: 'square', a: 0.04, d: 0.5, g: 0.035 * k, lp: 1200, detune: (i - 1) * 6, rev: 0.4 }))
      arp(v, p.root * 4, [0, 1, 7, 12], 0.07, (f, delay) => bell(v, { f, ratio: 3, index: 1.2, d: 0.35, g: 0.022 * k, delay: 0.12 + delay, rev: 0.55 }))
    },
    resolve(v, p, k) { bell(v, { f: p.root / 2, ratio: 1.41, index: 4, d: 1.1, g: 0.08 * k, rev: 0.5 }) },                // gong
    // raggio dal guanto: sega che cade col ringhio + rintocco di ferro all'impatto
    attack(v, p, k) {
      tone(v, { f: p.root * 8, f2: p.root * 2, glide: 0.22, type: 'sawtooth', a: 0.01, d: 0.25, g: 0.04 * k, lp: 3500, lp2: 700, drive: 0.5, delay: 0.05 })
      bell(v, { f: p.root * 1.5, ratio: 2.41, index: 3, d: 0.4, g: 0.035 * k, delay: 0.28, rev: 0.3 })
    },
    // campo di forza mistico: ronzio frigio (Do + Reb) che vibra, sopra l'urto base
    block(v, p, k) {
      tone(v, { f: p.root * 2, type: 'triangle', a: 0.02, d: 0.35, g: 0.035 * k, vib: [9, 30], rev: 0.35 })
      tone(v, { f: p.root * 2 * Math.pow(2, 1 / 12), type: 'triangle', a: 0.02, d: 0.35, g: 0.025 * k, vib: [7, 30], rev: 0.35 })
    },
    damage(v, p, k) { bell(v, { f: p.root, ratio: 2.41, index: 5, d: 0.6, g: 0.06 * k, rev: 0.4 }) },                     // armatura
    // Destino non muore, si ritira: organo che cala di un semitono frigio (Reb → Do) e polvere di ferro
    die(v, p, k) {
      tone(v, { f: p.root * Math.pow(2, 1 / 12), f2: p.root, glide: 0.5, type: 'square', a: 0.05, d: 0.9, g: 0.04 * k, lp: 1000, lp2: 300, rev: 0.5 })
      noise(v, { d: 0.5, a: 0.05, g: 0.04 * k, bp: 2200, bp2: 500, q: 2, delay: 0.1 })
    },
    // l'ingresso del sovrano: colpo di timpano grave
    etb(v, p, k) { boom(v, { f: p.root, f2: p.root / 2, d: 0.5, g: 0.18 * k, rev: 0.35 }) },
  },
}
// campioni registrati (SFX.md): strati per tipo; i tipi assenti usano gli strati comuni, la sintesi qui sopra è il ripiego
p.samples = {
  cast: [{ id: 'doom-hex' }],
  resolve: [{ id: 'doom-gong', g: 0.8 }],
  etb: [{ id: 'doom-armor' }, { id: 'doom-organ', at: 0.05, g: 0.6 }],
  attack: [{ id: 'c-whoosh', g: 0.6 }, { id: 'doom-blast', at: 0.1 }],
  block: [{ id: 'doom-armor' }],
  damage: [{ id: 'doom-blast', g: 0.7 }, ...DMG],
  die: [{ id: 'doom-gong', g: 0.7 }, { id: 'c-die' }],
  reveal: [{ id: 'doom-organ' }],
  countered: [{ id: 'doom-hex', g: 0.6 }, { id: 'c-countered' }],
  exile: [{ id: 'doom-hex', g: 0.7 }, { id: 'c-exile', g: 0.7 }],
}
export default p
