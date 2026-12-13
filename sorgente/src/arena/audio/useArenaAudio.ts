/* Arena · audio: l'aggancio React. Un solo punto di montaggio per schermata (il pulsante audio nell'intestazione).
   - menu: la colonna techno che cresce da sola (livello 0 → 1 → drop e 2); ripiego: la sigla vecchia.
   - partita: la stessa colonna, senza stacco dal menu; livello dallo stato (calma 1, combattimento 2, pericolo con
     vita ≤ 5), strato del turno (mio / suo), il «drop» sui momenti grossi, firme dei mazzi se rese, stinger a fine
     partita; effetti per mossa dagli eventi `arena-sfx` (ArenaFX) e, se mancano, dal flusso g.fx.
   - interfaccia: prendere e lasciare una carta (classe is-drag del tavolo), rifiuto (animazione arDeny), pulsanti. */
import { useEffect, useRef, type RefObject } from 'react'
import type { FxEntry, Game } from '../engine/game'
import type { PlayerId } from '../engine/types'
import { deckById } from '../data/decks'
import { arenaAudio } from './engine'
import { SFX_KINDS, type SfxKind } from './sfx'
import { preloadSfx } from './sfxBank'
import { PROFILES } from './stili'

export type ArenaAudioGame = { g: Game; version: number; me: string }
export type ArenaAudioOpts = { menu: true } | { game: ArenaAudioGame }
export type ArenaSfxDetail = { kind: SfxKind; deck: string; power?: number }

/** stile sonoro di un mazzo: il suo id se ha un profilo, altrimenti lo stile ereditato (campo fx), altrimenti Stark */
export function styleOf(deck: string | undefined): string {
  if (!deck) return 'menu'
  if (PROFILES[deck] && deck !== 'menu') return deck
  const fx = deckById(deck)?.fx
  return fx && PROFILES[fx] ? fx : 'stark'
}

const KINDS = new Set<string>(SFX_KINDS)
let mounts = 0
let lastExternal = -1e9       // ultimo arena-sfx ricevuto (performance.now)
let globalUi = false

/** ascoltatori globali, installati una volta: arena-sfx e i suoni dell'interfaccia */
function installGlobal() {
  if (globalUi) return
  globalUi = true
  window.addEventListener('arena-sfx', (e: Event) => {
    const d = (e as CustomEvent<ArenaSfxDetail>).detail
    if (!d || !KINDS.has(d.kind)) return
    lastExternal = performance.now()
    // ArenaFX manda power 0..1 (1 = il colpo più forte): qui 0,5..1,3, la scala delle ricette
    arenaAudio.sfx(d.kind, styleOf(d.deck), 0.5 + Math.max(0, Math.min(1, d.power ?? 0.6)) * 0.8)
  })
  // carta che non si può giocare: la vibrazione CSS arDeny (nessun osservatore sul DOM)
  document.addEventListener('animationstart', e => { if (e.animationName === 'arDeny') arenaAudio.ui('deny', curStyle) }, true)
  // pulsanti dell'Arena (non le carte, che hanno i loro suoni)
  document.addEventListener('click', e => {
    const b = (e.target as Element | null)?.closest?.('button')
    if (!b || !b.closest('.ar') || b.closest('.ar-card, .ar-snd-pop')) return
    arenaAudio.ui(b.classList.contains('ar-tile') ? 'select' : 'button', curStyle)
  }, true)
}
let curStyle = 'menu'

