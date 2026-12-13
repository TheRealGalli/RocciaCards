/* Arena · lo strato ASCII delle mosse: ogni mossa ha anche una versione "da terminale" nei glifi e nei colori del mazzo
   (polvere ░▒▓ e gemme di Thanos, pioggia binaria e DELETE di Ultron, rune ϟ di Thor, lettere greche di Doom,
   letture esadecimali di Stark, detriti #@% di Hulk...) e i grandi eventi lasciano una scritta fatta di glifi
   (danni, +1/+1, vita, KO). Tutto è funzione pura di a (0..1) e del random deterministico r: niente stato.
   I glifi stanno sulla griglia CELL (si muovono a scatti di cella, come in un terminale); le scritte su una griglia propria. */
import { clamp01, eo, hash, lerp, ph, type Box, type Pt, type Rnd } from '../../../fx/attacks'
import type { Move, MoveKind } from '../moves'
import { BLOCKS, CELL, RAMP, drawGlyph, rowOf, safeChars, type AKey, type Atlas } from './atlas'
import { pixelMask } from './font5x7'

const TAU = Math.PI * 2
type Ctx = CanvasRenderingContext2D

/** contesto di disegno ASCII: n = glifi ancora disponibili in questo fotogramma, q = qualità 0.5..1 (densità) */
export type AC = { x: Ctx; at: Atlas; t: number; n: number; q: number; w: number; h: number; alpha: number; top?: boolean; stamp?: boolean }
/* top: le scritte (aStamp) vanno sopra a tutto. Il chiamante fa due passate: top = false disegna tutto tranne le scritte,
   top = true solo le scritte (gl scarta i glifi della passata sbagliata). */

type Sig = 'gems' | 'eyes' | 'runes' | 'penta' | 'hex' | 'smash' | 'tentacle' | 'lock' | 'void' | 'chaos' | 'star' | 'claw' | 'hexa' | 'radar'
type Die = 'dust' | 'shatter' | 'glitch' | 'burn' | 'void' | 'shrink'
export type AStyle = {
  ch: string          // glifi del mazzo
  hot: string         // glifi brillanti (teste, bordi delle scritte)
  fill: string        // glifi pieni per le scritte (devono "leggersi")
  dust: string        // detriti / particelle
  ko: string          // scritta di morte
  grav: number; drift: number   // px nella vita di una particella: grav > 0 cade, < 0 sale; drift verso destra
  k1: AKey; k2: AKey; hi: AKey
  sig: Sig; die: Die
  rain?: string       // pioggia a colonne (Ultron, Thor)
  read?: (r: Rnd, t: number) => string
}
const hx = (v: number, n = 2) => Math.floor(v * 16 ** n).toString(16).toUpperCase().padStart(n, '0')
const bits = (r: Rnd, k: number, n = 8) => { let s = ''; for (let i = 0; i < n; i++) s += r(k + i) > 0.5 ? '1' : '0'; return s }

export const ASTYLES: Record<string, AStyle> = {
  stark: { ch: '0123456789ABCDEF', hot: '<>[]=', fill: '0123456789ABCDEF', dust: '01[]<>=', ko: 'OFFLINE', grav: 120, drift: 0, k1: 'arc', k2: 'gold', hi: 'arc2', sig: 'hex', die: 'shatter',
    read: (r, t) => `PWR 0x${hx(r(1), 4)} ARC ${60 + Math.floor(hash(r(2) + Math.floor(t * 6)) * 40)}%` },
  doom: { ch: 'ΨΩΞΦΔΣΛΠΘ', hot: '#=+', fill: 'ΨΩΞΦΔΣΘ', dust: 'ΨΩΞΦΔΣΛΠΘ', ko: 'KNEEL', grav: -150, drift: 10, k1: 'red2', k2: 'arc', hi: 'arc2', sig: 'penta', die: 'burn',
    read: r => `ΨΩΞ::${hx(r(3), 3)}::ΔΣΛ` },
  hulk: { ch: '#@%&X!', hot: '█▓', fill: '#@%&', dust: '#@%&X▓▒', ko: 'SMASH', grav: 340, drift: 0, k1: 'red2', k2: 'gold', hi: 'gold2', sig: 'smash', die: 'shatter' },
  thor: { ch: 'ϟΛΨ/\\|^*', hot: 'ϟ', fill: 'ϟ#Λ', dust: '*·ϟ\'', ko: 'KRAK', grav: -70, drift: 0, k1: 'arc', k2: 'red2', hi: 'white', sig: 'runes', die: 'burn', rain: 'ϟ|/\\' },
  hydra: { ch: '~$%§&#=', hot: '§', fill: '§$%#', dust: '~§%', ko: 'HAIL', grav: 60, drift: 30, k1: 'red2', k2: 'gold', hi: 'gold2', sig: 'tentacle', die: 'burn' },
  shield: { ch: '+.:#[]·', hot: '[]', fill: '#[]', dust: '+.:·', ko: 'MIA', grav: 40, drift: 0, k1: 'arc', k2: 'gold', hi: 'arc2', sig: 'lock', die: 'glitch',
    read: r => `LAT ${(r(1) * 90).toFixed(2)}N LON ${(r(2) * 180).toFixed(2)}W` },
  thanos: { ch: '*·.:+°Ω', hot: '*◆', fill: '▓█▒', dust: '░▒▓', ko: 'SNAP', grav: -60, drift: 150, k1: 'gold', k2: 'red2', hi: 'gold2', sig: 'gems', die: 'dust',
    read: r => `GEMME ${1 + Math.floor(r(1) * 6)}/6` },
  thunderbolts: { ch: '#!/\\|=', hot: '█▓', fill: '█▓#', dust: '░▒▓!', ko: 'OMISSIS', grav: 0, drift: 0, k1: 'arc', k2: 'gold', hi: 'arc2', sig: 'void', die: 'void' },
  witch: { ch: '*+x%~χψξζλ', hot: 'χψ', fill: 'χψ%*', dust: '*+x~', ko: 'NO MORE', grav: -40, drift: 20, k1: 'red2', k2: 'gold', hi: 'gold2', sig: 'chaos', die: 'shatter' },
  cap: { ch: '*+·-=/|', hot: '*', fill: '*#', dust: '*+·', ko: 'DOWN', grav: 200, drift: 0, k1: 'red2', k2: 'gold', hi: 'white', sig: 'star', die: 'shatter' },
  wakanda: { ch: '/\\^vΛ:', hot: 'Λ', fill: '#Λ', dust: '/\\:·', ko: 'ROAR', grav: 160, drift: 0, k1: 'red2', k2: 'arc', hi: 'arc2', sig: 'claw', die: 'shatter' },
  quantum: { ch: '·.:oO()<>', hot: 'O@', fill: 'oO@', dust: '·.o', ko: '×0.01', grav: 0, drift: 0, k1: 'arc', k2: 'red2', hi: 'arc2', sig: 'hexa', die: 'shrink',
    read: r => `SCALA ×${(0.001 + r(1) * 0.1).toFixed(3)}` },
  ultron: { ch: '01<>[]/=#', hot: '01', fill: '01', dust: '01', ko: 'DELETE', grav: 260, drift: 0, k1: 'red2', k2: 'arc', hi: 'white', sig: 'eyes', die: 'glitch', rain: '01',
    read: (r, t) => `> ${bits(r, 3 + Math.floor(t * 8))} :: 0x${hx(r(2), 4)}` },
  kitchen: { ch: '/\\|=-+', hot: '+', fill: '#/\\', dust: '/\\|', ko: 'POW', grav: 120, drift: 0, k1: 'red2', k2: 'gold', hi: 'gold2', sig: 'radar', die: 'burn' },
}
export const astyleOf = (style: string) => ASTYLES[style] ?? ASTYLES.stark
/** glifi in più che l'atlante del mazzo deve contenere */
export const atlasExtra = (style: string) => { const S = astyleOf(style); return S.ch + S.hot + S.fill + S.dust + (S.rain ?? '') + 'ΨΩΞΦΔΣΛΠΘ' }

