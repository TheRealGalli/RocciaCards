/* Strato effetti del "motore": UN canvas 2D dentro il piano del tavolo (stesse coordinate di engineModel, con margine M).
   Ogni fotogramma è funzione pura di P (posizione nella scena): nessuna particella accumulata, riavvolgendo si riavvolge.
   Glifi e bagliori sono sprite pre-renderizzati (atlas), le scritte ASCII nascono da una maschera del font display.
   Qualità adattiva: se il disegno costa troppo cala la densità e poi la risoluzione. */
import greekMono from '@fontsource/jetbrains-mono/files/jetbrains-mono-greek-500-normal.woff2?url'
import { D, THEME } from '../data'
import { H, W, combatOffset, type Act, type Box, type Prep } from './engineModel'
import './EngineFX.css'

export const M = 140                       // margine del canvas attorno al piano
export type Col = 'arc' | 'arc2' | 'gold' | 'gold2' | 'red' | 'red2' | 'white' | 'gem0' | 'gem1' | 'gem2' | 'gem3' | 'gem4' | 'gem5'
const COLS: Col[] = ['arc', 'arc2', 'gold', 'gold2', 'red', 'red2', 'white', 'gem0', 'gem1', 'gem2', 'gem3', 'gem4', 'gem5']
export const GEMS = ['#B44CFF', '#3D8BFF', '#FF3B3B', '#FF9A1F', '#3BEA6A', '#FFE23B']
export const BLOCKS = '░▒▓█'                       // disegnati come celle piene (il font non li ha)

export type Deck = { glyphs: string; hit: string; boom: string; sigil: string; main: Col; alt: Col; hot: Col; blocks?: boolean }
export const DECKS: Record<string, Deck> = {
  stark: { glyphs: '0123456789ABCDEF<>[]/=', hit: 'PULSE', boom: 'BOOM', sigil: 'STARK·INDUSTRIES·MK·', main: 'arc', alt: 'gold', hot: 'arc2' },
  doom: { glyphs: 'ΨΩΞΦΔΣΛΠΘ#=+', hit: 'DOOM', boom: 'KNEEL', sigil: 'ΨΩΞΦΔΣΛΠΘ·LATVERIA·', main: 'arc', alt: 'gold2', hot: 'arc2' },
  hulk: { glyphs: '#@%&X!', hit: 'SMASH', boom: 'SMASH', sigil: '#GAMMA#RAGE#', main: 'arc', alt: 'gold', hot: 'arc2', blocks: true },
  thor: { glyphs: 'ϟΛΨ/\\|^*', hit: 'KRAK', boom: 'KRAK', sigil: 'ϟ·MJOLNIR·ϟ·ASGARD·', main: 'arc', alt: 'gold2', hot: 'white' },
  hydra: { glyphs: '~$%§&#=', hit: 'HAIL', boom: 'BLAM', sigil: '§HAIL·HYDRA§', main: 'gold', alt: 'red2', hot: 'gold2' },
  shield: { glyphs: '+.:#[]·', hit: 'LOCK', boom: 'CLEAR', sigil: '+S.H.I.E.L.D.+', main: 'arc', alt: 'gold2', hot: 'arc2' },
  thanos: { glyphs: '*·.:+°Ω', hit: 'SNAP', boom: 'SNAP', sigil: '*INEVITABLE*', main: 'gold', alt: 'red2', hot: 'gold2' },
  thunderbolts: { glyphs: '#!/\\|=', hit: 'ZZAK', boom: 'ZZAK', sigil: '!THUNDERBOLTS!', main: 'arc', alt: 'gold', hot: 'arc2', blocks: true },
  witch: { glyphs: '*+x%~χψξζλ', hit: 'HEX', boom: 'CHAOS', sigil: 'χ·CHAOS·ψ·HEX·', main: 'red2', alt: 'arc', hot: 'gold2' },
}

/* mazzi che riusano lo stile di un altro: scritte e glifi propri (il resto dello stile resta quello di `fx`) */
export const SKINS: Record<string, Partial<Deck>> = {
  cap: { glyphs: '*+·-=/|', hit: 'CLANG', boom: 'CLANG', sigil: '*WINGS·AND·SHIELD*' },
  quantum: { glyphs: '·.:oO<>()', hit: 'SHRINK', boom: 'GROW', sigil: '·PYM·PARTICLES·' },
  kitchen: { glyphs: '/\\|=-+', hit: 'POW', boom: 'CRACK', sigil: '·STREET·JUSTICE·', blocks: false },
  wakanda: { glyphs: '+.:#[]·', hit: 'CLAW', boom: 'ROAR', sigil: '+WAKANDA·THRONE+' },
  ultron: { glyphs: '01<>[]/=#', hit: 'SYNC', boom: 'PURGE', sigil: 'ULTRON·UNBOUND·' },
}
export const deckFX = (fx: string): Deck => ({ ...(DECKS[fx] ?? DECKS.stark), ...(SKINS[D.id] ?? {}) })

const PI = Math.PI, TAU = PI * 2
export const c01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
export const win = (l: number, a: number, b: number) => c01((l - a) / (b - a))
export const eo = (t: number) => 1 - (1 - t) ** 3
export const bump = (l: number, a: number, b: number) => Math.sin(PI * win(l, a, b))
export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }

const HAMMER = ['#########', '#########', '#########', '   |||   ', '   |||   ', '   |||   ', '   |=|   ']
const SKULL = ['  .-~~~-.  ', ' / () () \\ ', ' |   ^   | ', '  \\|||||/  ', '   `---`   ']

let greekReady: Promise<unknown> | null = null
export function loadFonts() {
  if (!greekReady) {
    try {
      const f = new FontFace('JetBrains Mono', `url(${greekMono}) format('woff2')`, { weight: '500', unicodeRange: 'U+0370-03FF' })
      document.fonts.add(f)
      greekReady = Promise.all([f.load(), document.fonts.load('500 20px "JetBrains Mono"'), document.fonts.load('400 40px Anton')]).catch(() => null)
    } catch { greekReady = Promise.resolve(null) }
  }
  return greekReady
}

export type FXOut = { sx: number; sy: number }
export type EngineFX = { draw: (P: number, fast: number) => FXOut; dispose: () => void }

