/* Arena · costi di mana e pagamento automatico.
   Il giocatore non sceglie quali terre tappare: un risolutore cerca un pagamento valido che lasci in campo le fonti più flessibili. */
import type { Color } from './types'

export type Sym = { kind: 'generic'; n: number } | { kind: 'color'; c: Color | 'C' } | { kind: 'hybrid'; a: Color; b: Color } | { kind: 'x' }
export type ParsedCost = { generic: number; colored: (Color | 'C')[]; hybrid: [Color, Color][]; x: number }

export function parseCost(cost: string): ParsedCost {
  const out: ParsedCost = { generic: 0, colored: [], hybrid: [], x: 0 }
  for (const m of cost.matchAll(/\{([^}]+)\}/g)) {
    const s = m[1]
    if (/^\d+$/.test(s)) out.generic += +s
    else if (s === 'X') out.x++
    else if (s.includes('/')) { const [a, b] = s.split('/') as [Color, Color]; out.hybrid.push([a, b]) }
    else out.colored.push(s as Color | 'C')
  }
  return out
}

export const costString = (p: ParsedCost) =>
  (p.generic ? `{${p.generic}}` : '') + p.hybrid.map(([a, b]) => `{${a}/${b}}`).join('') + p.colored.map(c => `{${c}}`).join('')

export const symbolsOf = (cost: string) => [...cost.matchAll(/\{([^}]+)\}/g)].map(m => m[1])

/* Una fonte: una terra, una creatura con {T}: aggiungi, un Treasure, un artefatto da improvvisare.
   Ogni fonte dà `amount` mana tutti di un'opzione scelta tra `options` (ogni opzione è un insieme di colori possibili). */
export type Restrict = 'hero' | 'villain' | 'artifact' | 'artifactSpellOrAbility' | undefined
export type Source = {
  objId: number
  abilityIdx: number          // quale abilità di mana (o -1 = improvvisare)
  colors: (Color | 'C')[]     // colori che questa fonte può produrre
  amount: number
  restrict?: Restrict
  cost: number                // penalità: più alta = usala per ultima (Treasure, creature, improvvisare)
  improvise?: boolean         // paga solo generico
}
export type Payment = { uses: { src: Source; color: Color | 'C'; n: number }[] }
export type SpendCtx = { hero: boolean; villain: boolean; artifactSpell: boolean; isSpell: boolean; isAbility: boolean; artifactSource: boolean }

const okRestrict = (r: Restrict, ctx: SpendCtx) => {
  if (!r) return true
  if (r === 'hero') return ctx.hero
  if (r === 'villain') return ctx.villain
  if (r === 'artifact') return ctx.artifactSpell
  if (r === 'artifactSpellOrAbility') return ctx.artifactSpell || ctx.isAbility
  return true
}

