/* Il tavolo del "motore": carte vere su un piano 3D inclinato. Ogni elemento è una funzione pura della
   posizione P nella scena (0 = vuoto, 1 = carte iniziali in campo, 1+i = atto i concluso, len = risultato).
   React disegna la struttura una volta per scena; apply(P) scrive solo transform/opacity (niente layout). */
import { Fragment, forwardRef, memo, useEffect, useImperativeHandle, useMemo, useRef, type CSSProperties } from 'react'
import { D, DECKS, img, slug as slugOf } from '../data'
import type { Deck } from '../decks/types'
import { H, LAND, W, combatOffset, type Act, type Box, type Prep, type Side, type Unit } from './engineModel'
import { createFX, type EngineFX } from './EngineFX'

export type BoardApi = { apply: (P: number, o?: { fast?: number; tx?: number; ty?: number; still?: boolean }) => boolean }

const PI = Math.PI
const c01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const win = (l: number, a: number, b: number) => c01((l - a) / (b - a))
const eo = (t: number) => 1 - (1 - t) ** 3
const eback = (t: number) => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2 }
const bump = (l: number, a: number, b: number) => Math.sin(PI * win(l, a, b))
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
const f1 = (n: number) => Math.round(n * 10) / 10
const f3 = (n: number) => Math.round(n * 1000) / 1000

type Style = 'beam' | 'bolt' | 'orb' | 'rock' | 'tracer' | 'wave'
const STYLE: Record<string, Style> = { stark: 'beam', doom: 'orb', hulk: 'rock', thor: 'bolt', hydra: 'tracer', shield: 'tracer', thanos: 'orb', thunderbolts: 'bolt', witch: 'wave' }
const SHARDS = [
  'polygon(0 0,55% 0,40% 38%,0 30%)', 'polygon(55% 0,100% 0,100% 34%,40% 38%)', 'polygon(0 30%,40% 38%,52% 66%,0 72%)',
  'polygon(40% 38%,100% 34%,100% 70%,52% 66%)', 'polygon(0 72%,52% 66%,46% 100%,0 100%)', 'polygon(52% 66%,100% 70%,100% 100%,46% 100%)',
]
const at = (b: Box): CSSProperties => ({ left: b.x - b.w / 2, top: b.y - b.h / 2, width: b.w, height: b.h })
const pt = (b: Box): CSSProperties => ({ left: b.x, top: b.y })
export const BACK = img('card-back')
const label = (s: string) => s.replace(/-back$/, '').replace(/-/g, ' ')

type Props = { prep: Prep; deck: string; onZoom: (slug: string) => void }

