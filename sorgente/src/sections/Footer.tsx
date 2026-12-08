import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { BRAND, LOGO } from '../data'

const BACK = 'img/card-back.webp'
import './Footer.css'

const SECTIONS = [
  ['#carte', 'Le carte'],
  ['#stark', 'Il tema'],
  ['#motore', 'Il motore'],
  ['#gioca', 'Come gioca'],
  ['#lista', 'La lista'],
  ['#compra', 'La confezione'],
] as const

/* Striscia comune ai quattro siti di Roccia Industries: le gemme, due sedi vuote. Qui Cards è la casa. */
const GEMS = [
  ['Music', 'https://www.rocciamusic.com', '#28A833', 'RocciaMusic.com · gemma del Tempo'],
  ['Games', 'https://rocciagames.com', '#E3000F', 'RocciaGames.com · gemma della Realtà'],
  ['Cards', './', '#47BCF6', 'RocciaCards.com · gemma dello Spazio'],
  ['Elixir', 'https://rocciaelixir.com', '#A06BEB', 'RocciaElixir.com · gemma del Potere'],
] as const

const LEGAL = [
  ['termini.html', 'Termini di servizio'],
  ['privacy.html', 'Privacy policy'],
] as const

/* Valanga: quando si arriva in fondo, una manciata di carte (dorso) cade e si ammucchia sul bordo della prima fascia.
   Posizioni fisse, niente caso: [x in %, rotazione finale, rotazione di partenza, ritardo in s, scala]. */
const PILE: [number, number, number, number, number][] = [
  [3, -14, 160, .0, 1], [9, 82, -200, .32, .94], [15, 9, 240, .12, 1.04], [22, -31, -120, .5, .96], [28, 96, 300, .22, 1],
  [35, 17, -260, .62, 1.06], [41, -8, 180, .06, .95], [47, -77, -150, .42, 1], [53, 24, 220, .7, 1.03], [59, -19, -310, .16, .97],
  [65, 88, 140, .54, 1], [71, 6, -190, .28, 1.05], [77, -27, 270, .66, .95], [83, 13, -230, .1, 1], [89, -84, 200, .46, .98], [94, 21, -170, .36, 1.02],
]

function Pile() {
  const ref = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect() } }, { threshold: .6 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={ref} className={'foot-pile' + (on ? ' is-in' : '')}>
      {PILE.map(([x, r, r0, d, s], i) => (
        <img key={i} src={BACK} alt="" loading="lazy" decoding="async" width={126} height={176}
          style={{ left: x + '%', '--r': r + 'deg', '--r0': r0 + 'deg', '--d': d + 's', '--s': s } as CSSProperties} />
      ))}
    </div>
  )
}

export default function Footer() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot-grid">
          <a className="foot-home" href="#top" aria-label={`${BRAND.site}, torna su`}>
            <span className="foot-logo"><img src={LOGO} alt="" width={44} height={44} /></span>
            <span className="foot-site">{BRAND.site}</span>
          </a>

          <nav className="foot-col" aria-label="Sezioni della pagina">
            <p className="foot-head">Pagina</p>
            <ul>
              {SECTIONS.map(([href, label]) => <li key={href}><a href={href}>{label}</a></li>)}
            </ul>
          </nav>

          <nav className="foot-col" aria-label="Note legali">
            <p className="foot-head">Note legali</p>
            <ul>
              {LEGAL.map(([href, label]) => <li key={href}><a href={href}>{label}</a></li>)}
            </ul>
          </nav>
        </div>
      </div>

      <div className="foot-stage" aria-hidden="true">
        <span className="foot-word">{BRAND.site}</span>
        <Pile />
      </div>
      <div className="foot-bands"><i /><i /><i /><i /><div className="ri"><p className="ri-nome">Roccia Industries<span> · proprietà del King del Rap</span></p><ul className="ri-gemme">
          {GEMS.map(([name, href, g, title]) => (
            <li key={name}>
              <a href={href} style={{ '--g': g } as CSSProperties} title={title} {...(name === 'Cards' ? { 'aria-current': 'page' as const } : {})}><i />{name}</a>
            </li>
          ))}
          <li className="ri-vuota" aria-hidden="true"><i /></li>
          <li className="ri-vuota" aria-hidden="true"><i /></li>
        </ul></div></div>
    </footer>
  )
}
