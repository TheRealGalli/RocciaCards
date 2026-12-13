/* Arena · le "mosse" firmate: ogni azione importante della partita ha un'animazione nello stile del mazzo che la compie.
   Stessa grammatica di fx/attacks.ts (un canvas, colori solo da g.c, bagliori da sprite, percorsi raggruppati):
   ogni stile dà un sigillo, una particella, una scia e un modo di morire; le mosse li compongono.
   paint(g, a, r, m): a = 0..1 sulla durata della mossa, r = random deterministico, m = dove e cosa. */
import {
  baton, bolt, brackets, capDisc, claw, clamp01, disc, eo, eyeSlit, glow, label, lerp, ngon, part, ph, poly, ring, spikes, star, wobble,
  type Box, type G, type PalKey, type Pt, type Rnd,
} from '../../fx/attacks'

const TAU = Math.PI * 2
type Ctx = CanvasRenderingContext2D

export type MoveKind =
  | 'cast' | 'ability' | 'resolve' | 'countered' | 'target'
  | 'enter' | 'land' | 'token' | 'attack' | 'block'
  | 'die' | 'exile' | 'bounce' | 'discard'
  | 'counter' | 'uncounter' | 'gain' | 'drain' | 'draw' | 'reveal'
  | 'turn' | 'win'
  | 'damage' | 'summon'   // interne ad ArenaFX: il danno (cifra sul bersaglio) e il volo della carta giocata

/** alt: variante (summon: è una terra, volo più piccolo) */
export type Move = { kind: MoveKind; F: Box; O: Pt; T: Pt; text?: string; dir: number; sc: number; alt?: boolean }
type Death = 'shatter' | 'dust' | 'void' | 'shrink' | 'glitch' | 'burn'

export type Style = {
  /** emblema del mazzo, centrato in (cx, cy), raggio s; t = 0..1 avanzamento (rotazioni, tratti che si disegnano) */
  sig: (g: G, cx: number, cy: number, s: number, a: number, t: number, r: Rnd) => void
  /** aggiunge al percorso corrente una particella (poi un solo fill per gruppo) */
  mote: (x: Ctx, px: number, py: number, s: number, rot: number) => void
  /** scia da O verso T, disegnata fino alla frazione f */
  trail: (g: G, O: Pt, T: Pt, f: number, a: number, r: Rnd, w: number) => void
  die: Death
  k1: PalKey; k2: PalKey
  word: Partial<Record<MoveKind, string>>
  shake?: number
}

/* ---------- utilità ---------- */
const at = (O: Pt, T: Pt, f: number) => ({ x: lerp(O.x, T.x, f), y: lerp(O.y, T.y, f) })
function motes(g: G, st: Style, k: PalKey, a: number, n: number, pos: (i: number) => [number, number, number, number]) {
  if (a <= 0.01) return
  const x = g.x
  x.beginPath()
  for (let i = 0; i < n; i++) { const [px, py, s, rot] = pos(i); if (s > 0.2) st.mote(x, px, py, s, rot) }
  x.fillStyle = g.c(k, a); x.fill()
}
/** contorno di una carta (rettangolo) tracciato fino alla frazione f, a partire dall'angolo in alto a sinistra */
function frame(F: Box, f: number, pad = 4): number[] {
  const x0 = F.x - pad, y0 = F.y - pad, w = F.w + pad * 2, h = F.h + pad * 2, P = 2 * (w + h)
  const pts = [x0, y0, x0 + w, y0, x0 + w, y0 + h, x0, y0 + h, x0, y0]
  let left = clamp01(f) * P
  const out = [x0, y0]
  for (let i = 0; i < 4 && left > 0; i++) {
    const ax = pts[i * 2], ay = pts[i * 2 + 1], bx = pts[i * 2 + 2], by = pts[i * 2 + 3], L = Math.hypot(bx - ax, by - ay)
    const u = Math.min(1, left / L)
    out.push(lerp(ax, bx, u), lerp(ay, by, u)); left -= L
  }
  return out
}
function chevrons(x: Ctx, cx: number, cy: number, s: number, dir: number) {
  x.moveTo(cx - s, cy - dir * s * 0.1); x.lineTo(cx, cy - dir * s * 0.75); x.lineTo(cx + s, cy - dir * s * 0.1)
}
/** parabola da O a T (salto di Hulk, bastone di Daredevil) */
function arcPts(O: Pt, T: Pt, f: number, lift: number, n = 18) {
  const p: number[] = []
  for (let i = 0; i <= n; i++) { const u = (i / n) * f; p.push(lerp(O.x, T.x, u), lerp(O.y, T.y, u) - Math.sin(Math.PI * u) * lift) }
  return p
}
function wave(O: Pt, T: Pt, f: number, amp: number, freq: number, ph0: number, n = 30) {
  const dx = T.x - O.x, dy = T.y - O.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, p: number[] = []
  for (let i = 0; i <= n; i++) { const u = (i / n) * f, o = Math.sin(u * freq + ph0) * amp * Math.sin(Math.PI * u); p.push(O.x + dx * u + nx * o, O.y + dy * u + ny * o) }
  return p
}
const sq = (x: Ctx, px: number, py: number, s: number) => x.rect(px - s / 2, py - s / 2, s, s)

/* ======================================================================================================
   Gli stili dei 14 mazzi
   ====================================================================================================== */
