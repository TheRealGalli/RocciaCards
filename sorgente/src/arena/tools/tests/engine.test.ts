/* Prove del nucleo del motore (non delle singole carte). */
import { scenario } from '../scenario'

export default function () {
  const out: string[] = []
  const ok = (c: boolean, m: string) => out.push(`${c ? 'OK  ' : 'FAIL'} ${m}`)
  const s = scenario({ bf0: ['Mountain', 'Mountain'], hand0: ['Lightning Strike'], bf1: ['Agents of HYDRA'] })
  s.cast('Lightning Strike')
  ok(s.g.zoneObjs(0, 'graveyard').some(o => o.def.name === 'Lightning Strike'), 'magia lanciata e finita al cimitero')
  ok(s.g.battlefield(0).filter(o => o.tapped).length === 2, 'due terre tappate per pagarla')
  return out.join('\n')
}
