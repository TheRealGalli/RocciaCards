import { Suspense, lazy, useEffect, useLayoutEffect, useState } from 'react'
import { ZoomProvider } from './lib/zoom'
import { DECKS, setDeck, img } from './data'
import Nav from './sections/Nav'
import Hero from './sections/Hero'
import Showcase from './sections/Showcase'
import Lineage from './sections/Lineage'
import Machines from './sections/Machines'
import HowItPlays from './sections/HowItPlays'
import DeckList from './sections/DeckList'
import Product from './sections/Product'
import Footer from './sections/Footer'
import { closeArena, loadArena, useArenaRoute } from './arena/route'

// l'Arena (motore delle regole + interfaccia di gioco) è un pezzo a parte: la pagina principale non lo scarica
const Arena = lazy(loadArena)

const VAR: Record<string, string> = { bg: 'bg', bg2: 'bg2', surface: 'surface', surface2: 'surface2', line: 'line', line2: 'line2', red: 'red', red2: 'red2', redDeep: 'red-deep', gold: 'gold', gold2: 'gold2', arc: 'arc', arc2: 'arc2' }
const fromUrl = () => { try { const m = new URLSearchParams(location.search).get('mazzo'); return DECKS.find(d => d.id === m)?.id } catch { return undefined } }

const SECTIONS = [Showcase, Lineage, Machines, HowItPlays, DeckList, Product]

export default function App() {
  const arena = useArenaRoute()
  // il sito, una volta montato, resta montato (nascosto) mentre giochi: tornando dall'Arena è subito lì,
  // dov'eri, senza ricostruire la pagina. Nascosto, le sue animazioni si fermano da sole (fuori schermo).
  const [siteOn, setSiteOn] = useState(!arena)
  useEffect(() => { if (!arena) setSiteOn(true) }, [arena])
  return <>
    {arena && <ZoomProvider><Suspense fallback={<div className="ar-wait" />}><Arena onExit={(d?: string) => closeArena(d ?? fromUrl() ?? DECKS[0].id)} /></Suspense></ZoomProvider>}
    {(siteOn || !arena) && <div className="site-root" hidden={arena} inert={arena}><Site /></div>}
  </>
}

function Site() {
  const [id, setId] = useState(() => fromUrl() ?? DECKS[0].id)
  const [stage, setStage] = useState(() => (typeof location !== 'undefined' && location.hash.length > 1 ? SECTIONS.length : 0))
  const deck = setDeck(id)          // il mazzo attivo: le sezioni lo leggono da data.ts e si rimontano (key)

  useLayoutEffect(() => {
    const st = document.documentElement.style
    Object.entries(deck.theme!).forEach(([k, v]) => st.setProperty('--' + VAR[k], v))
    document.title = 'RocciaCards.com'
    try { history.replaceState(null, '', `?mazzo=${deck.id}`) } catch { /* in anteprima l'indirizzo può non essere modificabile */ }
  }, [deck])

  // Quando la pagina è ferma, precarica il ventaglio dei due mazzi vicini: il cambio mazzo arriva con le carte già pronte.
  useEffect(() => {
    const at = DECKS.indexOf(deck), n = DECKS.length
    const t = setTimeout(() => { for (const d of [DECKS[(at + 1) % n], DECKS[(at - 1 + n) % n]]) d.fan.forEach(s => { new Image().src = img(s) }) }, 3000)
    return () => clearTimeout(t)
  }, [deck])

  // Sezioni fuori vista: data-away mette in pausa le loro animazioni CSS continue (vedi base.css). Nessun effetto su ciò che si vede.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(es => es.forEach(e => (e.target as HTMLElement).toggleAttribute('data-away', !e.isIntersecting)), { rootMargin: '120px 0px' })
    document.querySelectorAll('main > section').forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [id, stage])

  // montaggio a scaglioni: prima l'hero, poi le altre sezioni una alla volta, così l'avvio non blocca mai a lungo
  useEffect(() => {
    if (stage >= SECTIONS.length) return
    let h = 0, r = 0, idle = false
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
    r = requestAnimationFrame(() => { idle = !!ric; h = ric ? ric(() => setStage(s => s + 1), { timeout: 300 }) : window.setTimeout(() => setStage(s => s + 1), 60) })
    // attenzione: gli id di requestIdleCallback e di setTimeout sono numerazioni diverse, mai annullare l'uno con l'altro
    return () => { cancelAnimationFrame(r); if (idle) cancelIdleCallback?.(h); else clearTimeout(h) }
  }, [stage])

  const pick = (next: string) => { window.scrollTo({ top: 0, behavior: 'instant' }); setStage(0); setId(next) }

  return (
    <ZoomProvider>
      <Nav />
      <main key={id}>
        <Hero onDeck={pick} />
        {SECTIONS.slice(0, stage).map((S, i) => <S key={i} />)}
      </main>
      <Footer />
      {/* barra fissa "Ordina" del telefono: tolta finché le vendite non sono aperte (stile .m-order in base.css) */}
    </ZoomProvider>
  )
}