const S: Record<string, Style> = {
  /* IRON MAN: reattore arc, iride a segmenti, raggio repulsore */
  stark: {
    k1: 'arc', k2: 'gold', die: 'shatter',
    word: { cast: 'J.A.R.V.I.S. // LANCIO', ability: 'PROTOCOLLO ATTIVO', enter: 'MK ONLINE', token: 'DRONE SCHIERATO', attack: 'REPULSORI', die: 'ARMATURA KO', exile: 'TELETRASPORTO', countered: 'ACCESSO NEGATO', bounce: 'RITIRATA', turn: 'SISTEMI ONLINE', counter: 'UPGRADE' },
    sig(g, cx, cy, s, a, t) {
      const x = g.x
      ring(g, cx, cy, s, 'gold', a * 0.8, 2)
      x.beginPath()
      const ir = s * 0.74, rot = t * 2.4
      for (let i = 0; i < 10; i++) { const a0 = rot + (i / 10) * TAU; x.moveTo(cx + Math.cos(a0) * ir, cy + Math.sin(a0) * ir); x.arc(cx, cy, ir, a0, a0 + (TAU / 10) * 0.6) }
      x.lineCap = 'butt'; x.strokeStyle = g.c('arc', a); x.lineWidth = Math.max(2, s * 0.09); x.stroke()
      x.beginPath(); ngon(x, cx, cy, s * 0.42, 3, -Math.PI / 2 - t)
      x.lineJoin = 'miter'; x.strokeStyle = g.c('arc2', a * 0.9); x.lineWidth = 1.6; x.stroke()
      disc(g, cx, cy, s * 0.7, 'arc', a * 0.55)
    },
    mote: (x, px, py, s) => sq(x, px, py, s * 0.6),
    trail(g, O, T, f, a, _r, w) {
      const H = at(O, T, eo(f))
      glow(g, [O.x, O.y, H.x, H.y], 'arc', a, 2 + 5 * w, 'arc2')
      disc(g, H.x, H.y, 20 + 18 * w, 'arc2', 0.8 * a)
    },
  },
  /* DOCTOR DOOM: pentacolo che si traccia, fulmini verdi, scansione */
  doom: {
    k1: 'red2', k2: 'arc', die: 'burn',
    word: { cast: 'DECRETO DI DOOM', ability: 'ARTE OSCURA', enter: 'COME DA PIANO', token: 'DOOMBOT ATTIVO', attack: 'PER LATVERIA', die: 'SACRIFICABILE', exile: 'BANDITO', countered: 'DOOM DICE NO', bounce: 'RICHIAMATO', turn: 'IL PIANO PROCEDE', counter: 'POTENZIATO' },
    sig(g, cx, cy, s, a, t) {
      ring(g, cx, cy, s, 'arc', a * 0.7, 1.5)
      ring(g, cx, cy, s * 0.86, 'red', a * 0.5, 1)
      glow(g, part(star(cx, cy, s * 0.84, 5, 2, -Math.PI / 2 + t * 0.6), eo(clamp01(t * 2.2))), 'red2', a, Math.max(1.4, s * 0.05))
      disc(g, cx, cy, s * 0.8, 'red2', a * 0.35)
    },
    mote: (x, px, py, s) => x.rect(px - 0.8, py - s, 1.6, s * 2),
    trail(g, O, T, f, a, r, w) {
      const p = bolt(r, 7 + Math.floor(f * 6) * 13, O.x, O.y, T.x, T.y, 14, 22 + 14 * w)
      glow(g, part(p, eo(f)), 'red2', a, 1.6 + 1.4 * w)
      const H = at(O, T, eo(f)); ring(g, H.x, H.y, 10 + 8 * w, 'arc', a * 0.8, 1.2)
    },
  },
  /* HULK: stella d'impatto, crepe, detriti, scossa */
  hulk: {
    k1: 'red2', k2: 'gold', die: 'shatter', shake: 9,
    word: { cast: 'HULK SPACCA', ability: 'RABBIA', enter: 'SBARCO GAMMA', token: 'ALTRA RABBIA', attack: 'SMASH!', die: 'SPIACCICATO', exile: 'SCAGLIATO VIA', countered: 'SPACCATO', bounce: 'LANCIATO', turn: 'PIÙ ARRABBIATO', counter: 'PIÙ FORTE' },
    sig(g, cx, cy, s, a, t, r) {
      const x = g.x
      x.beginPath(); spikes(x, cx, cy, s * (0.7 + 0.3 * eo(t)), 8, r(3) * TAU, 0.5)
      x.fillStyle = g.c('red2', a * 0.18); x.fill()
      x.lineJoin = 'miter'; x.strokeStyle = g.c('red2', a); x.lineWidth = Math.max(2, s * 0.07); x.stroke()
      for (let i = 0; i < 6; i++) {
        const an = (i / 6) * TAU + r(i) * 0.6
        glow(g, part(bolt(r, i * 13, cx + Math.cos(an) * s * 0.25, cy + Math.sin(an) * s * 0.25, cx + Math.cos(an) * s * 1.25, cy + Math.sin(an) * s * 1.25, 6, s * 0.12), eo(t * 1.6)), 'gold', a * 0.8, 1.4, 'arc2')
      }
      disc(g, cx, cy, s * 0.8, 'arc2', a * 0.4)
    },
    mote(x, px, py, s, rot) {
      const ca = Math.cos(rot) * s / 2, sa = Math.sin(rot) * s / 2
      x.moveTo(px + ca, py + sa); x.lineTo(px - sa, py + ca); x.lineTo(px - ca, py - sa); x.lineTo(px + sa * 0.6, py - ca * 0.6); x.closePath()
    },
    trail(g, O, T, f, a, r, w) {
      const lift = Math.min(160, Math.hypot(T.x - O.x, T.y - O.y) * 0.45)
      const p = arcPts(O, T, eo(f), lift)
      glow(g, p, 'red2', a, 3 + 4 * w, 'gold2')
      const hx = p[p.length - 2], hy = p[p.length - 1]
      disc(g, hx, hy, 26 + 14 * w, 'arc2', 0.7 * a)
      g.x.beginPath()
      for (let i = 0; i < 7; i++) S.hulk.mote(g.x, hx - (r(i) - 0.5) * 40, hy + r(i + 9) * 26, 4 + r(i + 4) * 5, r(i + 2) * 6)
      g.x.fillStyle = g.c('gold', 0.7 * a); g.x.fill()
    },
  },
  /* THOR: fulmini dall'alto, cerchio di tempesta */
  thor: {
    k1: 'arc', k2: 'red2', die: 'burn',
    word: { cast: 'PER ODINO', ability: 'MJOLNIR', enter: 'DA ASGARD', token: 'EINHERJAR', attack: 'TEMPESTA', die: 'AL VALHALLA', exile: 'BIFROST', countered: 'INDEGNO', bounce: 'RICHIAMATO', turn: 'SI ALZA IL TUONO', counter: 'DEGNO' },
    sig(g, cx, cy, s, a, t, r) {
      for (let i = 0; i < 3; i++) {
        const x0 = cx + (r(i) - 0.5) * s * 1.4
        glow(g, part(bolt(r, i * 17, x0, cy - s * 1.7, cx + (r(i + 4) - 0.5) * s * 0.4, cy, 10, s * 0.25), eo(t * 2.5)), 'arc', a * (i ? 0.6 : 1), i ? 1.2 : 2.4, 'arc2')
      }
      const head = -Math.PI / 2 + eo(t) * TAU * 1.2
      for (let k = 0; k < 8; k++) { const a0 = head - (k + 1) * 0.12; ring(g, cx, cy, s * 0.85, k < 2 ? 'arc2' : 'arc', a * (1 - k / 8) * 0.9, 4 * (1 - k / 8) + 1, a0, a0 + 0.13) }
      disc(g, cx, cy, s * 0.9, 'arc2', a * 0.45)
    },
    mote: (x, px, py, s) => { x.moveTo(px, py - s); x.lineTo(px + s * 0.22, py); x.lineTo(px, py + s); x.lineTo(px - s * 0.22, py); x.closePath() },
    trail(g, O, T, f, a, r, w) {
      const p = bolt(r, Math.floor(f * 8) * 11 + 3, O.x, O.y, T.x, T.y, 16, 30 + 20 * w)
      glow(g, part(p, Math.min(1, f * 1.6)), 'arc', a * (f < 0.5 && Math.floor(f * 30) % 3 === 0 ? 0.4 : 1), 1.8 + 2 * w, 'arc2')
      if (f > 0.3) { const m = 2 * 6; glow(g, bolt(r, 41, p[m], p[m + 1], p[m] + (r(5) - 0.5) * 90, p[m + 1] + 40 + r(6) * 50, 6, 14), 'arc', a * 0.5, 1, 'arc2') }
    },
  },
  /* HYDRA: tentacoli, stella a otto punte, strisce di propaganda */
  hydra: {
    k1: 'red2', k2: 'gold', die: 'burn',
    word: { cast: 'HAIL HYDRA', ability: 'INFILTRAZIONE', enter: 'TESTA NUOVA', token: 'DUE TESTE', attack: 'AVANZATA', die: 'TAGLIA UNA TESTA...', exile: 'CANCELLATO', countered: 'SABOTATO', bounce: 'IN CLANDESTINITÀ', turn: 'HYDRA SI RIALZA', counter: 'INDOTTRINATO' },
    sig(g, cx, cy, s, a, t) {
      const x = g.x
      x.lineCap = 'round'
      for (let i = 0; i < 6; i++) {
        const an = (i / 6) * TAU - Math.PI / 2
        const p: number[] = []
        for (let j = 0; j <= 10; j++) { const u = j / 10, d = s * (0.35 + 0.85 * u * eo(t * 1.4 > 1 ? 1 : t * 1.4)), cu = an + Math.sin(u * 3 + t * 4 + i) * 0.45 * u; p.push(cx + Math.cos(cu) * d, cy + Math.sin(cu) * d) }
        glow(g, p, 'red2', a * 0.85, Math.max(1.5, s * 0.06), 'gold2')
      }
      poly(x, star(cx, cy, s * 0.42, 8, 3, t)); x.strokeStyle = g.c('gold', a); x.lineWidth = 1.6; x.stroke()
      disc(g, cx, cy, s * 0.6, 'red2', a * 0.4)
    },
    mote: (x, px, py, s) => { x.moveTo(px, py - s * 0.7); x.lineTo(px + s * 0.4, py); x.lineTo(px, py + s * 0.7); x.lineTo(px - s * 0.4, py); x.closePath() },
    trail(g, O, T, f, a, _r, w) {
      const p = wave(O, T, eo(f), 26 + 10 * w, 9, g.t * 5)
      const x = g.x, n = p.length / 2
      x.lineCap = 'round'
      for (let i = 1; i < n; i++) {
        x.beginPath(); x.moveTo(p[i * 2 - 2], p[i * 2 - 1]); x.lineTo(p[i * 2], p[i * 2 + 1])
        x.strokeStyle = g.c('red2', a * (0.4 + 0.6 * (1 - i / n))); x.lineWidth = (3 + 6 * w) * (1 - (i / n) * 0.7); x.stroke()
      }
      disc(g, p[p.length - 2], p[p.length - 1], 18 + 10 * w, 'gold', 0.6 * a)
    },
  },
  /* S.H.I.E.L.D.: mirini che agganciano, radar, griglia dati */
  shield: {
    k1: 'arc', k2: 'gold', die: 'glitch',
    word: { cast: 'AUTORIZZATO', ability: 'PROTOCOLLO', enter: 'AGENTE SUL CAMPO', token: 'RINFORZI', attack: 'BERSAGLIO AGGANCIATO', die: 'AGENTE PERSO', exile: 'CLASSIFICATO', countered: 'INTERCETTATO', bounce: 'ESTRAZIONE', turn: 'BRIEFING', counter: 'LIVELLO SUPERIORE', target: 'LOCK' },
    sig(g, cx, cy, s, a, t) {
      const x = g.x
      const p = eo(clamp01(t * 1.8))
      brackets(g, cx, cy, lerp(s * 1.6, s * 0.75, p), p > 0.99 ? 'gold' : 'arc', a, p > 0.99 ? 2.4 : 1.5, (1 - p) * Math.PI / 2)
      for (let k = 1; k <= 3; k++) ring(g, cx, cy, s * 0.22 * k, 'arc', a * 0.5, 1)
      x.beginPath(); x.moveTo(cx - s * 0.95, cy); x.lineTo(cx + s * 0.95, cy); x.moveTo(cx, cy - s * 0.95); x.lineTo(cx, cy + s * 0.95)
      x.strokeStyle = g.c('arc', a * 0.45); x.lineWidth = 1; x.stroke()
      const sw = t * TAU * 1.5
      x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(sw) * s * 0.7, cy + Math.sin(sw) * s * 0.7)
      x.strokeStyle = g.c('arc2', a * 0.8); x.lineWidth = 1.5; x.stroke()
      disc(g, cx, cy, s * 0.5, 'gold', a * 0.3 * p)
    },
    mote: (x, px, py, s) => { x.rect(px - s * 0.5, py - 0.7, s, 1.4); x.rect(px - 0.7, py - s * 0.5, 1.4, s) },
    trail(g, O, T, f, a, _r, w) {
      const H = at(O, T, eo(f)), x = g.x
      x.setLineDash([5, 6]); x.beginPath(); x.moveTo(O.x, O.y); x.lineTo(H.x, H.y)
      x.strokeStyle = g.c('arc', 0.7 * a); x.lineWidth = 1.2 + w; x.stroke(); x.setLineDash([])
      brackets(g, H.x, H.y, 10 + 8 * w, f > 0.95 ? 'gold' : 'arc', a, 1.6, (1 - f) * Math.PI)
    },
  },
  /* THANOS: le sei gemme, lo schiocco, la polvere */
  thanos: {
    k1: 'gold', k2: 'red2', die: 'dust',
    word: { cast: 'INEVITABILE', ability: 'GEMMA', enter: 'IL TITANO ARRIVA', token: 'FIGLI DI THANOS', attack: 'L\'ORDINE NERO', die: 'POLVERE', exile: 'SCHIOCCO', countered: 'SPAZZATO VIA', bounce: 'RIMANDATO', turn: 'PERFETTAMENTE BILANCIATO', counter: 'UNA GEMMA IN PIÙ' },
    sig(g, cx, cy, s, a, t) {
      ring(g, cx, cy, s, 'gold', a * 0.8, 2)
      const keys: PalKey[] = ['red2', 'gold2', 'arc', 'arc2', 'gold', 'red']
      const lit = Math.ceil(clamp01(t * 1.6) * 6)
      for (let i = 0; i < 6; i++) {
        const an = -Math.PI * 0.85 + (i / 5) * Math.PI * 0.7, px = cx + Math.cos(an) * s * 0.62, py = cy + Math.sin(an) * s * 0.62 + s * 0.25
        const on = i < lit ? 1 : 0.25
        disc(g, px, py, s * 0.32, keys[i], a * on * 0.8)
        g.x.beginPath(); g.x.arc(px, py, Math.max(2, s * 0.08), 0, TAU); g.x.fillStyle = g.c(keys[i], a * on); g.x.fill()
      }
      ring(g, cx, cy + s * 0.25, s * 0.62, 'gold', a * 0.5, Math.max(2, s * 0.1), -Math.PI * 0.9, -Math.PI * 0.1)
    },
    mote: (x, px, py, s) => sq(x, px, py, Math.max(1.5, s * 0.45)),
    trail(g, O, T, f, a, r, w) {
      const x = g.x
      x.beginPath()
      const n = 26
      for (let i = 0; i < n; i++) {
        const u = (i / n) * eo(f), jx = (r(i) - 0.5) * 22 * w * Math.sin(Math.PI * u), jy = (r(i + 40) - 0.5) * 22 * w * Math.sin(Math.PI * u)
        sq(x, lerp(O.x, T.x, u) + jx, lerp(O.y, T.y, u) + jy, 2 + 2 * w * r(i + 80))
      }
      x.fillStyle = g.c('gold', a); x.fill()
      const H = at(O, T, eo(f)); disc(g, H.x, H.y, 22 + 10 * w, 'gold2', 0.7 * a)
    },
  },
  /* THUNDERBOLTS: il vuoto che inghiotte la luce, barre di censura */
  thunderbolts: {
    k1: 'arc', k2: 'gold', die: 'void',
    word: { cast: '[ OMISSIS ]', ability: 'OPERAZIONE NERA', enter: 'RECLUTATO', token: 'SQUADRA B', attack: 'MISSIONE', die: 'SACRIFICABILE', exile: 'NEL VUOTO', countered: 'INSABBIATO', bounce: 'DISERTORE', turn: 'NUOVA MISSIONE', counter: 'PROMOSSO' },
    sig(g, cx, cy, s, a, t, r) {
      const x = g.x
      x.globalCompositeOperation = 'source-over'
      x.fillStyle = g.c('bg', 0.85 * a)
      const vs = s * 0.6 * (0.4 + 0.6 * eo(clamp01(t * 2)))
      x.beginPath()
      for (let i = 0; i <= 36; i++) { const an = (i / 36) * TAU, d = vs * (1 + 0.22 * Math.sin(an * 5 + g.t * 1.3 + r(1) * 9)); if (i) x.lineTo(cx + Math.cos(an) * d, cy + Math.sin(an) * d); else x.moveTo(cx + Math.cos(an) * d, cy + Math.sin(an) * d) }
      x.fill()
      const bw = s * 1.6 * eo(clamp01(t * 2.5 - 0.3))
      if (bw > 0) { x.fillStyle = g.c('surface2', 0.92 * a); x.fillRect(cx - s * 0.8, cy - s * 0.95, bw, Math.max(6, s * 0.16)); x.globalCompositeOperation = 'lighter'; x.fillStyle = g.c('arc', 0.85 * a); x.fillRect(cx - s * 0.8 + bw, cy - s * 0.95, 3, Math.max(6, s * 0.16)) }
      x.globalCompositeOperation = 'lighter'
      ring(g, cx, cy, vs * 1.15, 'arc', a * 0.8, 1.5)
      ring(g, cx, cy, s, 'arc2', a * 0.4 * (1 - t), 1)
    },
    mote: (x, px, py, s) => sq(x, px, py, s * 0.55),
    trail(g, O, T, f, a, _r, w) {
      const H = at(O, T, eo(f)), x = g.x
      x.globalCompositeOperation = 'source-over'
      x.lineCap = 'round'; x.beginPath(); x.moveTo(O.x, O.y); x.lineTo(H.x, H.y)
      x.strokeStyle = g.c('bg', 0.75 * a); x.lineWidth = 6 + 8 * w; x.stroke()
      x.globalCompositeOperation = 'lighter'
      glow(g, [O.x, O.y, H.x, H.y], 'arc', a * 0.8, 1 + w, 'arc2')
      ring(g, H.x, H.y, 12 + 8 * w, 'arc', a, 1.5)
    },
  },
  /* SCARLET WITCH & VISION: cerchi che ondeggiano, sfere del caos, schegge di realtà */
  witch: {
    k1: 'red2', k2: 'gold', die: 'shatter',
    word: { cast: 'MAGIA DEL CAOS', ability: 'GEMMA DELLA MENTE', enter: 'LA REALTÀ CAMBIA', token: 'EVOCATO', attack: 'NIENTE PIÙ REGOLE', die: 'MAI ESISTITO', exile: 'RISCRITTO', countered: 'REALTÀ NEGATA', bounce: 'IN UN\'ALTRA REALTÀ', turn: 'WESTVIEW', counter: 'CAOS' },
    sig(g, cx, cy, s, a, t) {
      for (let k = 0; k < 3; k++) wobble(g, cx, cy, s * (0.45 + 0.27 * k), s * 0.06 * (1 + k), 6 + k, t * 9 + k * 2, k === 1 ? 'gold' : 'red2', a * (k === 1 ? 0.6 : 0.85), 1.4)
      for (let i = 0; i < 3; i++) {
        const an = -t * 5 + i * (TAU / 3)
        disc(g, cx + Math.cos(an) * s * 0.42, cy + Math.sin(an) * s * 0.34, s * 0.32, i === 1 ? 'gold' : 'red2', a * 0.6)
      }
      disc(g, cx, cy, s * 0.7, 'red2', a * 0.3)
    },
    mote(x, px, py, s, rot) {
      x.moveTo(px + Math.cos(rot) * s, py + Math.sin(rot) * s); x.lineTo(px + Math.cos(rot + 2.2) * s * 0.5, py + Math.sin(rot + 2.2) * s * 0.5); x.lineTo(px + Math.cos(rot + 3.9) * s * 0.8, py + Math.sin(rot + 3.9) * s * 0.8); x.closePath()
    },
    trail(g, O, T, f, a, _r, w) {
      for (let s = 0; s < 2; s++) glow(g, wave(O, T, eo(f), 22 + 12 * w + s * 10, 12, g.t * 9 + s * 2.1), s ? 'gold' : 'red2', a * (s ? 0.6 : 0.95), s ? 1.2 : 1.8 + w, s ? 'gold2' : 'arc2')
      const H = at(O, T, eo(f)); disc(g, H.x, H.y, 22 + 12 * w, 'red2', 0.7 * a)
    },
  },
  /* CAPTAIN AMERICA: lo scudo che rimbalza, stelle */
  cap: {
    k1: 'red2', k2: 'gold', die: 'shatter',
    word: { cast: 'AVENGERS, UNITI', ability: 'IN FORMAZIONE', enter: 'IN SERVIZIO', token: 'RECLUTE', attack: 'ALL\'ATTACCO', die: 'CADUTO CON ONORE', exile: 'DISPERSO', countered: 'PARATO', bounce: 'RIPIEGA', turn: 'POSSO FARLO TUTTO IL GIORNO', counter: 'PROMOZIONE' },
    sig(g, cx, cy, s, a, t) {
      capDisc(g, cx, cy, s * 0.8, -Math.PI / 2 + t * 4, a)
      disc(g, cx, cy, s * 0.9, 'arc2', a * 0.35)
      const x = g.x
      x.beginPath()
      for (let i = 0; i < 5; i++) { const an = -Math.PI / 2 + (i / 5) * TAU + t, d = s * (1.05 + 0.2 * eo(t)); spikes(x, cx + Math.cos(an) * d, cy + Math.sin(an) * d, Math.max(3, s * 0.1), 5, t * 3 + i) }
      x.fillStyle = g.c('gold2', a * 0.9); x.fill()
    },
    mote: (x, px, py, s, rot) => spikes(x, px, py, s * 0.7, 5, rot),
    trail(g, O, T, f, a, _r, w) {
      const pts: number[] = []
      for (let j = 0; j < 7; j++) { const H = at(O, T, eo(Math.max(0, f - j * 0.03))); pts.push(H.x, H.y) }
      glow(g, pts, 'red2', a * 0.9, 3 + 4 * w, 'gold2')
      capDisc(g, pts[0], pts[1], 12 + 10 * w, f * 30, a)
    },
  },
  /* BLACK PANTHER: artigli, triangoli annidati, energia cinetica viola */
  wakanda: {
    k1: 'red2', k2: 'arc', die: 'shatter', shake: 4,
    word: { cast: 'WAKANDA PER SEMPRE', ability: 'VIBRANIO', enter: 'DAL REGNO', token: 'DORA MILAJE', attack: 'ARTIGLI', die: 'RITORNA AGLI ANTENATI', exile: 'PIANO ANCESTRALE', countered: 'ASSORBITO', bounce: 'RITIRATA', turn: 'IL RE È SVEGLIO', counter: 'CARICA CINETICA' },
    sig(g, cx, cy, s, a, t) {
      const x = g.x
      x.beginPath()
      for (let k = 0; k < 3; k++) ngon(x, cx, cy, s * (1 - 0.26 * k), 3, (k % 2 ? Math.PI / 2 : -Math.PI / 2) + t * (k % 2 ? -1 : 1))
      x.lineJoin = 'miter'; x.strokeStyle = g.c('arc', a * 0.85); x.lineWidth = 1.5; x.stroke()
      const f = eo(clamp01(t * 2.2))
      for (let i = 0; i < 3; i++) { const off = (i - 1) * s * 0.3; claw(g, cx - s * 0.75 + off, cy - s * 0.8, cx + s * 0.35 + off, cy + s * 0.8, s * 0.15, Math.max(2, s * 0.07), f, 'arc2', a) }
      disc(g, cx, cy, s * 0.75, 'red2', a * 0.4)
    },
    mote: (x, px, py, s, rot) => { const ca = Math.cos(rot), sa = Math.sin(rot); x.moveTo(px - s * ca - s * sa, py - s * sa + s * ca); x.lineTo(px, py); x.lineTo(px - s * ca + s * sa, py - s * sa - s * ca); x.lineTo(px - s * 0.5 * ca, py - s * 0.5 * sa); x.closePath() },
    trail(g, O, T, f, a, _r, w) {
      const H = at(O, T, eo(f))
      claw(g, O.x, O.y, H.x, H.y, 18, 10 + 6 * w, 1, 'red2', 0.3 * a)
      claw(g, O.x, O.y, H.x, H.y, 18, 3 + 2 * w, 1, 'arc2', 0.95 * a)
    },
  },
  /* ANT-MAN: esagoni che raddoppiano, particelle Pym, si rimpicciolisce */
  quantum: {
    k1: 'arc', k2: 'red2', die: 'shrink',
    word: { cast: 'PARTICELLE PYM', ability: 'REGNO QUANTICO', enter: 'A GRANDEZZA NATURALE', token: 'FORMICHE', attack: 'GIGANTE!', die: 'SUBATOMICO', exile: 'NEL REGNO QUANTICO', countered: 'RIMPICCIOLITO', bounce: 'MINIATURIZZATO', turn: 'SCALA ×1', counter: 'INGRANDITO' },
    sig(g, cx, cy, s, a, t) {
      const x = g.x, z = t % 1
      for (let k = 0; k < 4; k++) {
        const rr = s * 1.1 * Math.pow(2, -k + z * 0.9), rot = (k - z) * (Math.PI / 6)
        x.beginPath(); ngon(x, cx, cy, rr, 6, rot)
        for (let i = 0; i < 6; i++) { const an = rot + (i / 6) * TAU; ngon(x, cx + Math.cos(an) * rr, cy + Math.sin(an) * rr, rr * 0.1, 6, rot) }
        x.strokeStyle = g.c(k % 2 ? 'red2' : 'arc', a * (k === 0 ? 1 - z * 0.6 : 0.85)); x.lineWidth = 1.4; x.stroke()
      }
      disc(g, cx, cy, s * 0.6, 'arc', a * 0.4)
    },
    mote: (x, px, py, s, rot) => ngon(x, px, py, s * 0.6, 6, rot),
    trail(g, O, T, f, a, _r, w) {
      const x = g.x
      x.beginPath()
      const n = 9
      for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * eo(f), H = at(O, T, u); ngon(x, H.x, H.y, (2 + 10 * w) * (0.25 + u), 6, u * 4) }
      x.strokeStyle = g.c('arc', a); x.lineWidth = 1.4; x.stroke()
      const H = at(O, T, eo(f)); disc(g, H.x, H.y, 16 + 14 * w, 'red2', 0.6 * a)
    },
  },
  /* ULTRON: occhi rossi, sciame di droni, glitch */
  ultron: {
    k1: 'red2', k2: 'arc', die: 'glitch',
    word: { cast: 'ESEGUI', ability: 'SUBROUTINE', enter: 'NUOVO CORPO', token: 'SCIAME', attack: 'NESSUNA CORDA', die: 'CORPO SCARTATO', exile: 'FORMATTATO', countered: 'ERRORE 403', bounce: 'BACKUP', turn: 'AGGIORNAMENTO', counter: 'OTTIMIZZATO' },
    sig(g, cx, cy, s, a, t) {
      const x = g.x, op = eo(clamp01(t * 3)), gap = s * 0.5, es = s * 0.42
      disc(g, cx - gap, cy, es * 1.6, 'red2', a * 0.4 * op)
      disc(g, cx + gap, cy, es * 1.6, 'red2', a * 0.4 * op)
      x.beginPath(); eyeSlit(x, cx - gap, cy, es, -1, op); eyeSlit(x, cx + gap, cy, es, 1, op)
      x.fillStyle = g.c('red2', a); x.fill()
      x.strokeStyle = g.c('arc2', a * 0.8); x.lineWidth = 1; x.stroke()
      const sy = cy + (t * 2 % 1 - 0.5) * s * 1.6
      x.fillStyle = g.c('arc', a * 0.6); x.fillRect(cx - s, sy, s * 2, 1.5)
    },
    mote: (x, px, py, s, rot) => { const ca = Math.cos(rot) * s, sa = Math.sin(rot) * s; x.moveTo(px + ca, py + sa); x.lineTo(px - ca - sa * 0.7, py - sa + ca * 0.7); x.lineTo(px - ca * 0.4, py - sa * 0.4); x.lineTo(px - ca + sa * 0.7, py - sa - ca * 0.7); x.closePath() },
    trail(g, O, T, f, a, r, w) {
      const x = g.x, an = Math.atan2(T.y - O.y, T.x - O.x)
      x.beginPath()
      for (let i = 0; i < 7; i++) { const u = eo(clamp01(f * 1.3 - r(i) * 0.3)), H = at(O, T, u); S.ultron.mote(x, H.x + (r(i + 9) - 0.5) * 24, H.y + (r(i + 19) - 0.5) * 24, 4 + 3 * w, an) }
      x.fillStyle = g.c('gold', 0.55 * a); x.fill()
      const H = at(O, T, eo(f))
      x.fillStyle = g.c('red2', a); x.fillRect(H.x - 2.5, H.y - 2.5, 5, 5)
      glow(g, [O.x, O.y, H.x, H.y], 'red2', a * 0.35, 1, 'arc2')
    },
  },
  /* DAREDEVIL: ping del radar, bastone, stella a punte */
  kitchen: {
    k1: 'red2', k2: 'gold', die: 'burn',
    word: { cast: 'HELL\'S KITCHEN', ability: 'SENSO RADAR', enter: 'SUI TETTI', token: 'LA MANO', attack: 'IL DIAVOLO', die: 'KO NEL VICOLO', exile: 'SPARITO', countered: 'L\'HO SENTITO ARRIVARE', bounce: 'NEL BUIO', turn: 'CALA LA NOTTE', counter: 'ADRENALINA' },
    sig(g, cx, cy, s, a, t, r) {
      for (let k = 0; k < 3; k++) {
        const q = clamp01(t * 1.5 - k * 0.2), rr = s * (0.35 + 0.75 * eo(q)), a0 = r(k) * TAU + q
        for (let j = 0; j < 3; j++) ring(g, cx, cy, rr, k ? 'red2' : 'arc2', a * (1 - q * 0.7), 2.4 - k * 0.5, a0 + j * (TAU / 3), a0 + j * (TAU / 3) + (TAU / 3) * 0.72)
      }
      const x = g.x
      x.beginPath(); spikes(x, cx, cy, s * 0.42, 9, r(5) * TAU, 0.52)
      x.lineJoin = 'miter'; x.strokeStyle = g.c('gold', a); x.lineWidth = 1.6; x.stroke()
      disc(g, cx, cy, s * 0.6, 'red', a * 0.4)
    },
    mote: (x, px, py, s) => { x.rect(px, py - s, 1.2, s * 2) },
    trail(g, O, T, f, a, _r, w) {
      const fl = eo(f), H = at(O, T, fl), lift = Math.sin(Math.PI * fl) * 50
      const x = g.x
      x.beginPath(); x.moveTo(O.x, O.y); x.quadraticCurveTo(lerp(O.x, H.x, 0.5), Math.max(O.y, H.y - lift) + 30 * (1 - fl), H.x, H.y - lift)
      x.strokeStyle = g.c('arc', 0.55 * a); x.lineWidth = 1; x.stroke()
      baton(g, H.x, H.y - lift, f * 28, 22 + 18 * w, a)
    },
  },
}
export const styleOf = (style: string): Style => S[style] ?? S.stark
export const moveShake = (style: string, kind: MoveKind, a: number) => {
  const k = S[style]?.shake ?? 0
  if (!k) return 0
  const big = kind === 'turn' || kind === 'win' ? 1.6 : kind === 'attack' || kind === 'die' || kind === 'enter' ? 1 : 0
  return big ? k * big * (a < 0.35 ? (1 - a / 0.35) ** 2 : 0) : 0
}

