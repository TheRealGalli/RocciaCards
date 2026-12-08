import { K, Code } from '../lib/Kinetic'
import { Suspense, lazy, useEffect, useState } from 'react'
import { D, FX } from '../data'
import './Machines.css'

/* Il riproduttore di scene (tavolo 3D + loop) è caricato a parte e solo sopra i 760px:
   sotto la sezione è nascosta dal CSS e qui non si monta nulla. */
const EnginePlayer = lazy(() => import('../fx/EnginePlayer'))

function useMedia(q: string) {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const upd = () => setOn(mq.matches)
    upd(); mq.addEventListener('change', upd)
    return () => mq.removeEventListener('change', upd)
  }, [q])
  return on
}

export default function Machines() {
  const desk = useMedia('(min-width: 761px)')
  const wide = useMedia('(min-width: 900px)')
  const reduce = useMedia('(prefers-reduced-motion: reduce)')
  const E = D.engine

  return (
    <section id="motore" className="section mac" data-deck={FX}>
      {desk && <>
        <div className="wrap mac-head">
          <span className="eyebrow"><Code text="Il motore" /></span>
          <h2 className="h2"><K text={E.title[0]} /> <span className="gold"><K text={E.title[1]} /></span></h2>
        </div>
        <Suspense fallback={<div className="mac-wait" />}>
          <EnginePlayer mode={wide && !reduce ? 'scroll' : 'static'} />
        </Suspense>
      </>}
    </section>
  )
}
