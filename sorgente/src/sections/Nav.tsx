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
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    const onResize = () => { if (window.innerWidth > 900) setOpen(false) }
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize) }
  }, [open])

  const close = () => setOpen(false)

  return (
    <>
      <header className={`nav${scrolled || open ? ' is-scrolled' : ''}${open ? ' is-open' : ''}`}>
        <div className="nav-bar">
          <a className="nav-brand" href="#top" onClick={close} aria-label="RocciaCards, torna all'inizio">
            <img src={LOGO} alt="" width={32} height={32} />
            <span>RocciaCards.com</span>
          </a>
          <nav className="nav-links" aria-label="Sezioni">
            {LINKS.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
          </nav>
          <div className="nav-actions">
            <a className="nav-cta" href="#compra" onClick={close}>La confezione</a>
            <button
              type="button"
              className="nav-burger"
              aria-expanded={open}
              aria-controls="nav-menu"
              aria-label={open ? 'Chiudi il menu' : 'Apri il menu'}
              onClick={() => setOpen(o => !o)}
            >
              <span /><span />
            </button>
          </div>
        </div>
        <nav id="nav-menu" className="nav-menu" aria-label="Sezioni" hidden={!open}>
          <div className="wrap">
            {LINKS.map(([label, href], i) => (
              <a key={href} href={href} onClick={close}>
                <small>{String(i + 1).padStart(2, '0')}</small>{label}
              </a>
            ))}
          </div>
        </nav>
      </header>
    </>
  )
}
