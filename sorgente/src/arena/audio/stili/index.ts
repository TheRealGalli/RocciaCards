/* Registro dei profili sonori: un file per stile (gli stessi id di playStyle in fx/attacks.ts). */
import type { Profile } from '../sfx'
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

export const PROFILES: Record<string, Profile> = { stark, doom, hulk, thor, hydra, shield, thanos, thunderbolts, witch, cap, wakanda, quantum, ultron, kitchen, menu }