const Board = memo(forwardRef<BoardApi, Props>(function Board({ prep, deck, onZoom }, ref) {
  const stage = useRef<HTMLDivElement>(null)
  const fit = useRef<HTMLDivElement>(null)
  const plane = useRef<HTMLDivElement>(null)
  const fxCanvas = useRef<HTMLCanvasElement>(null)
  const fx = useRef<EngineFX | null>(null)
  useEffect(() => () => { fx.current?.dispose(); fx.current = null }, [])
  const els = useRef(new Map<string, HTMLElement | SVGElement>())
  const r = (k: string) => (el: HTMLElement | SVGElement | null) => { if (el) els.current.set(k, el); else els.current.delete(k) }

  // adatta il piano virtuale allo spazio disponibile
  useEffect(() => {
    const s = stage.current, f = fit.current
    if (!s || !f) return
    const ro = new ResizeObserver(() => {
      const k = Math.min(s.clientWidth / (W * 1.04), s.clientHeight / (H * 1.02))
      f.style.transform = `translate(-50%,-50%) scale(${f3(k)})`
    })
    ro.observe(s)
    return () => ro.disconnect()
  }, [])

  const { units, acts } = prep
  const uMap = new Map(units.map(u => [u.key, u]))
  const boxOf = (k: string): Box => (k === 'opp' ? prep.oppBox : uMap.get(k)?.box ?? prep.oppBox)
  const G = prep.game
  // la nostra mano, scoperta: per ogni stato della scena, quali carte teniamo (quelle che giocheremo + altre vere della lista)
  const hands = useMemo(() => (G ? ourHands(prep, uMap) : []), [prep])   // eslint-disable-line react-hooks/exhaustive-deps
  const landSlugs = useMemo(() => ({ noi: G ? landSeq(D, '', G.landMax.noi) : [], opp: G ? landSeq(DECKS.find(d => [d.name, d.hero, d.id].some(x => x.toLowerCase() === G.vs.toLowerCase())), G.vs, G.landMax.opp) : [] }), [prep])   // eslint-disable-line react-hooks/exhaustive-deps
  const SIDES: Side[] = ['noi', 'opp']

  // ---- stato imperativo ----
  const mem = useRef({ back: new Map<string, boolean>(), cache: new Map<Element, string>(), trails: new Map<string, { x: number; y: number; z: number }>(), beam: [false, false] })

  useImperativeHandle(ref, () => {
    const E = els.current, M = mem.current
    const set = (k: string, tf: string | null, op: number | null) => {
      const el = E.get(k) as HTMLElement | undefined
      if (!el) return
      const v = (tf ?? '') + '|' + (op == null ? '' : f3(op))
      if (M.cache.get(el) === v) return
      M.cache.set(el, v)
      if (tf != null) el.style.transform = tf
      if (op != null) { el.style.opacity = String(f3(op)); if (el.tagName === 'BUTTON') el.style.pointerEvents = op > 0.5 ? 'auto' : 'none' }
    }
    const text = (k: string, t: string) => { const el = E.get(k); if (el && el.textContent !== t) el.textContent = t }
    const style: Style = STYLE[deck] ?? 'beam'
    const byUnit = new Map<string, number[]>()
    const dfc = dfcKeys(prep)
    acts.forEach((a, i) => {
      const ks = a.do === 'turn' ? units.map(u => u.key) : 'u' in a ? (Array.isArray(a.u) ? a.u : a.u ? [a.u] : []) : a.do === 'hit' ? [a.from, a.to] : []
      if (a.do === 'destroy' && a.flip) ks.push(a.flip)
      ks.forEach(k => { const l = byUnit.get(k) ?? []; l.push(i); byUnit.set(k, l) })
    })

    const beamPts = (A: Box, B: Box, l: number, seed: number, live: boolean) => {
      const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L
      const out: number[] = [], N = 26, tq = live ? Math.floor(performance.now() / 55) : 0
      for (let i = 0; i <= N; i++) {
        const s = i / N, env = Math.sin(PI * s)
        let o = 0
        if (style === 'bolt') o = (hash(i * 3.1 + tq * 7.7 + seed) - 0.5) * 2 * 24 * env
        else if (style === 'orb') o = env * L * 0.16
        else if (style === 'rock') o = env * L * 0.3
        else if (style === 'wave') o = Math.sin(s * PI * 4 + l * 14) * 18 * env
        out.push(A.x + dx * s + nx * o, A.y + dy * s + ny * o)
      }
      return out
    }
    const sub = (p: number[], a: number, b: number) => {
      const n = p.length / 2 - 1
      const ptAt = (f: number) => { const m = f * n, i = Math.min(n - 1, Math.floor(m)), t = m - i; return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * t, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * t] }
      const s = ptAt(a), e = ptAt(b)
      let d = `M${f1(s[0])} ${f1(s[1])}`
      for (let i = Math.ceil(a * n); i <= Math.floor(b * n); i++) d += `L${f1(p[i * 2])} ${f1(p[i * 2 + 1])}`
      return { d: d + `L${f1(e[0])} ${f1(e[1])}`, head: e }
    }
    const drawBeam = (j: number, A: Box, B: Box, l: number, fast: number, live: boolean) => {
      const g = E.get('bm' + j) as SVGGElement | undefined
      if (!g) return
      const h = eo(win(l, 0.16, 0.55)), long = style === 'beam' || style === 'bolt'
      const trail = long ? 1 : 0.28 + fast * 0.5
      const tail = Math.max(long ? win(l, 0.58, 0.82) : h - trail, win(l, 0.6, 0.8)) * h
      if (h <= 0.001 || tail >= h - 0.001) { if (M.beam[j]) { g.style.opacity = '0'; M.beam[j] = false } return }
      const { d, head } = sub(beamPts(A, B, l, j * 5, live), tail, h)
      g.querySelectorAll('path').forEach(p => p.setAttribute('d', d))
      const c = g.querySelector('circle')
      if (c) { c.setAttribute('cx', String(f1(head[0]))); c.setAttribute('cy', String(f1(head[1]))); c.style.opacity = String(f3(1 - win(l, 0.52, 0.6))) }
      g.style.opacity = '1'; M.beam[j] = true
    }
    const ring = (k: string, B: Box | null, l: number) => {
      if (!B) { set(k, null, 0); return }
      const v = win(l, 0.55, 0.88)
      set(k, `translate3d(${B.x}px,${B.y}px,40px) translate(-50%,-50%) scale(${f3(0.2 + v * 2.2)})`, v > 0 && v < 1 ? 1 - v : 0)
    }

    const reduceFX = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const combat = acts.some(a => a.do === 'attack' || a.do === 'block')
    let Pnow = 0
    const boxAt = (k: string): Box => {
      const b = boxOf(k)
      if (!combat || k === 'opp') return b
      const o = combatOffset(prep, k, Pnow)
      return o.dx || o.dy ? { ...b, x: b.x + o.dx, y: b.y + o.dy } : b
    }
    // ---- partita vera: terre, mani, mana che paga, barra del turno ----
    const landPos = (sd: Side, j: number) => ({ x: G!.landRow[sd].x + j * LAND.step, y: G!.landRow[sd].y })
    const game = (P: number, LI: number, L: (i: number) => number, still: boolean) => {
      const g = G!, st = g.st, fade = eo(win(LI, 0, 0.6))
      for (const sd of SIDES) {
        // terre: stato tappato interpolato tra "prima" e "dopo" dell'atto in corso
        let tapSum = 0, cnt = 0
        for (let j = 0; j < g.landMax[sd]; j++) {
          let t = st[0].lands[sd][j] ? 1 : 0, ex = j < st[0].lands[sd].length ? 1 : 0, arrived = ex, dx = 0, dy = 0, z = 0
          for (let i = 0; i < acts.length; i++) {
            const l = L(i)
            if (l <= 0) break
            const a = acts[i], b = st[i].lands[sd][j], af = st[i + 1].lands[sd][j]
            if (a.do === 'land' && a.who === sd && a.idx === j) {
              const f = eo(win(l, 0.1, 0.75)), hb = g.hand[sd], p = landPos(sd, j)
              dx = (hb.x - p.x) * (1 - f); dy = (hb.y - p.y) * (1 - f); z = 120 * Math.sin(PI * f); ex = f > 0 ? 1 : 0; arrived = l >= 0.5 ? 1 : 0
            }
            if (af === undefined) continue
            let w = 1
            if (b !== af) {
              if (a.do === 'cast' || a.do === 'pay') { const m = Math.max(0, a.lands.indexOf(j)), s0 = 0.02 + m * 0.04; w = eo(win(l, s0, s0 + 0.2)) }
              else if (a.do === 'turn') w = eo(win(l, 0.35, 0.7))
            }
            const bv = b ? 1 : 0
            t = bv + ((af ? 1 : 0) - bv) * w
          }
          cnt += arrived; tapSum += arrived ? t : 0
          set(`ld:${sd}:${j}`, `translate3d(${f1(dx)}px,${f1(dy)}px,${f1(z + 1)}px) rotateZ(${f1(90 * t)}deg)`, ex * fade * (1 - 0.45 * t))
        }
        if (g.landMax[sd]) {
          const free = cnt - Math.round(tapSum)
          text('lc:' + sd, `${cnt} terr${cnt === 1 ? 'a' : 'e'} · ${free} liber${free === 1 ? 'a' : 'e'}`); set('lc:' + sd, null, fade)
        }
        // mano: ventaglio di retro Magic che cresce e cala con continuità
        let hc = st[0].hand[sd], hi = 0
        for (let i = 0; i < acts.length; i++) {
          const l = L(i)
          if (l <= 0) break
          const a = acts[i], b = st[i].hand[sd], af = st[i + 1].hand[sd]
          const w = b === af ? 1 : a.do === 'draw' ? eo(win(l, 0.5, 0.85)) : a.do === 'cast' ? win(l, 0.27, 0.33) : a.do === 'land' ? win(l, 0.06, 0.14) : 1
          hc = b + (af - b) * w
          hi = w >= 0.5 ? i + 1 : i
        }
        const n = Math.min(g.handMax[sd], hc), c = (n - 1) / 2, far = sd === 'opp'
        for (let j = 0; j < g.handMax[sd]; j++) {
          const d = j - c
          const stp = far ? 13 : n > 1 ? Math.min(46, 270 / (n - 1)) : 0
          set(`hb:${sd}:${j}`, far ? `translate(${f1(d * stp)}px,${f1(-d * d * 1.2)}px) rotate(${f1(-d * 5)}deg)` : `translate(${f1(d * stp)}px,${f1(d * d * 1.3)}px) rotate(${f1(d * 3.5)}deg)`, c01(n - j))
          if (!far) {
            const el = E.get(`hb:noi:${j}`) as HTMLImageElement | undefined, want = hands[hi]?.[j]
            if (el && want && el.dataset.s !== want) { el.dataset.s = want; el.src = img(want) }
          }
        }
        text('hn:' + sd, String(Math.round(hc))); set('hw:' + sd, null, fade)
      }
      // gocce di mana: dalle terre tappate alla carta in mano (lancio) o alla fonte dell'abilità
      acts.forEach((a, i) => {
        if (a.do !== 'cast' && a.do !== 'pay') return
        const l = L(i), tgt = a.do === 'cast' ? g.hand[a.who] : a.from && uMap.has(a.from) ? boxAt(a.from) : { x: W / 2, y: H / 2 }
        a.lands.forEach((j, m) => {
          const p = landPos(a.who, j), s0 = 0.05 + m * 0.04, v = win(l, s0, s0 + 0.3), e = eo(v)
          set(`mo:${i}:${m}`, `translate3d(${f1((tgt.x - p.x) * e)}px,${f1((tgt.y - p.y) * e)}px,${f1(20 + 110 * Math.sin(PI * e))}px) scale(${f3(1 - 0.4 * e)})`, !still && v > 0 && v < 1 ? 1 : 0)
        })
      })
      // turno: barra sempre leggibile + banda breve al cambio
      let cur = st[0]
      acts.forEach((a, i) => { if (a.do === 'turn' && L(i) >= 0.45) cur = st[i + 1] })
      text('gs-t', cur.turn ? `Turno ${cur.turn}` : ''); text('gs-w', cur.who === 'noi' ? 'nostro turno' : 'turno avversario')
      set('gs', null, fade)
      acts.forEach((a, i) => {
        if (a.do !== 'turn') return
        const l = L(i), u = eo(win(l, 0.04, 0.25)), d = eo(win(l, 0.72, 0.95))
        set('tb:' + i, `translate3d(${f1(-90 * (1 - u) + 90 * d)}px,-50%,0)`, !still && l > 0 && l < 1 ? u * (1 - d) : 0)
      })
      return false
    }

    const apply: BoardApi['apply'] = (P, o = {}) => {
      const fast = o.fast ?? 0, still = !!o.still
      Pnow = P
      const LI = c01(P)
      const L = (i: number) => c01(P - 1 - i)
      const ai = Math.floor(P - 1), al = P - 1 - ai
      const active = ai >= 0 && ai < acts.length && al > 0 && al < 1 ? ai : -1
      // strato effetti (canvas): solo in riproduzione, mai in statico o con movimento ridotto
      let sx = 0, sy = 0
      if (!still && fxCanvas.current && !reduceFX) {
        fx.current ??= createFX(fxCanvas.current, prep, deck)
        const r = fx.current.draw(P, fast); sx = r.sx; sy = r.sy
      }
      const pl = plane.current
      if (pl) {
        // niente inclinazione verso il puntatore: il piano 3D si muove solo con la scossa d'impatto
        const tf = sx || sy ? `translate3d(${f1(sx)}px,${f1(sy)}px,0) rotateX(25deg)` : 'rotateX(25deg)'
        if (M.cache.get(pl) !== tf) { M.cache.set(pl, tf); pl.style.transform = tf }
      }
      let busy = false

      // ---- unità ----
      for (const u of units) {
        const k = u.key, list = byUnit.get(k) ?? []
        let op = 0, dx = 0, dy = 0, z = 0, rz = u.rest, rx = 0, ry = 0, sc = 1, shx = 0, flash = 0, tap = 0, tapped = false, gone = false, glow = 0, brief = 0
        // già in campo: nessun ingresso, solo la dissolvenza comune del tavolo
        if (u.born === -1) { op = eo(win(LI, 0, 0.6)); if (u.tapped0) { tapped = true; tap = 90 } }
        let dmg = 0
        for (const i of list) {
          const a = acts[i] as Act, l = L(i)
          if (l <= 0) continue
          switch (a.do) {
            case 'enter': {
              if (a.flip) { // retro che entra senza destroy: giro sul posto
                const f = eo(win(l, 0.1, 0.85)); op = 1; ry = -180 * (1 - f); z = 90 * Math.sin(PI * f); gone = false; break
              }
              const f = win(l, 0, 0.62), g = f * f, q = win(l, 0.62, 1)
              const far = u.kind === 'their'
              dx = (far ? 60 : -140) * (1 - g); dy = (far ? -300 : 300) * (1 - g); z = 640 * (1 - g)
              rz = u.rest + (far ? 22 : -26) * (1 - f); rx = (far ? -30 : 34) * (1 - f)
              if (!dfc.has(k)) ry = (far ? -180 : 180) * (1 - g)   // arriva coperta (retro Magic) e si scopre atterrando
              sc = 1 - 0.06 * Math.sin(q * PI) * (1 - q * 0.5); op = Math.min(1, f * 5)
              gone = false; tapped = false; tap = 0; dmg = 0; break
            }
            case 'destroy': {
              if (a.flip) {
                const f = eo(win(l, 0.12, 0.85)); z = Math.max(z, 110 * Math.sin(PI * f))
                if (k === a.u) { ry = 180 * f; if (l >= 1) gone = true }
                else { ry = -180 * (1 - f); op = 1; gone = false }
                break
              }
              if (k !== a.u) break
              if (a.bounce) { // esce intera e torna in mano: si solleva e svanisce verso di noi
                const f = eo(win(l, 0.1, 0.9)); z += 260 * f; dy += 180 * f; rz += 10 * f; flash = Math.max(flash, bump(l, 0, 0.4)); if (l > 0.85) gone = true
                op = Math.min(op, 1 - win(l, 0.45, 0.9)); break
              }
              shx += Math.sin(l * 90) * 7 * win(l, 0, 0.12) * (1 - win(l, 0.2, 0.3)); flash = Math.max(flash, bump(l, 0, 0.32))
              if (l > 0.3) gone = true
              break
            }
            case 'tap': {
              const f = eo(win(l, 0, 0.7))
              if (!tapped) { tap = 90 * f; if (l >= 1) tapped = true } else tap = 90 * (1 - Math.sin(PI * win(l, 0, 0.8)))
              break
            }
            case 'buff': {
              sc *= 1 + 0.06 * bump(l, 0.12, 0.45); flash = Math.max(flash, 0.5 * bump(l, 0.12, 0.4))
              if (/^stappat/i.test(a.text) && tapped) { tap = 90 * (1 - eo(win(l, 0.1, 0.6))); if (l >= 1) tapped = false }
              break
            }
            case 'counter': sc *= 1 + 0.04 * bump(l, 0.2, 0.7); glow = Math.max(glow, bump(l, 0.15, 0.8)); break
            case 'cast': {   // dalla mano: coperta, si scopre in volo e si posa (o resta sospesa in pila)
              if (k !== a.u || !G) break
              const src = G.hand[a.who], f = win(l, 0.3, 0.85), g = eo(f), q = win(l, 0.85, 1), far = u.side === 'opp'
              dx = (src.x - u.box.x) * (1 - g); dy = (src.y - u.box.y) * (1 - g)
              z = 230 * Math.sin(PI * g) * (1 - 0.4 * g) + (u.spell ? 70 * g : 0)
              sc = src.w / u.box.w + (1 - src.w / u.box.w) * g; sc *= 1 - 0.05 * Math.sin(q * PI)
              rz = u.rest + (far ? 14 : -18) * (1 - g); rx = (far ? -20 : 26) * (1 - g)
              if (!dfc.has(k)) ry = (far ? -180 : 180) * (1 - eo(win(l, 0.4, 0.8)))
              op = f > 0 ? 1 : 0; gone = false; tapped = false; tap = 0; dmg = 0
              if (u.spell) glow = Math.max(glow, 0.35 * win(l, 0.8, 1))
              break
            }
            case 'bin': {    // magia risolta: scivola via verso il cimitero, senza esplosioni
              if (k !== a.u) break
              const gr = G ? G.grave[u.side] : { x: W + 80, y: u.box.y }, f = eo(win(l, 0.05, 0.8))
              dx += (gr.x - u.box.x) * f; dy += (gr.y - u.box.y) * f; z *= 1 - f; sc *= 1 - 0.55 * f; rz += 25 * f; glow = 0
              op = Math.min(op, 1 - win(l, 0.45, 0.85)); if (l >= 1) gone = true
              break
            }
            case 'attack': {
              if (k !== a.u) break
              sc *= 1 + 0.04 * bump(l, 0, 0.6); glow = Math.max(glow, 0.5 * bump(l, 0, 0.7))
              if (!a.vig && !tapped) { tap = 90 * eo(win(l, 0.35, 0.75)); if (l >= 1) tapped = true }
              break
            }
            case 'block': if (k === a.u) glow = Math.max(glow, 0.5 * bump(l, 0, 0.7)); break
            case 'untap': if (k === a.u && tapped) { tap = 90 * (1 - eo(win(l, 0.05, 0.7))); if (l >= 1) tapped = false } break
            case 'turn': if (u.side === a.who && tapped) { tap = 90 * (1 - eo(win(l, 0.35, 0.75))); if (l >= 1) tapped = false } break
            case 'copy': glow = Math.max(glow, bump(l, 0, 0.7)); break
            case 'token': {
              const j = u.tokIdx ?? 0
              if (!a.u.includes(k)) { glow = Math.max(glow, bump(l, 0, 0.6)); break }
              const f = eo(win(l, j * 0.12, j * 0.12 + 0.62)), src = u.from ? uMap.get(u.from)?.box : undefined
              const sx = src ? src.x - u.box.x : 0, sy = src ? src.y - u.box.y : -150
              dx = sx * (1 - f); dy = sy * (1 - f); z = 170 * Math.sin(PI * f); sc = 0.3 + 0.7 * f; op = Math.min(1, f * 4); rz = u.rest * f
              break
            }
            case 'hit': {
              const me = k === a.from, B = boxOf(me ? a.to : a.from)
              const ux = B.x - u.box.x, uy = B.y - u.box.y, d = Math.hypot(ux, uy) || 1
              const both = a.back != null
              if (me || both) { const lb = bump(l, 0, 0.5); z += 70 * lb; sc *= 1 + 0.05 * lb; dx += (ux / d) * 26 * bump(l, 0.12, 0.55); dy += (uy / d) * 26 * bump(l, 0.12, 0.55) }
              if ((!me || both) && l > 0.55) { shx += Math.sin(l * 95) * 10 * (1 - win(l, 0.55, 0.86)); flash = Math.max(flash, bump(l, 0.53, 0.75)) }
              if (l >= 0.6) dmg += me ? (a.back ?? 0) : a.n
              if (me && gone && l < 1) brief = Math.max(brief, bump(l, 0, 0.95))   // fonte già uscita (es. seconda copia di una magia): appare un attimo
              break
            }
            default: break
          }
        }
        if (gone) op = brief * 0.85
        rz += tap
        if (combat && !gone) { const c = combatOffset(prep, k, P); dx += c.dx; dy += c.dy; z += c.z }
        const X = dx + shx, Y = dy
        if (!dfc.has(k)) {
          const back = op > 0 && Math.cos((ry * PI) / 180) < 0, el = E.get('u:' + k)
          if (el && M.back.get(k) !== back) { M.back.set(k, back); el.classList.toggle('is-back', back) }
        }
        set('u:' + k, `translate3d(${f1(X)}px,${f1(Y)}px,${f1(z + 2)}px) rotateZ(${f1(rz)}deg) rotateX(${f1(rx)}deg) rotateY(${f1(ry)}deg) scale(${f3(sc)})`, op)
        set('sh:' + k, `translate3d(${f1(X + z * 0.1)}px,${f1(Y + z * 0.22)}px,0) rotateZ(${f1(rz)}deg) scale(${f3(1 + z / 800)})`, op * (1 - Math.min(0.75, z / 700)) * (Math.abs(ry) > 90 ? 0 : 1) * (u.flipOf && op > 0 && Math.abs(ry) > 2 ? 0 : 1))
        set('fl:' + k, null, f3(Math.max(flash, glow * 0.6)))
        // scia di movimento
        if (!still) {
          const tr = M.trails.get(k) ?? { x: X, y: Y, z }
          tr.x += (X - tr.x) * 0.3; tr.y += (Y - tr.y) * 0.3; tr.z += (z - tr.z) * 0.3
          M.trails.set(k, tr)
          const dist = Math.hypot(X - tr.x, Y - tr.y, (z - tr.z) * 0.6)
          const to = op > 0 ? Math.min(0.6, dist / 70 + fast * 0.25 * (dist > 2 ? 1 : 0)) : 0
          if (dist > 0.5) busy = true
          set('tr:' + k, `translate3d(${f1(tr.x)}px,${f1(tr.y)}px,${f1(tr.z + 1)}px) rotateZ(${f1(rz)}deg)`, to)
        }
        // segnalini +1/+1
        let shown = 0
        for (let j = 0; j < Math.min(12, u.chips); j++) {
          const ca = list.map(i => acts[i]).find(a => a.do === 'counter' && a.u === k && j >= a.base && j < a.base + a.n) as Extract<Act, { do: 'counter' }> | undefined
          if (!ca) continue
          const i = acts.indexOf(ca), m = j - ca.base, s0 = 0.15 + (m * 0.45) / ca.n
          const v = win(L(i), s0, s0 + 0.28), e = eo(v)
          if (v >= 0.5) shown++
          set(`ch:${k}:${j}`, `translateY(${f1(-60 * (1 - e))}px) scale(${f3(1.8 - 0.8 * e)})`, Math.min(1, v * 3) * (gone ? 0 : 1))
        }
        if (u.chips) { text('pt:' + k, `+${shown}/+${shown}`); set('pt:' + k, null, shown && !gone ? 1 : 0) }
        // danni segnati
        text('dm:' + k, dmg ? `${dmg} danni` : ''); set('dm:' + k, null, dmg && !gone ? 1 : 0)
      }

      // ---- scritte (buff) ----
      acts.forEach((a, i) => {
        if (a.do !== 'buff') return
        const l = L(i), v = win(l, 0.1, 0.45), e = eback(v)
        let o2 = v > 0 ? Math.min(1, v * 2.5) : 0
        if (a.stat) acts.forEach((b, j) => { if (j > i && b.do === 'buff' && b.stat && b.u === a.u) o2 *= 1 - win(L(j), 0.1, 0.35) })
        const own = units.find(u => u.key === a.u)
        const dead = own && acts.some((b, j) => j > i && b.do === 'destroy' && b.u === a.u && !b.flip && L(j) > 0.3)
        set('bf:' + i, `translate(-50%,-50%) rotate(${a.stat ? 0 : -9}deg) scale(${f3(2.6 - 1.6 * e)})`, dead ? 0 : o2)
      })

      // ---- frammenti e copie ----
      acts.forEach((a, i) => {
        const l = L(i)
        if (a.do === 'destroy' && !a.flip && !a.bounce) {
          const d = win(l, 0.28, 1), e = eo(d)
          for (let j = 0; j < 6; j++) {
            const ang = (j / 6) * PI * 2 + 0.6 + hash(i + j) * 0.8, sp = 120 + hash(j * 7 + i) * 160
            set(`sd:${i}:${j}`, `translate3d(${f1(Math.cos(ang) * sp * e)}px,${f1(Math.sin(ang) * sp * e)}px,${f1(160 * Math.sin(PI * d * 0.8))}px) rotateZ(${f1((hash(j + 3) - 0.5) * 260 * e)}deg) rotateX(${f1(140 * e)}deg)`, d > 0 && d < 1 ? 1 - d * d : 0)
          }
        }
        if (a.do === 'copy') {
          const u = uMap.get(a.u)
          if (!u) return
          const v = eo(win(l, 0.1, 0.85)), side = u.box.x > W * 0.7 ? -1 : 1
          set('gh:' + i, `translate3d(${f1(side * u.box.w * 0.62 * v)}px,${f1(-u.box.h * 0.12 * v)}px,${f1(30 + 70 * Math.sin(PI * v))}px) rotateZ(${f1(side * 8 * v)}deg) rotateY(${f1(side * -30 * (1 - v))}deg)`, l > 0 ? 0.35 + 0.35 * v : 0)
        }
      })

      // ---- vita ----
      let opp = G ? G.life0.opp : 20, us = G ? G.life0.noi : 20, oppK = 0, usK = 0
      acts.forEach((a, i) => {
        const l = L(i)
        if (a.do === 'hit' && a.to === 'opp') { opp -= a.n * eo(win(l, 0.55, 0.85)); oppK = Math.max(oppK, bump(l, 0.55, 0.9)) }
        if (a.do === 'life') {
          const v = a.n * (a.from ? eo(win(l, 0.55, 0.85)) : eo(win(l, 0.15, 0.7)))
          if (a.who === 'opp') { opp += v; oppK = Math.max(oppK, bump(l, 0.15, 0.75)) } else { us += v; usK = Math.max(usK, bump(l, 0.15, 0.75)) }
        }
        if (a.do === 'hit' || a.do === 'life') {
          const s = win(l, 0.5, 0.75), fo = 1 - win(l, 0.86, 1)
          set('po:' + i, `translateZ(90px) translate(-50%,-50%) translateY(${f1(-58 * eo(s))}px) scale(${f3(0.6 + 0.5 * eo(s))})`, s > 0 ? Math.min(1, s * 3) * fo : 0)
          if (a.do === 'hit' && a.back != null) set('pb:' + i, `translateZ(90px) translate(-50%,-50%) translateY(${f1(-58 * eo(s))}px) scale(${f3(0.6 + 0.5 * eo(s))})`, s > 0 ? Math.min(1, s * 3) * fo : 0)
        }
      })
      text('oln', String(Math.round(opp))); text('uln', String(Math.round(us)))
      set('ol', `scale(${f3(1 + 0.14 * oppK)})`, Math.min(1, LI * 2)); set('ul', `scale(${f3(1 + 0.14 * usK)})`, Math.min(1, LI * 2))
      set('olg', null, oppK); set('ulg', null, usK)

      // ---- pesca ----
      acts.forEach((a, i) => {
        if (a.do !== 'draw') return
        for (let m = 0; m < a.n; m++) {
          const j = a.base + m, f = eo(win(L(i), m * 0.15, m * 0.15 + 0.6))
          const hb = G?.hand.noi, sx = (hb ? hb.x + (m - (a.n - 1) / 2) * 16 : 868 + j * 34) - prep.pile.x, sy = (hb ? hb.y : 594) - prep.pile.y, rot = hb ? 0 : -10 + j * 5
          set('hd:' + j, `translate3d(${f1(sx * f)}px,${f1(sy * f)}px,${f1(10 + 150 * Math.sin(PI * f))}px) rotateZ(${f1(rot * f)}deg) rotateY(${f1(-30 * Math.sin(PI * f))}deg)`, f > 0 && (!hb || f < 1) ? 1 : 0)
        }
      })
      set('pile', null, prep.draws || G ? Math.min(1, LI * 2) : 0)
      if (G) busy = game(P, LI, L, still) || busy

      // ---- mana ----
      acts.forEach((a, i) => {
        if (a.do !== 'mana') return
        for (let m = 0; m < a.n && a.base + m < 10; m++) {
          const s0 = 0.1 + m * 0.12, v = win(L(i), s0, s0 + 0.25)
          set('mp:' + (a.base + m), `scale(${f3(1 + 0.6 * Math.sin(PI * v))})`, 0.22 + 0.78 * v)
        }
      })

      // ---- proiettili ----
      const a = active >= 0 ? acts[active] : null
      if (a && a.do === 'life' && a.from && !still) {
        drawBeam(0, boxAt(a.from), prep.oppBox, al, fast, true); ring('ring0', prep.oppBox, al)
        drawBeam(1, prep.oppBox, prep.oppBox, 0, 0, false); ring('ring1', null, 0)
        busy = true
      } else if (a && a.do === 'hit' && !still) {
        const A = boxAt(a.from), B = boxAt(a.to)
        drawBeam(0, A, B, al, fast, true); ring('ring0', B, al)
        if (a.back != null) { drawBeam(1, B, A, al, fast, true); ring('ring1', A, al) } else { drawBeam(1, A, A, 0, 0, false); ring('ring1', null, 0) }
        busy = true
      } else {
        drawBeam(0, prep.oppBox, prep.oppBox, 0, 0, false); drawBeam(1, prep.oppBox, prep.oppBox, 0, 0, false)
        ring('ring0', null, 0); ring('ring1', null, 0)
      }
      // polvere all'atterraggio
      acts.forEach((b, i) => {
        if (b.do !== 'enter' || b.flip) return
        const v = win(L(i), 0.6, 0.95)
        set('du:' + i, `translate(-50%,-50%) scale(${f3(0.5 + v * 1.4)})`, v > 0 && v < 1 ? (1 - v) * 0.9 : 0)
      })
      return busy
    }
    return { apply }
  }, [prep, deck, acts, units])  // eslint-disable-line react-hooks/exhaustive-deps

  const dfcSet = dfcKeys(prep)
  const hits = acts.map((a, i) => [a, i] as const).filter(([a]) => a.do === 'hit' || a.do === 'life')

  return (
    <div className="eg-stage" ref={stage}>
      <div className="eg-fit" ref={fit}>
        <div className={'eg-plane' + (G ? ' is-game' : '')} ref={plane} style={{ width: W, height: H }}>
          <div className="eg-felt" aria-hidden="true" />
          {!G && <>
            <span className="eg-zone eg-zone--opp" aria-hidden="true">Avversario</span>
            <span className="eg-zone eg-zone--us" aria-hidden="true">Noi</span>
          </>}
          {G && SIDES.map(sd => <Fragment key={'ld' + sd}>
            {Array.from({ length: G.landMax[sd] }, (_, j) => (
              <i key={j} className={'egx-land egx-land--' + sd} ref={r(`ld:${sd}:${j}`)} style={at({ x: G.landRow[sd].x + j * LAND.step, y: G.landRow[sd].y, w: LAND.w, h: LAND.h })}>
                {landSlugs[sd][j] ? <img src={`img/s-${landSlugs[sd][j]}.webp`} alt="" draggable={false} decoding="async" /> : <svg viewBox="0 0 20 20"><path d="M1.5 16.5 7.5 6l3.2 5.4 2.1-3.1 5.7 8.2z" /></svg>}
              </i>
            ))}
            {G.landMax[sd] > 0 && <span className={'egx-lc egx-lc--' + sd} ref={r('lc:' + sd)} style={sd === 'opp' ? { left: G.landRow[sd].x + G.landMax[sd] * LAND.step - 6, top: G.landRow[sd].y } : { left: 24, top: 446 }} />}
            <div className={'egx-hand egx-hand--' + sd} ref={r('hw:' + sd)} style={at(G.hand[sd])} aria-hidden="true">
              {Array.from({ length: G.handMax[sd] }, (_, j) => <img key={j} ref={r(`hb:${sd}:${j}`)} src={sd === 'noi' && hands[0]?.[j] ? img(hands[0][j]) : BACK} data-s={sd === 'noi' ? hands[0]?.[j] : undefined} alt="" draggable={false} decoding="async" />)}
              <b ref={r('hn:' + sd)} />
            </div>
          </Fragment>)}

          {prep.lives && <>
            <div className="eg-life eg-life--opp" ref={r('ol')} style={at(prep.oppBox)}>
              <i className="eg-life-g" ref={r('olg')} /><small>Avversario</small><b ref={r('oln')}>20</b>
            </div>
            <div className="eg-life eg-life--us" ref={r('ul')} style={at(prep.usBox)}>
              <i className="eg-life-g" ref={r('ulg')} /><small>Noi</small><b ref={r('uln')}>20</b>
            </div>
          </>}

          {prep.pips > 0 && (
            <div className="eg-mana" aria-hidden="true" style={{ left: prep.mana.x, top: prep.mana.y }}>
              <small>Mana</small>
              <span>{Array.from({ length: prep.pips }, (_, j) => <i key={j} ref={r('mp:' + j)} />)}</span>
            </div>
          )}

          {(prep.draws > 0 || G) && <>
            <div className="eg-pile" ref={r('pile')} style={at(prep.pile)} aria-hidden="true">{[0, 1, 2].map(k => <img key={k} src={BACK} alt="" draggable={false} decoding="async" />)}</div>
            {Array.from({ length: prep.draws }, (_, j) => <img key={j} className="eg-back" ref={r('hd:' + j)} style={at(prep.pile)} src={BACK} alt="" aria-hidden="true" draggable={false} decoding="async" />)}
          </>}

          {units.map(u => <i key={'sh' + u.key} className={'eg-shadow' + (u.kind === 'token' ? ' is-tok' : '')} ref={r('sh:' + u.key)} style={at(u.box)} />)}
          {units.map(u => <i key={'tr' + u.key} className="eg-trail" ref={r('tr:' + u.key)} style={at(u.box)} />)}

          {units.map(u => <UnitEl key={u.key} u={u} acts={acts} dfc={dfcSet.has(u.key)} r={r} onZoom={onZoom} />)}

          {acts.map((a, i) => {
            if (a.do === 'destroy' && !a.flip && !a.bounce) {
              const u = uMap.get(a.u)
              if (!u) return null
              return SHARDS.map((cp, j) => <i key={`sd${i}${j}`} className="eg-shard" ref={r(`sd:${i}:${j}`)} style={{ ...at(u.box), backgroundImage: `url(${img(u.slug)})`, clipPath: cp }} />)
            }
            if (a.do === 'copy') {
              const u = uMap.get(a.u)
              if (!u) return null
              return <div key={'gh' + i} className="eg-ghost" ref={r('gh:' + i)} style={at(u.box)}><img src={img(u.slug)} alt="" draggable={false} /><span>Copia</span></div>
            }
            if (a.do === 'enter' && !a.flip) {
              const u = uMap.get(a.u)
              return u ? <i key={'du' + i} className="eg-dust" ref={r('du:' + i)} style={pt(u.box)} /> : null
            }
            return null
          })}

          <svg className={'eg-fx eg-fx--' + (STYLE[deck] ?? 'beam')} viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
            {[0, 1].map(j => (
              <g key={j} ref={r('bm' + j)} style={{ opacity: 0 }}>
                <path className="eg-bm-glow" /><path className="eg-bm-body" /><path className="eg-bm-core" /><circle r={STYLE[deck] === 'rock' ? 15 : 9} />
              </g>
            ))}
          </svg>
          {G && acts.map((a, i) => (a.do === 'cast' || a.do === 'pay') ? a.lands.map((j, m) => <i key={`mo${i}-${m}`} className="egx-mote" ref={r(`mo:${i}:${m}`)} style={pt({ x: G.landRow[a.who].x + j * LAND.step, y: G.landRow[a.who].y, w: 0, h: 0 })} />) : null)}
          <canvas className="egx" ref={fxCanvas} width={0} height={0} aria-hidden="true" />
          <i className="eg-ring" ref={r('ring0')} /><i className="eg-ring" ref={r('ring1')} />

          {hits.map(([a, i]) => {
            if (a.do === 'life') {
              const b = a.who === 'opp' ? prep.oppBox : prep.usBox
              return <b key={'po' + i} className={'eg-pop' + (a.n >= 0 ? ' is-up' : '')} ref={r('po:' + i)} style={{ left: b.x + 70, top: b.y - 10 }}>{a.n > 0 ? '+' + a.n : a.n}</b>
            }
            if (a.do !== 'hit') return null
            const B = boxOf(a.to), A = boxOf(a.from)
            return [
              <b key={'po' + i} className="eg-pop" ref={r('po:' + i)} style={{ left: B.x + (a.to === 'opp' ? 78 : 0), top: B.y - (a.to === 'opp' ? 10 : 30) }}>−{a.n}</b>,
              a.back != null ? <b key={'pb' + i} className="eg-pop" ref={r('pb:' + i)} style={{ left: A.x, top: A.y - 30 }}>−{a.back}</b> : null,
            ]
          })}
        </div>
      </div>
      {G && <div className="egx-status" ref={r('gs')} aria-hidden="true"><b ref={r('gs-t')} /><i>·</i><span ref={r('gs-w')} />{G.vs && <><i>·</i><span>contro {G.vs}</span></>}</div>}
      {G && acts.map((a, i) => a.do === 'turn'
        ? <div key={'tb' + i} className={'egx-band' + (a.who === 'opp' ? ' is-opp' : '')} ref={r('tb:' + i)} aria-hidden="true"><b>{a.who === 'opp' ? 'Turno avversario' : `Turno ${a.n}`}</b><small>{a.who === 'opp' ? 'tocca a loro' : 'tocca a noi'}</small></div>
        : null)}
    </div>
  )
}))
export default Board

