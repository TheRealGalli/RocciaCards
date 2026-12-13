/* Aiuti comuni per scrivere gli script delle carte. Vedi ../README.md per le regole. */
import type { Game } from '../game'
import type { Obj, PlayerId, Target, TargetSpec } from '../types'

export const obj = (g: Game, t: Target): Obj | undefined => (t.kind === 'obj' ? g.get(t.id) : undefined)
const onBf = (g: Game, t: Target) => { const o = obj(g, t); return o && o.zone === 'battlefield' ? o : undefined }

/* filtri di bersaglio pronti */
export const T = {
  creature: (prompt = 'Scegli una creatura', extra?: (g: Game, o: Obj, me: PlayerId, src: Obj) => boolean): TargetSpec => ({
    prompt, filter: (g, me, t, src) => { const o = onBf(g, t); return !!o && g.isCreature(o) && (!extra || extra(g, o, me, src)) },
  }),
  creatureOpp: (prompt = 'Scegli una creatura avversaria', extra?: (g: Game, o: Obj, me: PlayerId, src: Obj) => boolean): TargetSpec => ({
    prompt, filter: (g, me, t, src) => { const o = onBf(g, t); return !!o && g.isCreature(o) && o.controller !== me && (!extra || extra(g, o, me, src)) },
  }),
  creatureYou: (prompt = 'Scegli una tua creatura', extra?: (g: Game, o: Obj, me: PlayerId, src: Obj) => boolean): TargetSpec => ({
    prompt, filter: (g, me, t, src) => { const o = onBf(g, t); return !!o && g.isCreature(o) && o.controller === me && (!extra || extra(g, o, me, src)) },
  }),
  /* "qualsiasi bersaglio": creatura o giocatore */
  any: (prompt = 'Scegli un bersaglio (creatura o giocatore)'): TargetSpec => ({
    prompt, players: true, filter: (g, _me, t) => t.kind === 'player' || (!!onBf(g, t) && g.isCreature(onBf(g, t)!)),
  }),
  player: (prompt = 'Scegli un giocatore'): TargetSpec => ({ prompt, players: true, filter: (_g, _me, t) => t.kind === 'player' }),
  opponent: (prompt = 'Scegli un avversario'): TargetSpec => ({ prompt, players: true, filter: (_g, me, t) => t.kind === 'player' && t.p !== me }),
  permanent: (prompt: string, f: (g: Game, o: Obj, me: PlayerId, src: Obj) => boolean): TargetSpec => ({
    prompt, filter: (g, me, t, src) => { const o = onBf(g, t); return !!o && f(g, o, me, src) },
  }),
  cardIn: (zone: 'graveyard', prompt: string, f: (g: Game, o: Obj, me: PlayerId, src: Obj) => boolean): TargetSpec => ({
    prompt, zones: [zone], filter: (g, me, t, src) => { const o = obj(g, t); return !!o && o.zone === zone && f(g, o, me, src) },
  }),
  spell: (prompt = 'Scegli una magia'): TargetSpec => ({
    prompt, zones: ['stack'], filter: (g, _me, t) => t.kind === 'stack' && g.stack.some(s => s.id === t.id && s.kind === 'spell'),
  }),
}
export const opt = (s: TargetSpec, min = 0, max = 1): TargetSpec => ({ ...s, min, max })
export const mode = (s: TargetSpec, m: number): TargetSpec => ({ ...s, mode: m })
