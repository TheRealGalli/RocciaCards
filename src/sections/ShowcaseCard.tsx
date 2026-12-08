/* Carta grande della vetrina: inclinazione 3D che segue il puntatore, riflesso mobile, foil leggero, flip 3D per le carte a due facce. */
import { useEffect, useRef, type PointerEvent } from 'react'
import { img } from '../data'

type Props = { front: string; back?: string; flipped: boolean; label: string; onOpen: () => void; still?: boolean }

function Face({ slug, side }: { slug: string; side: 'front' | 'back' }) {
  return (
    <span className={`scc-face scc-${side}`}>
      <img className="scc-img" src={img(slug)} alt="" width={488} height={680} loading="lazy" decoding="async" draggable={false} />
      <span className="scc-foil" aria-hidden="true" />
      <span className="scc-glare" aria-hidden="true" />
    </span>
  )
}

export default function ShowcaseCard({ front, back, flipped, label, onOpen, still }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const raf = useRef(0)
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const apply = (x: number, y: number, on: boolean) => {
    const el = ref.current
    if (!el) return
    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(() => {
      el.style.setProperty('--px', x.toFixed(3))
      el.style.setProperty('--py', y.toFixed(3))
      el.style.setProperty('--on', on ? '1' : '0')
      el.dataset.active = on ? 'true' : 'false'
    })
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (still) return
    const r = e.currentTarget.getBoundingClientRect()
    apply(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)), true)
  }
  const leave = () => apply(0.5, 0.5, false)

  return (
    <div ref={ref} className="scc" onPointerMove={move} onPointerEnter={move} onPointerLeave={leave} onPointerCancel={leave}>
      <div className="scc-tilt">
        <button type="button" className="scc-flip" data-flipped={flipped && !!back} onClick={onOpen} aria-label={label}>
          <Face slug={front} side="front" />
          {back && <Face slug={back} side="back" />}
        </button>
      </div>
    </div>
  )
}
