/* Ultron Unbound · Mi bemolle minore. Macchina fredda: tutto passa nel bitcrush (crush), metalli inarmonici,
   bit binari 0/12 come l'arpeggio della musica, l'occhio rosso che scansiona, il «purge protocol». */
import { bell, noise, tone } from '../synth'
import type { Profile } from '../sfx'
const p: Profile = {
  root: 155.56, wave: 'square', chord: [0, 1, 7, 12], noise: 'white', metal: 3.41, grit: 0.4, space: 0.2, bright: 9000, crush: 10, weight: 1.1,
  extra: {
    // il drone si avvia: tre bit binari (tonica, ottava, tonica) come l'arpeggio di ultron_polso
    cast(v, p, k) { [1, 2, 1].forEach((m, i) => tone(v, { f: p.root * 2 * m, type: 'square', d: 0.035, g: 0.035 * k, delay: 0.04 + i * 0.06, lp: 3200 })) },
    // raggio dell'occhio rosso: sega che cade con la risonanza
    attack(v, p, k) { tone(v, { f: p.root * 16, f2: p.root * 2, glide: 0.22, type: 'sawtooth', d: 0.24, g: 0.045 * k, lp: 4500, q: 6, delay: 0.05 }) },
    // lamiera: urto inarmonico basso
    block(v, p, k) { bell(v, { f: p.root, ratio: 1.414, index: 5, d: 0.4, g: 0.07 * k, rev: 0.25 }) },
    // drone che si avvia (servo a scatti)
    etb(v, p, k) { for (let i = 0; i < 3; i++) tone(v, { f: p.root * 4, type: 'square', d: 0.03, g: 0.04 * k, delay: i * 0.05, lp: 3000 }) },
    // colpo nel metallo: campana FM 3.41 molto modulata
    damage(v, p, k) { bell(v, { f: p.root * 2, ratio: 3.41, index: 6, d: 0.35, g: 0.07 * k }) },
    // spegnimento: il motore cala di due ottave e si strozza
    die(v, p, k) { tone(v, { f: p.root * 2, f2: p.root / 2, glide: 0.7, type: 'square', a: 0.01, d: 0.75, g: 0.05 * k, lp: 1800, lp2: 150 }) },
    // cancellazione (purge): raffica di bit che si sgranano verso l'alto
    exile(v, p, k) { for (let i = 0; i < 4; i++) noise(v, { d: 0.025, g: 0.06 * k, bp: 1500 * (i + 1), q: 4, delay: 0.05 + i * 0.045 }) },
    // vita persa: bip d'allarme a tritono, come ultron_pericolo
    lifeloss(v, p, k) { tone(v, { f: p.root * 4, type: 'square', d: 0.07, g: 0.03 * k, lp: 3500, delay: 0.02 }); tone(v, { f: p.root * 4 * Math.SQRT2, type: 'square', d: 0.07, g: 0.03 * k, lp: 3500, delay: 0.13 }) },
    token(v, p, k) { tone(v, { f: p.root * 2, f2: p.root * 6, glide: 0.08, type: 'square', d: 0.1, g: 0.05 * k, lp: 3500 }) },
  },
}
// campioni registrati (SFX.md): strati per tipo; i tipi assenti usano gli strati comuni, la sintesi qui sopra è il ripiego
p.samples = {
  cast: [{ id: 'ultron-drone' }],
  resolve: [{ id: 'ultron-data' }],
  etb: [{ id: 'ultron-metal' }, { id: 'ultron-data', at: 0.1, g: 0.6 }],
  attack: [{ id: 'c-whoosh', g: 0.6 }, { id: 'ultron-glitch', at: 0.05, g: 0.5 }, { id: 'ultron-hit', at: 0.17 }],
  block: [{ id: 'ultron-metal' }],
  damage: [{ id: 'ultron-hit' }, { id: 'c-impact-heavy', min: 0.6, max: 0.9 }, { id: 'c-lethal', min: 0.9 }],
  die: [{ id: 'ultron-glitch' }, { id: 'c-die', g: 0.7 }],
  counter: [{ id: 'ultron-data', g: 0.7 }],
  token: [{ id: 'ultron-glitch', g: 0.6 }],
}
export default p
