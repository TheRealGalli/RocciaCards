/* Arena bot · value of permanents and a lightweight combat simulator (never mutates the Game). */
import type { Game } from '../engine/game'
import type { Flags, Obj, PlayerId } from '../engine/types'
import { pkey } from './knowledge'

/* switches for the planning features (all on in play; the simulator turns them off one by one to measure them) */
export const BOT_FEAT = { plan: true, blockAhead: true, holdAnswers: true, raceClock: true, reach: true }

/* per-decision cache of the expensive queries (keywords, flags, P/T): the Game does not change while the bot thinks */
type QI = { kw: Set<string>; fl: Flags; pt: [number, number] }
const QC = new Map<number, QI>()
let RESTR: Obj[] | null = null
export function resetCache() { QC.clear(); RESTR = null }
function qi(g: Game, o: Obj): QI {
  let x = QC.get(o.id)
  if (!x) { x = { kw: new Set(g.keywords(o)), fl: g.flags(o), pt: g.pt(o) }; QC.set(o.id, x) }
  return x
}
export const hasK = (g: Game, o: Obj, k: string) => qi(g, o).kw.has(k)
export const flagsQ = (g: Game, o: Obj) => qi(g, o).fl
export const ptQ = (g: Game, o: Obj): [number, number] => qi(g, o).pt
export const powQ = (g: Game, o: Obj) => qi(g, o).pt[0]
export const touQ = (g: Game, o: Obj) => qi(g, o).pt[1]
/* engine canBlock, cached */
export function canBlockQ(g: Game, b: Obj, a: Obj, ignoreTapped = false): boolean {
  if (!g.isCreature(b) || (!ignoreTapped && b.tapped) || b.controller === a.controller) return false
  if (flagsQ(g, b).cantBlock) return false
  const fa = flagsQ(g, a)
  if (fa.unblockable) return false
  if (fa.onlyHasteBlock && !hasK(g, b, 'haste')) return false
  if (hasK(g, a, 'flying') && !hasK(g, b, 'flying') && !hasK(g, b, 'reach')) return false
  if (RESTR === null) RESTR = g.battlefield().filter(s => !!g.script(s).blockRestriction && !g.lostAbilities(s))
  for (const s of RESTR) if (!g.script(s).blockRestriction!(g, s, a, b)) return false
  return true
}

/* extra knowledge from the deck profiles that bumps the value of particular cards */
export type ValueCtx = { key: Set<string>; kill: Map<string, number> }
export const NO_CTX: ValueCtx = { key: new Set(), kill: new Map() }

export function creatureValue(g: Game, o: Obj, vc: ValueCtx = NO_CTX): number {
  const [p0, t0] = ptQ(g, o)
  const p = Math.max(0, p0), t = Math.max(0, t0 - o.damage)
  const has = (k: string) => hasK(g, o, k)
  let v = 1 + p * 1.0 + t * 0.55
  if (has('flying')) v += 0.45 * p + 0.5
  if (has('double strike')) v += p * 0.9
  else if (has('first strike')) v += p * 0.35 + 0.3
  if (has('deathtouch')) v += 1.6
  if (has('lifelink')) v += p * 0.4
  if (has('trample')) v += p * 0.2
  if (has('menace')) v += 0.4 + p * 0.1
  if (has('indestructible')) v += 2.5
  if (has('hexproof')) v += 1
  if (has('vigilance')) v += 0.3
  if (has('reach')) v += 0.2
  if (has('defender')) v -= p * 0.6
  const f = flagsQ(g, o)
  if (f.unblockable) v += p * 0.5
  if (f.cantAttack) v -= p * 0.5
  if ((o.counters.shield ?? 0) > 0) v += 1
  const d = g.def(o)
  const text = d.text
  v += (text.match(/Whenever|At the beginning/g)?.length ?? 0) * 0.6
  v += (text.match(/^[^\n]*\{[^}]*\}[^\n]*:/gm)?.length ?? 0) * 0.4
  v += g.manaValue(o) * 0.2
  const ai = g.script(o).ai
  if (ai?.value) v += ai.value
  if (o.token && !o.isCopy) v -= 0.4
  if (g.isLegendary(o)) v += 0.3
  v += permBonus(g, o, vc)
  return Math.max(0.3, v)
}

function permBonus(g: Game, o: Obj, vc: ValueCtx) {
  const k = pkey(g.def(o).name)
  let b = 0
  if (vc.key.has(k)) b += 1.5
  const ki = vc.kill.get(k)
  if (ki !== undefined) b += 3 - Math.min(2.5, ki * 0.6)
  return b
}

export function permValue(g: Game, o: Obj, vc: ValueCtx = NO_CTX): number {
  if (o.zone === 'battlefield' && g.isCreature(o)) return creatureValue(g, o, vc)
  const d = g.def(o)
  if (d.types.includes('Land')) return 0.8
  if (d.types.includes('Creature')) {
    const p = d.power ?? 0, t = d.toughness ?? 0
    return 1 + p + t * 0.55 + d.cmc * 0.2 + (d.keywords.includes('flying') ? p * 0.45 : 0) + permBonus(g, o, vc)
  }
  const ai = g.script(o).ai
  let v = 1 + d.cmc * 0.7 + (ai?.value ?? 0)
  if (o.token && !o.isCopy) v = Math.min(v, 1.2)
  if (d.subtypes.includes('Equipment') && o.attachedTo !== undefined) v += 1
  return v + permBonus(g, o, vc)
}