/** carte bifronte (fronte e retro di un flip): niente retro Magic, la giravolta mostra l'altra faccia */
const dfcKeys = (prep: Prep) => {
  const s = new Set<string>()
  prep.units.forEach(u => { if (u.flipOf) { s.add(u.key); s.add(u.flipOf) } })
  prep.acts.forEach(a => { if (a.do === 'destroy' && a.flip) { s.add(a.u); s.add(a.flip) } })
  return s
}

function UnitEl({ u, acts, dfc, r, onZoom }: { u: Unit; acts: Act[]; dfc: boolean; r: (k: string) => (el: HTMLElement | null) => void; onZoom: (s: string) => void }) {
  const words = acts.map((a, i) => [a, i] as const).filter(([a]) => a.do === 'buff' && a.u === u.key) as [Extract<Act, { do: 'buff' }>, number][]
  let w = 0
  return (
    <button type="button" className={`eg-card eg-card--${u.kind}${dfc ? ' is-dfc' : ''}`} ref={r('u:' + u.key)} style={at(u.box)} onClick={() => onZoom(u.slug)} aria-label={`Ingrandisci ${u.name ?? label(u.slug)}`}>
      <img src={img(u.slug)} alt="" draggable={false} decoding="async" />
      {!dfc && <img className="eg-cb" src={BACK} alt="" draggable={false} decoding="async" />}
      <i className="eg-glare" />
      <i className="eg-flash" ref={r('fl:' + u.key)} />
      {u.kind === 'token' && <span className="eg-tok">{u.name ?? 'Pedina'}</span>}
      {u.chips > 0 && <>
        <span className="eg-chips">{Array.from({ length: Math.min(12, u.chips) }, (_, j) => <i key={j} ref={r(`ch:${u.key}:${j}`)} style={{ ['--k' as string]: j }} />)}</span>
        <b className="eg-pt" ref={r('pt:' + u.key)} />
      </>}
      <b className="eg-dmg" ref={r('dm:' + u.key)} />
      {words.map(([a, i]) => <b key={i} className={'eg-stamp' + (a.stat ? ' is-stat' : '')} ref={r('bf:' + i)} style={a.stat ? undefined : { top: `${30 + (w++ % 3) * 17}%` }}>{a.text}</b>)}
    </button>
  )
}

