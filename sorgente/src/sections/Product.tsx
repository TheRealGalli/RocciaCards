import { K, Code } from '../lib/Kinetic'
import { lazy, Suspense } from 'react'
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { D, LIST, PRODUCT, DECK, THEME, rgba, art, LOGO, priceOf, getLang, setLang, onLang, type Lang } from '../data'
import { usePageLive } from '../lib/pageLife'
// un solo import del pezzo 3D: lo stesso usato per scaricarlo in anticipo e per montarlo
let boxChunk: ReturnType<typeof importBox> | null = null
const importBox = () => import('./ProductBox')
const loadBox = () => (boxChunk ??= importBox())
const ProductBox = lazy(loadBox)
import './Product.css'

const idle = (cb: () => void, timeout: number) => {
  if (typeof requestIdleCallback === 'function') { const h = requestIdleCallback(cb, { timeout }); return () => cancelIdleCallback(h) }
  const h = setTimeout(cb, 200); return () => clearTimeout(h)
}
const toBox = (t: EventTarget | null) => t instanceof Element && !!t.closest('a[href="#compra"]')

// Confezione statica (CSS): si vede finché la scena 3D non è pronta, o sempre se WebGL manca.
function BoxFallback() {
  return (
    <div className="prod-fallback" role="img" aria-label={`Confezione sigillata ${DECK.name}, mazzo ${DECK.format} da ${DECK.cards} carte`}>
      <div className="prod-fb-box">
        <div className="prod-fb-front" style={{ backgroundImage: `url(${art(D.fan[2])})` }}>
          <span className="prod-fb-logo"><img src={LOGO} alt="" /></span>
          <span className="prod-fb-tag">Sigillato</span>
          <span className="prod-fb-title">{D.title[0]}<em>{D.title[1]}</em></span>
          <span className="prod-fb-sub">Mazzo Standard · 75 carte</span>
        </div>
        <div className="prod-fb-side" />
      </div>
    </div>
  )
}
// stessa impaginazione della scatola 3D (palco + spazio dei comandi): il passaggio non sposta nulla
const BoxShell = () => (
  <div className="prod-box" data-mode="closed">
    <div className="prod-stage"><span className="prod-ring" aria-hidden="true" /><BoxFallback /></div>
    <div className="prod-ctrl prod-ctrl-ph" aria-hidden="true" />
  </div>
)

// bandierine disegnate (le emoji delle bandiere non si vedono su Windows)
const FLAGS: Record<Lang, { label: string; svg: React.ReactNode }> = {
  en: { label: 'Carte in inglese', svg: (
    <svg viewBox="0 0 60 40" aria-hidden="true">
      <rect width="60" height="40" fill="#012169" />
      <path d="M0 0 60 40M60 0 0 40" stroke="#fff" strokeWidth="8" />
      <path d="M0 0 60 40M60 0 0 40" stroke="#C8102E" strokeWidth="3" />
      <path d="M30 0V40M0 20H60" stroke="#fff" strokeWidth="13" />
      <path d="M30 0V40M0 20H60" stroke="#C8102E" strokeWidth="7" />
    </svg>) },
  it: { label: 'Carte in italiano', svg: (
    <svg viewBox="0 0 60 40" aria-hidden="true">
      <rect width="20" height="40" fill="#009246" /><rect x="20" width="20" height="40" fill="#fff" /><rect x="40" width="20" height="40" fill="#CE2B37" />
    </svg>) },
}