/* ======================================================================================================
   Le mosse: durata (s) e disegno
   ====================================================================================================== */
export const DUR: Record<MoveKind, number> = {
  cast: 1.0, ability: 0.8, resolve: 0.55, countered: 1.05, target: 0.7,
  enter: 0.95, land: 0.55, token: 1.05, attack: 0.85, block: 0.7,
  die: 1.05, exile: 0.95, bounce: 0.75, discard: 0.65,
  counter: 0.85, uncounter: 0.85, gain: 0.95, drain: 0.95, draw: 0.55, reveal: 0.8,
  turn: 1.35, win: 2.2, damage: 0.9, summon: 0.85,
}

type Paint = (g: G, a: number, r: Rnd, m: Move, st: Style) => void
const mid = (F: Box): Pt => ({ x: F.x + F.w / 2, y: F.y + F.h / 2 })

/* lancio di una magia / attivazione: carica sull'origine, scia fino alla pila, il sigillo sboccia sulla pila */
const castLike = (small: boolean): Paint => (g, a, r, m, st) => {
  const { O, T } = m, k = small ? 0.7 : 1
  const ch = ph(a, 0, 0.3), off = 1 - ph(a, 0.3, 0.5)
  if (off > 0) {
    disc(g, O.x, O.y, (14 + 40 * ch) * k, st.k1, 0.8 * ch * off)
    st.sig(g, O.x, O.y, 26 * k, ch * off, ch * 0.6, r)
    motes(g, st, st.k2, 0.9 * ch * off, 14, i => { const an = r(i) * TAU, d = (1 - eo(ch)) * (40 + r(i + 30) * 70) + 6; return [O.x + Math.cos(an) * d, O.y + Math.sin(an) * d, 3 + r(i + 7) * 3, an] })
  }
  const f = ph(a, 0.15, 0.55), fade = 1 - ph(a, 0.55, 0.85)
  if (f > 0 && fade > 0) st.trail(g, O, T, f, fade, r, k)
  const bl = ph(a, 0.45, 1)
  if (bl > 0) {
    st.sig(g, T.x, T.y, (34 + 26 * eo(bl)) * k, (1 - bl * bl), 0.3 + bl * 0.7, r)
    ring(g, T.x, T.y, (30 + 110 * eo(bl)) * k, st.k2, 0.7 * (1 - bl), 2)
    motes(g, st, st.k1, 0.85 * (1 - bl), 12, i => { const an = r(i + 60) * TAU, d = 20 + eo(bl) * (60 + r(i + 70) * 70) * k; return [T.x + Math.cos(an) * d, T.y + Math.sin(an) * d, 3 + r(i + 80) * 4, an + bl * 3] })
  }
  const w = small ? st.word.ability : st.word.cast
  label(g, (w ?? '') + (m.text ? ' // ' + m.text.toUpperCase() : ''), T.x - 60, T.y - 58 * k, st.k2, 0.9 * ph(a, 0.3, 0.45) * (1 - ph(a, 0.8, 1)))
}

