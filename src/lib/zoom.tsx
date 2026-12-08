/* Ingrandimento delle carte: const zoom = useZoom(); zoom(['tony-stark', 'tony-stark-back']) */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { img } from '../data'

const Ctx = createContext<(slugs: string[]) => void>(() => {})
export const useZoom = () => useContext(Ctx)

export function ZoomProvider({ children }: { children: ReactNode }) {
  const [slugs, setSlugs] = useState<string[] | null>(null)
  const ref = useRef<HTMLDialogElement>(null)
  const open = useCallback((s: string[]) => setSlugs(s), [])
  useEffect(() => { const d = ref.current; if (!d) return; if (slugs && !d.open) d.showModal(); if (!slugs && d.open) d.close() }, [slugs])
  return (
    <Ctx.Provider value={open}>
      {children}
      <dialog ref={ref} className="zoom" onClose={() => setSlugs(null)} onClick={e => { if (e.target === ref.current) setSlugs(null) }}>
        <button className="zoom-x" type="button" aria-label="Chiudi" onClick={() => setSlugs(null)}>×</button>
        <div className="zoom-row">{slugs?.map(s => <img key={s} src={img(s)} alt="" />)}</div>
      </dialog>
    </Ctx.Provider>
  )
}
