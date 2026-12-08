import { BRAND, LOGO, PRODUCT } from '../data'
import './Footer.css'

const SECTIONS = [
  ['#carte', 'Le carte'],
  ['#stark', 'Il tema'],
  ['#motore', 'Il motore'],
  ['#gioca', 'Come gioca'],
  ['#lista', 'La lista'],
  ['#compra', 'La confezione'],
] as const

export default function Footer() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot-grid">
          <div className="foot-brand">
            <a className="foot-home" href="#top" aria-label={`${BRAND.site}, torna su`}>
              <span className="foot-logo"><img src={LOGO} alt="" width={44} height={44} /></span>
              <span className="foot-site">{BRAND.site}</span>
            </a>
            <p className="foot-group">Parte di {BRAND.group}</p>
          </div>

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
        </div>

        <div className="foot-bottom">
          <p className="foot-legal">{PRODUCT.legal}</p>
          <p className="foot-status">{PRODUCT.status}</p>
        </div>
      </div>
    </footer>
  )
}
