/* Esegue una partita fino in fondo con due "decisori" (bot o casuale). Usato dai collaudi e dall'interfaccia. */
import { defaultAssign, defaultOrder } from '../engine/defaults'
import { Game } from '../engine/game'
import type { Answer, Decision, PlayerId } from '../engine/types'

export type Decider = (g: Game, d: Decision) => Answer

export function playOut(g: Game, deciders: [Decider, Decider], maxSteps = 200000): { steps: number; error?: string } {
  const it = g.run()
  let r = it.next()
  let steps = 0
  try {
    while (!r.done) {
      if (++steps > maxSteps) return { steps, error: 'troppe decisioni' }
      const d = r.value
      const by = ((d as Decision & { by?: PlayerId }).by ?? d.player) as PlayerId
      r = it.next(deciders[by](g, d))
    }
  } catch (e) {
    return { steps, error: (e as Error).stack ?? String(e) }
  }
  return { steps }
}

/* decisore casuale ma "sensato" per i collaudi del motore */
export const randomDecider = (rnd: () => number): Decider => (g, d) => {
  switch (d.kind) {
    case 'priority': {
      const land = d.actions.find(a => a.a === 'land')
      if (land) return land
      const acts = d.actions.filter(a => a.a !== 'pass')
      if (acts.length && rnd() < 0.6) return acts[Math.floor(rnd() * acts.length)]
      return { a: 'pass' }
    }
    case 'mulligan': return true
    case 'bottom': return d.hand.slice(0, d.n)
    case 'targets': case 'choose': {
      const n = d.min + Math.floor(rnd() * (d.max - d.min + 1))
      const ids = d.options.map(o => o.id).sort(() => rnd() - 0.5)
      return ids.slice(0, n)
    }
    case 'yesno': return rnd() < 0.5
    case 'number': return d.min + Math.floor(rnd() * (d.max - d.min + 1))
    case 'attackers': return d.options.filter(() => rnd() < 0.6)
    case 'order': return defaultOrder(d).sort(() => rnd() - 0.5)
    case 'assignDamage': return defaultAssign(d)
    case 'blockers': {
      const out: [number, number][] = []
      for (const o of d.options) if (rnd() < 0.4) out.push([o.blocker, o.canBlock[Math.floor(rnd() * o.canBlock.length)]])
      return out
    }
  }
}
