/* "Il motore": riproduttore di scene guidato dallo scroll.
   - lo scroll fissa una battuta obiettivo T; la testina P la insegue nel tempo (mai ferma a metà di un'animazione)
   - se lo scroll corre, la testina accelera: le battute si concatenano in sequenza con scie e linee di velocità
   - tornando indietro la scena si riavvolge (ogni stato è funzione pura di P)
   Il loop gira solo con la sezione in vista e la scheda attiva; con mode="static" mostra lo stato finale di ogni scena. */
import { startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { D, FX, faces, img } from '../data'
import { useZoom } from '../lib/zoom'
import { flushSync } from 'react-dom'
import type { Scene } from '../decks/types'
import Board, { BACK, type BoardApi } from './EngineBoard'
import { actDur, fallbackScene, prepScene, type Act, type Prep } from './engineModel'
import { Letters, Words } from './engineTheme'
import { mana } from '../lib/mana'

const c01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const eo = (t: number) => 1 - (1 - t) ** 3
const pad = (n: number) => String(n).padStart(2, '0')

const CAP: Record<Act['do'], (a: Act) => string> = {
  enter: () => 'Entra in campo', tap: () => 'Si tappa', counter: a => `+${(a as { n: number }).n} segnalini +1/+1`, buff: a => (a as { text: string }).text,
  hit: a => `${(a as { n: number }).n} danni`, life: a => { const n = (a as { n: number }).n; return n >= 0 ? `+${n} vita` : `${n} vita` },
  draw: a => `Pesca ${(a as { n: number }).n}`, token: a => `${(a as { u: string[] }).u.length} pedin${(a as { u: string[] }).u.length > 1 ? 'e' : 'a'}`,
  destroy: a => ((a as { flip?: string }).flip ? 'Si trasforma' : 'Lascia il campo'), copy: () => 'Copiata', mana: a => `+${(a as { n: number }).n} mana`,
  turn: a => { const t = a as Extract<Act, { do: 'turn' }>; return t.who === 'opp' ? 'Turno avversario' : `Turno ${t.n}: tocca a noi` },
  land: a => ((a as { who: string }).who === 'opp' ? 'L\'avversario gioca una terra' : 'Giochiamo una terra'),
  cast: a => { const c = a as Extract<Act, { do: 'cast' }>; if (c.reveal) return c.who === 'opp' ? 'L\'avversario la mostra' : 'La mostriamo dalla mano'; return `${c.who === 'opp' ? 'L\'avversario lancia' : 'Lanciamo'}${c.cost ? ` · ${c.cost} mana` : ''}` },
  pay: a => `Paga ${(a as { n: number }).n} mana`, attack: () => 'Attacca', block: () => 'Blocca', untap: () => 'Si stappa', bin: () => 'Risolta: al cimitero',
}
const caption = (a?: Act) => (a ? a.note ?? CAP[a.do](a) : '')

export function usePreps(): Prep[] {
  return useMemo(() => {
    const E = D.engine
    const raw: Scene[] = Array.isArray(E.scenes) && E.scenes.length ? E.scenes : [fallbackScene(E)]
    const out = raw.slice(0, 4).map((s, i) => { try { return prepScene(s, i) } catch { return null } }).filter((p): p is Prep => !!p)
    return out.length ? out : [prepScene(fallbackScene(E))!].filter(Boolean)
  }, [])
}

export default function EnginePlayer({ mode }: { mode: 'scroll' | 'static' }) {
  const preps = usePreps()
  return mode === 'scroll' ? <ScrollPlayer preps={preps} /> : <StaticScenes preps={preps} />
}

function ScrollPlayer({ preps }: { preps: Prep[] }) {
  const zoom = useZoom()
  const onZoom = useRef((s: string) => zoom(faces(s))).current
  const starts = useMemo(() => preps.reduce<number[]>((a, p, i) => (a.push(i ? a[i - 1] + preps[i - 1].len : 0), a), []), [preps])
  const B = starts[starts.length - 1] + preps[preps.length - 1].len
  const track = useRef<HTMLDivElement>(null)
  const sticky = useRef<HTMLDivElement>(null)
  const board = useRef<BoardApi>(null)
  const speed = useRef<HTMLDivElement>(null)
  const combo = useRef<HTMLSpanElement>(null)
  const res = useRef<HTMLDivElement>(null)
  const paint = useRef<() => void>(() => {})
  const jump = useRef<number | null>(null)
  // la dimostrazione parte solo a richiesta: finché è spenta la sezione è alta una schermata e si scorre oltre
  const [on, setOn] = useState(false)
  const [launch, setLaunch] = useState(false)
  const onRef = useRef(false)
  const glide = useRef(0)
  // allinea la sezione allo schermo con uno scorrimento breve e nostro (non dipende dallo scroll morbido del browser)
  const align = (ms: number) => {
    const el = track.current
    if (!el) return
    cancelAnimationFrame(glide.current)
    const y0 = window.scrollY, y1 = el.getBoundingClientRect().top + y0 + 2, t0 = performance.now()
    if (Math.abs(y1 - y0) < 2 || !ms) { window.scrollTo({ top: y1, behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); return }
    const stopGlide = () => cancelAnimationFrame(glide.current)
    window.addEventListener('wheel', stopGlide, { once: true, passive: true }); window.addEventListener('touchstart', stopGlide, { once: true, passive: true })
    const f = (now: number) => {
      const k = c01((now - t0) / ms)
      window.scrollTo({ top: y0 + (y1 - y0) * eo(k), behavior: 'instant' })
      if (k < 1) glide.current = requestAnimationFrame(f)
      else { window.removeEventListener('wheel', stopGlide); window.removeEventListener('touchstart', stopGlide) }
    }
    glide.current = requestAnimationFrame(f)
  }
  const start = () => {
    if (onRef.current) return
    onRef.current = true; setOn(true); setLaunch(true)
    setTimeout(() => setLaunch(false), 1100)
    requestAnimationFrame(() => align(520))
  }
  const stop = () => {
    onRef.current = false; setOn(false); jump.current = 1
    align(0)
  }
  // demo già vista e superata (la sezione è tutta sopra lo schermo): si richiude da sola, così tornando su la pagina scorre normale.
  // La sezione si accorcia sopra di noi: lo scorrimento viene corretto della stessa misura, quindi a schermo non si muove niente.
  const leave = () => {
    const el = track.current
    if (!el || !onRef.current) return
    cancelAnimationFrame(glide.current)
    // l'ancoraggio automatico del browser è sospeso per un frame: la correzione la facciamo noi, una volta sola
    const root = document.documentElement.style
    root.overflowAnchor = 'none'
    const b0 = el.getBoundingClientRect().bottom
    onRef.current = false; jump.current = 1
    flushSync(() => setOn(false))
    const d = el.getBoundingClientRect().bottom - b0
    if (d) window.scrollBy({ top: d, behavior: 'instant' })
    requestAnimationFrame(() => requestAnimationFrame(() => { root.overflowAnchor = '' }))
  }
  const leaveRef = useRef(leave); leaveRef.current = leave
  useEffect(() => () => cancelAnimationFrame(glide.current), [])
  const [cur, setCur] = useState({ s: 0, b: 0 })
  const prep = preps[cur.s]

  useEffect(() => {
    const tr = track.current, st = sticky.current
    if (!tr || !st) return
    let P = 1, T = 1, raf = 0, vis = false, last = 0, first = true
    let rateS = 0, chain = 0, lastAct = -1, gear = 1, hold = 0, resV = '', spdV = ''
    let cs = 0, cb = 0

    const sceneOf = (p: number) => { let s = 0; while (s < preps.length - 1 && p > starts[s] + preps[s].len) s++; return s }
    const durAt = (p: number, dir: number) => {
      const g = dir > 0 ? Math.floor(p) : Math.ceil(p) - 1
      const s = sceneOf(g + 0.5), b = g - starts[s], pr = preps[s]
      return b <= 0 ? actDur(undefined, 'intro') : b >= pr.len - 1 ? actDur(undefined, 'result') : actDur(pr.acts[b - 1], 'act')
    }
    const measure = () => {
      const r = tr.getBoundingClientRect(), tot = r.height - window.innerHeight
      const p = tot > 0 ? c01(-r.top / tot) : 0
      // spenta, o appena avviata: il tavolo mostra già la situazione di partenza della prima scena (mai vuoto)
      T = !onRef.current ? 1 : Math.max(1, Math.min(B, Math.floor(p * B * 0.9999) + 1))
    }
    const draw = (fast: number) => {
      const s = sceneOf(P), local = P - starts[s], pr = preps[s]
      const b = Math.max(0, Math.min(pr.len - 1, Math.ceil(local) - 1))
      // didascalia e avanzamento: aggiornamento React a bassa priorità, mai nel frame che fa partire la mossa
      if (s !== cs || b !== cb) { const sceneChange = s !== cs; cs = s; cb = b; if (sceneChange) setCur({ s, b }); else startTransition(() => setCur({ s, b })) }
      const busy = board.current?.apply(local, { fast }) ?? false
      const lr = c01(local - (pr.len - 1)), e = eo(c01(lr / 0.45))
      const rv = res.current
      if (rv) {
        const v = (Math.round(Math.min(1, lr * 3) * 1000) / 1000) + '|' + (1.6 - 0.6 * e).toFixed(3)
        if (v !== resV) { resV = v; const [o, k] = v.split('|'); rv.style.opacity = o; rv.style.transform = `translate(-50%,-50%) rotate(-2.5deg) scale(${k})` }
      }
      return busy
    }
    paint.current = () => { draw(0) }

    const tick = (now: number) => {
      raf = 0
      if (!vis || document.hidden) return
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016)
      last = now
      const dist = T - P, ad = Math.abs(dist)
      let rate = 0
      if (ad > 1e-4) {
        const dir = Math.sign(dist)
        // a battute: ogni mossa si gioca intera a velocità costante; la marcia cambia solo tra una mossa e l'altra
        rate = dir < 0 ? 2.6 : gear
        if (hold > 0) hold -= dt
        else {
          const edge = dir > 0 ? Math.floor(P + 1e-6) + 1 : Math.ceil(P - 1e-6) - 1
          P += dir * Math.min(ad, (rate * dt) / durAt(P, dir))
          if (dir > 0 ? P >= edge - 1e-6 : P <= edge + 1e-6) {
            P = edge
            let rem = Math.abs(T - P)
            // salto lungo: se la meta è due o più scene avanti non si corre attraverso tutto, si riparte dall'inizio della scena d'arrivo
            if (dir > 0) { const sT = sceneOf(T - 0.5); if (sT - sceneOf(P + 0.5) >= 2) { P = starts[sT]; rem = Math.abs(T - P) } }
            gear = rem <= 1.05 ? 1 : rem <= 3 ? 1.4 : 1.9
            // il risultato si timbra sempre a velocità piena e resta fermo, ben leggibile, prima della scena dopo
            if (starts.some((st0, i) => edge === st0 + preps[i].len - 1)) gear = 1
            const sceneEnd = starts.some((st0, i) => edge === st0 + preps[i].len)
            if (dir > 0 && rem > 1e-4) hold = sceneEnd ? 1.25 : gear > 1 ? 0.08 : 0.16   // respiro tra due mosse
            // mossa finita e la rotella gira ancora nello stesso verso: parte la successiva
            if (rem <= 1e-4 && pinned() && wDir === dir && now - wLast < 170 && now - wStart > 380 && wAbs >= Math.max(4, wPeak * 0.6) && stepTo(P + dir)) hold = sceneEnd ? 0.5 : 0.1
          }
        }
      }
      rateS += (rate - rateS) * 0.12
      const fast = c01((rateS - 1.15) / 1.1)
      // catena: quante battute passano mentre si corre
      const g = Math.floor(P)
      if (g !== lastAct) { if (fast > 0.25) chain++; lastAct = g }
      if (fast < 0.05) chain = 0
      const sv = String(Math.round(fast * 50) / 50)
      if (speed.current && sv !== spdV) { spdV = sv; speed.current.style.opacity = sv }
      if (combo.current) {
        const cb = combo.current, t = chain > 1 ? `×${chain}` : ''
        if (cb.textContent !== t) { cb.textContent = t; cb.classList.remove('is-pop'); if (t) { void cb.offsetWidth; cb.classList.add('is-pop') } }
        cb.style.opacity = chain > 1 ? '1' : '0'
      }
      st.classList.toggle('is-fast', fast > 0.2)
      const busy = draw(fast)
      const moving = ad > 1e-4 || rateS > 0.02 || busy
      if (moving) raf = requestAnimationFrame(tick)
      else last = 0
    }
    /* Rotella e trackpad: un gesto = una mossa. La posizione di scorrimento segue la mossa, non il contrario,
       così un colpo con inerzia non ne salta due o tre. Barra di scorrimento, tastiera e tocco restano come prima. */
    let wLast = -1e9, wAbs = 0, wDir = 0, wPeak = 0, wStart = 0, wPass = false
    const pinned = () => { if (!onRef.current) return false; const r = tr.getBoundingClientRect(); return r.top <= 1 && r.bottom >= window.innerHeight - 1 }
    const stepTo = (n: number) => {
      const t = Math.round(n)
      if (t < 1 || t > B) return false
      const tot = tr.offsetHeight - window.innerHeight
      T = t
      window.scrollTo({ top: tr.getBoundingClientRect().top + window.scrollY + ((t - 0.5) / B) * tot, behavior: 'instant' })
      kick()
      return true
    }
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !pinned()) { wPass = false; return }
      const now = performance.now(), dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1), abs = Math.abs(dy), dir = Math.sign(dy)
      if (!dir) return
      // gesto nuovo: dopo una pausa, a verso invertito, o con spinta che cresce (la coda d'inerzia invece cala sempre)
      const fresh = now - wLast > 90 || dir !== wDir || abs > wAbs * 1.35 + 3
      wLast = now; wAbs = abs; wDir = dir
      // picco del gesto: la coda d'inerzia scende sotto, chi sta ancora scorrendo resta vicino
      wPeak = fresh ? abs : Math.max(wPeak, abs)
      if (fresh) wStart = now
      if (fresh) wPass = false
      if (wPass) return
      const idle = Math.abs(T - P) < 1e-3
      const out = dir > 0 ? T >= B : T <= 1
      // in fondo (o in cima) e fermi: un gesto nuovo esce dalla dimostrazione con lo scorrimento normale
      if (out && idle) { if (fresh) { wPass = true; return } e.preventDefault(); return }
      e.preventDefault()
      if (fresh && abs >= 2 && (idle || Math.sign(T - P) !== dir)) stepTo((idle ? T : dir > 0 ? Math.floor(P) : Math.ceil(P)) + (idle ? dir : dir > 0 ? 1 : -1))
    }
    const kick = () => { if (vis && !document.hidden && !raf) raf = requestAnimationFrame(tick) }
    // lontano dallo schermo e spento: nessuna misura a ogni scroll della pagina (al rientro ci pensa l'osservatore)
    const onScroll = () => { if (!vis && !onRef.current) return; if (onRef.current && tr.getBoundingClientRect().bottom < -40) { leaveRef.current(); return } measure(); if (jump.current != null) { P = jump.current; jump.current = null; gear = 1; hold = 0; first = false } if (first && vis) { first = false; if (Math.abs(T - P) > 3) P = Math.max(0, T - 1) } kick() }
    const io = new IntersectionObserver(([en]) => { vis = en.isIntersecting; if (vis) { first = true; gear = 1; hold = 0; preload(); onScroll() } else if (raf) { cancelAnimationFrame(raf); raf = 0; last = 0 } }, { rootMargin: '200px 0px' })
    io.observe(tr)
    // immagini di tutte le scene, scaricate quando la sezione si avvicina
    let pre = false
    const keep: HTMLImageElement[] = []   // tiene vive le immagini decodificate
    // ...e già decodificate, così il montaggio di una scena non decodifica nel frame della mossa
    const preload = () => {
      if (pre) return
      pre = true
      const urls = new Set([BACK]); preps.forEach(p => p.units.forEach(u => urls.add(img(u.slug))))
      urls.forEach(u => { const im = new Image(); im.decoding = 'async'; im.src = u; im.decode?.().catch(() => {}); keep.push(im) })
    }
    const onVis = () => { if (!document.hidden) { last = 0; kick() } }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    window.addEventListener('wheel', onWheel, { passive: false })
    document.addEventListener('visibilitychange', onVis)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      io.disconnect()
      window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll)
      window.removeEventListener('wheel', onWheel)
      document.removeEventListener('visibilitychange', onVis)
      paint.current = () => {}
    }
  }, [preps, starts, B])

  // nuova scena montata: dipinge subito lo stato corrente, prima del frame
  useLayoutEffect(() => { paint.current() }, [cur.s])

  const goTo = (s: number) => {
    const el = track.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY, tot = el.offsetHeight - window.innerHeight
    // tasto di scena: si va dritti all'inizio di quella scena, senza attraversare le altre
    jump.current = starts[s] + 1e-3
    window.scrollTo({ top: top + ((starts[s] + 0.2) / B) * tot, behavior: 'instant' })
    window.dispatchEvent(new Event('scroll'))
  }

  const act = cur.b >= 1 && cur.b <= prep.acts.length ? prep.acts[cur.b - 1] : undefined
  const end = cur.b >= prep.len - 1, last = cur.s >= preps.length - 1
  return (
    <div ref={track} className={'eg-track' + (on ? ' is-on' : ' is-off')} style={{ height: on ? `${B * 26 + 100}vh` : undefined }}>
      <div ref={sticky} className={'eg-sticky' + (launch ? ' is-launch' : '')} data-fx={FX}>
        {!on && (
          <div className="eg-gate" onClick={start}>
            <button type="button" className="eg-btn eg-act is-hot eg-gate-btn" onClick={e => { e.stopPropagation(); start() }}>
              <i className="eg-gate-play" aria-hidden="true" />
              <span className="eg-gate-t"><b>Avvia la dimostrazione</b><small>{preps.length} scene di partita · scorri per giocarle</small></span>
            </button>
          </div>
        )}
        {launch && <div className="eg-trail" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6].map(i => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div>}
        <div className="eg-speed" ref={speed} aria-hidden="true" />
        <div className="wrap eg-top">
          <div className="eg-head" key={cur.s}>
            <Kick i={cur.s} n={preps.length} />
            <h3 className="eg-title" aria-label={prep.title}><Letters text={prep.title} /></h3>
            {prep.line && <p className="eg-line">{prep.line}</p>}
          </div>
          <nav className="eg-prog" aria-label="Scene">
            <button type="button" className="eg-btn eg-step" onClick={() => goTo(cur.s - 1)} disabled={cur.s === 0} aria-label="Scena precedente" title="Precedente"><i className="eg-chev eg-chev--l" /></button>
            {preps.map((p, s) => (
              <button key={s} type="button" className={'eg-btn eg-pg' + (s === cur.s ? ' is-cur' : s < cur.s ? ' is-done' : '')} onClick={() => goTo(s)} aria-label={`Scena ${s + 1}: ${p.title}`} aria-current={s === cur.s ? 'step' : undefined}>
                <span className="eg-pg-n">{pad(s + 1)}</span>
                <span className="eg-ticks">{p.acts.map((_, i) => <i key={i} className={s < cur.s || (s === cur.s && cur.b > i + 1) ? 'on' : s === cur.s && cur.b === i + 1 ? 'now' : ''} />)}</span>
              </button>
            ))}
            <button type="button" className="eg-btn eg-step" onClick={() => goTo(cur.s + 1)} disabled={last} aria-label="Scena successiva" title="Successiva"><i className="eg-chev" /></button>
            {on && <button type="button" className="eg-btn eg-step eg-x" onClick={stop} aria-label="Chiudi la dimostrazione" title="Chiudi">✕</button>}
          </nav>
        </div>
        <div className="eg-arena">
          <Board key={cur.s} ref={board} prep={prep} deck={FX} onZoom={onZoom} />
          <div className="eg-res" ref={res} aria-hidden={!end}><span><b>{prep.result}</b></span></div>
          <div className="eg-cap">
            <p key={cur.s + ':' + cur.b} className={'eg-cap-t' + (act ? '' : ' is-empty')}>{act && <Words text={caption(act)} />}</p>
            <span className="eg-combo" ref={combo} aria-hidden="true" />
            {end && (
              <div className="eg-end" key={'e' + cur.s}>
                <button type="button" className="eg-btn eg-act" onClick={() => goTo(cur.s)}><i className="eg-ico-re" aria-hidden="true" />Rivedi</button>
                {!last && <button type="button" className="eg-btn eg-act is-hot" onClick={() => goTo(cur.s + 1)}>Successiva<i className="eg-chev" aria-hidden="true" /></button>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function StaticScene({ prep, i, n }: { prep: Prep; i: number; n: number }) {
  const zoom = useZoom()
  const onZoom = useRef((s: string) => zoom(faces(s))).current
  const board = useRef<BoardApi>(null)
  useLayoutEffect(() => { board.current?.apply(prep.len, { still: true }) }, [prep])
  return (
    <article className="eg-static-sc" style={{ '--i': i } as CSSProperties}>
      <div className="eg-head">
        <Kick i={i} n={n} />
        <h3 className="eg-title">{prep.title}</h3>
        {prep.line && <p className="eg-line">{prep.line}</p>}
      </div>
      <div className="eg-arena eg-arena--static">
        <Board ref={board} prep={prep} deck={FX} onZoom={onZoom} />
      </div>
      {prep.result && <div className="eg-res is-static"><span><b>{prep.result}</b></span></div>}
      <ol className="eg-notes">{prep.acts.map((a, j) => <li key={j}>{mana(caption(a))}</li>)}</ol>
    </article>
  )
}

function Kick({ i, n }: { i: number; n: number }) {
  return <span className="eg-kick" aria-label={`Scena ${i + 1} di ${n}`}><em>Scena</em><b>{pad(i + 1)}</b><i>/{pad(n)}</i></span>
}

function StaticScenes({ preps }: { preps: Prep[] }) {
  return <div className="wrap eg-static">{preps.map((p, i) => <StaticScene key={i} prep={p} i={i} n={preps.length} />)}</div>
}
