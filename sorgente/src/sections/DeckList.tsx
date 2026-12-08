import { K, Code } from '../lib/Kinetic'
import { useEffect, useRef, useState } from 'react'
import { D, LIST, SIDE_GUIDE, DECK, img, slug, listText, type Entry } from '../data'
import { useZoom } from '../lib/zoom'
import './DeckList.css'

function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target) } }), { threshold: 0.08 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return ref
}

const total = (cs: Entry[]) => cs.reduce((a, c) => a + c.n, 0)

export default function DeckList() {
  const zoom = useZoom()
  const [sel, setSel] = useState<Entry>(LIST[0].cards[0])
  const [missing, setMissing] = useState<Set<string>>(new Set())
  const [copied, setCopied] = useState(false)
  const head = useReveal<HTMLDivElement>()
  const body = useReveal<HTMLDivElement>()
  const side = useReveal<HTMLDivElement>()
  const timer = useRef<number>(0)

  const s = slug(sel.name)
  const isMissing = missing.has(s)
  const markMissing = (k: string) => setMissing(m => (m.has(k) ? m : new Set(m).add(k)))

  const open = (c: Entry) => {
    const k = slug(c.name)
    if (missing.has(k)) return
    zoom(c.back ? [k, c.back] : [k])
  }

  const copy = async () => {
    const t = listText()
    try { await navigator.clipboard.writeText(t) } catch {
      const ta = document.createElement('textarea')
      ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'
      document.body.appendChild(ta); ta.select()
      try { document.execCommand('copy') } catch { /* nulla */ }
      ta.remove()
    }
    setCopied(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 2200)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <section id="lista" className="section dl">
      <div className="wrap">
        <div ref={head} className="dl-rv dl-head">
          <div>
            <span className="eyebrow"><Code text="La lista" /></span>
            <h2 className="h2"><K text="75 carte, una per una" /></h2>
            <p className="lead">{DECK.main} carte nel mazzo e {DECK.side} di sideboard. Tocca una carta per vederla da vicino.</p>
          </div>
          <div className="dl-tools">
            <button type="button" className={'dl-copy' + (copied ? ' ok' : '')} onClick={copy}>
              <span className="dl-copy-ico" aria-hidden="true">{copied ? '✓' : '⧉'}</span>
              {copied ? 'Copiata' : 'Copia la lista'}
            </button>
            <span className="dl-note">Formato pronto per l'importazione in MTG Arena.</span>
            <span className="sr-only" role="status" aria-live="polite">{copied ? 'Lista copiata negli appunti' : ''}</span>
          </div>
        </div>

        <div ref={body} className="dl-rv dl-body">
          <div className="dl-groups">
            {[...LIST, ...(D.tokens?.length ? [{ title: 'Pedine incluse', cards: D.tokens }] : [])].map(g => (
              <div key={g.title} className="dl-group">
                <div className="dl-ghead"><h3 className="h3">{g.title}</h3><span className="dl-total">{g.title === 'Pedine incluse' ? `${total(g.cards)} pedine · oltre le 75` : `${total(g.cards)} carte`}</span></div>
                <ul className="dl-rows">
                  {g.cards.map(c => {
                    const k = slug(c.name)
                    return (
                      <li key={c.name}>
                        <button type="button" className={'dl-row' + (sel === c ? ' sel' : '')} onMouseEnter={() => setSel(c)} onFocus={() => setSel(c)} onClick={() => { setSel(c); open(c) }}
                          aria-label={`${c.n} ${c.name}${c.key ? ', ' + D.tag : ''}`}>
                          <span className="dl-n">{c.n}</span>
                          <span className="dl-name">{c.name}</span>
                          {c.key && <span className="dl-stark">{D.tag}</span>}
                          {missing.has(k) && <span className="sr-only">immagine non disponibile</span>}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
            <p className="dl-legend"><span className="dl-stark">{D.tag}</span> = {D.legend ?? 'le carte di casa del tema'}</p>
          </div>

          <aside className="dl-panel" aria-label="Anteprima carta">
            <div className="dl-prev">
              {isMissing ? (
                <div className="dl-ph"><span className="dl-ph-n">{sel.n}x</span><span className="dl-ph-name">{sel.name}</span><span className="dl-ph-sub">Immagine non disponibile</span></div>
              ) : (
                <img key={s} className="card-img dl-prev-img" src={img(s)} alt={sel.name} onError={() => markMissing(s)} draggable={false} />
              )}
            </div>
            <div className="dl-cap"><span className="dl-cap-n">{sel.n}x</span> {sel.name}</div>
            {sel.back && !isMissing && <div className="dl-cap-sub">Carta a due facce: tocca per vederle entrambe</div>}
          </aside>
        </div>

        <div ref={side} className="dl-rv dl-side">
          <h3 className="h3 dl-side-h">Guida alla sideboard</h3>
          <p className="dl-side-p">Quindici carte che cambiano il mazzo in base all'avversario.</p>
          <table className="dl-table">
            <thead><tr><th scope="col">Contro</th><th scope="col">Entrano</th><th scope="col">Escono</th></tr></thead>
            <tbody>
              {SIDE_GUIDE.map(r => (
                <tr key={r[0]}>
                  <th scope="row" data-l="Contro">{r[0]}</th>
                  <td data-l="Entrano" className="in">{r[1]}</td>
                  <td data-l="Escono" className="out">{r[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
