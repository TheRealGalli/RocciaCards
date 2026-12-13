/* Registro degli script delle carte: unisce tutti i file di questa cartella (ognuno esporta `default: Record<nome Oracle, CardScript>`). */
import type { CardScript } from '../types'

const mods = import.meta.glob<{ default: Record<string, CardScript> }>('./*.ts', { eager: true })
export const SCRIPTS: Record<string, CardScript> = {}
for (const [path, m] of Object.entries(mods)) {
  if (path.endsWith('/index.ts') || path.endsWith('/_helpers.ts')) continue
  for (const [name, s] of Object.entries(m.default ?? {})) {
    if (SCRIPTS[name]) console.warn(`[arena] script doppio per ${name} (${path})`)
    SCRIPTS[name] = s
  }
}
