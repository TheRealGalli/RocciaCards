/* Registro dei profili sonori: un file per stile (gli stessi id di playStyle in fx/attacks.ts).
   Qui ogni profilo riceve il suo id e ogni ricetta viene avvolta: prima i campioni registrati (playKind: `samples` del
   profilo, poi gli strati comuni), e solo se non sono pronti la sintesi di sempre (replace/BASE + extra).
   Il motore chiama `(p.replace?.[kind] ?? BASE[kind])` e poi `p.extra?.[kind]`: per questo gli extra finiscono dentro il replace. */
import { BASE, SFX_KINDS, playKind, type Profile, type Recipe, type SfxKind } from '../sfx'
import cap from './cap'
import doom from './doom'
import hulk from './hulk'
import hydra from './hydra'
import kitchen from './kitchen'
import menu from './menu'
import quantum from './quantum'
import shield from './shield'
import stark from './stark'
import thanos from './thanos'
import thor from './thor'
import thunderbolts from './thunderbolts'
import ultron from './ultron'
import wakanda from './wakanda'
import witch from './witch'

const RAW: Record<string, Profile> = { stark, doom, hulk, thor, hydra, shield, thanos, thunderbolts, witch, cap, wakanda, quantum, ultron, kitchen, menu }

function wrap(id: string, p: Profile): Profile {
  const rep: Partial<Record<SfxKind, Recipe>> = {}
  for (const kind of SFX_KINDS) {
    const synth = p.replace?.[kind] ?? BASE[kind], extra = p.extra?.[kind]
    rep[kind] = (v, pp, k) => {
      if (playKind(v, pp, kind, k)) return
      synth(v, pp, k)
      extra?.(v, pp, k)
    }
  }
  return { ...p, id, replace: rep, extra: undefined }
}

export const PROFILES: Record<string, Profile> = Object.fromEntries(Object.entries(RAW).map(([id, p]) => [id, wrap(id, p)]))
