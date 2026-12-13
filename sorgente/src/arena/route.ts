/* Percorso dell'Arena (?arena): minuscolo, sta nel pacchetto principale. L'Arena vera si carica a parte. */
import { useEffect, useState } from 'react'

const EVT = 'rc-arena'
export const isArenaUrl = () => { try { return new URLSearchParams(location.search).has('arena') } catch { return false } }

/* dove eri nel sito quando sei entrato nell'Arena: tornando ci si ritrova lì, senza ricaricare la pagina */
let back: { url: string; y: number } | null = null
/* il mazzo che stavi guardando nel sito (?mazzo=thanos): l'Arena parte con quello già scelto come tuo */
let fromDeck: string | null = null
export const takeFromDeck = () => fromDeck   // non si consuma: React in sviluppo chiama due volte l'inizializzatore dello stato
export function openArena() {
  void import('../sections/ProductBox').catch(() => {})   // la scatola 3D della scelta dei mazzi: il codice parte insieme all'Arena
  try { fromDeck = new URLSearchParams(location.search).get('mazzo') } catch { fromDeck = null }
  back = { url: location.pathname + location.search + location.hash, y: window.scrollY }
  try { history.pushState({ arena: 1 }, '', '?arena') } catch { /* anteprima */ }
  window.dispatchEvent(new Event(EVT))
  window.scrollTo({ top: 0, behavior: 'instant' })
}
export function closeArena(deckId?: string) {
  fromDeck = null
  const b = back; back = null
  try { history.pushState(null, '', b ? b.url : deckId ? `?mazzo=${deckId}` : location.pathname) } catch { /* anteprima */ }
  window.dispatchEvent(new Event(EVT))
  requestAnimationFrame(() => window.scrollTo({ top: b ? b.y : 0, behavior: 'instant' }))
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
