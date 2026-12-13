/* Arena · immagini pronte prima che servano: le carte dei due mazzi e le grandi illustrazioni dei momenti.
   Fino a 4 alla volta: le urgenti (mani, campo, la carta che sta per essere lanciata) partono subito,
   le altre (il resto dei mazzi) nei momenti liberi, ma senza aspettare all'infinito durante le animazioni. */
const ready = new Map<string, Promise<void>>()
const done = new Set<string>()
let queue: string[] = []
let urgentQ: string[] = []
let active = 0
const MAX = 4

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
const idle = (f: () => void) => { const w = window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }; if (w.requestIdleCallback) w.requestIdleCallback(f, { timeout: 150 }); else setTimeout(f, 16) }
const pump = () => {
  while (active < MAX && (urgentQ.length || queue.length)) {
    const fromUrgent = urgentQ.length > 0
    const url = (fromUrgent ? urgentQ : queue).shift()!
    if (done.has(url)) continue
    active++
    const go = () => { void load(url).then(() => { active--; pump() }) }
    if (fromUrgent) go(); else idle(go)
  }
}

/* mette in coda (le prime della lista sono le più urgenti) */
export function preload(urls: string[], urgent = false) {
  const fresh = urls.filter(u => !done.has(u))
  if (urgent) { queue = queue.filter(u => !fresh.includes(u)); urgentQ = [...new Set([...fresh, ...urgentQ])] }
  else queue = [...queue, ...fresh.filter(u => !queue.includes(u) && !urgentQ.includes(u))]
  pump()
}
export const isReady = (url: string) => done.has(url)
/* aspetta l'immagine al massimo ms millisecondi (poi si va avanti comunque) */
export function whenReady(url: string, ms: number): Promise<void> {
  if (done.has(url)) return Promise.resolve()
  return Promise.race([load(url), new Promise<void>(r => setTimeout(r, ms))])
}