/* ---------- primitive ---------- */
const pk = (s: string, h: number) => s[Math.floor(h * s.length) % s.length]
/** un glifo; snap = sulla griglia CELL del tavolo */
function gl(A: AC, ch: string, row: number, a: number, px: number, py: number, sz = CELL, snap = true) {
  if (a < 0.04 || A.n <= 0 || !A.top !== !A.stamp) return
  if (snap) { px = Math.round(px / CELL) * CELL; py = Math.round(py / CELL) * CELL }
  const al = a > 1 ? 1 : a
  if (al !== A.alpha) { A.x.globalAlpha = al; A.alpha = al }
  // l'inchiostro (glifi scuri: vuoto dei Thunderbolts, lastre sotto le scritte) copre invece di sommarsi
  if (row === INK && A.x.globalCompositeOperation === 'lighter') {
    A.x.globalCompositeOperation = 'source-over'
    if (drawGlyph(A.x, A.at, ch, row, px, py, sz)) A.n--
    A.x.globalCompositeOperation = 'lighter'
    return
  }
  if (drawGlyph(A.x, A.at, ch, row, px, py, sz)) A.n--
}
const INK = rowOf('ink')
const cnt = (A: AC, n: number) => Math.max(3, Math.round(n * A.q))
const R = rowOf

/** riga di testo monospazio, battuta a macchina fino a reveal (0..1) con il cursore █ */
export function aText(A: AC, s: string, x0: number, y0: number, k: AKey, a: number, sz = 10, reveal = 1) {
  if (A.top) return
  if (a < 0.04) return
  const n = Math.min(s.length, Math.ceil(s.length * clamp01(reveal))), cw = sz * 0.62, row = R(k)
  for (let i = 0; i < n; i++) { const c = s[i]; if (c !== ' ') gl(A, c, row, a, x0 + i * cw, y0, sz, false) }
  if (n < s.length && Math.floor(A.t * 8) % 2 === 0) gl(A, '█', R('white'), a * 0.8, x0 + n * cw, y0, sz, false)
}

/** anello di glifi */
function aRing(A: AC, chars: string, cx: number, cy: number, rad: number, k: AKey, a: number, rot: number, seed: number, flick = 6) {
  if (A.top) return
  if (a < 0.04 || rad <= 2) return
  const n = Math.min(40, Math.max(6, Math.round((TAU * rad) / (CELL * 1.25)) * A.q)), row = R(k), tk = Math.floor(A.t * flick)
  for (let i = 0; i < n; i++) {
    const an = rot + (i / n) * TAU
    gl(A, pk(chars, hash(seed + i * 1.37 + tk * 0.13)), row, a, cx + Math.cos(an) * rad, cy + Math.sin(an) * rad)
  }
}

/** esplosione di glifi da (cx, cy): l = 0..1; gravità e deriva dello stile */
function aBurst(A: AC, S: AStyle, chars: string, cx: number, cy: number, n: number, l: number, rad: number, k: AKey, a: number, seed: number, inward = false) {
  if (A.top) return
  if (l <= 0 || l >= 1 || a < 0.04) return
  const e = inward ? 1 - eo(l) : eo(l), m = cnt(A, n), tk = Math.floor(l * 10), row = R(k), hot = R(S.hi)
  for (let i = 0; i < m; i++) {
    const h1 = hash(seed + i * 1.31), h2 = hash(seed * 1.7 + i * 7.1), an = h1 * TAU, sp = rad * (0.3 + 0.7 * h2)
    const px = cx + Math.cos(an) * sp * e + (inward ? 0 : S.drift * l * l * h2)
    const py = cy + Math.sin(an) * sp * e + (inward ? 0 : S.grav * l * l * (0.5 + h1))
    gl(A, pk(chars, hash(i + seed * 0.3 + tk)), h2 > 0.85 ? hot : row, a * (inward ? Math.min(1, l * 3) : 1 - l * l), px, py)
  }
}

/** scia di glifi da O a T fino a f: testa bianca, coda che si spegne */
function aTrail(A: AC, chars: string, O: Pt, T: Pt, f: number, k: AKey, a: number, seed: number, wob = 0) {
  if (A.top) return
  if (f <= 0 || a < 0.04) return
  const L = Math.hypot(T.x - O.x, T.y - O.y), n = Math.min(60, Math.max(2, Math.floor((L * f) / (CELL * 0.9)))), row = R(k), tk = Math.floor(A.t * 14)
  const nx = -(T.y - O.y) / (L || 1), ny = (T.x - O.x) / (L || 1)
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * f, tail = i / n, o = wob ? Math.sin(u * 14 + A.t * 9) * wob * Math.sin(Math.PI * u) : 0
    const px = lerp(O.x, T.x, u) + nx * o, py = lerp(O.y, T.y, u) + ny * o
    gl(A, i === n ? '█' : pk(chars, hash(seed + i * 2.3 + tk)), i >= n - 1 ? R('white') : row, a * (0.25 + 0.75 * tail), px, py)
  }
}