/* sprite per mazzo, condivisi tra le scene: il cambio scena non ricostruisce nulla */
type Sprites = { atlas: HTMLCanvasElement; glyphs: string[]; gIndex: Map<string, number>; glow: Partial<Record<string, HTMLCanvasElement>>; masks: Map<string, { cols: number; rows: number; cells: number[] }> }
const SPRITES = new Map<string, Sprites>()

export function createFX(canvas: HTMLCanvasElement, prep: Prep, deckId: string): EngineFX {
  const ctx = canvas.getContext('2d')!
  const D0 = deckFX(deckId)
  const cacheKey = deckId + ':' + D.id      // stesso stile, mazzi diversi: colori e scritte diversi
  const theme = THEME as unknown as Record<string, string>
  const hex: Record<Col, string> = { arc: theme.arc, arc2: theme.arc2, gold: theme.gold, gold2: theme.gold2, red: theme.red, red2: theme.red2, white: '#ffffff', gem0: GEMS[0], gem1: GEMS[1], gem2: GEMS[2], gem3: GEMS[3], gem4: GEMS[4], gem5: GEMS[5] }
  const CW = W + 2 * M, CH = H + 2 * M
  // risoluzione 1: il canvas sta in un piano 3D già scalato, più pixel costano solo ricomposizione
  let dpr = 1
  const size = () => { canvas.width = Math.round(CW * dpr); canvas.height = Math.round(CH * dpr) }
  size()

  // ---- atlas di glifi e bagliori ----
  const GS = 26                                    // cella (px css) di un glifo nell'atlas
  let atlas: HTMLCanvasElement | null = null
  const gIndex = new Map<string, number>()
  let glyphs = D0.glyphs.split('')
  const glow: Partial<Record<Col, HTMLCanvasElement>> = {}
  let ready = false
  const maskCache = new Map<string, { cols: number; rows: number; cells: number[] }>()

  const fromCache = () => {
    const c = SPRITES.get(cacheKey)
    if (!c) return false
    atlas = c.atlas; glyphs = c.glyphs; c.gIndex.forEach((v, k) => gIndex.set(k, v)); Object.assign(glow, c.glow); c.masks.forEach((v, k) => maskCache.set(k, v))
    ready = true
    return true
  }
  const build = () => {
    if (fromCache()) return
    // controlla che ogni glifo esista davvero nel font mono (avanzamento 0.6 em): altrimenti lo sostituisce
    const probe = document.createElement('canvas').getContext('2d')!
    probe.font = "500 100px 'JetBrains Mono', serif"
    const has = (ch: string) => BLOCKS.includes(ch) || Math.abs(probe.measureText(ch).width - 60) < 0.6
    glyphs = glyphs.filter(has)
    if (glyphs.length < 3) glyphs = '#*+=:'.split('')
    const extra = '0123456789+-/x*#=.:|\\()~`\'^_-ABCDEFGHIJKLMNOPQRSTUVWXYZ' + BLOCKS + D0.sigil
    const all = [...new Set([...glyphs, ...extra.split('')])].filter(has)
    const per = all.length, s = Math.ceil(GS * 1.5)
    atlas = document.createElement('canvas')
    atlas.width = per * s; atlas.height = COLS.length * s
    const a = atlas.getContext('2d')!
    a.textAlign = 'center'; a.textBaseline = 'middle'
    a.font = `500 ${Math.round(s * 0.78)}px 'JetBrains Mono', monospace`
    COLS.forEach((c, row) => {
      a.fillStyle = hex[c]
      all.forEach((ch, i) => {
        const x = i * s, y = row * s
        const b = BLOCKS.indexOf(ch)
        if (b >= 0) { a.globalAlpha = (b + 1) / 4; a.fillRect(x + s * 0.12, y + s * 0.06, s * 0.76, s * 0.88); a.globalAlpha = 1 }
        else a.fillText(ch, x + s / 2, y + s / 2 + 1)
      })
    })
    all.forEach((ch, i) => gIndex.set(ch, i))
    COLS.forEach(c => {
      const g = document.createElement('canvas'); g.width = g.height = 64
      const x = g.getContext('2d')!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
      gr.addColorStop(0, hex[c]); gr.addColorStop(0.35, hex[c] + '66'); gr.addColorStop(1, hex[c] + '00')
      x.fillStyle = gr; x.fillRect(0, 0, 64, 64); glow[c] = g
    })
    SPRITES.set(cacheKey, { atlas, glyphs, gIndex: new Map(gIndex), glow: { ...glow }, masks: maskCache })
    ready = true
  }
  let dead = false
  // atlas già pronto (scena precedente dello stesso mazzo): nessun lavoro al montaggio
  if (!fromCache()) loadFonts().then(() => { if (!dead) build() })

  // ---- primitive ----
  const AS = Math.ceil(GS * 1.5)
  const G = (ch: string, c: Col, x: number, y: number, sz: number, a: number) => {
    if (a <= 0.01 || !atlas) return
    const i = gIndex.get(ch); if (i == null) return
    const r = COLS.indexOf(c), d = sz * 1.15
    ctx.globalAlpha = a > 1 ? 1 : a
    ctx.drawImage(atlas, i * AS, r * AS, AS, AS, x - d / 2, y - d / 2, d, d)
  }
  const GL = (x: number, y: number, r: number, c: Col, a: number) => {
    const g = glow[c]; if (!g || a <= 0.01 || r <= 0) return
    ctx.globalAlpha = a > 1 ? 1 : a; ctx.drawImage(g, x - r, y - r, r * 2, r * 2)
  }
  const pick = (h: number) => glyphs[Math.floor(h * glyphs.length) % glyphs.length]
  const ring = (x: number, y: number, r: number, c: Col, a: number, lw: number, sy = 0.62) => {
    if (a <= 0.01 || r <= 0) return
    ctx.globalAlpha = a; ctx.strokeStyle = hex[c]; ctx.lineWidth = lw
    ctx.beginPath(); ctx.ellipse(x, y, r, r * sy, 0, 0, TAU); ctx.stroke()
  }
  const line = (p: number[], c: Col, a: number, lw: number) => {
    if (a <= 0.01 || p.length < 4) return
    ctx.globalAlpha = a; ctx.strokeStyle = hex[c]; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.stroke()
  }
  /** maschera di una parola nel font display: celle piene di una griglia cols×rows */
  const mask = (text: string, rows: number) => {
    const key = text + '|' + rows
    let m = maskCache.get(key)
    if (m) return m
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })!
    x.font = `400 ${rows * 1.25}px Anton, Impact, sans-serif`
    const w = Math.ceil(x.measureText(text).width * 0.62) + 2   // celle più larghe che alte: compressione orizzontale
    c.width = w; c.height = rows
    x.setTransform(0.62, 0, 0, 1, 0, 0)
    x.font = `400 ${rows * 1.25}px Anton, Impact, sans-serif`; x.textBaseline = 'middle'; x.fillStyle = '#fff'
    x.fillText(text, 1, rows / 2 + rows * 0.06)
    const d = x.getImageData(0, 0, w, rows).data, cells: number[] = []
    for (let i = 0; i < w * rows; i++) if (d[i * 4 + 3] > 110) cells.push(i)
    m = { cols: w, rows, cells }; maskCache.set(key, m)
    return m
  }
  /** parola in ASCII art: ogni cella piena è un glifo del mazzo; reveal fa comparire le celle a caso, scatter le disperde */
  const word = (text: string, cx: number, cy: number, cell: number, c: Col, a: number, reveal = 1, scatter = 0, seed = 0, chars?: string) => {
    if (a <= 0.01) return
    const m = mask(text, 11), ox = cx - (m.cols * cell * 0.62) / 2, oy = cy - (m.rows * cell) / 2
    const step = q < 0.6 && m.cells.length > 120 ? 2 : 1
    for (let k = 0; k < m.cells.length; k += step) {
      const i = m.cells[k], x = i % m.cols, y = (i - x) / m.cols, h = hash(i * 1.37 + seed)
      if (h > reveal) continue
      const sx = scatter ? (hash(i + 7) - 0.5) * 160 * scatter : 0, sy = scatter ? (hash(i + 3) - 0.8) * 120 * scatter : 0
      const ch = chars ? chars[Math.floor(h * 997) % chars.length] : pick(hash(i * 0.71 + seed * 3))
      G(ch, h > 0.85 ? 'white' : c, ox + x * cell * 0.62 + sx, oy + y * cell + sy, cell * 1.05, a * (1 - scatter * 0.8))
    }
  }
  const art = (lines: string[], cx: number, cy: number, cell: number, c: Col, a: number) => {
    const cols = Math.max(...lines.map(l => l.length)), ox = cx - (cols * cell * 0.62) / 2, oy = cy - (lines.length * cell) / 2
    lines.forEach((ln, y) => { for (let x = 0; x < ln.length; x++) if (ln[x] !== ' ') G(ln[x], c, ox + x * cell * 0.62, oy + y * cell, cell, a) })
  }
  /** esplosione di glifi: pura funzione di l (0..1) */
  const burst = (x: number, y: number, n: number, l: number, seed: number, R: number, c: Col, sz: number, grav = 0, chars?: string) => {
    if (l <= 0 || l >= 1) return
    const e = eo(l), cnt = Math.max(4, Math.round(n * q))
    for (let i = 0; i < cnt; i++) {
      const h1 = hash(seed + i * 1.3), h2 = hash(seed * 2 + i * 7.1), ang = h1 * TAU, sp = R * (0.35 + h2 * 0.65)
      const px = x + Math.cos(ang) * sp * e, py = y + Math.sin(ang) * sp * e * 0.7 + grav * l * l
      const ch = chars ? chars[i % chars.length] : pick(hash(i + seed * 0.3 + Math.floor(l * 8)))
      G(ch, h2 > 0.8 ? 'white' : c, px, py, sz * (1 - l * 0.4), (1 - l) * 1.1)
    }
  }
  /** fila di glifi lungo un tratto, che scorre da A verso B */
  const stream = (A: { x: number; y: number }, B: { x: number; y: number }, l: number, n: number, c: Col, seed: number, curve = 0.25) => {
    const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L
    const cnt = Math.max(6, Math.round(n * q))
    for (let i = 0; i < cnt; i++) {
      const s = (i / cnt) * 0.35 + l * 0.9 - 0.25
      if (s < 0 || s > 1) continue
      const w = Math.sin(PI * s) * L * curve + (hash(i + seed) - 0.5) * 14
      G(pick(hash(i * 3.3 + Math.floor(l * 12) + seed)), i % 5 ? c : 'white', A.x + dx * s + nx * w, A.y + dy * s + ny * w, 15, Math.sin(PI * s) * 1.1)
    }
  }
  /** cornice di caratteri attorno a una carta */
  const frame = (b: Box, a: number, c: Col, l: number) => {
    if (a <= 0.01) return
    const pad = 16, x0 = b.x - b.w / 2 - pad, x1 = b.x + b.w / 2 + pad, y0 = b.y - b.h / 2 - pad, y1 = b.y + b.h / 2 + pad
    const arm = 5, st = 13
    const corners: [number, number, number, number][] = [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]
    corners.forEach(([x, y, sx, sy], ci) => {
      for (let k = 0; k < arm; k++) {
        const ch = k === 0 ? '+' : pick(hash(ci * 9 + k + Math.floor(l * 10)))
        G(k === 0 ? '+' : ch, c, x + sx * k * st, y, 14, a * (1 - k / arm * 0.6))
        if (k) G(k % 2 ? '|' : ch, c, x, y + sy * k * st, 14, a * (1 - k / arm * 0.6))
      }
    })
  }
  /** sigillo: testo del personaggio disposto su un'ellisse che ruota */
  const sigil = (x: number, y: number, r: number, l: number, c: Col, a: number) => {
    const txt = D0.sigil, n = Math.max(12, Math.round(txt.length * 1.6 * (0.6 + q * 0.4)))
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU + l * 1.6
      G(txt[i % txt.length], i % 7 ? c : 'white', x + Math.cos(ang) * r, y + Math.sin(ang) * r * 0.62, 15, a)
    }
  }
  /** pioggia di caratteri a tema (dietro e attorno al tavolo), funzione di P */
  const rain = (P: number, amt: number) => {
    const cols = Math.round(30 * amt * q) + 4, rows = 9
    for (let i = 0; i < cols; i++) {
      const x = -M + hash(i * 3.7) * CW, sp = 220 + hash(i * 1.9) * 380, head = ((P * sp + hash(i) * CH) % (CH + 200)) - M - 100
      for (let k = 0; k < rows; k++) {
        const y = head - k * 17
        if (y < -M || y > H + M) continue
        G(pick(hash(i * 13 + k * 7 + Math.floor(P * 6))), k === 0 ? 'white' : D0.main, x, y, 14, amt * (1 - k / rows) * (k === 0 ? 0.9 : 0.5))
      }
    }
  }

  // ---- posizioni ----
  const uMap = new Map(prep.units.map(u => [u.key, u]))
  const combat = prep.acts.some(a => a.do === 'attack' || a.do === 'block')
  let Pnow = 0
  const boxOf = (k: string): Box => {
    const b = k === 'opp' ? prep.oppBox : uMap.get(k)?.box ?? prep.oppBox
    if (!combat || k === 'opp') return b
    const o = combatOffset(prep, k, Pnow)
    return o.dx || o.dy ? { ...b, x: b.x + o.dx, y: b.y + o.dy } : b
  }
  const colOf = (k: string): Col => (uMap.get(k)?.kind === 'their' ? 'red2' : D0.main)
  const manaPos = { x: prep.mana.x + 60, y: prep.mana.y + 25 }

  // ---- colpi a tema ----
  const hitFX = (A: Box, B: Box, l: number, n: number, seed: number) => {
    const imp = win(l, 0.55, 1), pre = win(l, 0, 0.55)
    const main = D0.main
    switch (deckId) {
      case 'stark': { // HUD di puntamento + reticolo
        const s = 90 - 50 * eo(pre), rot = pre * PI
        for (let k = 0; k < 4; k++) {
          const ang = rot + k * PI / 2, cx = B.x + Math.cos(ang + PI / 4) * s, cy = B.y + Math.sin(ang + PI / 4) * s * 0.7
          line([cx + Math.cos(ang + PI / 2 + PI / 4) * 18, cy + Math.sin(ang + PI / 2 + PI / 4) * 12, cx, cy, cx + Math.cos(ang - PI / 4 - PI / 2) * 18, cy + Math.sin(ang - PI / 4 - PI / 2) * 12], 'arc', (1 - imp) * 0.9, 2.5)
        }
        ring(B.x, B.y, s * 1.3, 'arc', (1 - imp) * 0.5, 1.5)
        const hx = '0x' + Math.floor(hash(seed + Math.floor(pre * 9)) * 65535).toString(16).toUpperCase().padStart(4, '0')
        ;('LOCK ' + hx).split('').forEach((ch, i) => G(ch, 'arc2', B.x + s + 14 + i * 9, B.y - s * 0.7, 13, (1 - imp) * c01(pre * 3)))
        // linea tratteggiata di mira
        for (let i = 0; i < 14; i++) { const t = i / 14; if (t < pre) G('-', 'arc', A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t, 10, 0.5 * (1 - imp)) }
        break
      }
      case 'doom': { // cerchio di rune che carica, poi scarica arcana
        sigil(A.x, A.y, 95 * (0.6 + 0.4 * eo(pre)), l * 3, 'arc', 0.9 * bump(l, 0, 0.7))
        stream(A, B, l, 26, 'arc2', seed, 0.18)
        if (imp > 0) sigil(B.x, B.y, 50 + 120 * eo(imp), -l * 2, 'arc2', 1 - imp)
        break
      }
      case 'hulk': { // pugno, onda d'urto, crepe sul tavolo
        if (imp > 0) {
          for (let k = 0; k < 3; k++) ring(B.x, B.y + 30, (40 + k * 45) + 200 * eo(win(imp, k * 0.1, 1)), k ? 'arc' : 'arc2', (1 - imp) * 0.8, 6 - k * 1.5)
          for (let c = 0; c < 7; c++) {
            const ang = hash(seed + c) * TAU, len = (60 + hash(c * 5 + seed) * 120) * eo(win(imp, 0, 0.25)), p = [B.x, B.y + 30]
            let x = B.x, y = B.y + 30
            for (let s = 1; s <= 5; s++) { const a2 = ang + (hash(c * 11 + s) - 0.5) * 0.9; x += Math.cos(a2) * len / 5; y += Math.sin(a2) * len / 5 * 0.62; p.push(x, y) }
            line(p, 'red2', (1 - win(imp, 0.5, 1)) * 0.9, 2.5)
          }
          burst(B.x, B.y, 28, imp, seed, 190, 'arc', 18, 140, BLOCKS + '#@')
        } else GL(A.x, A.y, 120 * eo(pre), 'arc', 0.6 * pre)
        break
      }
      case 'thor': { // fulmine ramificato dal cielo + martello che cade
        const fl = Math.floor(l * 16)
        if (l > 0.3 && l < 0.85) {
          const top = { x: B.x + (hash(seed) - 0.5) * 120, y: -M + 10 }
          const p: number[] = [top.x, top.y], N = 9
          for (let i = 1; i <= N; i++) { const t = i / N; p.push(top.x + (B.x - top.x) * t + (i < N ? (hash(fl * 3 + i) - 0.5) * 60 : 0), top.y + (B.y - top.y) * t) }
          const a = bump(l, 0.3, 0.85)
          line(p, 'arc', a * 0.35, 14); line(p, 'arc2', a, 3)
          for (let b = 0; b < 2; b++) { // rami
            const j = 2 + Math.floor(hash(fl + b * 5) * 5), bx = p[j * 2], by = p[j * 2 + 1], q2 = [bx, by]
            for (let s = 1; s <= 3; s++) q2.push(bx + (b ? 1 : -1) * s * 22 + (hash(fl + s + b) - 0.5) * 20, by + s * 26)
            line(q2, 'arc2', a * 0.7, 1.5)
          }
        }
        const hy = B.y - 260 * (1 - eo(win(l, 0.25, 0.55)))
        art(HAMMER, B.x, hy - 70, 13, 'gold2', bump(l, 0.2, 0.9))
        if (imp > 0) burst(B.x, B.y, 22, imp, seed, 170, 'arc2', 18, 0, 'ϟ/\\|*')
        break
      }
      case 'hydra': { // raffica di traccianti + teschio coi tentacoli
        for (let k = 0; k < 5; k++) {
          const t = win(l, 0.12 + k * 0.07, 0.4 + k * 0.07)
          if (t > 0 && t < 1) { const x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t; GL(x, y, 22, 'gold', 0.8); G('=', 'gold2', x, y, 16, 1) }
        }
        if (imp > 0) {
          const a = bump(imp, 0, 1)
          art(SKULL, B.x, B.y - 120, 16, 'red2', a)
          for (let t = 0; t < 4; t++) for (let s = 0; s < 8; s++) {
            const side = t < 2 ? -1 : 1, x = B.x + side * (40 + s * 14), y = B.y - 105 + (t % 2) * 26 + Math.sin(s * 0.9 + l * 10 + t) * 12
            G('~', 'gold', x, y, 15, a * (1 - s / 9))
          }
        }
        break
      }
      case 'shield': { // radar e mirino tattico
        const R = 140
        for (let k = 1; k <= 3; k++) ring(B.x, B.y, (R * k) / 3, 'arc', 0.35 * bump(l, 0, 0.95), 1)
        const sw = l * TAU * 1.5
        line([B.x, B.y, B.x + Math.cos(sw) * R, B.y + Math.sin(sw) * R * 0.62], 'arc2', 0.8 * bump(l, 0, 0.95), 2)
        for (let gx = -4; gx <= 4; gx++) for (let gy = -3; gy <= 3; gy++) {
          const d = Math.hypot(gx, gy * 1.3); if (d > 4.2) continue
          const ang = Math.atan2(gy, gx), dd = ((sw - ang) % TAU + TAU) % TAU
          G('+', 'arc', B.x + gx * 32, B.y + gy * 20, 11, 0.15 + 0.6 * Math.max(0, 1 - dd / 1.2) * bump(l, 0, 0.95))
        }
        const s = 70 - 35 * eo(pre)
        line([B.x - s, B.y, B.x - 12, B.y], 'gold2', 1 - imp, 2); line([B.x + 12, B.y, B.x + s, B.y], 'gold2', 1 - imp, 2)
        line([B.x, B.y - s * 0.62, B.x, B.y - 8], 'gold2', 1 - imp, 2); line([B.x, B.y + 8, B.x, B.y + s * 0.62], 'gold2', 1 - imp, 2)
        break
      }
      case 'thanos': { // gemme, schiocco, polvere
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * TAU + l * 4, r = 70 * (1 - win(l, 0.4, 0.55) * 0.7)
          const x = A.x + Math.cos(ang) * r, y = A.y + Math.sin(ang) * r * 0.62, a = bump(l, 0, 0.6)
          GL(x, y, 20, ('gem' + k) as Col, a); G('*', ('gem' + k) as Col, x, y, 16, a)
        }
        if (imp > 0) { // il bersaglio si sbriciola verso destra
          const cnt = Math.round(70 * q)
          for (let i = 0; i < cnt; i++) {
            const h = hash(i + seed), ox = (hash(i * 3.1) - 0.5) * B.w, oy = (hash(i * 5.7) - 0.5) * B.h
            const t = c01((imp - h * 0.4) / 0.6)
            if (t <= 0 || t >= 1) continue
            G(pick(h), i % 4 ? 'gold' : 'red2', B.x + ox + t * (90 + h * 160), B.y + oy - t * (60 + h * 90), 13, (1 - t) * 0.9)
          }
        }
        break
      }
      case 'thunderbolts': { // scarica nera/gialla a glitch
        const a = bump(l, 0.3, 1)
        for (let k = 0; k < 7; k++) {
          const y = B.y - B.h / 2 + hash(k + Math.floor(l * 14)) * B.h, w = 40 + hash(k * 3 + Math.floor(l * 9)) * 150, x = B.x - w / 2 + (hash(k * 7 + Math.floor(l * 20)) - 0.5) * 90
          ctx.globalAlpha = a * 0.75; ctx.fillStyle = k % 2 ? hex.gold : '#000'; ctx.fillRect(x, y, w, 4 + hash(k) * 8)
        }
        if (imp > 0) burst(B.x, B.y, 26, imp, seed, 160, 'gold', 17, 60, BLOCKS + '!#')
        stream(A, B, l, 18, 'gold', seed, 0.05)
        break
      }
      case 'witch': { // magia del caos: spirale che deforma
        const cnt = Math.round(40 * q)
        for (let i = 0; i < cnt; i++) {
          const s = (i / cnt + l * 0.8) % 1, t = eo(win(l, 0, 0.6))
          if (s > t) continue
          const x = A.x + (B.x - A.x) * s + Math.cos(s * 18 + l * 8) * 36 * Math.sin(PI * s), y = A.y + (B.y - A.y) * s + Math.sin(s * 18 + l * 8) * 24 * Math.sin(PI * s)
          G(pick(hash(i)), i % 3 ? 'red2' : 'gold2', x, y, 15, 0.95 * (1 - win(l, 0.75, 1)))
        }
        if (imp > 0) for (let k = 0; k < 3; k++) {
          const r = 30 + 150 * eo(win(imp, k * 0.12, 1)), pts: number[] = []
          for (let j = 0; j <= 28; j++) { const ang = (j / 28) * TAU, rr = r * (1 + 0.18 * Math.sin(ang * 5 + l * 12 + k)); pts.push(B.x + Math.cos(ang) * rr, B.y + Math.sin(ang) * rr * 0.62) }
          line(pts, k ? 'red2' : 'gold2', (1 - imp) * 0.8, 2.5)
        }
        break
      }
      default: stream(A, B, l, 20, main, seed)
    }
    // fotogramma d'impatto comune: lampo, esplosione di glifi, numero grande in ASCII
    if (imp > 0) {
      GL(B.x, B.y, 220 * (0.5 + imp), D0.hot, (1 - imp) * 0.55)
      if (imp < 0.12) { ctx.globalAlpha = (0.12 - imp) * 2.2; ctx.fillStyle = hex[D0.hot]; ctx.fillRect(-M, -M, CW, CH) }
      burst(B.x, B.y, 30, imp, seed + 9, 210, D0.main, 16)
      word(D0.hit, B.x + (B.x > W / 2 ? -170 : 170), Math.max(20, B.y - 60 - 30 * eo(imp)), 9, D0.alt, (1 - win(imp, 0.6, 1)), c01(imp * 4), win(imp, 0.7, 1) * 0.6, seed)
      word('-' + n, B.x, B.y + 40 - 40 * eo(imp), 12, 'red2', 1 - win(imp, 0.75, 1), c01(imp * 5), 0, seed + 2, '#@%*' )
    }
  }

  // ---- un atto ----
  const actFX = (a: Act, l: number, i: number): { shake: number; rain: number } => {
    const seed = i * 13.7 + 1
    switch (a.do) {
      case 'hit': {
        const A = boxOf(a.from), B = boxOf(a.to)
        hitFX(A, B, l, a.n, seed)
        if (a.back != null) hitFX(B, A, l, a.back, seed + 50)
        frame(A, bump(l, 0, 0.6), colOf(a.from), l)
        const k = deckId === 'hulk' ? 1.8 : deckId === 'thor' ? 1.3 : 1
        return { shake: l > 0.55 ? 9 * k * (1 - win(l, 0.55, 0.9)) : 0, rain: 0.7 * bump(l, 0.4, 1) }
      }
      case 'cast': {   // stesso atterraggio dell'ingresso, spostato a quando la carta arriva dalla mano
        if (!a.u) return { shake: 0, rain: 0 }
        const B = boxOf(a.u), land = win(l, 0.82, 1), c = colOf(a.u)
        if (land > 0) { ring(B.x, B.y + 10, B.w * (0.6 + 0.9 * eo(land)), c, (1 - land) * 0.7, 3); burst(B.x, B.y + B.h * 0.45, 18, land, seed, 130, c, 14, 40) }
        frame(B, bump(l, 0.75, 1), c, l)
        return { shake: 0, rain: 0 }
      }
      case 'attack': {
        const B = boxOf(a.u), c = colOf(a.u), dir = uMap.get(a.u)?.side === 'opp' ? 1 : -1
        for (let k = 0; k < 3; k++) { const y = B.y + dir * (B.h / 2 + 18 + k * 16) - dir * 30 * eo(win(l, 0, 0.6)); G(dir < 0 ? '^' : 'v', c, B.x, y, 18, bump(l, k * 0.08, 0.8)) }
        frame(B, bump(l, 0, 0.9), c, l)
        return { shake: 0, rain: 0 }
      }
      case 'block': { const B = boxOf(a.u); frame(B, bump(l, 0.2, 1), colOf(a.u), l); return { shake: 0, rain: 0 } }
      case 'enter': {
        const B = boxOf(a.u), land = win(l, 0.58, 1), c = colOf(a.u)
        if (a.flip) return flipFX(B, l, seed)
        GL(B.x, B.y, 90, c, 0.3 * bump(l, 0, 0.6))
        if (land > 0) {
          sigil(B.x, B.y + 10, (B.w * 0.75) * (0.7 + 0.5 * eo(land)), l * 2, c, (1 - land) * 1.1)
          ring(B.x, B.y + 10, B.w * (0.6 + 0.9 * eo(land)), c, (1 - land) * 0.7, 3)
          burst(B.x, B.y + B.h * 0.45, 22, land, seed, 150, c, 15, 40)
        }
        frame(B, bump(l, 0.55, 1), c, l)
        return { shake: land > 0 ? 4 * (1 - win(land, 0, 0.4)) : 0, rain: 0 }
      }
      case 'token': {
        a.u.forEach((k, j) => {
          const T = boxOf(k), S = uMap.get(k)?.from ? boxOf(uMap.get(k)!.from!) : { x: T.x, y: T.y - 160, w: 0, h: 0 }
          const t = win(l, j * 0.12, j * 0.12 + 0.62)
          stream(S, T, t, 16, D0.main, seed + j, 0.35)
          if (t >= 1 || l > j * 0.12 + 0.55) burst(T.x, T.y, 14, win(l, j * 0.12 + 0.55, 1), seed + j * 3, 90, D0.alt, 13)
          word('+1', T.x, T.y - T.h / 2 - 30 - 20 * eo(win(l, 0.5, 1)), 5, D0.alt, bump(l, 0.5, 1), 1, 0, seed + j)
        })
        return { shake: 0, rain: a.u.length > 1 ? 0.5 * bump(l, 0.2, 1) : 0 }
      }
      case 'counter': {
        const B = boxOf(a.u), cnt = Math.round(10 * a.n * q) + 4
        for (let k = 0; k < cnt; k++) {
          const t = win(l, (k / cnt) * 0.5, (k / cnt) * 0.5 + 0.35)
          if (t <= 0 || t >= 1) continue
          const x = B.x + (hash(k + seed) - 0.5) * B.w * 1.1, y = B.y - 260 + (260 + (hash(k * 3) - 0.5) * B.h * 0.6) * (t * t)
          G(k % 3 ? '+' : '1', k % 4 ? 'gold' : 'gold2', x, y, 16, 1 - t * 0.6)
        }
        const tot = a.base + a.n
        word(`+${tot}/+${tot}`, B.x, B.y - B.h / 2 - 50, 7.5, 'gold2', bump(l, 0.35, 1), c01(win(l, 0.35, 0.6) * 1.2), 0, seed, '+1#')
        frame(B, bump(l, 0.2, 1), 'gold', l)
        GL(B.x, B.y, 110, 'gold', 0.4 * bump(l, 0.4, 1))
        return { shake: 0, rain: 0 }
      }
      case 'buff': {
        const B = boxOf(a.u), short = a.text.replace(/\s+/g, '').length <= 7
        const t = win(l, 0.1, 0.5)
        if (short) word(a.text.toUpperCase().replace(/\s+/g, ''), B.x, B.y - B.h / 2 - 50 + 30 * (1 - eo(t)), 6.5, D0.alt, bump(l, 0.1, 1), c01(t * 1.6), win(l, 0.85, 1) * 0.5, seed)
        else a.text.toUpperCase().split('').forEach((ch, k) => G(gIndex.has(ch) ? ch : '*', D0.alt, B.x + (k - a.text.length / 2) * 11, B.y - B.h / 2 - 40, 15, bump(l, 0.1, 1) * c01(t * 3 - k * 0.08)))
        frame(B, bump(l, 0.05, 1), D0.alt, l)
        burst(B.x, B.y - 20, 16, win(l, 0.3, 0.9), seed, 120, D0.alt, 14)
        return { shake: 0, rain: 0 }
      }
      case 'tap': {
        const B = boxOf(a.u), e = eo(win(l, 0, 0.7)), R = Math.hypot(B.w, B.h) / 2 + 12, n = Math.round(14 * q) + 4
        for (let k = 0; k < n; k++) {
          const s = k / n; if (s > e) continue
          const ang = -PI / 2 - 0.62 + s * (PI / 2)
          G(pick(hash(k + seed)), k === Math.floor(e * n) - 1 ? 'white' : colOf(a.u), B.x + Math.cos(ang) * R, B.y + Math.sin(ang) * R * 0.9, 14, (1 - win(l, 0.6, 1)) * (0.4 + 0.6 * s))
        }
        frame(B, bump(l, 0, 1) * 0.8, colOf(a.u), l)
        return { shake: 0, rain: 0 }
      }
      case 'destroy': {
        const B = boxOf(a.u)
        if (a.flip) return flipFX(B, l, seed)
        if (a.bounce) { stream(B, { x: B.x, y: H + 60 }, l, 18, D0.main, seed, 0.1); return { shake: 0, rain: 0 } }
        // la carta si scompone in una griglia di glifi che vola via
        const d = win(l, 0.25, 1), cols = q < 0.6 ? 6 : 9, rows = q < 0.6 ? 8 : 12
        if (d > 0) for (let gx = 0; gx < cols; gx++) for (let gy = 0; gy < rows; gy++) {
          const h = hash(gx * 31 + gy * 7 + seed), t = c01((d - h * 0.25) / 0.75)
          if (t <= 0 || t >= 1) continue
          const ox = B.x - B.w / 2 + (gx + 0.5) * (B.w / cols), oy = B.y - B.h / 2 + (gy + 0.5) * (B.h / rows)
          const vx = deckId === 'thanos' ? 120 + h * 160 : (ox - B.x) * (1.5 + h * 2), vy = deckId === 'thanos' ? -80 - h * 100 : (oy - B.y) * (1 + h) - 60
          G(D0.blocks && h > 0.5 ? BLOCKS[Math.floor(h * 4) % 4] : pick(h), h > 0.8 ? 'white' : colOf(a.u), ox + vx * eo(t), oy + vy * eo(t) + (deckId === 'thanos' ? 0 : 160 * t * t), 14, (1 - t) * 1.1)
        }
        GL(B.x, B.y, 160, D0.hot, bump(l, 0.15, 0.6) * 0.8)
        word(D0.boom, B.x, B.y - 30, 7, D0.alt, bump(l, 0.25, 1), c01(win(l, 0.25, 0.45) * 1.3), win(l, 0.7, 1), seed)
        return { shake: 5 * bump(l, 0.2, 0.6), rain: 0.6 * bump(l, 0.2, 1) }
      }
      case 'copy': {
        const B = boxOf(a.u), side = B.x > W * 0.7 ? -1 : 1, e = eo(win(l, 0.1, 0.85)), gx = B.x + side * B.w * 0.62 * e, gy = B.y - B.h * 0.12 * e
        for (let k = 0; k < 9; k++) { // fette glitch tra originale e copia
          const y = B.y - B.h / 2 + hash(k + Math.floor(l * 18)) * B.h, off = (hash(k * 3 + Math.floor(l * 14)) - 0.5) * 40
          ctx.globalAlpha = 0.45 * bump(l, 0.05, 0.9); ctx.fillStyle = k % 2 ? hex.arc2 : hex.red2
          ctx.fillRect(Math.min(B.x, gx) - B.w / 2 + off, y, Math.abs(gx - B.x) + B.w, 3)
        }
        frame({ ...B, x: gx, y: gy }, bump(l, 0.3, 1), 'arc2', l)
        word('x2', gx, gy - B.h / 2 - 40, 6, 'arc2', bump(l, 0.4, 1), c01(win(l, 0.4, 0.6) * 1.3), 0, seed)
        return { shake: 0, rain: 0.3 * bump(l, 0, 1) }
      }
      case 'draw': {
        for (let m = 0; m < a.n; m++) {
          const j = a.base + m, t = win(l, m * 0.15, m * 0.15 + 0.6)
          stream(prep.pile, { x: 868 + j * 34, y: 594 }, t, 12, D0.main, seed + m, -0.3)
        }
        GL(prep.pile.x, prep.pile.y, 80, D0.main, 0.5 * bump(l, 0, 0.5))
        return { shake: 0, rain: 0 }
      }
      case 'mana': {
        const n = Math.round(14 * q) + 4
        for (let k = 0; k < n; k++) { // cristalli che salgono dalla riserva
          const t = win(l, (k / n) * 0.5, (k / n) * 0.5 + 0.45)
          if (t <= 0 || t >= 1) continue
          const x = manaPos.x + (hash(k + seed) - 0.5) * 180, y = manaPos.y - 170 * eo(t), s = 6 + hash(k * 3) * 6
          ctx.globalAlpha = 1 - t; ctx.fillStyle = hex[k % 3 ? D0.main : 'white']
          ctx.beginPath(); ctx.moveTo(x, y - s * 1.6); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s * 1.6); ctx.lineTo(x - s, y); ctx.closePath(); ctx.fill()
        }
        GL(manaPos.x, manaPos.y, 120, D0.main, 0.6 * bump(l, 0.1, 0.9))
        word('+' + a.n, manaPos.x, manaPos.y - 150, 6, D0.alt, bump(l, 0.3, 1), c01(win(l, 0.3, 0.5) * 1.3), 0, seed)
        return { shake: 0, rain: 0 }
      }
      case 'life': {
        const b = a.who === 'opp' ? prep.oppBox : prep.usBox
        if (a.from) { const A = boxOf(a.from); stream(A, b, win(l, 0, 0.6), 20, D0.main, seed, 0.2) }
        // barra della vita a 20 tacche che scatta
        let before = prep.game ? prep.game.life0[a.who] : 20
        prep.acts.forEach((x, j) => { if (j < i && x.do === 'life' && x.who === a.who) before += x.n; if (j < i && x.do === 'hit' && x.to === 'opp' && a.who === 'opp') before -= x.n })
        const t = a.from ? win(l, 0.55, 0.85) : win(l, 0.15, 0.7), now = before + a.n * eo(t)
        const bx = b.x - 100, by = b.y + b.h / 2 + 18
        for (let s = 0; s < 20; s++) {
          const on = s < Math.round(Math.max(0, Math.min(20, now)))
          const changed = a.n < 0 ? s >= before + a.n && s < before : s >= before && s < before + a.n
          G('█', on ? (changed ? 'white' : a.n < 0 ? 'red2' : 'arc') : 'red', bx + s * 10.5, by, 11, bump(l, 0, 1) * (on ? 1 : 0.25))
          if (changed && a.n < 0 && t > 0) G(pick(hash(s)), 'red2', bx + s * 10.5 + (hash(s + 1) - 0.5) * 60 * t, by + 50 * t * t - 20 * t, 12, 1 - t)
        }
        word((a.n > 0 ? '+' : '') + a.n, b.x + (b.x > W / 2 ? 150 : 170), b.y - 10, 7, a.n < 0 ? 'red2' : 'arc2', bump(l, 0.2, 1), c01(win(l, 0.2, 0.4) * 1.4), 0, seed, '#*+')
        return { shake: a.n <= -3 ? 3 * bump(l, 0.55, 0.9) : 0, rain: Math.abs(a.n) >= 3 ? 0.5 * bump(l, 0.3, 1) : 0 }
      }
    }
    return { shake: 0, rain: 0 }
  }
  const flipFX = (B: Box, l: number, seed: number) => {
    const y = B.y - B.h / 2 - 20 + (B.h + 40) * eo(win(l, 0.1, 0.85)), n = 12
    for (let k = 0; k < n; k++) G(pick(hash(k + Math.floor(l * 20))), k % 3 ? D0.main : 'white', B.x - B.w / 2 + (k + 0.5) * (B.w / n), y, 14, bump(l, 0.05, 0.9))
    sigil(B.x, B.y, B.w * 0.9, l * 3, D0.alt, bump(l, 0.4, 1))
    burst(B.x, B.y, 26, win(l, 0.45, 1), seed, 200, D0.hot, 16)
    word('UP', B.x, B.y - B.h / 2 - 50, 6, D0.alt, bump(l, 0.5, 1), c01(win(l, 0.5, 0.7) * 1.3), 0, seed)
    return { shake: 3 * bump(l, 0.4, 0.7), rain: 0.7 * bump(l, 0.2, 1) }
  }

  // ---- intro e risultato ----
  const perimeter = (t: number, a: number) => { // cornice di caratteri che percorre il bordo del tavolo
    const per = 2 * (W + H), n = Math.round(110 * q), head = t * per
    for (let k = 0; k < n; k++) {
      const s = head - k * 11; if (s < 0) continue
      const d = s % per
      const [x, y] = d < W ? [d, -14] : d < W + H ? [W + 14, d - W] : d < 2 * W + H ? [W - (d - W - H), H + 14] : [-14, H - (d - 2 * W - H)]
      G(pick(hash(k + Math.floor(t * 30))), k < 3 ? 'white' : D0.main, x, y, 13, a * (1 - k / n))
    }
  }

  // ---- qualità adattiva ----
  let q = 1, cost = 3, frames = 0, lowRes = false
  const tune = (ms: number) => {
    cost += (ms - cost) * 0.1; frames++
    if (frames < 20) return
    if (cost > 7 && q > 0.45) q = Math.max(0.45, q - 0.08)
    else if (cost < 3 && q < 1) q = Math.min(1, q + 0.02)
    if (q <= 0.45 && cost > 8 && !lowRes) { lowRes = true; dpr = 0.75; size() }
  }

  const NONE: FXOut = { sx: 0, sy: 0 }
  let lastP = NaN, lastF = NaN, lastOut = NONE, blank = true
  const draw = (P: number, fast: number): FXOut => {
    if (!ready) return NONE
    const f = Math.round(fast * 50) / 50
    if (P === lastP && f === lastF) return lastOut          // fermo: niente da ridisegnare
    lastP = P; lastF = f; Pnow = P
    const acts = prep.acts, i = Math.floor(P - 1), l = P - 1 - i, lr = P - (prep.len - 1)
    const live = (P > 0 && P < 1) || (i >= 0 && i < acts.length && l > 0 && l < 1) || (lr > 0 && lr < 1) || f * 0.45 > 0.03
    if (!live && blank) return (lastOut = NONE)              // tra una mossa e l'altra il canvas resta vuoto senza toccarlo
    const t0 = performance.now()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    blank = !live
    if (!live) return (lastOut = NONE)
    ctx.setTransform(dpr, 0, 0, dpr, M * dpr, M * dpr)
    ctx.globalCompositeOperation = 'lighter'
    let shake = 0, rn = f * 0.45, sl = 0
    if (P > 0 && P < 1) perimeter(eo(P), Math.sin(PI * P))
    if (i >= 0 && i < acts.length && l > 0 && l < 1) {
      const r = actFX(acts[i], l, i); shake = r.shake; rn = Math.max(rn, r.rain); sl = l
    }
    if (lr > 0 && lr < 1) { perimeter(eo(lr), Math.sin(PI * lr)); rn = Math.max(rn, 0.35 * Math.sin(PI * lr)) }
    if (rn > 0.03) rain(P, rn)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    tune(performance.now() - t0)
    return (lastOut = { sx: shake ? Math.sin(sl * 97) * shake : 0, sy: shake ? Math.cos(sl * 83) * shake * 0.6 : 0 })
  }


  return {
    draw,
    dispose: () => { dead = true; canvas.width = canvas.height = 0; atlas = null },
  }
}