export function useArenaAudio(o: ArenaAudioOpts, host: RefObject<HTMLElement | null>) {
  const game = 'game' in o ? o.game : null
  const scene = game ? styleOf(game.me) : 'menu'
  const seen = useRef(-1)
  const combatUntil = useRef(0)
  const ended = useRef(false)
  const wasFighting = useRef(false)
  const lastTurn = useRef<number | null>(null)
  const lastDrop = useRef(-1e9)
  const oppUntil = useRef(0)
  const oppLife = useRef(20)

  // montaggio: primo gesto, scena, smontaggio con pausa (fra menu e partita la musica non si ferma)
  useEffect(() => {
    arenaAudio.arm(); installGlobal()
    mounts++
    curStyle = scene
    ended.current = false
    const timers: number[] = []
    if (game) {
      const g = game.g, opp = g.players[1].deckId
      arenaAudio.setScene(scene, 1, false, 1)
      arenaAudio.setTurn(g.active === 0 ? 0 : 1)
      arenaAudio.setDecks(game.me, opp)
      arenaAudio.setFirme(0, 0)
      preloadSfx([styleOf(game.me), styleOf(opp)])     // pacchi di campioni degli effetti dei due mazzi
    } else {
      arenaAudio.setScene('menu', 0, false, 1)
      arenaAudio.setTurn(null)
      arenaAudio.setFirme(0, 0)
      // la colonna cresce: aria → polso e basso → il drop e la cassa
      timers.push(window.setTimeout(() => arenaAudio.setLevel(1, false), 8000),
        window.setTimeout(() => { arenaAudio.drop(); arenaAudio.setLevel(2, false) }, 16000))
    }
    return () => {
      timers.forEach(clearTimeout)
      mounts--
      window.setTimeout(() => { if (mounts <= 0) arenaAudio.stopMusic() }, 400)
    }
  }, [scene, !!game])   // eslint-disable-line react-hooks/exhaustive-deps

  // trascinamento: la classe is-drag sul tavolo (.ar-game) compare e sparisce; is-over = sopra una zona valida
  useEffect(() => {
    const root = host.current?.closest('.ar-game')
    if (!root) return
    let drag = false, over = false
    const mo = new MutationObserver(() => {
      const d = root.classList.contains('is-drag'), ov = root.classList.contains('is-over')
      if (d && !drag) arenaAudio.ui('pick', curStyle)
      if (!d && drag) arenaAudio.ui(over ? 'drop' : 'cancel', curStyle)
      drag = d; over = d ? ov : over
    })
    mo.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => mo.disconnect()
  }, [host, !!game])   // eslint-disable-line react-hooks/exhaustive-deps

  // stato della partita → livello della musica, stinger, ripiego degli effetti dal flusso g.fx
  const version = game?.version ?? 0
  useEffect(() => {
    if (!game) return
    const g = game.g
    if (seen.current < 0) { seen.current = g.fx.length ? g.fx[g.fx.length - 1].seq : 0; return }
    const fresh = g.fx.filter(f => f.seq > seen.current)
    if (fresh.length) seen.current = fresh[fresh.length - 1].seq
    const now = performance.now()

    // livello: combattimento dalla dichiarazione degli attaccanti fino a ~4 s dopo
    const fighting = !!g.combat && g.combat.attackers.length > 0
    if (fighting) combatUntil.current = now + 4000
    const level = fighting || now < combatUntil.current ? 2 : 1
    const danger = g.winner === null && g.players[0].life <= 5
    if (g.winner === null) {
      // momenti grossi → il drop (al massimo uno ogni 12 s; l'inizio del combattimento al massimo ogni 20 s)
      const drop = (gap: number, id = 'drop') => { if (now - lastDrop.current > gap && (arenaAudio.drop(id) || (id !== 'drop' && arenaAudio.drop()))) lastDrop.current = now }
      if (fighting && !wasFighting.current) drop(20000)
      for (const f of fresh) {
        if (f.t === 'zone' && f.to === 'battlefield' && f.from !== 'gone') {
          const o = g.get(f.obj)
          if (o && g.isType(o, 'Creature') && g.manaValue(o) >= 5) drop(12000)
        }
        if (f.t === 'cast' && f.player === 1) {
          const it = g.stack.find(s => s.id === f.item)
          if ((it?.manaValue ?? 0) >= 4) oppUntil.current = now + 8000
        }
      }
      const oL = g.players[1].life
      if (oL <= 5 && oppLife.current > 5) drop(12000, 'drop_grande')   // l'avversario alle corde: il drop grande
      oppLife.current = oL
      arenaAudio.setLevel(level, danger)
      if (lastTurn.current !== null && lastTurn.current !== g.active) arenaAudio.accent('cambio')   // campanine sul passaggio di turno
      lastTurn.current = g.active
      arenaAudio.setTurn(g.active === 0 ? 0 : 1)
      // firme (se rese): la mia quando attacco; quella dell'avversario quando attacca lui (la mia risponde piano)
      // e per ~8 s dopo una sua magia grossa
      const oppBig = now < oppUntil.current
      if (fighting) arenaAudio.setFirme(g.active === 0 ? 1 : 0.6, g.active === 1 || oppBig ? 1 : 0)
      else arenaAudio.setFirme(0, oppBig ? 1 : 0)
      if (oppBig) window.setTimeout(() => { if (performance.now() >= oppUntil.current && !(g.combat?.attackers.length)) arenaAudio.setFirme(0, 0) }, oppUntil.current - now + 50)
    }
    wasFighting.current = fighting
    if (g.winner !== null && !ended.current) {
      ended.current = true
      const win = g.winner === 0
      arenaAudio.setLevel(0, false)
      arenaAudio.setDim(win ? 0.5 : 0.35)
      if (g.winner !== 'draw') void arenaAudio.stinger(win ? 'vittoria' : 'sconfitta', () => arenaAudio.synthStinger(win, scene))
    }

    // ripiego: se ArenaFX non manda arena-sfx (o non l'ha mai mandato), gli effetti si ricavano dagli eventi
    if (!fresh.length) return
    const batch = mapFx(g, fresh)
    window.setTimeout(() => {
      if (performance.now() - lastExternal < 8000) return      // ArenaFX parla: niente doppioni
      for (const b of batch) arenaAudio.sfx(b.kind, styleOf(b.deck), b.power, { opp: b.opp })
    }, 40)
  }, [version])   // eslint-disable-line react-hooks/exhaustive-deps
}