/** contorno di una carta in glifi, tracciato fino alla frazione f (angoli +) */
function aFrame(A: AC, chars: string, F: Box, f: number, k: AKey, a: number, seed: number, pad = 6) {
  if (A.top) return
  if (f <= 0 || a < 0.04) return
  const x0 = F.x - pad, y0 = F.y - pad, w = F.w + pad * 2, h = F.h + pad * 2
  const nx = Math.max(2, Math.round(w / CELL)), ny = Math.max(2, Math.round(h / CELL)), tot = 2 * (nx + ny), lit = Math.floor(tot * clamp01(f)), row = R(k), tk = Math.floor(A.t * 10)
  for (let i = 0; i < lit; i++) {
    let px: number, py: number, corner = false
    if (i < nx) { px = x0 + (i / nx) * w; py = y0; corner = i === 0 }
    else if (i < nx + ny) { px = x0 + w; py = y0 + ((i - nx) / ny) * h; corner = i === nx }
    else if (i < 2 * nx + ny) { px = x0 + w - ((i - nx - ny) / nx) * w; py = y0 + h; corner = i === nx + ny }
    else { px = x0; py = y0 + h - ((i - 2 * nx - ny) / ny) * h; corner = i === 2 * nx + ny }
    const head = i >= lit - 2 && f < 1
    gl(A, corner ? '+' : pk(chars, hash(seed + i * 1.9 + tk * 0.2)), head ? R('white') : row, a * (head ? 1 : 0.85), px, py)
  }
}

/** pioggia a colonne su un riquadro (Ultron 01, Thor rune) */
function aRain(A: AC, chars: string, F: Box, l: number, k: AKey, a: number, seed: number, cols = 8) {
  if (A.top) return
  if (a < 0.04) return
  const n = cnt(A, cols), row = R(k), hot = R('white'), tk = Math.floor(A.t * 16)
  for (let c = 0; c < n; c++) {
    const h = hash(seed + c * 3.7), px = F.x + F.w * (c + 0.5) / n, speed = 0.8 + h * 0.8
    const head = F.y - 40 + ((l * speed + h) % 1.2) * (F.h + 80), len = 4 + Math.floor(h * 5)
    for (let j = 0; j < len; j++) {
      const py = head - j * CELL
      if (py < F.y - 30 || py > F.y + F.h + 30) continue
      gl(A, pk(chars, hash(c * 7 + j * 1.3 + tk + seed)), j === 0 ? hot : row, a * (1 - j / len), px, py)
    }
  }
}

/** scritta grande fatta di glifi (font a pixel 5×7, un glifo per pixel): entra (inP 0..1) arrivando dall'alto a caso,
    esce (outP) con la gravità dello stile. cell = altezza di una cella in px */
export function aStamp(A: AC, S: AStyle, text: string, cx: number, cy: number, cell: number, k: AKey, a: number, inP: number, outP: number, seed: number) {
  if (a < 0.04 || inP <= 0 || !A.top) return
  A.stamp = true
  const m = pixelMask(text), rows = m.rows, cw = cell * 0.8, ox = cx - (m.cols * cw) / 2 + cw / 2, oy = cy - (rows * cell) / 2 + cell / 2
  const fill = safeChars(S.fill), hot = safeChars(S.hot), tk = Math.floor(A.t * 14), rk = R(k), rh = R(S.hi), rw = R('white'), ri = R('ink')
  const n = m.cells.length
  // due passate: prima una lastra scura sotto ogni pixel (la scritta si stacca da tutto quello che c'è dietro), poi i glifi
  for (let pass = 0; pass < 2; pass++) {
    A.x.globalCompositeOperation = pass ? 'lighter' : 'source-over'
    for (let j = 0; j < n; j++) {
      const i = m.cells[j], col = i % m.cols, ro = (i - col) / m.cols, h = hash(i * 1.37 + seed)
      const u = clamp01((inP - h * 0.4) / 0.6)
      if (u <= 0) continue
      const e = eo(u)
      let px = ox + col * cw + (hash(i + seed * 3) - 0.5) * cell * 10 * (1 - e), py = oy + ro * cell - (1 - e) * cell * 6 * (0.4 + h), al = a * Math.min(1, u * 2)
      if (outP > 0) {
        const o = clamp01((outP - h * 0.35) / 0.65)
        px += S.drift * o * o * (0.4 + h) + (hash(i * 3.1 + seed) - 0.5) * 70 * o
        py += (S.grav || 60) * o * o * (0.4 + h)
        al *= 1 - o
      }
      if (!pass) { gl(A, '█', ri, al * 0.75 * e, px, py, cell * 1.25, false); continue }
      const edge = m.edge[i] === 1, sp = hash(i * 2.1 + tk)
      const ch = u < 1 ? RAMP[1 + Math.floor(hash(i + tk) * 9)] : sp > 0.93 ? pk(hot, hash(i * 0.7)) : pk(fill, hash(i * 0.37 + Math.floor(A.t * 2 + h * 5)))
      gl(A, ch, sp > 0.97 ? rw : sp > 0.82 || (!edge && sp > 0.5) ? rh : rk, al, px, py, cell * 1.1, false)
    }
  }
  A.stamp = false
}

