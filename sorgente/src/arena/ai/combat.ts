/* Arena bot · attack and block planning. */
import type { Game } from '../engine/game'
import type { Obj, PlayerId } from '../engine/types'
import { BOT_FEAT, canBlockQ, couldBlock, creatureValue, damageThrough, dmgPerHit, flagsQ, hasK, simFight, touQ, type ValueCtx } from './eval'

export type AttackStyle = { aggression: number; stance: 'race' | 'control' | 'midrange'; oppOpenMana: number; oppHand: number; reach?: number }

const hasAttackTrigger = (g: Game, o: Obj) => /Whenever [^.]*attacks|Whenever you attack/.test(g.def(o).text)

export function planAttack(g: Game, me: PlayerId, options: number[], must: number[], st: AttackStyle, vc: ValueCtx, cv?: (o: Obj) => number): number[] {
  const opp = g.opp(me)
  const atk = options.map(id => g.get(id)!).filter(Boolean)
  const oppBlockers = g.creatures(opp).filter(b => !b.tapped && !flagsQ(g, b).cantBlock)
  const oppLife = g.players[opp].life, myLife = g.players[me].life
  const val = cv ?? ((o: Obj) => creatureValue(g, o, vc))

  // 1. lethal alpha strike
  const through = damageThrough(g, atk, oppBlockers, (b, a) => canBlockQ(g, b, a))
  if (through >= oppLife) return atk.map(a => a.id)
  // lethal with the burn we can still cast this turn after combat
  if (BOT_FEAT.reach && st.reach && through > 0 && through + st.reach >= oppLife) return atk.filter(a => dmgPerHit(g, a) > 0 || must.includes(a.id)).map(a => a.id)

  // 2. attacker by attacker
  const chosen = new Set<number>(must)
  const aggr = st.aggression + (st.stance === 'race' ? 0.2 : st.stance === 'control' ? -0.15 : 0)
  // racing: when we are clearly ahead on the clock, be more willing to trade
  // race lookahead: turns each side needs to kill the other through the blockers it will face (we hit first on equal clocks)
  let racing: boolean
  if (BOT_FEAT.raceClock) {
    const clk = race(g, me)
    racing = clk.mine < clk.theirs || (clk.mine === clk.theirs && clk.mine <= 3)
  } else {
    const myPower = atk.reduce((s, a) => s + dmgPerHit(g, a), 0)
    const oppPower = g.creatures(opp).filter(c => !hasK(g, c, 'defender')).reduce((s, c) => s + dmgPerHit(g, c), 0)
    racing = myPower > 0 && Math.ceil(oppLife / myPower) < Math.ceil(myLife / Math.max(1, oppPower))
  }
  const eaters = new Map<number, number>()  // blocker id → how many attackers it would eat
  const risky: { a: Obj; by: Obj[] }[] = []
  for (const a of atk) {
    if (chosen.has(a.id)) continue
    const p = dmgPerHit(g, a)
    if (p <= 0 && !hasAttackTrigger(g, a)) continue
    const can = oppBlockers.filter(b => canBlockQ(g, b, a))
    const menace = hasK(g, a, 'menace')
    if (!can.length || (menace && can.length < 2)) { chosen.add(a.id); continue }
    const singles = menace ? pairs(can) : can.map(b => [b])
    let eatenBy: Obj[] = [], minTrade = Infinity
    for (const bl of singles) {
      const r = simFight(g, a, bl)
      if (r.attackerDies && !r.deadBlockers.length) eatenBy.push(...bl)
      else if (r.attackerDies) minTrade = Math.min(minTrade, r.deadBlockers.reduce((s, b) => s + val(b), 0))
    }
    eatenBy = [...new Set(eatenBy)]
    const va = val(a)
    if (eatenBy.length) {
      risky.push({ a, by: eatenBy })
      continue
    }
    if (minTrade < Infinity) {
      const accept = va <= minTrade * (0.85 + aggr * 0.6 + (racing ? 0.25 : 0))
      if (accept) chosen.add(a.id)
      continue
    }
    chosen.add(a.id)
  }
  // attackers that can be eaten: if the defenders who eat them are fewer than the attackers, swarm when aggressive
  if (risky.length && aggr >= 0.6) {
    const allEaters = new Set(risky.flatMap(r => r.by.map(b => b.id)))
    if (risky.length > allEaters.size + 1) {
      const sorted = [...risky].sort((x, y) => val(x.a) - val(y.a))
      for (const r of sorted.slice(0, risky.length - allEaters.size)) chosen.add(r.a.id)
    }
  }
  void eaters

  // 3. keep enough defence for the counterattack
  const oppAttackers = g.creatures(opp).filter(c => !hasK(g, c, 'defender') && !flagsQ(g, c).cantAttack && dmgPerHit(g, c) > 0)
  const incomingWith = (set: Set<number>) => {
    const blockers = g.creatures(me).filter(c => !c.tapped && (!set.has(c.id) || hasK(g, c, 'vigilance')))
    return damageThrough(g, oppAttackers, blockers, (b, a) => couldBlock(g, b, a))
  }
  const margin = (aggr >= 0.7 ? 0 : aggr >= 0.45 ? 1 : 3) + (racing ? 0 : 2) + (st.oppOpenMana >= 2 && st.oppHand >= 2 ? 1 : 0)
  // our own damage this turn may put them in range: compare clocks
  const removable = () => [...chosen].map(id => g.get(id)!).filter(c => !must.includes(c.id) && !hasK(g, c, 'vigilance'))
  for (let guard = 0; guard < 10; guard++) {
    const inc = incomingWith(chosen)
    if (inc <= 0 || inc < myLife - margin) break
    const rest = removable()
    if (!rest.length) break
    // keep home the best blocker (highest toughness, then lowest attack value)
    rest.sort((x, y) => touQ(g, y) - touQ(g, x) || val(x) - val(y))
    chosen.delete(rest[0].id)
  }
  return [...chosen]
}

