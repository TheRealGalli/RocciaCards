/* Thunderbolts · Si minore punk. Antieroi: scariche distorte, glitch «RGB» (tre voci sfasate L/C/R), botte da strada,
   sotto il vuoto scuro della Sentry. */
import { boom, noise, tone } from '../synth'
import type { Profile } from '../sfx'
const p: Profile = {
  root: 123.47, wave: 'square', chord: [0, 7, 12, 15], noise: 'white', metal: 2.9, grit: 0.7, space: 0.15, bright: 10000, weight: 1.1,
  extra: {
    // scarica che sale, poi lo split RGB: la stessa nota tre volte, sinistra / centro / destra, scalate di pochi ms
    cast(v, p, k) {
      tone(v, { f: p.root * 4, type: 'sawtooth', d: 0.25, g: 0.05 * k, vib: [55, 900], lp: 4000, drive: 0.6 })
      ;[-0.8, 0, 0.8].forEach((pan, i) => tone(v, { f: p.root * 8, f2: p.root * 6, glide: 0.06, type: 'square', d: 0.05, g: 0.03 * k, lp: 5000, pan, delay: 0.24 + i * 0.022 }))
    },
    // fendente con lo stutter: tre schiocchi di rumore che accelerano
    attack(v, _p, k) { [0, 0.07, 0.12].forEach((d, i) => noise(v, { d: 0.045, g: (0.12 - i * 0.025) * k, bp: 1800 + i * 600, q: 2, delay: 0.1 + d })) },
    // colpo che frigge: sega che cade con vibrato rapido (la scarica entra nel bersaglio)
    damage(v, _p, k) { tone(v, { f: 600, f2: 90, glide: 0.2, type: 'sawtooth', d: 0.2, g: 0.06 * k, vib: [70, 1200], lp: 5000, drive: 0.5 }) },
    // blocco: crepitio elettrico corto sopra l'urto
    block(v, _p, k) { for (let i = 0; i < 3; i++) noise(v, { d: 0.018, g: 0.07 * k, hp: 3000, pan: (i - 1) * 0.6, delay: 0.03 + i * 0.035 }) },
    // muore: il vuoto della Sentry, un sub che sprofonda sotto la discesa
    die(v, p, k) { boom(v, { f: p.root, f2: p.root / 4, d: 0.6, g: 0.18 * k, delay: 0.05 }) },
  },
}
// campioni registrati (SFX.md): strati per tipo; i tipi assenti usano gli strati comuni, la sintesi qui sopra è il ripiego
p.samples = {
  cast: [{ id: 'thunderbolts-buzz' }],
  attack: [{ id: 'c-whoosh', g: 0.6 }, { id: 'thunderbolts-punch', at: 0.15 }],
  damage: [{ id: 'thunderbolts-zap' }, { id: 'thunderbolts-punch', max: 0.6 }, { id: 'c-impact-heavy', min: 0.6, max: 0.9 }, { id: 'c-lethal', min: 0.9 }],
  etb: [{ id: 'thunderbolts-shock' }, { id: 'c-land', g: 0.6 }],
  block: [{ id: 'thunderbolts-zap', g: 0.7 }, { id: 'c-block', g: 0.7 }],
  die: [{ id: 'thunderbolts-glitch' }, { id: 'c-die', g: 0.6 }],
  resolve: [{ id: 'thunderbolts-glitch', g: 0.7 }],
  lifeloss: [{ id: 'thunderbolts-shock', g: 0.6 }, { id: 'c-lifeloss' }],
}
export default p