/* ---------- l'emblema del mazzo in glifi ---------- */
const GEMK: AKey[] = ['gem0', 'gem1', 'gem2', 'gem3', 'gem4', 'gem5']
export function aSig(A: AC, S: AStyle, cx: number, cy: number, s: number, a: number, t: number, r: Rnd) {
  if (A.top) return
  if (a < 0.04) return
  const ch = safeChars(S.ch)
  switch (S.sig) {
    case 'gems': {
      aRing(A, '*·.:', cx, cy, s, S.k1, a * 0.7, t * 0.8, 3)
      const lit = Math.ceil(clamp01(t * 1.6) * 6)
      for (let i = 0; i < 6; i++) {
        const an = -Math.PI * 0.85 + (i / 5) * Math.PI * 0.7
        gl(A, '◆', R(GEMK[i]), a * (i < lit ? 1 : 0.25), cx + Math.cos(an) * s * 0.62, cy + Math.sin(an) * s * 0.62 + s * 0.25, CELL * 1.3, false)
      }
      break
    }
    case 'eyes': {
      const op = clamp01(t * 3)
      for (const sx of [-1, 1]) for (let j = -1; j <= 1; j++) gl(A, j === 0 ? '█' : '▓', R('red2'), a * op, cx + sx * s * 0.45 + j * CELL * 0.62 * sx, cy - j * 2 * sx, CELL, false)
      aRing(A, '01', cx, cy, s, S.k1, a * 0.6, -t * 2, 5, 12)
      break
    }
    case 'runes': {
      aRing(A, ch, cx, cy, s, S.k1, a * 0.8, t * 2.4, 7)
      const f = eo(clamp01(t * 2.5)), n = Math.round(6 * f)
      for (let j = 0; j < n; j++) gl(A, j === n - 1 ? 'ϟ' : pk('|/\\ϟ', hash(j + Math.floor(A.t * 20))), R(j === n - 1 ? 'white' : 'arc'), a, cx + (hash(j * 3 + r(1)) - 0.5) * 14, cy - s * 1.6 + (j / 6) * s * 1.6)
      break
    }
    case 'penta': {
      for (let i = 0; i < 5; i++) {
        const an = -Math.PI / 2 + (i / 5) * TAU + t * 0.6
        gl(A, ch[(i + Math.floor(t * 6)) % ch.length], R('arc2'), a, cx + Math.cos(an) * s * 0.84, cy + Math.sin(an) * s * 0.84, CELL * 1.25, false)
      }
      aRing(A, ch, cx, cy, s * 1.05, S.k1, a * 0.6, -t, 11, 4)
      break
    }
    case 'hex': {
      aRing(A, '0123456789ABCDEF', cx, cy, s, S.k1, a * 0.8, t * 2.4, 2, 10)
      aText(A, '[ ' + hx(r(4), 2) + ' ]', cx - 3 * CELL * 0.62 * 0.9, cy, S.k2, a, CELL * 0.9)
      break
    }
    case 'smash': {
      for (let i = 0; i < 8; i++) {
        const an = (i / 8) * TAU + r(3) * TAU, L = s * (0.5 + 0.7 * eo(clamp01(t * 2)))
        for (let j = 1; j <= 3; j++) gl(A, pk('#@%&X', hash(i * 5 + j)), R(j === 3 ? 'gold2' : 'red2'), a * (1 - j * 0.2), cx + Math.cos(an) * L * (j / 3), cy + Math.sin(an) * L * (j / 3))
      }
      break
    }
    case 'tentacle': {
      for (let i = 0; i < 6; i++) {
        const an = (i / 6) * TAU - Math.PI / 2
        for (let j = 1; j <= 4; j++) { const u = j / 4, cu = an + Math.sin(u * 3 + A.t * 4 + i) * 0.5 * u; gl(A, pk(ch, hash(i * 9 + j)), R(j === 4 ? 'gold' : 'red2'), a * (1 - u * 0.4), cx + Math.cos(cu) * s * u * eo(clamp01(t * 1.6)), cy + Math.sin(cu) * s * u * eo(clamp01(t * 1.6))) }
      }
      break
    }
    case 'lock': {
      const p = eo(clamp01(t * 1.8)), d = lerp(s * 1.6, s * 0.8, p), k: AKey = p > 0.99 ? 'gold2' : 'arc'
      gl(A, '[', R(k), a, cx - d, cy, CELL * 1.6, false); gl(A, ']', R(k), a, cx + d, cy, CELL * 1.6, false)
      aRing(A, '+.:', cx, cy, s * 0.55, S.k1, a * 0.6, t * 3, 4)
      break
    }
    case 'void': {
      const vs = s * 0.6 * (0.4 + 0.6 * eo(clamp01(t * 2)))
      aRing(A, '█▓▒', cx, cy, vs, 'ink', a * 0.95, 0, 6, 2)
      aRing(A, '!/\\|', cx, cy, vs * 1.3, S.k1, a * 0.7, t, 9)
      break
    }
    case 'chaos': {
      for (let k = 0; k < 2; k++) aRing(A, ch, cx, cy, s * (0.55 + 0.35 * k) * (1 + 0.08 * Math.sin(A.t * 6 + k)), k ? 'gold' : 'red2', a * 0.8, (k ? -1 : 1) * t * 3, 13 + k)
      break
    }
    case 'star': {
      aRing(A, '*', cx, cy, s * 0.9, 'gold2', a, t * 2, 1)
      aRing(A, '=-', cx, cy, s * 0.6, 'red2', a * 0.7, -t * 3, 2)
      gl(A, '*', R('white'), a, cx, cy, CELL * 2, false)
      break
    }
    case 'claw': {
      const f = eo(clamp01(t * 2.2))
      for (let i = 0; i < 3; i++) for (let j = 0; j < 6 * f; j++) { const u = j / 6; gl(A, '\\', R(j > 4 * f ? 'white' : 'arc2'), a, cx - s * 0.6 + (i - 1) * s * 0.35 + u * s * 1.1, cy - s * 0.8 + u * s * 1.6) }
      aRing(A, 'Λ^', cx, cy, s, S.k1, a * 0.5, -t, 3)
      break
    }
    case 'hexa': {
      const z = t % 1
      for (let k = 0; k < 3; k++) aRing(A, ch, cx, cy, s * 1.1 * Math.pow(2, -k + z * 0.9), k % 2 ? 'red2' : 'arc', a * 0.8, k * 0.5 - z, 5 + k)
      break
    }
    case 'radar': {
      for (let k = 0; k < 2; k++) { const q = clamp01(t * 1.5 - k * 0.25); aRing(A, '·:.', cx, cy, s * (0.3 + 0.8 * eo(q)), k ? 'red2' : 'gold', a * (1 - q * 0.7), q, 4 + k) }
      gl(A, '+', R('gold2'), a, cx, cy, CELL * 1.5, false)
      break
    }
  }
}

