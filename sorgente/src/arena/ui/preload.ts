/* Arena · immagini pronte prima che servano: le carte dei due mazzi e le grandi illustrazioni dei momenti.
   Si scaricano e si decodificano una alla volta nei momenti liberi (niente scatti), le più urgenti per prime. */
const ready = new Map<string, Promise<void>>()
const done = new Set<string>()
let queue: string[] = []
let running = false

const load = (url: string): Promise<void> => {
  let p = ready.get(url)
  if (!p) {
    p = new Promise<void>(res => {
      const im = new Image()
      im.decoding = 'async'
      im.src = url
      ;(im.decode ? im.decode() : new Promise<void>((ok, ko) => { im.onload = () => ok(); im.onerror = ko }))
        .then(() => { done.add(url); res() }, () => { ready.delete(url); res() })   // un errore non resta in memoria: si potrà riprovare
    })
    ready.set(url, p)
  }
  return p
}
const idle = (f: () => void) => { const w = window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }; if (w.requestIdleCallback) w.requestIdleCallback(f, { timeout: 400 }); else setTimeout(f, 30) }
const pump = () => {
  if (running) return
  const url = queue.shift()
  if (!url) return
  running = true
  idle(() => { void load(url).then(() => { running = false; pump() }) })
}

/* mette in coda (le prime della lista sono le più urgenti) */
export function preload(urls: string[], urgent = false) {
  const fresh = urls.filter(u => !done.has(u) && !queue.includes(u))
  queue = urgent ? [...fresh, ...queue] : [...queue, ...fresh]
  pump()
}
export const isReady = (url: string) => done.has(url)
/* aspetta l'immagine al massimo ms millisecondi (poi si va avanti comunque) */
export function whenReady(url: string, ms: number): Promise<void> {
  if (done.has(url)) return Promise.resolve()
  return Promise.race([load(url), new Promise<void>(r => setTimeout(r, ms))])
}
