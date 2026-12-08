import { BRAND, LOGO } from '../data'
import './Footer.css'

const SECTIONS = [
  ['#carte', 'Le carte'],
  ['#stark', 'Il tema'],
  ['#motore', 'Il motore'],
  ['#gioca', 'Come gioca'],
  ['#lista', 'La lista'],
  ['#compra', 'La confezione'],
] as const

const LEGAL = [
  ['termini.html', 'Termini di servizio'],
  ['privacy.html', 'Privacy policy'],
] as const

/* Mascotte RocciaCards: una carta con la spada del logo, disegnata a pixel (1 unità = 1 pixel del disegno).
   Disegno originale. Due fotogrammi di passo (gruppi .a e .b) alternati in CSS. */
function Mascot() {
  const ink = '#0B1020', paper = '#F3F5F9', blue = '#4DB8F5', deep = '#2F8FD0', steel = '#DDE6F2'
  return (
    <svg className="foot-mascot" viewBox="0 0 22 21" shapeRendering="crispEdges" aria-hidden="true">
      <g className="foot-mascot-body">
        {/* spada, tenuta in diagonale */}
        {[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x={15 + i} y={6 - i} width="1" height="1" fill={paper} />)}
        {[0, 1, 2, 3, 4].map(i => <rect key={i} x={15 + i} y={5 - i} width="1" height="1" fill={steel} />)}
        <rect x="13" y="5" width="1" height="1" fill={steel} /><rect x="16" y="8" width="1" height="1" fill={steel} />
        <rect x="14" y="6" width="1" height="1" fill={steel} /><rect x="15" y="7" width="1" height="1" fill={steel} />
        <rect x="13" y="7" width="2" height="2" fill={paper} />
        {/* la carta */}
        <rect x="2" y="1" width="10" height="14" fill={paper} />
        <rect x="3" y="2" width="8" height="12" fill={blue} />
        <rect x="3" y="11" width="8" height="3" fill={deep} />
        {/* occhi, guardano avanti */}
        <rect x="6" y="5" width="1" height="2" fill={ink} /><rect x="9" y="5" width="1" height="2" fill={ink} />
        {/* seme al centro */}
        <rect x="7" y="9" width="1" height="3" fill={paper} /><rect x="6" y="10" width="3" height="1" fill={paper} />
      </g>
      <g className="foot-mascot-a" fill={paper}>
        <rect x="4" y="16" width="2" height="4" /><rect x="4" y="20" width="3" height="1" />
        <rect x="8" y="16" width="2" height="2" /><rect x="9" y="18" width="3" height="1" />
      </g>
      <g className="foot-mascot-b" fill={paper}>
        <rect x="4" y="16" width="2" height="2" /><rect x="5" y="18" width="3" height="1" />
        <rect x="8" y="16" width="2" height="4" /><rect x="8" y="20" width="3" height="1" />
      </g>
    </svg>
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

          <nav className="foot-col" aria-label={BRAND.group}>
            <p className="foot-head">{BRAND.group}</p>
            <ul>
              {BRAND.family.map(([name, href]) => {
                const external = href.startsWith('http')
                return (
                  <li key={name}>
                    <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : { 'aria-current': 'page' as const })}>
                      {name}{external && <span className="foot-ext" aria-hidden="true"> ↗</span>}
                    </a>
                  </li>
                )
              })}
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
        <span className="foot-walk"><Mascot /></span>
      </div>
      <div className="foot-bands" aria-hidden="true"><i /><i /><i /><i /></div>
    </footer>
  )
}