/* turns to lethal for each side: damage per turn through the other side's creatures (all untapped), lifelink ignored */
export function race(g: Game, me: PlayerId): { mine: number; theirs: number; myDmg: number; theirDmg: number } {
  const opp = g.opp(me)
  const attackers = (p: PlayerId) => g.creatures(p).filter(c => !hasK(g, c, 'defender') && !flagsQ(g, c).cantAttack && dmgPerHit(g, c) > 0)
  const myDmg = damageThrough(g, attackers(me), g.creatures(opp), (b, a) => couldBlock(g, b, a))
  const theirDmg = damageThrough(g, attackers(opp), g.creatures(me), (b, a) => couldBlock(g, b, a))
  const turns = (life: number, d: number) => d <= 0 ? 99 : Math.ceil(life / d)
  return { mine: turns(g.players[opp].life, myDmg), theirs: turns(g.players[me].life, theirDmg), myDmg, theirDmg }
}

function pairs(xs: Obj[]): Obj[][] {
  const out: Obj[][] = []
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) out.push([xs[i], xs[j]])
  return out.slice(0, 30)
}

export function planBlocks(g: Game, me: PlayerId, attackerIds: number[], options: { blocker: number; canBlock: number[] }[], stance: 'race' | 'control' | 'midrange', vc: ValueCtx, cv?: (o: Obj) => number): [number, number][] {
  const attackers = attackerIds.map(id => g.get(id)!).filter(Boolean)
  const canMap = new Map(options.map(o => [o.blocker, o.canBlock]))
  const free = new Set(options.map(o => o.blocker))
  const val = cv ?? ((o: Obj) => creatureValue(g, o, vc))
  const assigned = new Map<number, number[]>()
  const can = (bId: number, aId: number) => free.has(bId) && !!canMap.get(bId)?.includes(aId)
  const life = g.players[me].life
  const tradeF = stance === 'control' ? 0.85 : stance === 'race' ? 1.25 : 1.0
  const assign = (a: Obj, bs: Obj[]) => { assigned.set(a.id, bs.map(b => b.id)); for (const b of bs) free.delete(b.id) }

  const order = [...attackers].sort((x, y) => val(y) - val(x))
  // 1. single blocks that kill and survive, then safe blocks, then good trades
  for (const a of order) {
    if (hasK(g, a, 'menace')) continue
    const cands = [...free].filter(b => can(b, a.id)).map(id => g.get(id)!)
    if (!cands.length) continue
    let best: Obj | undefined, bestScore = -Infinity
    for (const b of cands) {
      const r = simFight(g, a, [b])
      const bDies = r.deadBlockers.length > 0
      let s: number
      if (r.attackerDies && !bDies) s = 100 + val(a) - val(b) * 0.1
      else if (!r.attackerDies && !bDies) s = dmgPerHit(g, a) > 0 ? 50 - val(b) * 0.1 : -1
      else if (r.attackerDies && bDies) s = val(a) >= val(b) * tradeF ? 20 + val(a) - val(b) : -1
      else s = -1
      if (s > bestScore) { bestScore = s; best = b }
    }
    if (best && bestScore > 0) assign(a, [best])
  }
  // 2. double blocks on big unblocked attackers (also menace)
  for (const a of order) {
    if (assigned.has(a.id)) continue
    const cands = [...free].filter(b => can(b, a.id)).map(id => g.get(id)!)
    if (cands.length < 2) continue
    let best: Obj[] | undefined, bestGain = 0
    for (const pr of pairs(cands)) {
      const r = simFight(g, a, pr)
      if (!r.attackerDies) continue
      const lost = r.deadBlockers.reduce((s, b) => s + val(b), 0)
      const gain = val(a) - lost * tradeF
      if (gain > bestGain) { bestGain = gain; best = pr }
    }
    if (best && bestGain > 0.5) assign(a, best)
  }
  // 3. survival: chump the biggest hitters while the damage would be lethal
  const incoming = () => {
    let n = 0
    for (const a of attackers) {
      const bl = assigned.get(a.id)
      if (!bl) { n += dmgPerHit(g, a); continue }
      if (hasK(g, a, 'trample')) n += simFight(g, a, bl.map(id => g.get(id)!)).toPlayer
    }
    return n
  }
  // 3a. next turn: if what gets through now leaves us dead to their next attack and our crack-back does not win first,
  //     trade more willingly and chump the big hitters with our cheapest creatures
  const deadAfter = () => {
    const dying = new Set<number>()
    for (const [aId, bl] of assigned) { const a = g.get(aId)!; for (const b of simFight(g, a, bl.map(id => g.get(id)!)).deadBlockers) dying.add(b.id) }
    const mine = g.creatures(me).filter(c => !dying.has(c.id))
    const oppId = g.opp(me)
    const theirs = g.creatures(oppId).filter(c => !hasK(g, c, 'defender') && !flagsQ(g, c).cantAttack)
    const deadAtk = new Set<number>()
    for (const [aId, bl] of assigned) if (simFight(g, g.get(aId)!, bl.map(id => g.get(id)!)).attackerDies) deadAtk.add(aId)
    const nextThem = damageThrough(g, theirs.filter(c => !deadAtk.has(c.id)), mine, (b, a) => couldBlock(g, b, a))
    const untappedTheirs = g.creatures(oppId).filter(c => !deadAtk.has(c.id) && (!attackerIds.includes(c.id) || hasK(g, c, 'vigilance')))
    const myBack = damageThrough(g, mine.filter(c => !hasK(g, c, 'defender') && dmgPerHit(g, c) > 0), untappedTheirs, (b, a) => couldBlock(g, b, a))
    return { after: life - incoming(), nextThem, winFirst: myBack >= g.players[oppId].life }
  }
  {
    let st = deadAfter()
    if (BOT_FEAT.blockAhead && st.after > 0 && st.after <= st.nextThem && !st.winFirst) {
      // trades first
      for (const a of order) {
        if (assigned.has(a.id) || hasK(g, a, 'menace')) continue
        const cands = [...free].filter(b => can(b, a.id)).map(id => g.get(id)!)
        let best: Obj | undefined, bs = -Infinity
        for (const b of cands) {
          const r = simFight(g, a, [b])
          if (!r.attackerDies) continue
          const s = val(a) - val(b) * 0.6
          if (s > bs) { bs = s; best = b }
        }
        if (best && bs > -1) assign(a, [best])
      }
      // then chumps on the biggest hitters, while it keeps improving the next-turn margin
      for (let guard = 0; guard < 6; guard++) {
        st = deadAfter()
        if (st.after > st.nextThem || st.winFirst) break
        const un = attackers.filter(a => !assigned.has(a.id) && !hasK(g, a, 'menace') && dmgPerHit(g, a) >= 3).sort((x, y) => dmgPerHit(g, y) - dmgPerHit(g, x))
        const a = un[0]
        if (!a) break
        const ch = [...free].filter(b => can(b, a.id)).map(id => g.get(id)!).sort((x, y) => val(x) - val(y))[0]
        if (!ch || val(ch) > val(a) * 0.8) break
        const before = st.after - st.nextThem
        assign(a, [ch])
        const now = deadAfter()
        if (now.after - now.nextThem <= before) { assigned.delete(a.id); free.add(ch.id); break }
      }
    }
  }
  const lowLife = (n: number) => n >= life
  for (let guard = 0; guard < 12 && lowLife(incoming()); guard++) {
    const un = attackers.filter(a => !assigned.has(a.id)).sort((x, y) => dmgPerHit(g, y) - dmgPerHit(g, x))
    let done = false
    for (const a of un) {
      const cands = [...free].filter(b => can(b, a.id)).map(id => g.get(id)!).sort((x, y) => val(x) - val(y))
      const need = hasK(g, a, 'menace') ? 2 : 1
      if (cands.length >= need && dmgPerHit(g, a) > 0) { assign(a, cands.slice(0, need)); done = true; break }
    }
    if (!done) break
  }
  const out: [number, number][] = []
  for (const [a, bs] of assigned) for (const b of bs) out.push([b, a])
  return out
}
