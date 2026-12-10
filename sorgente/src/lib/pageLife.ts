import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

/* Pagina lasciata per la cache avanti/indietro (pagehide con persisted): `live` diventa false e chi usa WebGL si smonta,
   così il contesto viene rilasciato e la pagina congelata non tiene memoria della scheda video.
   Al ritorno (pageshow con persisted) si rimonta prima del primo disegno; `back` dice che è un ritorno (niente intro). */
export function usePageLive() {
  const [s, set] = useState({ live: true, back: false })
  useEffect(() => {
    const hide = (e: PageTransitionEvent) => { if (e.persisted) flushSync(() => set({ live: false, back: true })) }
    const show = (e: PageTransitionEvent) => { if (e.persisted) flushSync(() => set({ live: true, back: true })) }
    addEventListener('pagehide', hide)
    addEventListener('pageshow', show)
    return () => { removeEventListener('pagehide', hide); removeEventListener('pageshow', show) }
  }, [])
  return s
}