/* ---------- la carta che se ne va, in glifi ---------- */
function aDissolve(A: AC, S: AStyle, F: Box, l: number, mode: Die, seed: number, scale = 1) {
  if (A.top) return
  if (l >= 1) return
  const cell = Math.max(8, Math.sqrt((F.w * F.h) / (190 * 0.66 * A.q))), sx = cell * 0.66
  const cols = Math.max(2, Math.round(F.w / sx)), rows = Math.max(2, Math.round(F.h / cell))
  const C = { x: F.x + F.w / 2, y: F.y + F.h / 2 }, r1 = R(S.k1), r2 = R(S.k2), rh = R(S.hi), rw = R('white')
  const dust = safeChars(S.dust), tk = Math.floor(A.t * 12), gl20 = Math.floor(l * 20)
  for (let iy = 0; iy < rows; iy++) for (let ix = 0; ix < cols; ix++) {
    const idx = iy * cols + ix, h = hash(seed + idx * 1.73), h2 = hash(seed * 0.7 + idx * 5.1)
    const hx0 = F.x + (ix + 0.5) * (F.w / cols), hy0 = F.y + (iy + 0.5) * (F.h / rows)
    const dx = hx0 - C.x, dy = hy0 - C.y
    let d: number
    switch (mode) {
      case 'dust': d = 0.04 + (ix / cols) * 0.42 + h * 0.16; break
      case 'glitch': d = (iy / rows) * 0.3 + hash(seed + Math.floor(iy / 2)) * 0.18; break
      case 'burn': d = (1 - iy / rows) * 0.3 + h * 0.18; break
      case 'void': d = 0.05 + (1 - Math.hypot(dx / F.w, dy / F.h)) * 0.25 + h * 0.1; break
      case 'shrink': d = 0.02 + h * 0.08; break
      default: d = 0.06 + h * 0.14
    }
    const u = clamp01((l - d) / 0.58)
    if (u >= 1) continue
    if (u <= 0) {
      // la carta "fantasma" fatta di caratteri, prima di andarsene
      if (h2 > 0.62) continue
      const v = 1 - Math.hypot(dx / F.w, dy / F.h)
      gl(A, RAMP[3 + Math.floor(clamp01(v + h * 0.4) * 6)], ix === 0 || iy === 0 || ix === cols - 1 || iy === rows - 1 ? rh : r1, 0.6 * Math.min(1, l * 10), hx0, hy0, cell, false)
      continue
    }
    let px = hx0, py = hy0, ch: string, row = h2 > 0.5 ? r1 : r2, sz = cell
    const al = (1 - u) * 0.95
    switch (mode) {
      case 'dust': {
        px += (60 + h * 150) * u * u * scale + Math.sin(u * 8 + idx) * 6 * u
        py -= (30 + h2 * 90) * u * scale
        ch = u > 0.8 ? '.' : BLOCKS[3 - Math.min(3, Math.floor(u * 4.4))]
        if (h > 0.93) { ch = '◆'; row = R(GEMK[Math.floor(h2 * 6)]) }
        break
      }
      case 'glitch': {
        if (u < 0.45) px += (hash(gl20 + iy * 3.3 + seed) - 0.5) * F.w * 0.7 * (hash(gl20 + iy) > 0.55 ? 1 : 0)
        else py += (u - 0.45) ** 2 * F.h * 3.2
        ch = hash(idx + tk) > 0.5 ? '1' : '0'
        if (u < 0.2 && h > 0.85) { ch = '█'; row = rw }
        break
      }
      case 'burn': {
        py -= (60 + h * 130) * u * scale
        px += Math.sin(u * 6 + idx) * 9 * u
        ch = u > 0.75 ? '.' : pk(safeChars(S.ch), hash(idx + tk))
        row = u < 0.3 ? rh : u < 0.6 ? r1 : r2
        break
      }
      case 'void': {
        const an = Math.atan2(dy, dx) + u * 2.6, dist = Math.hypot(dx, dy) * (1 - eo(u))
        px = C.x + Math.cos(an) * dist; py = C.y + Math.sin(an) * dist
        ch = BLOCKS[Math.max(0, 3 - Math.floor(u * 4))]
        row = u < 0.5 ? r1 : R('ink')
        break
      }
      case 'shrink': {
        const e = eo(u)
        px = lerp(hx0, C.x, e); py = lerp(hy0, C.y, e); sz = cell * (1 - e * 0.85)
        ch = pk(safeChars(S.ch), hash(idx + tk))
        break
      }
      default: {
        const an = Math.atan2(dy, dx) + (h - 0.5), v = (70 + h2 * 170) * scale
        px += Math.cos(an) * v * u; py += Math.sin(an) * v * u + S.grav * u * u
        ch = pk(dust, hash(idx * 0.7 + Math.floor(u * 6)))
      }
    }
    gl(A, ch, row, al, px, py, sz, false)
  }
}

/** la carta in ASCII (bordo + interno rado) per il volo di "summon" */
function aCard(A: AC, S: AStyle, cx: number, cy: number, w: number, h: number, a: number, build: number, seed: number) {
  if (A.top) return
  if (a < 0.04) return
  const cw = CELL * 0.72, cols = Math.max(3, Math.round(w / cw)), rows = Math.max(4, Math.round(h / CELL)), x0 = cx - ((cols - 1) * cw) / 2, y0 = cy - ((rows - 1) * CELL) / 2
  const ch = safeChars(S.ch), r1 = R(S.k1), r2 = R(S.k2), rh = R(S.hi), tk = Math.floor(A.t * 10)
  for (let iy = 0; iy < rows; iy++) for (let ix = 0; ix < cols; ix++) {
    const idx = iy * cols + ix, hh = hash(seed + idx * 1.91), u = clamp01((build - hh * 0.6) / 0.4)
    if (u <= 0) continue
    const border = ix === 0 || iy === 0 || ix === cols - 1 || iy === rows - 1
    if (!border && hh > 0.5 * A.q + 0.05) continue
    const corner = (ix === 0 || ix === cols - 1) && (iy === 0 || iy === rows - 1)
    const c = u < 1 ? RAMP[1 + Math.floor(hash(idx + tk) * 9)] : corner ? '+' : border ? (iy === 0 || iy === rows - 1 ? '-' : '|') : pk(ch, hash(idx * 0.3 + Math.floor(A.t * 3 + hh * 4)))
    gl(A, c, border ? rh : hh > 0.3 ? r1 : r2, a * (border ? 1 : 0.75), x0 + ix * cw, y0 + iy * CELL, CELL, false)
  }
}

/* ======================================================================================================
   le mosse in ASCII
   ====================================================================================================== */
type APaint = (A: AC, a: number, r: Rnd, m: Move, S: AStyle) => void
const mid = (F: Box): Pt => ({ x: F.x + F.w / 2, y: F.y + F.h / 2 })

