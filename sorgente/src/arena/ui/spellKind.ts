/* Arena · che cosa si sta lanciando: «Creatura», «Artefatto», «Istantaneo»… invece di un generico «Magia».
   (Per le regole anche una creatura in pila è una magia, ma a schermo il tipo dice di più.) */
const WORDS: [string, string][] = [
  ['Creature', 'Creatura'], ['Planeswalker', 'Planeswalker'], ['Battle', 'Battaglia'],
  ['Artifact', 'Artefatto'], ['Enchantment', 'Incantamento'], ['Instant', 'Istantaneo'], ['Sorcery', 'Stregoneria'],
]
export function spellKind(types: readonly string[]): string {
  for (const [t, w] of WORDS) if (types.includes(t)) return w
  return 'Magia'
}