/* Trova un pagamento. Ritorna null se impossibile. Ricerca con backtracking su colori prima, generico dopo. */
export function solve(cost: ParsedCost, xValue: number, sources: Source[], ctx: SpendCtx): Payment | null {
  const generic = cost.generic + cost.x * xValue
  // ogni richiesta colorata: insieme di colori accettati
  const reqs: (Color | 'C')[][] = [
    ...cost.colored.map(c => [c]),
    ...cost.hybrid.map(([a, b]) => [a, b] as (Color | 'C')[]),
  ]
  const usable = sources.filter(s => okRestrict(s.restrict, ctx))
  // unità: ogni fonte è un gruppo di `amount` unità dello stesso colore
  const left = usable.map(s => s.amount)
  const fixed: ((Color | 'C') | null)[] = usable.map(() => null)
  const assign: { si: number; color: Color | 'C' }[] = []
  // ordina richieste: prima quelle con meno fonti possibili
  const cnt = (r: (Color | 'C')[]) => usable.reduce((n, s) => n + (!s.improvise && s.colors.some(c => r.includes(c)) ? 1 : 0), 0)
  reqs.sort((a, b) => cnt(a) - cnt(b))
  const order = usable.map((_, i) => i).sort((a, b) => usable[a].cost - usable[b].cost || usable[a].colors.length - usable[b].colors.length)

  let steps = 0
  const rec = (k: number): boolean => {
    if (++steps > 20000) return false
    if (k === reqs.length) return fillGeneric()
    const r = reqs[k]
    for (const si of order) {
      const s = usable[si]
      if (s.improvise || left[si] <= 0) continue
      const options = fixed[si] ? [fixed[si]!] : s.colors
      for (const c of options) {
        if (!r.includes(c)) continue
        const prevFix = fixed[si]
        fixed[si] = c; left[si]--; assign.push({ si, color: c })
        if (rec(k + 1)) return true
        assign.pop(); left[si]++; fixed[si] = prevFix
      }
    }
    return false
  }
  const fillGeneric = (): boolean => {
    let need = generic
    const extra: { si: number; color: Color | 'C' }[] = []
    // prima le fonti già "aperte" (multi-unità con colore fissato), poi le altre in ordine di costo
    const ord = [...order].sort((a, b) => (fixed[b] ? 1 : 0) - (fixed[a] ? 1 : 0) || usable[a].cost - usable[b].cost)
    const l2 = [...left]
    // stessa carta come due fonti (Tesoro: sacrificio o improvvisare): se ne usa una sola
    const usedObj = new Map<number, number>()
    for (const a of assign) usedObj.set(usable[a.si].objId, a.si)
    for (const si of ord) {
      const other = usedObj.get(usable[si].objId)
      if (usable[si].objId >= 0 && other !== undefined && other !== si) continue
      while (need > 0 && l2[si] > 0) {
        usedObj.set(usable[si].objId, si)
        const s = usable[si]
        const c = fixed[si] ?? (s.improvise ? 'C' : s.colors.includes('C') ? 'C' : s.colors[s.colors.length - 1])
        extra.push({ si, color: c }); l2[si]--; need--
        if (!s.improvise && s.amount > 1) fixed[si] = c
      }
      if (need === 0) break
    }
    if (need > 0) return false
    assign.push(...extra)
    return true
  }
  if (!rec(0)) return null
  // raggruppa per fonte
  const by = new Map<number, { src: Source; color: Color | 'C'; n: number }>()
  for (const a of assign) {
    const e = by.get(a.si)
    if (e) e.n++
    else by.set(a.si, { src: usable[a.si], color: a.color, n: 1 })
  }
  // una fonte multi-unità (Doc Samson) produce comunque tutto il suo mana: il resto va perso (semplificazione accettata)
  return { uses: [...by.values()] }
}

/* massimo X pagabile */
export function maxX(cost: ParsedCost, sources: Source[], ctx: SpendCtx, cap = 20): number {
  if (!cost.x) return 0
  let best = -1
  for (let x = 0; x <= cap; x++) { if (solve(cost, x, sources, ctx)) best = x; else break }
  return best
}

export const reduceGeneric = (p: ParsedCost, n: number): ParsedCost => ({ ...p, generic: Math.max(0, p.generic - Math.max(0, n)) })

/* sconto del Power-up: il costo di mana della carta (simboli colorati tolti uno per uno, poi il generico) */
export function reduceBy(p: ParsedCost, by: ParsedCost): ParsedCost {
  const colored = [...p.colored]
  const hybrid = [...p.hybrid]
  let generic = p.generic
  let extraGeneric = by.generic
  for (const c of by.colored) {
    const i = colored.indexOf(c)
    if (i >= 0) colored.splice(i, 1)
    else {
      const h = hybrid.findIndex(([a, b]) => a === c || b === c)
      if (h >= 0) hybrid.splice(h, 1)
      else extraGeneric++
    }
  }
  for (const [a, b] of by.hybrid) {
    const i = colored.findIndex(c => c === a || c === b)
    if (i >= 0) colored.splice(i, 1)
    else { const h = hybrid.findIndex(([x, y]) => x === a || y === b); if (h >= 0) hybrid.splice(h, 1); else extraGeneric++ }
  }
  generic = Math.max(0, generic - extraGeneric)
  return { generic, colored, hybrid, x: p.x }
}
