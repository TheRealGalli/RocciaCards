import { K, Code } from '../lib/Kinetic'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { D, FX, PLAY, THEME, faces, img } from '../data'
import type { Move } from '../fx/PlayFX'
import SplitText, { type SplitTextEffect } from '../reactbits/SplitText/SplitText'
import DecryptedText from '../reactbits/DecryptedText/DecryptedText'
import { useZoom } from '../lib/zoom'
import './HowItPlays.css'
import { mana } from '../lib/mana'

/* Layer FX (canvas) caricato a parte: solo su desktop e solo quando la sezione si avvicina. */
const PlayFX = lazy(() => import('../fx/PlayFX'))

/* Ingresso del titolo per personaggio (effetti originali di SplitText, React Bits). */
const TITLE_FX: Record<string, SplitTextEffect> = { stark: 'rise', doom: 'flip', hulk: 'pop', thor: 'skew', hydra: 'wave', shield: 'fade', thanos: 'blur', thunderbolts: 'fade', witch: 'wave', cap: 'rise', wakanda: 'wave', quantum: 'rise', ultron: 'fade', kitchen: 'wave' }
const SCRAMBLE: Record<string, string> = { stark: '01<>[]/=', doom: '#=+|/\\', hulk: '#%@X&!', thor: '/\\|^*', hydra: '~S$%=', shield: '+.:#[]', thanos: '*.:+', thunderbolts: '█▓▒░#', witch: '*+x%~', cap: '*+=-/\\', wakanda: '^v<>/\\#', quantum: '·.oO()<>', ultron: '01#!?<>_', kitchen: '()|/\\:.' }
/* Mazzi con uno stile proprio delle cinque fasi: per loro vale l'id del mazzo, non lo stile ereditato dal campo `fx`
   (che continua a valere per hero e motore). L'elenco deve combaciare con FXS in fx/attacks.ts (caricato a parte, qui non importabile). */
const OWN_PLAY = new Set(['cap', 'wakanda', 'quantum', 'ultron', 'kitchen'])


function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target) } }), { threshold: 0.15 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return ref
}

function Fan({ cards, onZoom }: { cards: string[]; onZoom: (s: string) => void }) {
  const c = cards.length
  return (
    <div className="hp-fan" style={{ ['--c' as string]: c }}>
      {cards.map((s, i) => {
        const o = i - (c - 1) / 2
        return (
          <button key={s} type="button" className="hp-card" aria-label={`Ingrandisci ${s.replace(/-/g, ' ')}`} onClick={() => onZoom(s)}
            style={{ ['--i' as string]: i, ['--r' as string]: `${o * 7}deg`, ['--y' as string]: `${Math.abs(o) * 14}px` }}>
            <img className="card-img" src={img(s)} alt="" loading="lazy" draggable={false} />
          </button>
        )
      })}
    </div>
  )
}

function MobileStep({ i }: { i: number }) {
  const zoom = useZoom()
  const ref = useReveal<HTMLLIElement>()
  const p = PLAY[i]
  const open = (s: string) => zoom(faces(s))
  return (
    <li ref={ref} className="hp-m-step hp-rv">
      <span className="hp-m-node" aria-hidden="true" />
      <div className="hp-turn"><span>{String(i + 1).padStart(2, '0')}</span> {p.turn}</div>
      <h3 className="h3 hp-title">{p.title}</h3>
      <p className="hp-text">{mana(p.text)}</p>
      <Fan cards={p.cards} onZoom={open} />
    </li>
  )
}