/* un permanente entra: il contorno si traccia, il sigillo dietro, le particelle convergono, un'onda */
const enterLike = (kind: 'enter' | 'land' | 'token'): Paint => (g, a, r, m, st) => {
  const { F } = m, C = mid(F), big = Math.max(F.w, F.h)
  const tr = eo(ph(a, 0, kind === 'land' ? 0.6 : 0.45)), fade = 1 - ph(a, 0.55, 1)
  glow(g, frame(F, tr), st.k1, fade * (kind === 'land' ? 0.6 : 1), kind === 'land' ? 1.2 : 2, kind === 'land' ? st.k1 : 'arc2')
  if (kind === 'land') { ring(g, C.x, C.y, big * (0.3 + 0.5 * eo(ph(a, 0.2, 1))), st.k2, 0.4 * (1 - ph(a, 0.2, 1)), 1.5); return }
  const sg = ph(a, 0.1, 0.6)
  st.sig(g, C.x, C.y, big * 0.55, 0.85 * Math.min(1, sg * 2) * fade, sg, r)
  const cv = ph(a, 0, 0.5), n = kind === 'token' ? 22 : 14
  motes(g, st, st.k2, 0.9 * (1 - ph(a, 0.45, 0.55)), n, i => {
    const an = r(i) * TAU + (kind === 'token' ? (1 - cv) * 3 : 0), d = (1 - eo(cv)) * (big * 0.9 + r(i + 20) * 90) + 6
    return [C.x + Math.cos(an) * d, C.y + Math.sin(an) * d, 3 + r(i + 40) * 4, an]
  })
  const im = ph(a, 0.4, 1)
  if (im > 0) {
    ring(g, C.x, C.y, big * (0.55 + 0.8 * eo(im)), st.k1, 0.75 * (1 - im), 3 * (1 - im) + 1)
    disc(g, C.x, C.y, big * 0.7, 'arc2', 0.45 * (1 - im) ** 2)
  }
  const w = kind === 'token' ? st.word.token : st.word.enter
  label(g, (w ?? '') + (kind === 'token' && m.text ? ' // ' + m.text.toUpperCase() : ''), F.x, F.y - 16, st.k2, 0.9 * ph(a, 0.25, 0.4) * fade)
}