const castLike = (small: boolean): APaint => (A, a, r, m, S) => {
  const { O, T } = m, k = small ? 0.7 : 1, ch = safeChars(S.ch)
  const c = ph(a, 0, 0.3), off = 1 - ph(a, 0.3, 0.5)
  if (off > 0) aBurst(A, S, ch, O.x, O.y, 12, Math.max(0.01, c), 90 * k, S.k2, off, r(1) * 99, true)
  aTrail(A, ch, O, T, eo(ph(a, 0.15, 0.55)), S.k1, 1 - ph(a, 0.55, 0.85), r(2) * 99, S.sig === 'chaos' || S.sig === 'tentacle' ? 18 : 0)
  if (S.rain && a > 0.15 && a < 0.7) { const H = { x: lerp(O.x, T.x, eo(ph(a, 0.15, 0.55))), y: lerp(O.y, T.y, eo(ph(a, 0.15, 0.55))) }; aRain(A, S.rain, { x: H.x - 40, y: H.y - 60, w: 80, h: 120 }, a * 2, S.k1, 0.6, r(3) * 99, 4) }
  const bl = ph(a, 0.45, 1)
  if (bl > 0) {
    aSig(A, S, T.x, T.y, (34 + 26 * eo(bl)) * k, 1 - bl * bl, 0.3 + bl * 0.7, r)
    aRing(A, ch, T.x, T.y, (30 + 110 * eo(bl)) * k, S.k2, 0.8 * (1 - bl), bl * 2, r(4) * 99)
    aBurst(A, S, safeChars(S.dust), T.x, T.y, 14, bl, 120 * k, S.k1, 1, r(5) * 99)
  }
  if (S.read) aText(A, S.read(r, A.t), T.x + 46 * k, T.y + 30 * k, S.k2, 0.85 * ph(a, 0.4, 0.5) * (1 - ph(a, 0.85, 1)), 10, ph(a, 0.4, 0.75))
}

const enterLike = (kind: 'enter' | 'land' | 'token'): APaint => (A, a, r, m, S) => {
  const { F } = m, C = mid(F), ch = safeChars(S.ch), fade = 1 - ph(a, 0.55, 1)
  aFrame(A, kind === 'land' ? '-=:.' : ch, F, eo(ph(a, 0, kind === 'land' ? 0.6 : 0.45)), S.k1, fade * (kind === 'land' ? 0.6 : 1), r(1) * 99)
  if (kind === 'land') return
  aBurst(A, S, ch, C.x, C.y, kind === 'token' ? 18 : 12, Math.max(0.01, ph(a, 0, 0.5)), Math.max(F.w, F.h) * 0.9 + 40, S.k2, 0.9, r(2) * 99, true)
  aSig(A, S, C.x, C.y, Math.max(F.w, F.h) * 0.42, 0.9 * fade * Math.min(1, ph(a, 0.1, 0.6) * 2), ph(a, 0.1, 0.6), r)
  if (S.rain) aRain(A, S.rain, F, a, S.k1, 0.55 * fade, r(3) * 99, 6)
  if (S.sig === 'gems') aDissolve(A, S, F, 1 - ph(a, 0, 0.5), 'dust', r(6) * 99, -0.4)   // Thanos: la carta si ricompone dalla polvere
  const im = ph(a, 0.4, 1)
  if (im > 0) aRing(A, ch, C.x, C.y, Math.max(F.w, F.h) * (0.6 + 0.8 * eo(im)), S.k2, 0.7 * (1 - im), im, r(4) * 99)
  if (kind === 'token' && m.text) aText(A, m.text.toUpperCase().slice(0, 18), F.x, F.y + F.h + 14, S.k2, 0.85 * fade, 9, ph(a, 0.15, 0.5))
}

/* summon: la carta giocata nasce in ASCII al centro del tavolo e vola dove atterra (F) */
const summon: APaint = (A, a, r, m, S) => {
  const { F, O } = m, C1 = mid(F), land = !!m.alt
  const W0 = Math.min(220, Math.max(120, F.w * 1.7)) * (land ? 0.75 : 1), H0 = W0 * 1.4
  const form = ph(a, 0, 0.42), fly = ph(a, 0.4, 0.74), arrive = ph(a, 0.72, 1)
  const e = fly < 0.5 ? 4 * fly ** 3 : 1 - (-2 * fly + 2) ** 3 / 2
  const lift = Math.min(90, Math.hypot(C1.x - O.x, C1.y - O.y) * 0.25)
  const px = lerp(O.x, C1.x, e), py = lerp(O.y, C1.y, e) - Math.sin(Math.PI * e) * lift
  const w = lerp(W0, F.w, e), h = lerp(H0, F.h, e)
  if (arrive < 1) {
    aCard(A, S, px, py, w, h, (1 - arrive) * (fly > 0 ? 1 : Math.min(1, form * 3)), form * 1.05, r(1) * 99)
    if (fly <= 0) aSig(A, S, O.x, O.y, W0 * 0.45, Math.min(1, form * 2), form, r)
  }
  if (fly > 0 && fly < 1) aTrail(A, safeChars(S.ch), O, { x: px, y: py }, 1, S.k1, 0.8 * (1 - fly * 0.4), r(2) * 99)
  if (form > 0 && fly < 0.3 && m.text) {
    const s = m.text.toUpperCase().slice(0, 22)
    aText(A, s, O.x - (s.length * 11 * 0.62) / 2, O.y + H0 / 2 + 20, S.k2, Math.min(1, form * 3) * (1 - fly * 3.3), 11, form * 1.6)
  }
  if (arrive > 0) aBurst(A, S, safeChars(S.dust), C1.x, C1.y, 18, arrive, Math.max(F.w, F.h) * 0.9, S.k2, 1, r(3) * 99)
}

const attack: APaint = (A, a, r, m, S) => {
  const { F, dir } = m, ch = safeChars(S.ch), f = ph(a, 0.05, 0.5), fade = 1 - ph(a, 0.5, 1)
  const y0 = dir < 0 ? F.y + F.h : F.y
  // colonne di glifi che restano indietro (scia di velocità)
  const nc = cnt(A, 5)
  for (let i = 0; i < nc; i++) {
    const sx = F.x + F.w * (0.12 + 0.76 * (i / Math.max(1, nc - 1))), len = 3 + Math.floor(r(i + 20) * 4)
    for (let j = 0; j < len; j++) gl(A, pk(ch, hash(i * 7 + j + Math.floor(A.t * 14))), R(j === 0 ? S.hi : S.k1), fade * (1 - j / len) * 0.9, sx, y0 - dir * (8 + j * CELL + eo(f) * 40))
  }
  const T = { x: F.x + F.w / 2, y: (dir < 0 ? F.y : F.y + F.h) + dir * Math.min(190, A.h * 0.22) * eo(f) }
  aBurst(A, S, safeChars(S.dust), T.x, T.y, 10, ph(a, 0.3, 0.9), 70, S.k2, fade, r(5) * 99)
  if (S.rain) aRain(A, S.rain, { x: F.x - 10, y: Math.min(F.y, T.y) - 20, w: F.w + 20, h: F.h + Math.abs(T.y - F.y) }, a, S.k1, 0.5 * fade, r(6) * 99, 5)
}

