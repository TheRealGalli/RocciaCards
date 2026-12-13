/* Mad Titan (Thanos) · Do diesis minore (C#3, come la musica). Cosmico e inevitabile: sub enorme, le sei gemme
   (campane FM d'oro, rapporto aureo), il guanto che si carica, lo schiocco e la polvere. */
import { bell, boom, noise, st, tone } from '../synth'
import type { Profile } from '../sfx'

/** le sei gemme: Spazio, Mente, Realtà, Potere, Tempo, Anima, sui gradi del motivo (tonica, b6, quinta) in alto */
const GEMS = [24, 31, 32, 36, 39, 43]

const p: Profile = {
  root: 138.59, wave: 'sawtooth', chord: [0, 7, 8, 12], noise: 'brown', metal: 1.618, grit: 0.3, space: 0.55, bright: 8000, weight: 1.4,
  extra: {
    // il guanto si carica: bordone grave che sale lento sotto la carica di base
    cast(v, p, k) { tone(v, { f: st(p.root, -12), f2: st(p.root, -5), glide: 0.4, type: 'sawtooth', a: 0.08, d: 0.4, g: 0.06 * k, lp: 500, drive: 0.4, rev: 0.3 }) },
    // le gemme si accendono una dopo l'altra
    resolve(v, p, k) { GEMS.forEach((s, i) => bell(v, { f: st(p.root, s - 12), ratio: 1.618, index: 0.8, d: 0.9, g: 0.022 * k, delay: i * 0.045, pan: (i - 2.5) * 0.3, rev: 0.6 })) },
    // entra un Titano: sub che cade lento + accordo di coro (sega filtrata) in b6
    etb(v, p, k) {
      boom(v, { f: 70, f2: 30, d: 0.7, g: 0.22 * k, delay: 0.02 })
      ;[0, 8, 12].forEach((s, i) => tone(v, { f: st(p.root, s), type: 'sawtooth', a: 0.12, d: 0.5, g: 0.02 * k, lp: 1400, detune: (i - 1) * 9, pan: (i - 1) * 0.4, rev: 0.6, delay: 0.05 }))
    },
    // danno: un passo del Titano, lunghissimo
    damage(v, _p, k) { boom(v, { f: 60, f2: 28, d: 0.9, g: 0.3 * k }) },
    // muore: lo schiocco, poi la polvere che si disperde verso l'alto
    die(v, _p, k) {
      noise(v, { d: 0.02, g: 0.2 * k, hp: 2500 })
      noise(v, { d: 0.9, a: 0.1, g: 0.07 * k, color: 'pink', hp: 1500, hp2: 6000, delay: 0.05, rev: 0.5 })
    },
    // esilio: risucchio nella Gemma dell'Anima (campana che sale e si spegne)
    exile(v, p, k) { bell(v, { f: st(p.root, 24), f2: st(p.root, 36), ratio: 1.618, index: 1, d: 0.6, g: 0.03 * k, rev: 0.7, delay: 0.1 }) },
    // vita persa: un rintocco grave sotto il tremolo di base
    lifeloss(v, p, k) { bell(v, { f: st(p.root, -12), ratio: 1.414, index: 1.2, d: 0.8, g: 0.05 * k, rev: 0.4 }) },
  },
}
// campioni registrati (SFX.md): strati per tipo; i tipi assenti usano gli strati comuni, la sintesi qui sopra è il ripiego
p.samples = {
  cast: [{ id: 'thanos-gem' }, { id: 'c-cast', g: 0.4 }],
  resolve: [{ id: 'thanos-gem', g: 0.8 }],
  etb: [{ id: 'thanos-sub' }, { id: 'thanos-gem', at: 0.05, g: 0.5 }],
  attack: [{ id: 'c-whoosh', g: 0.6 }, { id: 'thanos-punch', at: 0.17 }],
  damage: [{ id: 'c-impact', max: 0.6 }, { id: 'thanos-punch', min: 0.6 }, { id: 'thanos-sub', min: 0.6, g: 0.7 }, { id: 'c-lethal', min: 0.9, g: 0.8 }],
  die: [{ id: 'thanos-dust' }, { id: 'c-die', g: 0.6 }],
  exile: [{ id: 'thanos-snap' }],
  block: [{ id: 'thanos-punch', g: 0.8 }, { id: 'c-block', g: 0.6 }],
  lifeloss: [{ id: 'thanos-sub', g: 0.6 }, { id: 'c-lifeloss' }],
}
export default p