/* attacco: la carta scatta in avanti lasciando la scia del mazzo; linee di velocità */
const attack: Paint = (g, a, r, m, st) => {
  const { F, dir } = m, C = mid(F)
  const O = { x: C.x, y: dir < 0 ? F.y : F.y + F.h }, T = { x: C.x + (r(1) - 0.5) * 40, y: O.y + dir * Math.min(190, g.h * 0.22) }
  const f = ph(a, 0.05, 0.5), fade = 1 - ph(a, 0.5, 1)
  st.trail(g, O, T, f, fade, r, 0.8)
  st.sig(g, C.x, C.y, F.w * 0.42, 0.75 * fade * Math.min(1, a * 5), a, r)
  const x = g.x
  x.beginPath()
  for (let i = 0; i < 6; i++) { const sx = F.x + F.w * (0.1 + 0.8 * r(i + 20)), y0 = O.y + dir * (10 + r(i + 30) * 40) * eo(f), L = 30 + r(i + 40) * 50; x.moveTo(sx, y0 - dir * L); x.lineTo(sx, y0) }
  x.strokeStyle = g.c(st.k2, 0.6 * fade); x.lineWidth = 1.5; x.stroke()
  if (m.text) label(g, st.word.attack ?? '', F.x, dir < 0 ? F.y + F.h + 18 : F.y - 16, st.k2, 0.9 * ph(a, 0.1, 0.25) * fade)
}