const block: APaint = (A, a, r, m, S) => {
  const M = { x: lerp(m.O.x, m.T.x, 0.5), y: lerp(m.O.y, m.T.y, 0.5) }, ch = safeChars(S.ch)
  aTrail(A, ch, m.O, M, eo(ph(a, 0, 0.3)), S.k1, 1 - ph(a, 0.35, 1), r(1) * 99)
  const im = ph(a, 0.25, 1)
  if (im > 0) {
    aBurst(A, S, safeChars(S.dust), M.x, M.y, 18, im, 100, S.k2, 1, r(2) * 99)
    aRing(A, '=#+', M.x, M.y, 14 + 70 * eo(im), S.hi, 0.9 * (1 - im), 0, r(3) * 99)
  }
}

const die = (scale: number): APaint => (A, a, r, m, S) => {
  const { F } = m
  aDissolve(A, S, F, a, S.die, r(1) * 99, scale)
  if (scale >= 1) {
    const C = mid(F)
    aStamp(A, S, S.ko, C.x, F.y - 26, 8, S.k2, 1, ph(a, 0.08, 0.38), ph(a, 0.62, 1), r(2) * 99)
    if (S.read) aText(A, S.read(r, A.t), F.x, F.y + F.h + 16, S.k1, 0.8 * (1 - ph(a, 0.7, 1)), 9, ph(a, 0.1, 0.5))
  }
}

const exile: APaint = (A, a, r, m, S) => {
  const { F } = m, C = mid(F)
  aDissolve(A, S, F, ph(a, 0, 0.75), 'void', r(1) * 99, 1)
  const fl = ph(a, 0.55, 1)
  if (fl > 0) { aRing(A, safeChars(S.ch), C.x, C.y, 10 + 150 * eo(fl), S.k1, 0.9 * (1 - fl), 0, r(2) * 99); aRing(A, '░▒', C.x, C.y, 6 + 80 * eo(fl), 'white', 0.7 * (1 - fl), 0, r(3) * 99) }
}

const bounce: APaint = (A, a, r, m, S) => {
  const C = mid(m.F), f = eo(ph(a, 0.05, 0.75)), fade = 1 - ph(a, 0.6, 1)
  aTrail(A, safeChars(S.ch), C, m.T, f, S.k1, fade, r(1) * 99)
  const H = { x: lerp(C.x, m.T.x, f), y: lerp(C.y, m.T.y, f) }, s = 1 - f * 0.7
  aCard(A, S, H.x, H.y, m.F.w * s, m.F.h * s, fade * 0.8, 1, r(2) * 99)
}

const counter = (up: boolean): APaint => (A, a, r, m, S) => {
  const { F } = m, C = mid(F), fade = 1 - ph(a, 0.6, 1)
  for (let k = 0; k < 3; k++) {
    const q = ph(a, k * 0.12, 0.6 + k * 0.12)
    if (q <= 0 || q >= 1) continue
    const cy = up ? lerp(F.y + F.h * 0.85, F.y - 20, eo(q)) : lerp(F.y + F.h * 0.1, F.y + F.h + 20, eo(q))
    for (let j = -2; j <= 2; j++) gl(A, up ? '^' : 'v', R(up ? 'gold2' : S.k1), (1 - q), C.x + j * CELL, cy + Math.abs(j) * CELL * 0.5 * (up ? 1 : -1))
  }
  const txt = (m.text ? m.text.toUpperCase() : up ? '+1/+1' : '-1/-1').replace(/−/g, '-')
  if (txt.length <= 7) aStamp(A, S, txt, C.x, up ? lerp(F.y + F.h * 0.4, F.y - 10, eo(ph(a, 0, 1))) : lerp(F.y + F.h * 0.4, F.y + F.h * 0.7, eo(ph(a, 0, 1))), 7, up ? 'gold2' : S.k1, fade, ph(a, 0, 0.3), ph(a, 0.65, 1), r(1) * 99)
}

const life = (gain: boolean): APaint => (A, a, r, m, S) => {
  const { F } = m, C = mid(F), fade = 1 - ph(a, 0.6, 1), s = Math.max(F.w, F.h), ch = safeChars(S.ch)
  if (gain) {
    // colonna di glifi che sale
    const nc = cnt(A, 9)
    for (let i = 0; i < nc; i++) {
      const q = clamp01(a * 1.25 - r(i) * 0.35), px = C.x + (r(i + 5) - 0.5) * s * 0.9
      for (let j = 0; j < 3; j++) gl(A, pk(ch, hash(i * 3 + j + Math.floor(A.t * 10))), R(j ? S.k1 : 'white'), fade * (1 - q) * (1 - j * 0.3), px, C.y + s * 0.3 - q * s * 1.3 + j * CELL)
    }
  } else aBurst(A, S, ch, C.x, C.y, 16, Math.max(0.01, ph(a, 0, 0.8)), s * 1.1, S.k1, fade, r(2) * 99, true)
  const txt = m.text ? (gain ? '+' : '-') + m.text.replace(/^[+−-]/, '') : ''
  if (txt) aStamp(A, S, txt, C.x, C.y + (gain ? -1 : 1) * 18 * eo(a), 8, gain ? S.k2 : 'red2', 1, ph(a, 0, 0.3), ph(a, 0.62, 1), r(3) * 99)
}

const draw: APaint = (A, a, r, m, S) => {
  const { F } = m, sc = eo(ph(a, 0, 0.6)), sx = lerp(F.x - 10, F.x + F.w + 10, sc), fade = 1 - ph(a, 0.5, 1), ch = safeChars(S.ch)
  const n = Math.max(3, Math.round(F.h / CELL))
  for (let j = 0; j < n; j++) gl(A, pk(ch, hash(j + Math.floor(A.t * 16) + r(1) * 9)), R(j % 3 ? S.k1 : 'white'), fade * 0.8, sx, F.y + (j + 0.5) * (F.h / n))
}

const target: APaint = (A, a, r, m, S) => {
  const C = mid(m.F), s = Math.max(28, Math.min(m.F.w, m.F.h) * 0.45), p = eo(ph(a, 0, 0.45)), fade = 1 - ph(a, 0.6, 1), d = lerp(s * 2.6, s * 1.05, p)
  for (const sx of [-1, 1]) gl(A, sx < 0 ? '[' : ']', R(p > 0.98 ? 'white' : S.k2), fade, C.x + sx * d, C.y, CELL * 2.2, false)
  aRing(A, safeChars(S.ch), C.x, C.y, lerp(s * 3, s * 1.2, p), S.k1, 0.6 * fade, a * 2, r(1) * 99)
}

