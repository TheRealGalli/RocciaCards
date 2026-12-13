/* Arena: il caso lato interfaccia. Seme di ogni partita e scelta "Casuale" del mazzo.
   Si usa crypto.getRandomValues (se c'è), altrimenti Math.random. */

/* intero casuale in [0, n) senza bias di modulo */
export function randInt(n: number): number {
  if (n <= 1) return 0
  const c = (globalThis as { crypto?: Crypto }).crypto
  if (c?.getRandomValues) {
    const lim = Math.floor(2 ** 32 / n) * n
    const b = new Uint32Array(1)
    for (let k = 0; k < 8; k++) { c.getRandomValues(b); if (b[0] < lim) return b[0] % n }
  }
  return Math.floor(Math.random() * n)
}

/* seme di partita: 31 bit */
export const newSeed = () => randInt(2 ** 31)

/* un mazzo a caso tra ids, evitando quelli in `not` e, se possibile, `last` (l'ultimo uscito a caso).
   Non ricade mai su un mazzo fisso: se le esclusioni svuotano la lista si allentano, prima `last`, poi `not`. */
export function pickRandomDeck(ids: string[], not: (string | undefined)[] = [], last?: string): string {
  const ex = new Set(not.filter(Boolean) as string[])
  let pool = ids.filter(x => !ex.has(x) && x !== last)
  if (!pool.length) pool = ids.filter(x => !ex.has(x))
  if (!pool.length) pool = ids
  return pool[randInt(pool.length)]
}

/* ultimo mazzo uscito a caso per ciascun posto, ricordato tra le partite */
const LAST_KEY = 'rc-arena-last-random'
export function loadLastRandom(): { me?: string; opp?: string } {
  try { const v = JSON.parse(localStorage.getItem(LAST_KEY) ?? '{}'); return v && typeof v === 'object' ? v : {} } catch { return {} }
}
export function saveLastRandom(v: { me?: string; opp?: string }) {
  try { localStorage.setItem(LAST_KEY, JSON.stringify(v)) } catch { /* niente */ }
}