/* blocco: scontro a metà strada */
const block: Paint = (g, a, r, m, st) => {
  const M = at(m.O, m.T, 0.5), q = ph(a, 0, 0.3), out = 1 - ph(a, 0.35, 1)
  st.trail(g, m.O, M, q, out, r, 0.5)
  if (a > 0.25) {
    const im = ph(a, 0.25, 1)
    st.sig(g, M.x, M.y, 30, (1 - im) * 0.9, im, r)
    ring(g, M.x, M.y, 14 + 80 * eo(im), st.k2, 0.8 * (1 - im), 2)
    motes(g, st, st.k1, 0.9 * (1 - im), 12, i => { const an = r(i + 5) * TAU, d = 10 + eo(im) * (40 + r(i + 15) * 60); return [M.x + Math.cos(an) * d, M.y + Math.sin(an) * d, 3 + r(i) * 3, an] })
  }
}

/* morte: ognuno muore a modo suo */
const die = (scale: number): Paint => (g, a, r, m, st) => {
  const { F } = m, C = mid(F), x = g.x, fade = 1 - ph(a, 0.55, 1)
  const fl = 1 - ph(a, 0, 0.25)
  disc(g, C.x, C.y, Math.max(F.w, F.h) * 0.7 * scale, 'arc2', 0.5 * fl * fl)
  st.sig(g, C.x, C.y, F.w * 0.5 * scale, 0.9 * fade * Math.min(1, a * 6), a, r)
  switch (st.die) {
    case 'shatter': {
      const tt = ph(a, 0.08, 1)
      for (let k = 0; k < 2; k++) {
        x.beginPath()
        for (let i = k; i < 18; i += 2) {
          const sx = F.x + F.w * r(i), sy = F.y + F.h * r(i + 30), an = Math.atan2(sy - C.y, sx - C.x) + (r(i + 50) - 0.5)
          const v = 120 + r(i + 70) * 200, px = sx + Math.cos(an) * v * tt * scale, py = sy + Math.sin(an) * v * tt * scale + 320 * tt * tt * (st.shake ? 1.4 : 1)
          st.mote(x, px, py, (6 + r(i + 90) * 10) * scale * (1 - tt * 0.5), r(i + 9) * 6 + tt * 8 * (r(i) - 0.5))
        }
        x.fillStyle = g.c(k ? st.k2 : st.k1, 0.85 * (1 - tt)); x.fill()
      }
      for (let i = 0; i < 5; i++) {
        const an = (i / 5) * TAU + r(i + 3)
        glow(g, part(bolt(r, i * 19, C.x, C.y, C.x + Math.cos(an) * F.h * 0.6 * scale, C.y + Math.sin(an) * F.h * 0.6 * scale, 6, 10), eo(ph(a, 0, 0.25))), st.k1, fade, 1.4, 'arc2')
      }
      break
    }
    case 'dust': {
      for (let k = 0; k < 2; k++) {
        x.beginPath()
        for (let i = k; i < 90; i += 2) {
          const hx = F.x + r(i) * F.w, hy = F.y + r(i + 200) * F.h, ts = 0.05 + ((hx - F.x) / F.w) * 0.35, tt = clamp01((a - ts) / (1 - ts))
          const px = hx + tt * tt * 180 * scale + Math.sin(tt * 8 + i) * 10 * tt, py = hy - tt * (40 + r(i + 400) * 90) * scale
          sq(x, px, py, (2 + r(i + 600) * 2.5) * (1 - tt * 0.5))
        }
        x.fillStyle = g.c(k ? st.k2 : st.k1, 0.8 * (1 - ph(a, 0.3, 1))); x.fill()
      }
      break
    }
    case 'void': {
      const vv = ph(a, 0.05, 0.6), out = 1 - ph(a, 0.7, 1)
      x.globalCompositeOperation = 'source-over'
      x.fillStyle = g.c('bg', 0.92 * out)
      x.beginPath()
      const rr = Math.max(F.w, F.h) * 0.62 * eo(vv) * scale
      for (let i = 0; i <= 40; i++) { const an = (i / 40) * TAU, d = rr * (1 + 0.2 * Math.sin(an * 5 + g.t * 2 + r(1) * 9) + 0.1 * Math.sin(an * 11 - g.t * 3)); if (i) x.lineTo(C.x + Math.cos(an) * d, C.y + Math.sin(an) * d); else x.moveTo(C.x + Math.cos(an) * d, C.y + Math.sin(an) * d) }
      x.fill()
      x.globalCompositeOperation = 'lighter'
      ring(g, C.x, C.y, rr * 1.08, st.k1, 0.8 * out * vv, 1.5)
      motes(g, st, 'arc2', 0.8 * out, 16, i => { const an = r(i) * TAU, d = (1 - eo(vv)) * (F.h * 0.8 + r(i + 5) * 60) + rr; return [C.x + Math.cos(an) * d, C.y + Math.sin(an) * d, 3, 0] })
      break
    }
    case 'shrink': {
      const sh = ph(a, 0, 0.55), e = sh * sh, pop = ph(a, 0.55, 1)
      if (pop === 0) {
        x.beginPath()
        x.rect(lerp(F.x, C.x, e), lerp(F.y, C.y, e), F.w * (1 - e), F.h * (1 - e))
        for (let k = 0; k < 3; k++) ngon(x, C.x, C.y, F.h * 0.7 * (1 - e) * (1 - k * 0.25) * scale + 2, 6, k * 0.5 + e * 3)
        x.lineJoin = 'miter'; x.strokeStyle = g.c(st.k1, 0.9); x.lineWidth = 2; x.stroke()
        label(g, `PYM // ×${(1 - 0.99 * e).toFixed(2)}`, F.x + F.w + 8, F.y, 'arc2', 0.85)
      } else {
        disc(g, C.x, C.y, 10 + 90 * eo(pop) * scale, 'arc2', 0.8 * (1 - pop))
        motes(g, st, st.k2, 0.9 * (1 - pop), 14, i => { const an = r(i) * TAU, d = 4 + eo(pop) * (30 + r(i + 3) * 80) * scale; return [C.x + Math.cos(an) * d, C.y + Math.sin(an) * d, 2 + pop * 6, an] })
      }
      break
    }
    case 'glitch': {
      const tk = Math.floor(a * 22), gl = 1 - ph(a, 0.2, 1)
      for (let k = 0; k < 2; k++) {
        x.beginPath()
        for (let i = k; i < 12; i += 2) {
          const yy = F.y + F.h * r(tk * 3 + i), ww = F.w * (0.4 + r(tk * 5 + i) * 1.1)
          x.rect(C.x - ww / 2 + (r(tk * 7 + i) - 0.5) * F.w * 1.2 * (1 - gl * 0.5), yy, ww, 2 + r(i + tk) * 9)
        }
        x.fillStyle = g.c(k ? st.k2 : st.k1, 0.65 * gl); x.fill()
      }
      const sc = ph(a, 0, 0.6)
      if (sc < 1) glow(g, [F.x - 16, lerp(F.y, F.y + F.h, sc), F.x + F.w + 16, lerp(F.y, F.y + F.h, sc)], st.k2, 0.9, 1.6)
      label(g, `DELETE ${String(Math.round(sc * 100)).padStart(3, '0')}%`, F.x, F.y + F.h + 16, st.k2, 0.85 * fade)
      break
    }
    case 'burn': {
      const tt = ph(a, 0.05, 1)
      glow(g, frame(F, 1, 2), st.k1, (1 - tt) * 0.9, 2.2, 'arc2')
      for (let k = 0; k < 2; k++) {
        x.beginPath()
        for (let i = k; i < 30; i += 2) {
          const sx = F.x + F.w * r(i), sy = F.y + F.h * (0.3 + 0.7 * r(i + 20)), d0 = r(i + 40) * 0.3, u = clamp01((tt - d0) / (1 - d0))
          st.mote(x, sx + Math.sin(u * 6 + i) * 10, sy - u * (80 + r(i + 60) * 120) * scale, (3 + r(i + 80) * 4) * (1 - u * 0.6), u * 4 + i)
        }
        x.fillStyle = g.c(k ? st.k2 : st.k1, 0.85 * (1 - tt)); x.fill()
      }
      break
    }
  }
  if (scale >= 1) label(g, st.word.die ?? '', F.x, F.y - 16, st.k2, 0.9 * ph(a, 0.1, 0.25) * fade)
}

