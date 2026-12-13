/* Arena · audio: il pulsante dell'intestazione (altoparlante) con il pannellino Musica / Effetti.
   Monta anche l'aggancio audio della schermata: <ArenaAudioButton menu /> nella scelta dei mazzi,
   <ArenaAudioButton game={{ g, version, me }} /> nella partita. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { getPrefs, setPrefs, subscribePrefs } from './settings'
import { useArenaAudio, type ArenaAudioGame } from './useArenaAudio'
import './AudioButton.css'

type Props = { menu?: boolean; game?: ArenaAudioGame }

export default function ArenaAudioButton({ menu, game }: Props) {
  const host = useRef<HTMLSpanElement>(null)
  useArenaAudio(game ? { game } : { menu: true }, host)
  void menu
  const p = useSyncExternalStore(subscribePrefs, getPrefs)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => { if (!host.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('pointerdown', close, true); window.addEventListener('keydown', esc)
    return () => { window.removeEventListener('pointerdown', close, true); window.removeEventListener('keydown', esc) }
  }, [open])
  const silent = (!p.musicOn || p.music === 0) && (!p.sfxOn || p.sfx === 0)
  const row = (k: 'music' | 'sfx', label: string) => {
    const on = k === 'music' ? p.musicOn : p.sfxOn
    return (
      <div className="ar-snd-row">
        <button type="button" className={'ar-snd-tg' + (on ? ' is-on' : '')} aria-pressed={on} onClick={() => setPrefs(k === 'music' ? { musicOn: !on } : { sfxOn: !on })}>{label}</button>
        <input type="range" min={0} max={100} step={1} value={Math.round(p[k] * 100)} aria-label={`Volume ${label.toLowerCase()}`} disabled={!on}
          onChange={e => setPrefs({ [k]: Number(e.target.value) / 100 })} />
      </div>
    )
  }
  return (
    <span className="ar-snd" ref={host} onClick={e => e.stopPropagation()}>
      <button type="button" className={'ar-btn ar-btn--ghost ar-btn--sq ar-snd-b' + (open ? ' is-on' : '')} aria-expanded={open} aria-label={silent ? 'Audio spento: apri le impostazioni audio' : 'Impostazioni audio'} title="Audio" onClick={() => setOpen(v => !v)}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none" />
          {silent
            ? <path d="M16 9.5l5 5M21 9.5l-5 5" />
            : <><path d="M15.5 9a4 4 0 0 1 0 6" />{(p.musicOn && p.music > 0.5) || (p.sfxOn && p.sfx > 0.5) ? <path d="M18 6.5a7.5 7.5 0 0 1 0 11" /> : null}</>}
        </svg>
      </button>
      {open && (
        <div className="ar-snd-pop" role="dialog" aria-label="Audio">
          {row('music', 'Musica')}
          {row('sfx', 'Effetti')}
        </div>
      )}
    </span>
  )
}