export default function HowItPlays() {
  const zoom = useZoom()
  const track = useRef<HTMLDivElement>(null)
  const head = useReveal<HTMLDivElement>()
  const [idx, setIdx] = useState(0)
  /* progresso dello scroll: in un ref con scritture di stile dirette (barra, HUD, parola chiave);
     React ri-renderizza solo quando cambia il passo */
  const progRef = useRef(0)
  const fillRef = useRef<HTMLSpanElement>(null)
  const barRef = useRef<HTMLElement>(null)
  const pctRef = useRef<HTMLSpanElement>(null)
  const kwRef = useRef<HTMLDivElement | null>(null)
  const setKw = (el: HTMLDivElement | null) => { kwRef.current = el; if (el) el.style.transform = `translateX(${(-progRef.current * 40).toFixed(2)}%)` }
  const [fxOn, setFxOn] = useState(false)
  const [combo, setCombo] = useState(0)
  /* passo "atterrato": segue idx solo quando resta fermo un attimo, così con lo scroll veloce il lettering
     non riparte a metà a ogni passo ma si risolve una volta sola sul passo finale */
  const [settled, setSettled] = useState(0)
  /* mossa combinata (scroll veloce in avanti su più fasi): durante la mossa nessuna fase è "accesa";
     le carte delle fasi attraversate si raccolgono al centro, il colpo le prende, poi la sezione si posa sull'arrivo */
  type Gather = { s: string; d: number }
  const [move, setMove] = useState<(Move & { cards: Gather[]; key: number }) | null>(null)
  const idxNow = useRef(0)
  const onMove = (m: Move | null) => {
    if (!m) { setMove(null); setSettled(idxNow.current); return }
    setMove(prev => {
      const have = prev?.cards ?? []
      const seen = new Set(have.map(c => c.s))
      const add: Gather[] = []
      for (let k = Math.min(m.from, m.to); k < Math.max(m.from, m.to) && have.length + add.length < 7; k++)
        for (const s2 of PLAY[k]?.cards ?? []) if (!seen.has(s2) && have.length + add.length < 7) { seen.add(s2); add.push({ s: s2, d: -m.at }) }
      return { ...m, cards: [...have, ...add], key: prev?.key ?? Date.now() }
    })
  }
  const view = move ? -1 : idx
  const sticky = useRef<HTMLDivElement>(null)
  const N = PLAY.length
  const id = OWN_PLAY.has(D.id) ? D.id : FX

  /* Il layer FX si monta solo su desktop (la sezione desktop è nascosta sotto i 900px) e quando la traccia è vicina. */
  useEffect(() => {
    const el = track.current
    const mq = window.matchMedia('(min-width: 900px)')
    if (!el) return
    let near = false
    const upd = () => setFxOn(near && mq.matches)
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near = true; upd(); io.disconnect() } }, { rootMargin: '100% 0px' })
    io.observe(el)
    mq.addEventListener('change', upd)
    return () => { io.disconnect(); mq.removeEventListener('change', upd) }
  }, [])

  useEffect(() => {
    if (move || idx === settled) return
    const tm = setTimeout(() => setSettled(idx), 170)
    return () => clearTimeout(tm)
  }, [idx, settled, move])

  useEffect(() => {
    let raf = 0, lastP = -1, lastPct = ''
    const calc = () => {
      raf = 0
      const el = track.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const total = r.height - window.innerHeight
      const p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0
      // lo scroll di tutta la pagina passa di qui: se l'avanzamento non è cambiato non si tocca il DOM (niente stile/layout da rifare)
      if (p === lastP) return
      lastP = p
      progRef.current = p
      if (fillRef.current) fillRef.current.style.transform = `scaleY(${p})`
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`
      const pct = String(Math.round(p * 100)).padStart(3, '0') + '%'
      if (pctRef.current && pct !== lastPct) { lastPct = pct; pctRef.current.textContent = pct }
      if (kwRef.current) kwRef.current.style.transform = `translateX(${(-p * 40).toFixed(2)}%)`
      idxNow.current = Math.min(N - 1, Math.floor(p * N * 0.9999))
      setIdx(idxNow.current)
    }
    const on = () => { if (!raf) raf = requestAnimationFrame(calc) }
    calc()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); if (raf) cancelAnimationFrame(raf) }
  }, [N])

  const open = (s: string) => zoom(faces(s))
  const goTo = (i: number) => {
    const el = track.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY
    const total = el.offsetHeight - window.innerHeight
    if (sticky.current && i !== idxNow.current) sticky.current.dataset.jump = '1'
    window.scrollTo({ top: top + ((i + 0.5) / N) * total, behavior: 'instant' })
  }

  return (
    <section id="gioca" className="section hp">
      <div className="wrap">
        <div ref={head} className="hp-head hp-rv">
          <span className="eyebrow"><Code text="La partita" /></span>
          <h2 className="h2"><K text="Una partita, passo per passo" /></h2>
          <p className="lead">{D.playLead ? <>{mana(D.playLead)} </> : ''}Ecco come si svolge una partita tipo.</p>
        </div>
      </div>

      {/* Desktop: sequenza guidata dallo scroll */}
      <div ref={track} className="hp-track" style={{ height: `${N * 70 + 30}vh` }}>
        <div ref={sticky} className="hp-sticky" data-fx={id} data-super={move ? '' : undefined}>
          {fxOn && <Suspense fallback={null}><PlayFX deck={id} theme={THEME} progRef={progRef} idx={idx} n={N} host={sticky} onCombo={setCombo} onMove={onMove} /></Suspense>}
          <div className="hp-hud" aria-hidden="true">
            <span>RC·FX // {D.hero}</span>
            <span>FASE {String(idx + 1).padStart(2, '0')}/{String(N).padStart(2, '0')}</span>
            <span className="hp-hud-bar"><i ref={barRef} /></span>
            <span ref={pctRef} />
            {combo > 1 && <span key={combo} className="hp-combo">COMBO <b>×{combo}</b></span>}
          </div>
          <div className="hp-kw" aria-hidden="true">
            <div key={settled} ref={setKw} className="hp-kw-in">
              {[0, 1, 2].map(k => <span key={k}>{PLAY[settled].title} <b>/</b> {PLAY[settled].turn} <b>/</b> </span>)}
            </div>
          </div>
          <div className="wrap hp-grid">
            <div className="hp-left">
              <div className="hp-rail" aria-label="Avanzamento">
                <span className="hp-rail-line" />
                <span ref={fillRef} className="hp-rail-fill" />
                {PLAY.map((p, i) => (
                  <button key={p.turn} type="button" className={'hp-node' + (i <= idx ? ' on' : '') + (i === idx ? ' cur' : '')}
                    style={{ top: `${(i / (N - 1)) * 100}%` }} aria-label={`Vai a: ${p.title}`} aria-current={i === idx ? 'step' : undefined} onClick={() => goTo(i)}>
                    <span>{String(i + 1).padStart(2, '0')}</span>
                  </button>
                ))}
              </div>
              <div className="hp-texts">
                {move && (
                  <div key={move.key} className="hp-txt on hp-sup" aria-hidden="true">
                    <div className="hp-turn">FASI {String(move.from + 1).padStart(2, '0')} → {String(move.to + 1).padStart(2, '0')}</div>
                    <div className="hp-sup-big">{move.n > 1 ? <>COMBO <b>×{move.n}</b></> : 'COLPO CARICO'}</div>
                  </div>
                )}
                {PLAY.map((p, i) => (
                  <div key={p.turn} className={'hp-txt' + (i === view ? ' on' : '') + (i === view && i !== settled ? ' skim' : '')} aria-hidden={i !== view}>
                    <div className="hp-turn">
                      <span className="hp-step">{String(i + 1).padStart(2, '0')}</span>
                      {i === view && i === settled ? <DecryptedText key={'d' + idx} text={p.turn} animateOn="view" sequential revealDirection="start" speed={38} characters={SCRAMBLE[id] ?? SCRAMBLE.stark} /> : p.turn}
                    </div>
                    <h3 className="hp-big">
                      {i === view && i === settled ? <SplitText key={'s' + idx} text={p.title} tag="span" trigger="load" splitType="chars" effect={TITLE_FX[id] ?? 'rise'} mask={id !== 'thanos' && id !== 'shield'} delay={26} duration={0.8} textAlign="left" /> : p.title}
                    </h3>
                    <p className="hp-text">{mana(p.text)}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="hp-right">
              {move && (
                <div key={move.key} className="hp-gather" aria-hidden="true" style={{ ['--gn' as string]: move.cards.length }}>
                  {move.cards.map((c, k) => (
                    <img key={c.s} className="card-img" src={img(c.s)} alt="" draggable={false}
                      style={{ ['--k' as string]: k, ['--gx' as string]: `${((k * 37) % 7 - 3) * 70}px`, ['--gy' as string]: `${((k * 53) % 5 - 2) * 60}px`, animationDelay: `${c.d}s` }} />
                  ))}
                </div>
              )}
              {PLAY.map((p, i) => (
                <div key={p.turn} className={'hp-stage' + (i === view ? ' on' : '')} aria-hidden={i !== view}>
                  <Fan cards={p.cards} onZoom={open} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile: passi in colonna */}
      <div className="wrap hp-mobile">
        <ol className="hp-m-list">{PLAY.map((_, i) => <MobileStep key={i} i={i} />)}</ol>
      </div>
    </section>
  )
}