/* esilio: tutto implode in un punto che ruota, poi un lampo */
const exile: Paint = (g, a, r, m, st) => {
  const { F } = m, C = mid(F), x = g.x
  const im = ph(a, 0, 0.6), e = eo(im)
  if (im < 1) {
    x.save(); x.translate(C.x, C.y); x.rotate(e * 1.6)
    x.beginPath(); x.rect(-F.w / 2 * (1 - e), -F.h / 2 * (1 - e), F.w * (1 - e), F.h * (1 - e))
    x.strokeStyle = g.c(st.k1, 0.9); x.lineWidth = 2; x.stroke(); x.restore()
    st.sig(g, C.x, C.y, F.h * 0.6 * (1 - e) + 8, 0.9, im, r)
    motes(g, st, st.k2, 0.9, 16, i => { const an = r(i) * TAU + e * 2, d = (1 - e) * (F.h * 0.8 + r(i + 3) * 70) + 4; return [C.x + Math.cos(an) * d, C.y + Math.sin(an) * d, 3 + 3 * (1 - e), an] })
  }
  const fl = ph(a, 0.55, 1)
  if (fl > 0) {
    disc(g, C.x, C.y, 30 + 120 * eo(fl), 'arc2', 0.8 * (1 - fl))
    ring(g, C.x, C.y, 10 + 160 * eo(fl), st.k1, 0.8 * (1 - fl), 2)
    glow(g, [C.x, C.y - 80 * (1 - fl) - 40, C.x, C.y + 80 * (1 - fl) + 40], st.k1, 0.7 * (1 - fl), 1.4)
  }
  label(g, st.word.exile ?? 'ESILIATA', F.x, F.y - 16, st.k2, 0.9 * ph(a, 0.1, 0.25) * (1 - ph(a, 0.7, 1)))
}

/* rimbalzo in mano / nel mazzo: il contorno vola verso il giocatore */
const bounce: Paint = (g, a, r, m, st) => {
  const C = mid(m.F), f = ph(a, 0.05, 0.75), fade = 1 - ph(a, 0.6, 1)
  st.trail(g, C, m.T, f, fade, r, 0.7)
  const H = at(C, m.T, eo(f)), s = 1 - eo(f) * 0.7
  const x = g.x
  x.save(); x.translate(H.x, H.y); x.rotate(f * 0.6)
  x.beginPath(); x.rect(-m.F.w / 2 * s, -m.F.h / 2 * s, m.F.w * s, m.F.h * s)
  x.strokeStyle = g.c(st.k1, 0.85 * fade); x.lineWidth = 2; x.stroke(); x.restore()
  label(g, st.word.bounce ?? 'IN MANO', m.F.x, m.F.y - 16, st.k2, 0.9 * ph(a, 0.05, 0.2) * fade)
}

/* segnalini e potenziamenti: chevron che salgono (o scendono), il sigillo sopra la carta */
const counter = (up: boolean): Paint => (g, a, r, m, st) => {
  const { F } = m, C = mid(F), x = g.x, fade = 1 - ph(a, 0.6, 1), dir = up ? 1 : -1
  for (let k = 0; k < 3; k++) {
    const q = ph(a, k * 0.12, 0.6 + k * 0.12)
    if (q <= 0 || q >= 1) continue
    const cy = up ? lerp(F.y + F.h * 0.85, F.y - 20, eo(q)) : lerp(F.y + F.h * 0.1, F.y + F.h + 20, eo(q))
    x.beginPath(); chevrons(x, C.x, cy, F.w * 0.32, dir)
    x.lineCap = 'round'; x.lineJoin = 'round'
    x.strokeStyle = g.c(up ? st.k2 : st.k1, 0.3 * (1 - q)); x.lineWidth = 9; x.stroke()
    x.strokeStyle = g.c(up ? 'gold2' : st.k1, 0.95 * (1 - q)); x.lineWidth = 3; x.stroke()
  }
  glow(g, frame(F, 1, 3), up ? st.k2 : st.k1, 0.7 * (1 - ph(a, 0, 0.6)), 1.4, up ? 'gold2' : 'arc2')
  st.sig(g, C.x, F.y + F.h * 0.4, F.w * 0.32, 0.6 * fade * Math.min(1, a * 4), a, r)
  motes(g, st, up ? 'gold2' : st.k1, 0.85 * fade, 10, i => { const q = clamp01(a * 1.3 - r(i) * 0.3); return [F.x + F.w * r(i + 10), up ? F.y + F.h - q * F.h * 1.2 : F.y + q * F.h * 1.2, 2 + r(i + 20) * 3, q * 3] })
  label(g, ((up ? st.word.counter : '') ?? '') + (m.text ? (up && st.word.counter ? ' ' : '') + m.text.toUpperCase() : ''), F.x, F.y - 16, up ? st.k2 : st.k1, 0.85 * ph(a, 0.1, 0.25) * fade)
}

/* punti vita: guadagno (colonna di luce che sale) o perdita senza danno (risucchio) */
const life = (gain: boolean): Paint => (g, a, r, m, st) => {
  const { F } = m, C = mid(F), fade = 1 - ph(a, 0.6, 1), s = Math.max(F.w, F.h)
  if (gain) {
    ring(g, C.x, C.y, s * (0.5 + 0.6 * eo(ph(a, 0, 0.7))), st.k1, 0.8 * (1 - ph(a, 0, 0.7)), 2)
    st.sig(g, C.x, C.y, s * 0.55, 0.8 * fade * Math.min(1, a * 5), a, r)
    motes(g, st, st.k1, 0.9 * fade, 16, i => { const q = clamp01(a * 1.2 - r(i) * 0.4); return [C.x + (r(i + 5) - 0.5) * s * 1.2, C.y + s * 0.4 - q * s * 1.6, 3 + r(i + 9) * 3, q * 2] })
    glow(g, [C.x, C.y + s * 0.3, C.x, C.y - s * 1.3 * eo(ph(a, 0, 0.5))], st.k2, 0.6 * fade, 2)
  } else {
    const q = ph(a, 0, 0.8)
    ring(g, C.x, C.y, s * (1.3 - 0.8 * eo(q)), st.k1, 0.8 * (1 - q), 2)
    st.sig(g, C.x, C.y, s * 0.5, 0.75 * fade * Math.min(1, a * 5), a, r)
    motes(g, st, st.k1, 0.9 * fade, 16, i => { const an = r(i) * TAU, d = s * 0.3 + eo(q) * (s * 0.8 + r(i + 4) * 60); return [C.x + Math.cos(an) * d, C.y + Math.sin(an) * d, 2 + 4 * (1 - q), an] })
  }
}

/* pesca: una lama di luce attraversa la carta nuova */
const draw: Paint = (g, a, r, m, st) => {
  const { F } = m, fade = 1 - ph(a, 0.5, 1), sc = eo(ph(a, 0, 0.6))
  glow(g, frame(F, eo(ph(a, 0, 0.5)), 2), st.k1, 0.6 * fade, 1.2, st.k1)
  const sx = lerp(F.x - 10, F.x + F.w + 10, sc)
  glow(g, [sx, F.y - 8, sx - 10, F.y + F.h + 8], st.k2, 0.7 * (1 - sc), 1.5)
  motes(g, st, st.k2, 0.7 * fade, 6, i => [sx + (r(i) - 0.5) * 20, F.y + F.h * r(i + 5), 2 + r(i + 9) * 2, i])
}

/* bersaglio: il sigillo si stringe sul bersaglio */
const target: Paint = (g, a, r, m, st) => {
  const C = mid(m.F), s = Math.max(28, Math.min(m.F.w, m.F.h) * 0.45), p = eo(ph(a, 0, 0.45)), fade = 1 - ph(a, 0.6, 1)
  st.sig(g, C.x, C.y, lerp(s * 2.4, s, p), 0.75 * fade * Math.min(1, a * 4), a, r)
  ring(g, C.x, C.y, lerp(s * 3, s * 1.1, p), st.k2, 0.6 * fade, 1.5)
}

