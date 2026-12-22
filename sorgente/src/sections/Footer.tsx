import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { BRAND } from '../data'

const BACK = 'img/card-back.webp'
import './Footer.css'

/* Striscia comune ai quattro siti di Roccia Industries: le gemme, due sedi vuote. Qui Cards è la casa. */
const GEMS = [
  ['Music', 'https://www.rocciamusic.com', '#28A833', 'RocciaMusic.com · gemma del Tempo'],
  ['Games', 'https://rocciagames.com', '#E3000F', 'RocciaGames.com · gemma della Realtà'],
  ['Cards', './', '#47BCF6', 'RocciaCards.com · gemma dello Spazio'],
  ['Elixir', 'https://rocciaelixir.com', '#A06BEB', 'RocciaElixir.com · gemma del Potere'],
  ['Karats', 'https://rocciakarats.com', '#FFD23F', 'RocciaKarats.com · gemma della Mente'],
  ['Tech', 'https://rocciatech.com', '#F28C28', 'RocciaTech.com · gemma dell’Anima'],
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
      <div className="foot-stage" aria-hidden="true">
        <span className="foot-word">{BRAND.site}</span>
        <Pile />
      </div>
      <p className="foot-motto foot-motto--sopra">Ogni carta al suo posto. L’ha deciso il nuovo King.</p>
      <div className="foot-bands"><i /><i /><i /><i /><div className="ri"><div className="ri-riga"><p className="ri-nome"><b>©</b><a href="https://rocciaindustries.com/">Roccia Industries</a><span> · proprietà del nuovo King del Rap</span></p><nav className="ri-legali" aria-label="Note legali"><a href="termini.html">Termini</a><a href="privacy.html">Privacy</a></nav></div><ul className="ri-gemme">
          {GEMS.map(([name, href, g, title]) => (
            <li key={name}>
              <a href={href} style={{ '--g': g } as CSSProperties} title={title} {...(name === 'Cards' ? { 'aria-current': 'page' as const } : {})}><i />{name}</a>
            </li>
          ))}
        </ul></div></div>
    </footer>
  )
}
