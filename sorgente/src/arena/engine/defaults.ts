/* Risposte "di riferimento" per le decisioni più meccaniche: usate dai collaudi, dal ripiego del bot e dall'interfaccia come proposta iniziale. */
import type { Decision } from './types'

type AssignD = Extract<Decision, { kind: 'assignDamage' }>
type OrderD = Extract<Decision, { kind: 'order' }>

/* danno letale a ciascun bloccante nell'ordine, il resto all'ultimo; con travolgere il resto va al giocatore */
export function defaultAssign(d: AssignD): number[] {
  const out: number[] = []
  let r = d.amount
  d.blockers.forEach((b, i) => { const give = i === d.blockers.length - 1 && !d.trample ? r : Math.min(r, b.lethal); out.push(give); r -= give })
  if (d.trample) out.push(r)
  return out
}
/* ordine invariato */
export const defaultOrder = (d: OrderD): number[] => d.options.map(o => o.id)
