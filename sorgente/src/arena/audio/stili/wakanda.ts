/* Wakanda Throne (Black Panther) · Fa minore pentatonico. Marimba FM, tamburi parlanti (tonfi intonati che salgono
   e scendono), ronzio del vibranio (seno grave col vibrato) che assorbe l'energia e la restituisce. */
import { bell, noise, st, tone, type Voice } from '../synth'
import { DMG, type Profile } from '../sfx'

/** marimba: FM a rapporto 4, indice che cade subito (legno) */
const marimba = (v: Voice, f: number, g: number, delay = 0, pan = 0) => bell(v, { f, ratio: 4, index: 0.9, d: 0.32, g, delay, pan, rev: 0.25 })
/** tamburo parlante: seno che sale (o scende) di qualche semitono, con lo schiocco della pelle */
const parla = (v: Voice, f: number, semis: number, g: number, delay = 0, pan = 0) => {
  tone(v, { f, f2: st(f, semis), glide: 0.11, type: 'sine', a: 0.002, d: 0.16, g, delay, pan, drive: 0.2 })
  noise(v, { d: 0.02, g: g * 0.35, bp: 1800, q: 1.5, delay, pan })
}

const p: Profile = {
  root: 174.61, wave: 'triangle', chord: [0, 3, 7, 10], noise: 'pink', metal: 4, grit: 0.1, space: 0.3, bright: 10000, weight: 1,
  replace: {
    // risolve: tre colpi di marimba sulla pentatonica (Fa, Do, Mib)
    resolve(v, p, k) { [0, 7, 10].forEach((s, i) => marimba(v, st(p.root * 2, s), 0.08 * k, i * 0.06, (i - 1) * 0.3)) },
    // vita: la pentatonica che sale sulla marimba
    lifegain(v, p, k) { [0, 3, 5, 7, 12].forEach((s, i) => marimba(v, st(p.root * 2, s), 0.065 * k, i * 0.055, (i - 2) * 0.2)) },
  },
  extra: {
    // lancio: il vibranio si carica (ronzio col vibrato che sale)
    cast(v, p, k) { tone(v, { f: p.root / 2, f2: p.root, glide: 0.35, type: 'sine', a: 0.06, d: 0.4, g: 0.08 * k, vib: [9, 25] }) },
    // entra in campo: chiamata e risposta dei tamburi parlanti
    etb(v, p, k) { parla(v, p.root, 4, 0.11 * k, 0.04, -0.25); parla(v, p.root * 0.75, -3, 0.1 * k, 0.17, 0.25) },
    // attacco: due tamburi parlanti che scendono
    attack(v, p, k) { parla(v, p.root, -5, 0.14 * k); parla(v, st(p.root, 3), -6, 0.11 * k, 0.1) },
    // parata: il vibranio assorbe il colpo (ronzio grave)
    block(v, p, k) { tone(v, { f: p.root / 2, type: 'sine', a: 0.02, d: 0.5, g: 0.1 * k, vib: [7, 30] }) },
    // danno: energia cinetica restituita (ronzio che si gonfia e scoppia in un soffio luminoso)
    damage(v, p, k) {
      tone(v, { f: p.root / 2, f2: p.root * 2, glide: 0.14, type: 'triangle', a: 0.08, d: 0.22, g: 0.07 * k, vib: [12, 40], lp: 2500 })
      noise(v, { d: 0.35, a: 0.01, g: 0.06 * k, color: 'pink', bp: 3500, bp2: 900, q: 1.2, delay: 0.14, rev: 0.35 })
    },
    // terra: un tamburo parlante grave e morbido
    land(v, p, k) { parla(v, p.root / 2, 3, 0.07 * k) },
  },
}
// campioni registrati (SFX.md): strati per tipo; i tipi assenti usano gli strati comuni, la sintesi qui sopra è il ripiego
p.samples = {
  cast: [{ id: 'wakanda-marimba' }, { id: 'c-cast', g: 0.5 }],
  resolve: [{ id: 'wakanda-marimba' }],
  etb: [{ id: 'wakanda-drum' }, { id: 'wakanda-vibranium', g: 0.5 }],
  attack: [{ id: 'wakanda-claw' }, { id: 'wakanda-roar', g: 0.6 }],
  block: [{ id: 'wakanda-vibranium' }],
  damage: [{ id: 'wakanda-claw', g: 0.6 }, ...DMG],
  lifegain: [{ id: 'wakanda-vibranium', g: 0.5 }, { id: 'c-lifegain' }],
  land: [{ id: 'wakanda-drum', g: 0.6 }, { id: 'c-land', g: 0.6 }],
}
export default p