/* ---------- combat model ---------- */
export type Mod = { p?: number; t?: number; kw?: string[]; gone?: boolean }
export type Mods = Map<number, Mod>
type Fighter = { o: Obj; p: number; t: number; dmg: number; fs: boolean; ds: boolean; dt: boolean; ind: boolean; shield: boolean; dead: boolean; dtHit: boolean }

export function fighter(g: Game, o: Obj, mods?: Mods): Fighter {
  const m = mods?.get(o.id)
  const k = (x: string) => hasK(g, o, x) || !!m?.kw?.includes(x)
  const [p, t] = ptQ(g, o)
  const byT = flagsQ(g, o).assignByToughness
  const pp = Math.max(0, (byT && t > p ? t : p) + (m?.p ?? 0))   // Kingpin: tougness solo se maggiore della forza
  return {
    o, p: pp, t: t + (m?.t ?? 0), dmg: o.damage, fs: k('first strike'), ds: k('double strike'), dt: k('deathtouch'), ind: k('indestructible'),
    shield: (o.counters.shield ?? 0) > 0, dead: false, dtHit: o.deathtouched,
  }
}
function hit(f: Fighter, n: number, dt: boolean) {
  if (n <= 0) return
  if (f.shield) { f.shield = false; return }
  f.dmg += n
  if (dt) f.dtHit = true
}
const lethalTo = (f: Fighter) => f.dmg >= f.t || (f.dtHit && f.dmg > 0) || f.t <= 0
function checkDeaths(fs: Fighter[]) { for (const f of fs) if (!f.ind && lethalTo(f)) f.dead = true }

export type FightResult = { attackerDies: boolean; deadBlockers: Obj[]; toPlayer: number; attackerDealt: number }

/* one attacker against its blockers (empty = unblocked). Trample excess goes to the player. */
export function simFight(g: Game, a: Obj, blockers: Obj[], mods?: Mods): FightResult {
  const A = fighter(g, a, mods)
  const B = blockers.filter(b => !mods?.get(b.id)?.gone).map(b => fighter(g, b, mods))
  if (mods?.get(a.id)?.gone) return { attackerDies: true, deadBlockers: [], toPlayer: 0, attackerDealt: 0 }
  const trample = hasK(g, a, 'trample') || !!mods?.get(a.id)?.kw?.includes('trample')
  let toPlayer = 0, dealt = 0
  const blocked = blockers.length > 0
  const strike = (first: boolean) => {
    const aStrikes = first ? (A.fs || A.ds) : (!A.fs || A.ds)
    if (!A.dead && aStrikes) {
      let rem = A.p
      if (!blocked) { toPlayer += rem; dealt += rem; rem = 0 }
      else {
        const live = B.filter(b => !b.dead)
        if (!live.length) { if (trample) toPlayer += rem; rem = 0 }
        live.forEach((b, i) => {
          if (rem <= 0) return
          const need = A.dt ? 1 : Math.max(0, b.t - b.dmg)
          const give = i === live.length - 1 && !trample ? rem : Math.min(rem, need)
          hit(b, give, A.dt); dealt += give; rem -= give
        })
        if (rem > 0 && trample) toPlayer += rem
      }
    }
    for (const b of B) {
      if (b.dead) continue
      const bStrikes = first ? (b.fs || b.ds) : (!b.fs || b.ds)
      if (bStrikes && !A.dead) hit(A, b.p, b.dt)
    }
    checkDeaths([A, ...B])
  }
  const anyFirst = A.fs || A.ds || B.some(b => b.fs || b.ds)
  if (anyFirst) strike(true)
  strike(false)
  return { attackerDies: A.dead, deadBlockers: B.filter(b => b.dead).map(b => b.o), toPlayer, attackerDealt: dealt }
}

/* could b block a ignoring b's tapped state (used to forecast the next turn) */
export function couldBlock(g: Game, b: Obj, a: Obj): boolean { return canBlockQ(g, b, a, true) }

export const dmgPerHit = (g: Game, o: Obj) => {
  const f = flagsQ(g, o)
  const p = Math.max(0, f.assignByToughness ? Math.max(touQ(g, o), powQ(g, o)) : powQ(g, o))
  return hasK(g, o, 'double strike') ? p * 2 : p
}

/* how much damage a set of attackers gets through if the defender blocks to minimise damage
   (each blocker stops one attacker; menace needs two; trample excess passes) */
export function damageThrough(g: Game, attackers: Obj[], blockers: Obj[], canB: (b: Obj, a: Obj) => boolean): number {
  const list = attackers.map(a => ({ a, d: dmgPerHit(g, a), menace: hasK(g, a, 'menace'), tr: hasK(g, a, 'trample') })).sort((x, y) => y.d - x.d)
  const free = new Set(blockers.filter(b => !flagsQ(g, b).cantBlock))
  let total = 0
  for (const x of list) {
    const can = [...free].filter(b => canB(b, x.a)).sort((p, q) => touQ(g, q) - touQ(g, p))
    const need = x.menace ? 2 : 1
    if (can.length >= need && x.d > 0) {
      const used = can.slice(0, need)
      for (const u of used) free.delete(u)
      if (x.tr) total += Math.max(0, x.d - used.reduce((s, u) => s + Math.max(0, touQ(g, u)), 0))
    } else total += x.d
  }
  return total
}

export const isPlayerOf = (o: Obj, p: PlayerId) => o.controller === p
