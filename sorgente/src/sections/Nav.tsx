import { useEffect, useState, type MouseEvent } from 'react'
import { LOGO } from '../data'
import { loadArena, openArena } from '../arena/route'
import './Nav.css'

/* marchio dell'Arena: due lame incrociate su uno scudo, stesso tratto delle icone del sito */
export function ArenaMark({ size = 18 }: { size?: number }) {
  return (
    <svg className="nav-arena-ico" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <path d="M12 2.6 20 5.4v6.1c0 4.6-3.3 8.3-8 9.9-4.7-1.6-8-5.3-8-9.9V5.4z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8 7.5l8 8M16 7.5l-8 8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="square" />
      <path d="M7 13.2l3.8 3.8M17 13.2l-3.8 3.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  )
}
const goArena = (e: MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); openArena() }
const warmArena = () => { loadArena().catch(() => {}) }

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
            <a className="nav-arena" href="?arena" onClick={goArena} onPointerEnter={warmArena} onFocus={warmArena} title="Arena: gioca una partita contro il bot"><ArenaMark /><span>Arena</span></a>
            {LINKS.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
          </nav>
          <div className="nav-actions">
            <a className="nav-arena nav-arena--m" href="?arena" onClick={goArena} onTouchStart={warmArena} aria-label="Arena: gioca contro il bot"><ArenaMark size={20} /><span>Arena</span></a>
            <a className="nav-cta" href="#compra">La confezione</a>
            <a className="nav-ig" href="https://www.instagram.com/therealgallo.recs/" target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" /></svg></a>
          </div>
        </div>
      </header>
    </>
  )
}
