/* Percorso dell'Arena (?arena): minuscolo, sta nel pacchetto principale. L'Arena vera si carica a parte. */
import { useEffect, useState } from 'react'

const EVT = 'rc-arena'
export const isArenaUrl = () => { try { return new URLSearchParams(location.search).has('arena') } catch { return false } }

export function openArena() {
  try { history.pushState({ arena: 1 }, '', '?arena') } catch { /* anteprima */ }
  window.dispatchEvent(new Event(EVT))
  window.scrollTo({ top: 0, behavior: 'instant' })
}
export function closeArena(deckId?: string) {
  try { history.pushState(null, '', deckId ? `?mazzo=${deckId}` : location.pathname) } catch { /* anteprima */ }
  window.dispatchEvent(new Event(EVT))
  window.scrollTo({ top: 0, behavior: 'instant' })
}
export function useArenaRoute() {
  const [on, setOn] = useState(isArenaUrl)
  useEffect(() => {
    const f = () => setOn(isArenaUrl())
    window.addEventListener('popstate', f); window.addEventListener(EVT, f)
    return () => { window.removeEventListener('popstate', f); window.removeEventListener(EVT, f) }
  }, [])
  return on
}
/* precarica il pezzo dell'Arena (passaggio del mouse sul link) */
export const loadArena = () => import('./ui/Arena')