type Hit = { kind: SfxKind; deck: string; power: number; opp: boolean }
/** eventi del motore → effetti (al massimo uno per tipo per gruppo, la potenza cresce col numero) */
function mapFx(g: Game, fx: FxEntry[]): Hit[] {
  const out = new Map<SfxKind, Hit>()
  const deck = (p: PlayerId | undefined) => g.players[p ?? g.active]?.deckId ?? ''
  const put = (kind: SfxKind, p: PlayerId | undefined, power = 1) => {
    const h = out.get(kind)
    if (h) { h.power = Math.min(2, h.power + power * 0.35); return }
    out.set(kind, { kind, deck: deck(p), power, opp: (p ?? g.active) === 1 })
  }
  const ctrl = (id: number | undefined) => g.get(id)?.controller as PlayerId | undefined
  const itemPlayer = (item: number): PlayerId | undefined => { for (let i = g.fx.length - 1; i >= 0; i--) { const e = g.fx[i]; if ((e.t === 'cast' || e.t === 'ability') && e.item === item) return e.player } return undefined }
  for (const f of fx) {
    switch (f.t) {
      case 'cast': put('cast', f.player); break
      case 'ability': put('cast', f.player, 0.55); break
      case 'resolve': { const p = itemPlayer(f.item); if (f.countered) put('countered', p === undefined ? undefined : (1 - p) as PlayerId); else put('resolve', p, 0.8); break }
      case 'attack': put('attack', f.player, 0.8 + Math.min(1, f.attackers.length * 0.25)); break
      case 'block': put('block', ctrl(f.blocker)); break
      case 'damage': put('damage', ctrl(f.from), 0.5 + Math.min(1.4, f.n / 4)); break
      case 'life': if (f.n > 0) put('lifegain', f.player, 0.7 + Math.min(1, f.n / 6)); else if (f.n < 0 && !out.has('damage')) put('lifeloss', f.player, 0.7 + Math.min(1, -f.n / 6)); break
      case 'counter': put('counter', ctrl(f.obj), 0.8); break
      case 'reveal': put('reveal', f.player); break
      case 'zone': {
        const o = g.get(f.obj)
        if (f.to === 'battlefield') {
          if (f.from === 'gone') put('token', o?.controller as PlayerId ?? f.player)
          else if (o && g.isType(o, 'Land')) put('land', f.player, 0.8)
          else put('etb', (o?.controller as PlayerId) ?? f.player)
        } else if (f.from === 'battlefield') {
          if (f.to === 'exile') put('exile', f.player)
          else if (f.to === 'graveyard') put('die', f.player)
        }
        break
      }
    }
  }
  return [...out.values()]
}
