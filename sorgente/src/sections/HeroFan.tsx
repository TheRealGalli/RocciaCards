import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { D, faces, img } from '../data'
import { useZoom } from '../lib/zoom'


/* i = posizione nel ventaglio (0 = centro) */
const POS = [-2, -1, 0, 1, 2]

const ORDER = [0, -1, 1, -2, 2] // ordine di apertura: prima il centro

export default function HeroFan() {
  const FAN = D.fan.map((s, k) => ({ slug: s, name: s.replace(/-/g, ' '), i: POS[k] })).sort((a, b) => Math.abs(b.i) - Math.abs(a.i))
  const zoom = useZoom()
  const rigRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const t = window.setTimeout(() => setOpen(true), 380)
    return () => window.clearTimeout(t)
  }, [])

  useEffect(() => {
    const rig = rigRef.current
    if (!rig) return
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0
    let tx = 0, ty = 0, x = 0, y = 0
    const step = () => {
      x += (tx - x) * 0.08
      y += (ty - y) * 0.08
      rig.style.setProperty('--px', x.toFixed(4))
      rig.style.setProperty('--py', y.toFixed(4))
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(step) : 0
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(step) }
    // hero fuori schermo: il puntatore non muove nulla (niente stile ricalcolato per un ventaglio che non si vede)
    let near = true
    const io = new IntersectionObserver(([e]) => { near = e.isIntersecting })
    io.observe(rig)
    const onMove = (e: PointerEvent) => {
      if (!near || !fine.matches || reduce.matches) return
      tx = (e.clientX / window.innerWidth) * 2 - 1
      ty = (e.clientY / window.innerHeight) * 2 - 1
      kick()
    }
    const onLeave = () => { tx = 0; ty = 0; kick() }
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return (
    <div className={`hero-fan${open ? ' is-open' : ''}`}>
      <div className="hero-fan-glow" aria-hidden="true" />
      <div className="hero-fan-rig" ref={rigRef}>
        {FAN.map(c => (
          <button
            key={c.slug}
            type="button"
            className={`hero-card${c.i === 0 ? ' is-center' : ''}`}
            style={{ '--i': c.i, '--a': Math.abs(c.i), '--o': ORDER.indexOf(c.i) } as CSSProperties}
            aria-label={`Ingrandisci ${c.name}`}
            onClick={() => zoom(faces(c.slug))}
          >
            <span className="hero-card-float">
              <span className="hero-card-tilt">
                <img className="card-img" src={img(c.slug)} alt={c.name} width={488} height={680} loading="eager" decoding="async" fetchPriority="high" />
                <span className="hero-card-sheen" aria-hidden="true" />
              </span>
            </span>
          </button>
        ))}
      </div>
      <span className="hero-fan-tag hero-fan-tag--tl" aria-hidden="true">{D.hero}</span>
      <span className="hero-fan-tag hero-fan-tag--br" aria-hidden="true">SET MSH</span>
    </div>
  )
}