/* Le carte della nostra mano, stato per stato (st[0] = inizio scena). Chi viene lanciato o giocato in scena è in mano da prima
   (o arriva con una pescata); i posti che restano sono carte vere della lista del mazzo, terre comprese. */
const BASICS = ['island', 'mountain', 'plains', 'swamp', 'forest']

/* Le terre in campo sono carte vere: quelle della lista del mazzo, mescolate in proporzione (prima le base, poi le altre).
   Per l'avversario si usa il mazzo nominato nella scena; un mazzo da torneo mostra le terre base dei suoi colori. */
const GUILD: Record<string, string[]> = {
  boros: ['plains', 'mountain'], orzhov: ['plains', 'swamp'], selesnya: ['forest', 'plains'], azorius: ['plains', 'island'], dimir: ['island', 'swamp'],
  rakdos: ['swamp', 'mountain'], gruul: ['mountain', 'forest'], izzet: ['island', 'mountain'], golgari: ['swamp', 'forest'], simic: ['forest', 'island'],
  white: ['plains'], blue: ['island'], black: ['swamp'], red: ['mountain'], green: ['forest'],
}
function landSeq(deck: Deck | undefined, vs: string, n: number): string[] {
  let pool: [string, number][] = []
  if (deck) pool = deck.list.filter(g => /terr/i.test(g.title)).flatMap(g => g.cards.map(c => [slugOf(c.name), c.n] as [string, number]))
  else { const k = Object.keys(GUILD).find(k => vs.toLowerCase().includes(k)); if (k) pool = GUILD[k].map(l => [l, 12] as [string, number]) }
  if (!pool.length) return []
  pool.sort((a, b) => (BASICS.includes(b[0]) ? 1 : 0) - (BASICS.includes(a[0]) ? 1 : 0))
  const tot = pool.reduce((t, x) => t + x[1], 0), took = pool.map(() => 0), out: string[] = []
  for (let k = 0; k < n; k++) {
    let best = 0, bv = -1e9
    pool.forEach(([, c], i) => { const v = (c * (k + 1)) / tot - took[i]; if (v > bv + 1e-9) { bv = v; best = i } })
    took[best]++; out.push(pool[best][0])
  }
  return out
}
function ourHands(prep: Prep, uMap: Map<string, Unit>): string[][] {
  const G = prep.game!
  type Slot = { s?: string }
  let hand: Slot[] = Array.from({ length: G.st[0].hand.noi }, () => ({}))
  const all = [...hand], states: Slot[][] = [[...hand]]
  const groups = D.list.filter(g => g.title !== 'Sideboard')
  const lands = groups.filter(g => /terr/i.test(g.title)).flatMap(g => g.cards.map(c => slugOf(c.name)))
  const land = lands.find(l => BASICS.includes(l)) ?? lands[0]
  const take = (slug?: string) => { const k = hand.findIndex(x => !x.s); const i = k >= 0 ? k : hand.length - 1; if (i < 0) return; if (slug && !hand[i].s) hand[i].s = slug; hand = hand.filter((_, j) => j !== i) }
  prep.acts.forEach(a => {
    if (a.do === 'draw') for (let k = 0; k < a.n; k++) { const x: Slot = {}; hand.push(x); all.push(x) }
    else if (a.do === 'cast' && a.who === 'noi') take(a.u ? uMap.get(a.u)?.slug : undefined)
    else if (a.do === 'land' && a.who === 'noi') take(land)
    states.push([...hand])
  })
  // riempitivi: carte della lista che non compaiono già in scena, alternate a qualche terra
  const used = new Set(prep.units.map(u => u.slug))
  const spells = groups.filter(g => !/terr/i.test(g.title)).flatMap(g => g.cards.map(c => slugOf(c.name))).filter(x => !used.has(x))
  let k = prep.title.length, f = 0
  all.forEach(x => { if (x.s) return; x.s = f % 3 === 1 && land ? land : spells.length ? spells[k++ % spells.length] : land ?? ''; f++ })
  return states.map(h => h.map(x => x.s ?? ''))
}
