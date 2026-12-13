/* Pedine con abilità: Treasure, Food, Clue, Sturdy Shield. (The Void e le creature semplici non hanno bisogno di script oltre alle parole chiave.) */
import type { CardScript } from '../types'

const scripts: Record<string, CardScript> = {
  Treasure: {
    activated: [{ label: 'Sacrifica: un mana di qualsiasi colore', cost: { tap: true, sacSelf: true }, mana: { produce: ['any'], sacSelf: true }, effect: function* () {} }],
    ai: { value: 1, role: 'ramp' },
  },
  Food: {
    activated: [{ label: '{2}, {T}, sacrifica: guadagni 3 punti vita', cost: { mana: '{2}', tap: true, sacSelf: true }, effect: function* (c) { c.g.gainLife(c.me, 3) }, ai: { role: 'utility' } }],
    ai: { value: 1 },
  },
  Clue: {
    activated: [{ label: '{2}, sacrifica: peschi una carta', cost: { mana: '{2}', sacSelf: true }, effect: function* (c) { yield* c.g.draw(c.me, 1) }, ai: { role: 'draw' } }],
    ai: { value: 1.5 },
  },
  'Sturdy Shield': {
    statics: (g, self) => [{ affects: (_g, o) => o.id === self.attachedTo, pt: [1, 2] }],
    equip: 2,
    ai: { value: 1 },
  },
  'The Void': { attacksEachCombat: true },
}
export default scripts