/* rivela / cerca nel mazzo */
const reveal: Paint = (g, a, r, m, st) => {
  const C = mid(m.F), s = Math.max(m.F.w, m.F.h) * 0.6, fade = 1 - ph(a, 0.55, 1)
  st.sig(g, C.x, C.y, s, 0.7 * fade * Math.min(1, a * 4), a, r)
  for (let k = 0; k < 2; k++) ring(g, C.x, C.y, s * (0.8 + 1.4 * eo(ph(a, k * 0.15, 1))), st.k1, 0.5 * (1 - ph(a, k * 0.15, 1)), 1.5)
}

/* risoluzione: impulso sulla pila */
const resolve: Paint = (g, a, r, m, st) => {
  const C = mid(m.F), q = eo(a)
  ring(g, C.x, C.y, 20 + 90 * q, st.k1, 0.7 * (1 - a), 2)
  disc(g, C.x, C.y, 60, 'arc2', 0.4 * (1 - a) ** 2)
  motes(g, st, st.k2, 0.8 * (1 - a), 10, i => { const an = r(i) * TAU, d = 16 + q * (40 + r(i + 5) * 50); return [C.x + Math.cos(an) * d, C.y + Math.sin(an) * d, 3, an] })
}

/* magia neutralizzata: il sigillo di chi neutralizza la taglia in due */
const countered: Paint = (g, a, r, m, st) => {
  const { F } = m, C = mid(F), s = Math.max(F.w, F.h) * 0.6, fade = 1 - ph(a, 0.6, 1)
  st.sig(g, C.x, C.y, s, 0.9 * fade * Math.min(1, a * 4), ph(a, 0, 0.6), r)
  for (let i = 0; i < 2; i++) {
    const f = eo(ph(a, 0.1 + i * 0.1, 0.35 + i * 0.1)), sx = i ? 1 : -1
    if (f > 0) glow(g, part([C.x - s * sx, C.y - s, C.x + s * sx, C.y + s], f), st.k1, fade, 3, 'arc2')
  }
  const sh = ph(a, 0.35, 1)
  if (sh > 0) motes(g, st, st.k2, 0.9 * (1 - sh), 16, i => { const an = r(i) * TAU, d = 10 + eo(sh) * (60 + r(i + 4) * 90); return [C.x + Math.cos(an) * d, C.y + Math.sin(an) * d + 60 * sh * sh, 4 + r(i + 8) * 4, an + sh * 5] })
  label(g, st.word.countered ?? 'NEUTRALIZZATA', F.x, F.y - 16, st.k2, 0.9 * ph(a, 0.1, 0.25) * fade)
}

/* inizio turno: una lama orizzontale attraversa il tavolo dietro lo striscione, il sigillo grande al centro */
const turn: Paint = (g, a, r, m, st) => {
  const { T } = m, sw = eo(ph(a, 0, 0.55)), fade = 1 - ph(a, 0.6, 1)
  const hx = lerp(-60, g.w + 60, sw)
  glow(g, [Math.max(0, hx - g.w * 0.5), T.y - 44, hx, T.y - 44], st.k1, 0.8 * fade, 1.6)
  glow(g, [g.w - hx, T.y + 44, Math.min(g.w, g.w - hx + g.w * 0.5), T.y + 44], st.k2, 0.6 * fade, 1.2)
  disc(g, hx, T.y - 44, 70, 'arc2', 0.6 * fade)
  st.sig(g, T.x, T.y, Math.min(105, g.h * 0.13), 0.38 * fade * Math.min(1, a * 3), ph(a, 0, 0.9), r)
  motes(g, st, st.k2, 0.8 * fade, 20, i => { const px = r(i) * g.w, on = px < hx ? 1 : 0, q = clamp01((hx - px) / 300); return [px, T.y + (r(i + 10) - 0.5) * 90 - q * 30, on * (3 + r(i + 20) * 4), q * 3] })
  label(g, st.word.turn ?? '', T.x - 80, T.y + 96, st.k2, 0.8 * ph(a, 0.2, 0.35) * fade)
}

/* vittoria: il sigillo del vincitore riempie il tavolo */
const win: Paint = (g, a, r, m, st) => {
  const { T } = m, s = Math.min(g.w, g.h) * 0.3, fade = 1 - ph(a, 0.7, 1)
  st.sig(g, T.x, T.y, s * (0.6 + 0.4 * eo(ph(a, 0, 0.5))), 0.8 * fade, ph(a, 0, 0.8), r)
  for (let k = 0; k < 3; k++) ring(g, T.x, T.y, eo(ph(a, k * 0.12, 0.8 + k * 0.06)) * Math.max(g.w, g.h) * 0.7, k === 1 ? st.k2 : st.k1, 0.6 * (1 - ph(a, k * 0.12, 0.8)), 3 - k)
  motes(g, st, st.k2, 0.9 * fade, 40, i => { const an = r(i) * TAU, d = 30 + eo(ph(a, 0.1, 1)) * (s + r(i + 6) * s * 2); return [T.x + Math.cos(an) * d, T.y + Math.sin(an) * d, 4 + r(i + 9) * 6, an + a * 4] })
}

/* danno: anello d'urto e lampo sul bersaglio (il colpo vero è in fx/attacks, qui la firma sotto la cifra ASCII) */
const damage: Paint = (g, a, r, m, st) => {
  const { F } = m, C = mid(F), s = Math.min(160, Math.max(F.w, F.h)) * m.sc
  const q = ph(a, 0, 0.5)
  disc(g, C.x, C.y, s * 0.6, 'arc2', 0.3 * (1 - q) ** 2)
  ring(g, C.x, C.y, s * (0.25 + 0.6 * eo(q)), st.k2, 0.85 * (1 - q), 3 * (1 - q) + 1)
  ring(g, C.x, C.y, s * (0.2 + 0.9 * eo(ph(a, 0.08, 0.7))), st.k1, 0.5 * (1 - ph(a, 0.08, 0.7)), 1.2)
  const x = g.x
  x.beginPath()
  for (let i = 0; i < 8; i++) { const an = r(i) * TAU, d0 = s * 0.15 + eo(q) * s * 0.3, d1 = d0 + s * (0.2 + 0.3 * r(i + 9)) * (1 - q); x.moveTo(C.x + Math.cos(an) * d0, C.y + Math.sin(an) * d0); x.lineTo(C.x + Math.cos(an) * d1, C.y + Math.sin(an) * d1) }
  x.lineCap = 'round'; x.strokeStyle = g.c('arc2', 0.9 * (1 - q)); x.lineWidth = 2; x.stroke()
}

/* summon: bagliore al centro del tavolo, la scia del mazzo fino al posto della carta, l'onda all'arrivo */
const summon: Paint = (g, a, r, m, st) => {
  const { F, O } = m, C = mid(F), k = m.alt ? 0.7 : 1
  const form = ph(a, 0, 0.42), fly = ph(a, 0.4, 0.74), arr = ph(a, 0.72, 1)
  if (fly < 1) {
    disc(g, O.x, O.y, (60 + 60 * eo(form)) * k, st.k1, 0.5 * Math.min(1, form * 3) * (1 - fly))
    st.sig(g, O.x, O.y, 50 * k * (0.6 + 0.4 * eo(form)), 0.55 * Math.min(1, form * 3) * (1 - fly), form, r)
  }
  if (fly > 0 && arr < 1) st.trail(g, O, C, fly, 1 - arr, r, 0.8 * k)
  if (arr > 0) {
    glow(g, frame(F, 1, 3), st.k1, 1 - arr, 2.4, 'arc2')
    ring(g, C.x, C.y, Math.max(F.w, F.h) * (0.5 + 0.9 * eo(arr)), st.k2, 0.8 * (1 - arr), 3 * (1 - arr) + 1)
    disc(g, C.x, C.y, Math.max(F.w, F.h) * 0.8, 'arc2', 0.6 * (1 - arr) ** 2)
  }
}

export const PAINT: Record<MoveKind, Paint> = {
  cast: castLike(false), ability: castLike(true), resolve, countered, target,
  enter: enterLike('enter'), land: enterLike('land'), token: enterLike('token'), attack, block,
  die: die(1), exile, bounce, discard: die(0.6),
  counter: counter(true), uncounter: counter(false), gain: life(true), drain: life(false), draw, reveal,
  turn, win, damage, summon,
}
/** priorità quando ci sono troppe mosse insieme: le basse cedono il posto */
export const PRIORITY: Record<MoveKind, number> = {
  win: 9, turn: 8, countered: 7, cast: 6, die: 6, exile: 6, token: 5, enter: 5, attack: 5, ability: 4, block: 4, bounce: 4,
  gain: 3, drain: 3, counter: 3, uncounter: 3, discard: 2, resolve: 2, target: 2, reveal: 2, land: 2, draw: 1, damage: 5, summon: 5,
}
