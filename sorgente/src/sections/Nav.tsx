import { useEffect, useState } from 'react'
import { LOGO } from '../data'
import './Nav.css'

const LINKS = [
  ['Carte', '#carte'],
  ['Il tema', '#stark'],
  ['Il motore', '#motore'],
  ['Come gioca', '#gioca'],
  ['Lista', '#lista'],
] as const

export default function Nav() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <>
      <header className={`nav${scrolled ? ' is-scrolled' : ''}`}>
        <div className="nav-bar">
          <a className="nav-brand" href="#top" aria-label="RocciaCards, torna all'inizio">
            <img src={LOGO} alt="" width={32} height={32} />
            <span>RocciaCards.com</span>
          </a>
          <nav className="nav-links" aria-label="Sezioni">
            {LINKS.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
          </nav>
          <div className="nav-actions">
            <a className="nav-cta" href="#compra">La confezione</a>
            <a className="nav-ig" href="https://www.instagram.com/therealgallo.recs/" target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" /></svg></a>
          </div>
        </div>
      </header>
    </>
  )
}
