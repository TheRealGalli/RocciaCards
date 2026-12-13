/* Arena · livello di qualità delle tele (sfondi ASCII, mosse, momenti).
   Telefono (schermo piccolo) o dispositivo debole (pochi core / poca memoria): meno pixel per tela, meno glifi, meno fotogrammi.
   Si decide una volta all'avvio: niente salti di qualità a metà partita. */
type Nav = Navigator & { deviceMemory?: number }

export const LOW: boolean = (() => {
  if (typeof window === 'undefined') return false
  const small = window.matchMedia('(max-width: 700px), (max-height: 500px) and (max-width: 960px)').matches || Math.min(screen.width, screen.height) < 520
  const nav = navigator as Nav
  const weak = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4
  return small || weak
})()

/** densità di pixel della tela: mai oltre `max`, e sui dispositivi LOW al massimo `low` */
export const canvasDpr = (max: number, low = 1) => Math.min(LOW ? low : max, window.devicePixelRatio || 1)