export default function Product() {
  const lang = useSyncExternalStore(onLang, getLang)
  const price = priceOf(D, lang)
  const ref = useRef<HTMLElement>(null)
  const [near, setNear] = useState(false)
  const page = usePageLive()   // scena 3D smontata (contesto WebGL rilasciato) mentre la pagina è nella cache avanti/indietro
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') { setNear(true); return }
    const go = () => { performance.mark?.('pbox:near'); setNear(true) }
    if (location.hash === '#compra') go()
    // vicino alla sezione: si monta (la scena si costruisce a passi, senza bloccare lo scorrimento)
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { go(); io.disconnect() } }, { rootMargin: '1800px 0px' })
    io.observe(el)
    // a pagina ferma, dopo il caricamento: scarica il pezzo 3D e prepara la scatola in anticipo (non a chi risparmia dati)
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    let stopIdle = () => {}
    let wait = 0
    const onLoad = () => { wait = window.setTimeout(() => { stopIdle = idle(() => { performance.mark?.('pbox:prefetch'); loadBox().catch(() => {}) }, 4000) }, 5000) }
    if (!saveData) { if (document.readyState === 'complete') onLoad(); else addEventListener('load', onLoad, { once: true }) }
    // intenzione: passaggio, tocco o fuoco su un link verso #compra scarica subito; il clic monta subito
    const warm = (e: Event) => { if (toBox(e.target)) loadBox().catch(() => {}) }
    const jump = (e: Event) => { if (toBox(e.target)) { loadBox().catch(() => {}); go() } }
    document.addEventListener('pointerover', warm, { passive: true })
    document.addEventListener('touchstart', warm, { passive: true })
    document.addEventListener('focusin', warm)
    document.addEventListener('click', jump, true)
    return () => {
      io.disconnect(); stopIdle(); clearTimeout(wait); removeEventListener('load', onLoad)
      document.removeEventListener('pointerover', warm)
      document.removeEventListener('touchstart', warm)
      document.removeEventListener('focusin', warm)
      document.removeEventListener('click', jump, true)
    }
  }, [])

  // ingresso allo scroll: aggiunge .is-in una volta sola
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.classList.add('is-in'); io.disconnect() }
    }, { threshold: 0.15 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <section id="compra" className="section prod" ref={ref} aria-labelledby="prod-title">
      <div className="wrap prod-grid">
        <div className="prod-visual prod-in" style={{ '--i': 0 } as CSSProperties}>
          {near && page.live ? <Suspense fallback={<BoxShell />}><ProductBox fallback={<BoxFallback />} /></Suspense> : <BoxShell />}
          <span className="prod-serial" aria-hidden="true">RC-{D.id.slice(0, 2).toUpperCase()} · 75</span>
          <div className="prod-lang" role="group" aria-label="Lingua delle carte">
            {(['en', 'it'] as Lang[]).map(l => (
              <button key={l} type="button" className="prod-flag" aria-pressed={lang === l} aria-label={FLAGS[l].label} title={FLAGS[l].label} onClick={() => setLang(l)}>
                {FLAGS[l].svg}<span>{l.toUpperCase()}</span>
              </button>
            ))}
          </div>
          <div className="prod-seal" role="img" aria-label={`Prezzo fisso, ${FLAGS[lang].label.toLowerCase()}: ${price.toFixed(2).replace(".", ",")} euro`}>
            <span className="prod-seal-in" key={lang}>
              <small>Prezzo fisso</small>
              <b>{Math.floor(price)}<i>,</i>{String(Math.round(price * 100) % 100).padStart(2, '0')}<em>€</em></b>
              <small>in arrivo</small>
            </span>
          </div>
        </div>

        <div className="prod-copy">
          <p className="eyebrow prod-in" style={{ '--i': 1 } as CSSProperties}><Code text="La confezione" /></p>
          <h2 id="prod-title" className="h2 prod-in" style={{ '--i': 2 } as CSSProperties}>
            <K text="Sigillato." /><br /><span className="prod-h2-accent"><K text="Pronto da giocare." /></span>
          </h2>
          <p className="lead prod-in" style={{ '--i': 3 } as CSSProperties}>
            {DECK.cards} carte {DECK.name} in una scatola RocciaCards chiusa: la lista esatta che hai appena letto,
            niente da cercare e niente da completare. La apri, mescoli e giochi.
          </p>

          <ol className="prod-features">
            {PRODUCT.features.map(([title, text], i) => (
              <li key={title} className="prod-feature prod-in" style={{ '--i': 4 + i } as CSSProperties}>
                <span className="prod-idx">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h3 className="prod-ft-title">{title}</h3>
                  <p className="prod-ft-text">{text}</p>
                </div>
              </li>
            ))}
          </ol>

          <details className="m-only m-list">
            <summary>La lista completa · 75 carte</summary>
            <div className="m-list-body">
              {LIST.map(g => (
                <div key={g.title}>
                  <h4>{g.title}</h4>
                  <ul>{g.cards.map(c => <li key={c.name}><b>{c.n}</b>{c.name}</li>)}</ul>
                </div>
              ))}
            </div>
          </details>

        </div>
      </div>
    </section>
  )
}
