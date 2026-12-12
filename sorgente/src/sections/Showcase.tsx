import { K, Code } from '../lib/Kinetic'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'motion/react'
import { D, STARS, img } from '../data'
import { useZoom } from '../lib/zoom'
import ShowcaseCard from './ShowcaseCard'
import './Showcase.css'
import { mana } from '../lib/mana'

const EASE = [0.2, 0.8, 0.2, 1] as const
const pad = (n: number) => String(n).padStart(2, '0')

const group: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.08 } } }
const rise: Variants = { hidden: { opacity: 0, y: 26 }, show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE } } }
const railGroup: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.15 } } }

export default function Showcase() {
  const [idx, setIdx] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const reduce = useReducedMotion() ?? false
  const zoom = useZoom()
  const railRef = useRef<HTMLDivElement>(null)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const mounted = useRef(false)

  const star = STARS[idx]
  const [faceFront, faceBack] = star.name.split(' // ')

  // Carta a due facce: appena selezionata si gira da sola una volta, per mostrare l'armatura.
  useEffect(() => {
    setFlipped(false)
    if (!star.back) return
    const t = window.setTimeout(() => setFlipped(true), reduce ? 300 : 1400)
    return () => window.clearTimeout(t)
  }, [idx, star.back, reduce])

  // Precarica il retro, così il flip non mostra una faccia vuota.
  useEffect(() => { STARS.forEach(s => { if (s.back) new Image().src = img(s.back) }) }, [])

  // Tiene la miniatura attiva visibile nella barra (solo scroll orizzontale, mai la pagina).
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return }
    const rail = railRef.current, el = tabs.current[idx]
    if (!rail || !el || rail.scrollWidth <= rail.clientWidth) return
    const left = el.offsetLeft - (rail.clientWidth - el.offsetWidth) / 2
    rail.scrollTo({ left, behavior: reduce ? 'auto' : 'smooth' })
  }, [idx, reduce])

  const select = (i: number, focus = false) => {
    const n = (i + STARS.length) % STARS.length
    setIdx(n)
    if (focus) tabs.current[n]?.focus({ preventScroll: true })
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const k = e.key
    if (k === 'ArrowRight' || k === 'ArrowDown') select(idx + 1, true)
    else if (k === 'ArrowLeft' || k === 'ArrowUp') select(idx - 1, true)
    else if (k === 'Home') select(0, true)
    else if (k === 'End') select(STARS.length - 1, true)
    else return
    e.preventDefault()
  }

  const open = () => zoom(star.back ? [star.slug, star.back] : [star.slug])
  const visibleName = star.back ? (flipped ? faceBack : faceFront) : star.name
  const enter = reduce ? false : 'hidden'

  return (
    <section id="carte" className="section sc" aria-labelledby="sc-title">
      <div className="wrap">
        <motion.header className="sc-head" variants={group} initial={enter} whileInView="show" viewport={{ once: true, amount: 0.4 }}>
          <motion.p className="eyebrow" variants={rise}><Code text="Le carte" /></motion.p>
          <motion.h2 id="sc-title" className="h2" variants={rise}><K text="Le carte" /> <span className="sc-accent"><K text="da tenere in mano" /></span></motion.h2>
          <motion.p className="lead" variants={rise}>Le più belle del mazzo, una alla volta. Muovi il puntatore sulla carta per vederne i riflessi, cliccala per ingrandirla.</motion.p>
        </motion.header>

        <motion.div
          className="sc-stage" id="sc-panel" role="tabpanel" aria-labelledby={`sc-tab-${idx}`}
          variants={rise} initial={enter} whileInView="show" viewport={{ once: true, amount: 0.25 }}
        >
          <div className="sc-visual">
            <span className="sc-serial" aria-hidden="true">N.{pad(idx + 1)} <i>/</i> {pad(STARS.length)}</span>
            <div className="sc-cardbox">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={star.slug} className="sc-cardanim"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, rotateY: -14, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, rotateY: 0, scale: 1 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, rotateY: 10, scale: 0.97 }}
                  transition={{ duration: reduce ? 0.01 : 0.45, ease: EASE }}
                >
                  <ShowcaseCard
                    front={star.slug} back={star.back} flipped={flipped} still={reduce}
                    label={`Ingrandisci ${star.name}`} onOpen={open}
                  />
                </motion.div>
              </AnimatePresence>
            </div>
            {star.back ? (
              <button type="button" className="sc-flipbtn" onClick={() => setFlipped(f => !f)} aria-pressed={flipped}>
                <span className="sc-flipicon" aria-hidden="true" />
                Gira la carta
                <span className="sc-flipside">{flipped ? 'retro' : 'fronte'}</span>
              </button>
            ) : (
              <p className="sc-hint" aria-hidden="true">Clicca per ingrandire</p>
            )}
          </div>

          <div className="sc-info" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={star.slug}
                initial={{ opacity: 0, y: reduce ? 0 : 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reduce ? 0 : -10 }}
                transition={{ duration: reduce ? 0.01 : 0.38, ease: EASE }}
              >
                <p className="sc-role">{star.role}</p>
                <h3 className="sc-name">
                  {star.back ? <>{faceFront}<span className="sc-slash"> // </span><span className="sc-name-back">{faceBack}</span></> : star.name}
                </h3>
                <div className="sc-chips">
                  <span className="chip sc-chip-copies">{star.copies ? `×${star.copies} nel mazzo` : 'Pedina'}</span>
                  {star.back && <span className="chip sc-chip-dfc">Doppia faccia</span>}
                </div>
                {star.back && (
                  <p className="sc-face">
                    <span className="sc-face-dot" aria-hidden="true" />
                    In vista: <strong>{visibleName}</strong>
                  </p>
                )}
                <p className="sc-text">{mana(star.text)}</p>
                {star.quote && (
                  <figure className="sc-quote">
                    <blockquote lang="en">{star.quote}</blockquote>
                    {star.by && <figcaption>{star.by}</figcaption>}
                  </figure>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>

        <motion.div
          ref={railRef} className="sc-rail" role="tablist" aria-label="Scegli una carta" onKeyDown={onKey}
          variants={railGroup} initial={enter} whileInView="show" viewport={{ once: true, amount: 0.2 }}
        >
          {/* due righe centrate: metà sopra, metà sotto; se sono dispari quella in più va sotto. Sul telefono le righe si sciolgono nella striscia che scorre */}
          {[STARS.slice(0, Math.floor(STARS.length / 2)), STARS.slice(Math.floor(STARS.length / 2))].map((row, r) => (
            <div className="sc-row" key={r}>
              {row.map((s, k) => {
                const i = r ? Math.floor(STARS.length / 2) + k : k
                return (
                  <motion.button
                    key={s.slug} variants={rise} type="button" role="tab" id={`sc-tab-${i}`}
                    ref={el => { tabs.current[i] = el }}
                    className="sc-thumb" aria-selected={i === idx} aria-controls="sc-panel" tabIndex={i === idx ? 0 : -1}
                    aria-label={s.name.replace(' // ', ', ')} onClick={() => select(i)}
                  >
                    <img src={img(s.slug)} alt="" width={488} height={680} loading="lazy" draggable={false} />
                    <span className="sc-thumb-n" aria-hidden="true">{pad(i + 1)}</span>
                  </motion.button>
                )
              })}
            </div>
          ))}
        </motion.div>
        <div className="m-only m-how">
          <h3>Come vince</h3>
          {D.engine.panels.map((p, i) => (
            <div key={p.t} className="m-how-step"><b>{String(i + 1).padStart(2, '0')}</b><div><strong>{p.t}</strong><span>{mana(p.d)}</span></div></div>
          ))}
        </div>
      </div>
    </section>
  )
}
