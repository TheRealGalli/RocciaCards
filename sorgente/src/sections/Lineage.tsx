import { K, Code } from '../lib/Kinetic'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { D, LINEAGE, art, faces } from '../data'
import { useZoom } from '../lib/zoom'
import './Lineage.css'
import { mana } from '../lib/mana'

/* Aggiunge .is-in quando la sezione entra in vista (ingressi allo scroll). */
function useLineageReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') { el.classList.add('is-in'); return }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.classList.add('is-in'); io.disconnect() }
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return ref
}

export default function Lineage() {
  const zoom = useZoom()
  const [active, setActive] = useState(1)
  const head = useLineageReveal<HTMLDivElement>()
  const track = useLineageReveal<HTMLOListElement>()

  const open = (s: string) => zoom(faces(s))

  return (
    <section id="stark" className="section lin">
      <div className="wrap">
        <div className="lin-head" ref={head}>
          <span className="eyebrow lin-rv"><Code text="Il tema" /></span>
          <h2 className="h2 lin-rv" style={{ '--i': 1 } as CSSProperties}><K text={D.lineage.title[0]} /> <span className="gold"><K text={D.lineage.title[1]} /></span></h2>
          <p className="lead lin-rv" style={{ '--i': 2 } as CSSProperties}>{mana(D.lineage.lead)}</p>
          <span className="lin-serial lin-rv" aria-hidden="true" style={{ '--i': 3 } as CSSProperties}>
            ARCHIVIO {D.hero.toUpperCase()} · {String(LINEAGE.length).padStart(2, '0')} VOCI
          </span>
        </div>

        <ol className="lin-track" ref={track}>
          {LINEAGE.map((l, i) => (
            <li
              key={l.art}
              className="lin-item"
              data-active={i === active || undefined}
              style={{ '--i': i } as CSSProperties}
            >
              <span className="lin-node" aria-hidden="true">
                <span className="lin-dot" />
                <span className="lin-num">{String(i + 1).padStart(2, '0')}</span>
              </span>
              <button
                type="button"
                className="lin-panel"
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onClick={() => open(l.art)}
                aria-label={`${l.name}: ${l.text} Apri la carta`}
              >
                <img className="lin-art" src={art(l.art)} alt="" loading="lazy" decoding="async" />
                <span className="lin-shade" aria-hidden="true" />
                <span className="lin-corner" aria-hidden="true" />
                <span className="lin-vert" aria-hidden="true">{l.name}</span>
                <span className="lin-body">
                  <span className="lin-tag">{l.tag}</span>
                  <span className="lin-name">{l.name}</span>
                  <span className="lin-text">{mana(l.text)}</span>
                  <span className="lin-cta" aria-hidden="true">Vedi la carta <i>→</i></span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