const reveal: APaint = (A, a, r, m, S) => {
  const C = mid(m.F), s = Math.max(m.F.w, m.F.h) * 0.6, ch = safeChars(S.ch)
  for (let k = 0; k < 2; k++) { const q = ph(a, k * 0.15, 1); aRing(A, ch, C.x, C.y, s * (0.8 + 1.4 * eo(q)), k ? S.k2 : S.k1, 0.6 * (1 - q), q, r(k) * 99) }
}

const resolve: APaint = (A, a, r, m, S) => {
  const C = mid(m.F)
  aRing(A, safeChars(S.ch), C.x, C.y, 20 + 90 * eo(a), S.k1, 0.85 * (1 - a), a, r(1) * 99)
  aBurst(A, S, safeChars(S.dust), C.x, C.y, 10, a, 90, S.k2, 1, r(2) * 99)
}

const countered: APaint = (A, a, r, m, S) => {
  const { F } = m, C = mid(F), s = Math.max(F.w, F.h) * 0.55, fade = 1 - ph(a, 0.6, 1), hot = safeChars(S.hot)
  const sh = ph(a, 0.4, 1)
  for (let i = 0; i < 2; i++) {
    const f = eo(ph(a, 0.1 + i * 0.1, 0.35 + i * 0.1)), sx = i ? 1 : -1, n = Math.round((2 * s * 1.4 / CELL) * f)
    for (let j = 0; j <= n; j++) {
      const u = j / Math.max(1, (2 * s * 1.4) / CELL), h = hash(j * 3.1 + i)
      gl(A, pk(hot, hash(j + i * 7)), R(j === n && f < 1 ? 'white' : S.k1), fade, C.x - s * sx + 2 * s * sx * u + (h - 0.5) * 60 * sh, C.y - s + 2 * s * u + (S.grav || 120) * sh * sh * (0.5 + h))
    }
  }
  aStamp(A, S, 'NO', C.x, C.y, 10, S.k2, 0.9, ph(a, 0.2, 0.45), ph(a, 0.6, 1), r(1) * 99)
}

const turn: APaint = (A, a, r, m, S) => {
  const { T } = m, sw = eo(ph(a, 0, 0.55)), fade = 1 - ph(a, 0.6, 1), hx0 = lerp(-60, A.w + 60, sw), ch = safeChars(S.ch)
  for (let k = 0; k < 2; k++) {
    const y = T.y + (k ? 58 : -58), head = k ? A.w - hx0 : hx0, len = Math.min(A.w * 0.45, 600), n = Math.floor(len / CELL * A.q)
    for (let i = 0; i < n; i++) {
      const px = head - (k ? -1 : 1) * i * (len / n)
      if (px < 0 || px > A.w) continue
      gl(A, i < 2 ? '█' : pk(ch, hash(i * 1.7 + Math.floor(A.t * 12) + k)), R(i < 2 ? 'white' : k ? S.k2 : S.k1), fade * (1 - i / n) * 0.9, px, y)
    }
  }
}

const win: APaint = (A, a, r, m, S) => {
  const { T } = m, s = Math.min(A.w, A.h) * 0.3, fade = 1 - ph(a, 0.7, 1)
  aSig(A, S, T.x, T.y, s * 0.9, fade, ph(a, 0, 0.8), r)
  for (let k = 0; k < 3; k++) aBurst(A, S, safeChars(k ? S.dust : S.ch), T.x, T.y, 40, ph(a, k * 0.1, 0.9 + k * 0.03), Math.max(A.w, A.h) * 0.6, k === 1 ? S.k2 : S.k1, 1, r(k) * 99)
}

/* danno: la cifra in glifi sul bersaglio + detriti dello stile */
const damage: APaint = (A, a, r, m, S) => {
  const { F } = m, C = mid(F), big = m.sc > 1.1
  aBurst(A, S, safeChars(S.dust), C.x, C.y, 16, ph(a, 0, 0.8), 80 + Math.min(F.w, 160) * 0.5, S.k2, 1, r(1) * 99)
  if (S.rain) aRain(A, S.rain, F, a, S.k1, 0.55 * (1 - ph(a, 0.6, 1)), r(2) * 99, 5)
  if (m.text) aStamp(A, S, '-' + m.text, C.x + Math.min(F.w * 0.32, 60), C.y - Math.min(F.h * 0.28, 50), big ? 13 : 11, 'red2', 1, ph(a, 0, 0.22), ph(a, 0.6, 1), r(3) * 99)
}

export const APAINT: Record<MoveKind, APaint> = {
  cast: castLike(false), ability: castLike(true), resolve, countered, target,
  enter: enterLike('enter'), land: enterLike('land'), token: enterLike('token'), attack, block,
  die: die(1), exile, bounce, discard: die(0.6),
  counter: counter(true), uncounter: counter(false), gain: life(true), drain: life(false), draw, reveal,
  turn, win, damage, summon,
}

/* ---------- eco ASCII: una maschera a bassa risoluzione (una cella = un pixel) diventa glifi del mazzo ---------- */
export function echoStamp(A: AC, S: AStyle, d: Uint8ClampedArray, cols: number, rows: number, cell: number, maxCells = 520) {
  const ch = safeChars(S.ch), hot = safeChars(S.hot), r1 = R(S.k1), r2 = R(S.k2), rh = R(S.hi), tk = Math.floor(A.t * 6)
  // soglia adattiva: un lampo a tutto schermo non deve diventare un muro di glifi; restano le ~maxCells celle più accese
  const hist = new Uint32Array(32), N = cols * rows
  for (let i = 0; i < N; i++) hist[d[i * 4 + 1] >> 3]++
  let lit = 0, th = 31
  for (; th > 8; th--) { lit += hist[th]; if (lit > maxCells) break }
  const vmin = Math.max(0.32, (th + 1) / 32)
  for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
    const v = d[i * 4 + 1] / 255
    if (v < vmin) continue
    // l'eco è una trama, non un muro: le celle tenui si diradano (sempre le stesse, niente sfarfallio)
    if (v < 0.55 && hash(i * 0.37) < 0.5) continue
    const h = hash(i + tk * 0.71)
    const c = v > 0.82 ? pk(hot, h) : v > 0.4 ? pk(ch, h) : RAMP[2 + Math.floor(v * 8 * (0.7 + 0.3 * h))]
    gl(A, c, v > 0.82 ? rh : v > 0.4 ? r2 : r1, v > 0.6 ? 0.75 : 0.5, x * cell + cell / 2, y * cell + cell / 2, cell, false)
  }
}
