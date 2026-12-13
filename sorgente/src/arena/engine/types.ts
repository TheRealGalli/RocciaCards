/* Arena · tipi del motore delle regole.
   Il motore è un generatore: ogni volta che serve una scelta di un giocatore fa `yield` di una Decision e aspetta la risposta.
   Il bot risponde subito, l'interfaccia risponde quando il giocatore clicca. Niente async: tutto è deterministico dato il seme. */

export type PlayerId = 0 | 1
export type Color = 'W' | 'U' | 'B' | 'R' | 'G'
export type Zone = 'library' | 'hand' | 'battlefield' | 'graveyard' | 'exile' | 'stack' | 'gone'

/* ---------- definizione statica di una carta (dal testo Oracle) ---------- */
export type CardDef = {
  name: string
  cost: string               // '{2}{U}{R}', '' per le terre
  cmc: number
  types: string[]            // 'Creature', 'Artifact', 'Enchantment', 'Instant', 'Sorcery', 'Land'
  subtypes: string[]         // 'Human', 'Hero', 'Villain', 'Equipment', 'Vehicle', 'Saga', 'Plan', 'Aura'…
  supertypes: string[]       // 'Legendary', 'Basic'
  colors: Color[]
  power?: number
  toughness?: number
  keywords: string[]         // in minuscolo: 'flying', 'vigilance', 'trample', 'first strike', 'double strike', 'deathtouch',
                             // 'lifelink', 'haste', 'menace', 'reach', 'hexproof', 'indestructible', 'defender', 'flash', 'prowess'
  ward?: number              // ward {N}
  prowess?: number           // quante volte ha prodezza (Thor Odinson = 2)
  text: string               // testo Oracle (per lo zoom e per il bot)
  back?: CardDef             // faccia trasformata delle carte bifronti
  token?: boolean
}

/* ---------- oggetti in gioco ---------- */
export type Counters = Record<string, number>   // '+1/+1', 'shield', 'stun', 'finality', 'lore', 'plan', 'double strike', 'lore'

export type Obj = {
  id: number                 // cambia a ogni cambio di zona (regola 400.7)
  cardId: number             // identità fisica stabile della carta (per l'interfaccia e le animazioni)
  name: string               // nome della faccia attuale
  owner: PlayerId
  controller: PlayerId
  zone: Zone
  def: CardDef               // faccia anteriore
  transformed: boolean       // mostra def.back
  token: boolean
  isCopy?: CardDef           // diventa copia di (Shuri, pedine copia): sostituisce i valori copiabili
  copyNotLegendary?: boolean
  tapped: boolean
  damage: number
  deathtouched: boolean      // ha ricevuto danno da una fonte con tocco letale da quando è in campo
  counters: Counters
  attachedTo?: number        // Equipaggiamenti e Aure
  enteredTurn: number        // turno (globale) in cui è entrata/ha cambiato controllore: debolezza da evocazione
  usedPowerUp?: boolean
  activatedThisTurn: Record<string, number>   // chiave abilità → volte
  dealtDamageTurn?: number   // ultimo turno in cui ha inflitto danni (Red Guardian)
  faceUp?: boolean
  mem: Record<string, unknown>                // memoria libera degli script (azzerata cambiando zona)
}

export type Target = { kind: 'obj'; id: number } | { kind: 'player'; p: PlayerId } | { kind: 'stack'; id: number }

/* ---------- pila ---------- */
export type StackItem = {
  id: number
  kind: 'spell' | 'ability' | 'trigger'
  controller: PlayerId
  sourceId: number           // per le magie: l'oggetto carta in pila; per abilità: la fonte (può aver lasciato il campo)
  sourceCardId: number
  sourceName: string
  sourceDef: CardDef         // informazioni della fonte "all'ultimo momento noto"
  label: string              // breve descrizione per l'interfaccia
  targets: Target[][]        // un gruppo di bersagli per ciascuna TargetSpec
  modes: number[]
  x: number
  teamwork: boolean
  copy: boolean              // copia di una magia: cessa di esistere quando lascia la pila
  effect?: Effect
  ev?: GameEvent             // evento che ha innescato l'abilità
  extra: Record<string, unknown>
  manaValue: number
}

/* ---------- eventi (per le abilità innescate) ---------- */
export type GameEvent =
  | { t: 'etb'; obj: Obj }
  | { t: 'ltb'; obj: Obj; from: Zone; to: Zone; last: Obj }       // last = stato al momento dell'uscita; 'dies' = from battlefield to graveyard
  | { t: 'cast'; item: StackItem; player: PlayerId; fromHand: boolean; targetsCreatures: number[] }
  | { t: 'attacks'; attackers: number[]; player: PlayerId }       // una sola volta per dichiarazione
  | { t: 'blocks'; blocker: number; attacker: number }
  | { t: 'combatDamagePlayer'; source: number; player: PlayerId; n: number }
  | { t: 'damage'; source: number; target: Target; n: number; combat: boolean }
  | { t: 'draw'; player: PlayerId; nthThisTurn: number }
  | { t: 'tapped'; obj: number; forCost: 'teamwork' | 'crew' | 'tap' | 'mana' | 'improvise' | 'effect' | 'attack' }
  | { t: 'counters'; obj: number; kind: string; n: number; total: number }
  | { t: 'step'; step: Step; active: PlayerId }
  | { t: 'targeted'; target: Target; item: StackItem }
  | { t: 'lifegain'; player: PlayerId; n: number }
  | { t: 'discard'; player: PlayerId; obj: Obj }
  | { t: 'toGraveyard'; obj: Obj; from: Zone }                    // qualsiasi carta che va in un cimitero da qualsiasi zona
  | { t: 'cycle'; player: PlayerId; obj: Obj }

export type Step = 'untap' | 'upkeep' | 'draw' | 'main1' | 'begincombat' | 'attackers' | 'blockers' | 'firststrike' | 'damage' | 'endcombat' | 'main2' | 'end' | 'cleanup'

/* ---------- decisioni ---------- */
export type Action =
  | { a: 'pass' }
  | { a: 'land'; obj: number }
  | { a: 'cast'; obj: number; alt?: string }                 // alt: costo alternativo ('sneak'…)
  | { a: 'activate'; obj: number; ability: number }          // indice in abilitiesOf(obj)
  | { a: 'concede' }

export type Option = { id: number; label: string; obj?: number; target?: Target; detail?: string; disabled?: boolean }   // disabled: si vede ma non si può scegliere (carte guardate non prendibili)

export type Decision =
  | { kind: 'priority'; player: PlayerId; actions: Action[]; prompt: string }
  | { kind: 'mulligan'; player: PlayerId; hand: number[]; taken: number }
  | { kind: 'bottom'; player: PlayerId; hand: number[]; n: number }                         // carte da mettere in fondo dopo il mulligan
  | { kind: 'targets'; player: PlayerId; prompt: string; options: Option[]; min: number; max: number; source?: number }
  | { kind: 'choose'; player: PlayerId; prompt: string; options: Option[]; min: number; max: number; source?: number }
  | { kind: 'yesno'; player: PlayerId; prompt: string; source?: number }
  | { kind: 'number'; player: PlayerId; prompt: string; min: number; max: number; source?: number }
  | { kind: 'attackers'; player: PlayerId; options: number[]; mustAttack: number[] }
  | { kind: 'blockers'; player: PlayerId; attackers: number[]; options: { blocker: number; canBlock: number[] }[] }
  /* metti in ordine: risposta = id nell'ordine scelto (il primo va in cima) */
  | { kind: 'order'; player: PlayerId; prompt: string; options: Option[]; source?: number }
  /* ripartizione del danno di un attaccante bloccato da più creature (o con travolgere): risposta = danno per ciascun bloccante, nell'ordine dato, più l'eventuale danno al giocatore in fondo */
  | { kind: 'assignDamage'; player: PlayerId; attacker: number; amount: number; blockers: { id: number; lethal: number }[]; trample: boolean; defender: PlayerId }

export type Answer =
  | Action
  | number[]          // targets / choose / attackers / bottom
  | boolean           // yesno / mulligan (true = tengo)
  | number            // number
  | [number, number][]// blockers: [blocker, attacker]

export type Gen<T = void> = Generator<Decision, T, Answer>

/* ---------- script delle carte ---------- */
import type { Game } from './game'

export type Ctx = {
  g: Game
  self: Obj                  // la fonte (per le magie: la carta in pila; per le abilità: il permanente, anche se ha lasciato il campo)
  me: PlayerId               // chi controlla la magia/abilità
  opp: PlayerId
  item: StackItem
  targets: Target[][]        // bersagli scelti (già ricontrollati: quelli non più validi sono tolti)
  t: (group?: number, i?: number) => Target | undefined           // scorciatoia: primo bersaglio del gruppo
  tObj: (group?: number, i?: number) => Obj | undefined           // bersaglio oggetto ancora valido
  modes: number[]
  x: number
  teamwork: boolean
  ev?: GameEvent
}
export type Effect = (c: Ctx) => Gen<void>

export type TargetSpec = {
  prompt: string
  min?: number               // default 1
  max?: number               // default 1
  /* candidati validi: la funzione riceve ciascun possibile bersaglio. Il motore toglie da solo chi ha anti-malocchio,
     protezione o non è più valido. `chosen` = bersagli già scelti in questa magia (per "un'altra creatura bersaglio"). */
  filter: (g: Game, me: PlayerId, t: Target, src: Obj, chosen: Target[]) => boolean
  zones?: Zone[]             // dove cercare gli oggetti: default ['battlefield']; 'graveyard', 'stack'
  players?: boolean          // anche i giocatori sono candidati
  mode?: number              // questo gruppo vale solo se è stato scelto il modo `mode`
  distinct?: boolean         // deve essere diverso dai bersagli dei gruppi precedenti ("another target", "a second target"). Senza: regola 115.3, la stessa cosa può essere bersaglio di parole "target" diverse
  independent?: boolean      // parola "target" distinta: può scegliere anche oggetti già bersaglio di altri gruppi (Epic Fight, Go Nuts!)
}

export type Cost = {
  mana?: string              // '{2}{U}' (può contenere {X})
  tap?: boolean              // {T}
  sacSelf?: boolean
  discardSelf?: boolean      // l'abilità si attiva dalla mano scartando la carta
  exileSelfFromGraveyard?: boolean
  life?: number
  removeCounters?: { kind: string; any: true }   // "rimuovi un numero qualsiasi di segnalini" → x (anche zero: 107.1c)
  custom?: {                 // costi aggiuntivi particolari (sacrificare un artefatto o scartare…)
    label: string
    can: (g: Game, self: Obj) => boolean
    /* il costo usa UNO di questi oggetti (sacrificare un artefatto, scartare una carta): quelli in campo non possono anche
       produrre mana per lo stesso costo (601.2h). Il motore lo paga prima del mana offrendo solo le scelte che lasciano il mana pagabile (`allowed`) */
    uses?: (g: Game, self: Obj) => Obj[]
    pay: (g: Game, self: Obj, item: StackItem, allowed?: Obj[]) => Gen<boolean>
  }
}

export type Activated = {
  label: string              // testo breve sul pulsante
  cost: Cost
  zone?: Zone                // default 'battlefield'; 'hand' per cicli/scarti, 'graveyard' per Winter Soldier
  sorcery?: boolean          // solo come una stregoneria
  onlyYourTurn?: boolean
  oncePerTurn?: boolean
  powerUp?: boolean          // Power-up: una sola volta, sconto del costo di mana se è entrata in questo turno
  mana?: ManaAbility         // abilità di mana: non usa la pila
  can?: (g: Game, self: Obj) => boolean     // condizione extra ("solo se ci sono due o più creature nel cimitero")
  targets?: TargetSpec[] | ((g: Game, self: Obj) => TargetSpec[])
  modes?: ModeSpec
  x?: boolean                // l'abilità ha {X} nel costo
  effect: Effect
  ai?: AiHint
}

export type ManaAbility = {
  produce: string[]          // ogni elemento è un'opzione: 'U', 'C', 'any' (un colore a scelta), 'UR' (U oppure R)
  amount?: (g: Game, self: Obj) => number    // default 1 (Doc Samson: forza)
  restrict?: 'hero' | 'villain' | 'artifact' | 'artifactSpellOrAbility' // mana spendibile solo per…
  can?: (g: Game, self: Obj) => boolean       // "solo se è entrata in questo turno o controlli una terra base"
  sacSelf?: boolean          // Treasure
}

export type ModeSpec = {
  options: string[]
  min: number
  max: number
  teamworkAll?: boolean      // "scegli uno; se lanciata con lavoro di squadra, scegli entrambi"
}

export type Trigger = {
  label: string
  on: GameEvent['t'] | 'dies' | 'self-etb' | 'self-attacks' | 'upkeep' | 'endstep' | 'begincombat' | 'precombat-main'
  zone?: Zone                // dove deve trovarsi la fonte (default 'battlefield'; per 'dies' di sé stessa il motore guarda l'ultimo stato)
  if?: (g: Game, self: Obj, ev: GameEvent) => boolean
  optional?: boolean         // "puoi": il controllore sceglie al momento della risoluzione (prima di pagare)
  oncePerTurn?: boolean
  targets?: TargetSpec[] | ((g: Game, self: Obj, ev: GameEvent) => TargetSpec[])
  modes?: ModeSpec | ((g: Game, self: Obj, ev: GameEvent) => ModeSpec)   // funzione: modi scelti quando l'innescata va in pila (The Vision)
  intervening?: boolean      // condizione "if" ricontrollata alla risoluzione
  effect: Effect
}

/* effetti continui calcolati ogni volta (layer semplificati) */
export type Continuous = {
  affects: (g: Game, o: Obj) => boolean
  setPT?: [number, number]
  pt?: [number, number] | ((g: Game, o: Obj) => [number, number])
  addKeywords?: string[]
  addTypes?: string[]        // tipi o sottotipi in più ('Creature', 'Artifact', 'Hero', 'Soldier', 'Legendary')
  loseAll?: boolean          // perde tutte le abilità (Wasp)
  allCreatureTypes?: boolean // ha tutti i tipi di creatura (Undercover Skrull)
  flags?: Partial<Flags>
}

export type Flags = {
  cantBlock: boolean
  cantAttack: boolean
  unblockable: boolean
  onlyHasteBlock: boolean    // non può essere bloccata tranne che da creature con rapidità
  mustAttack: boolean
  assignByToughness: boolean // Kingpin
  hexproof: boolean
}

export type UntilEot = Continuous & { until: 'eot' | 'nextEnd' | 'whileSource'; sourceId?: number; turn: number }

export type CardScript = {
  /* magia (istantaneo/stregoneria) */
  spell?: { targets?: TargetSpec[]; modes?: ModeSpec; x?: boolean; effect: Effect; ai?: AiHint }
  /* Aura: bersaglio da incantare */
  aura?: TargetSpec
  teamwork?: number
  improvise?: boolean
  sneak?: string             // costo di Sneak
  /* permanenti */
  etb?: Omit<Trigger, 'on'>                  // "quando entra"
  triggers?: Trigger[]
  activated?: Activated[]
  statics?: (g: Game, self: Obj) => Continuous[]
  selfPT?: (g: Game, self: Obj) => [number, number]        // modificatori di sé ("+1/+0 per ogni altro artefatto")
  selfFlags?: (g: Game, self: Obj) => Partial<Flags>
  entersTapped?: boolean | ((g: Game, self: Obj) => boolean)
  entersWith?: Counters
  /* costi */
  selfCostReduction?: (g: Game, me: PlayerId) => number    // la magia stessa costa meno
  costReduction?: (g: Game, self: Obj, card: Obj) => number   // permanente che riduce il costo delle magie del controllore
  abilityCostReduction?: (g: Game, self: Obj, src: Obj, ab: Activated) => number
  grantsImprovise?: (g: Game, self: Obj, card: Obj) => boolean
  /* sostituzioni */
  modifyDamageDealt?: (g: Game, self: Obj, src: Obj, n: number) => number   // self = chi applica (es. Mjölnir), src = fonte del danno
  modifyDamageTaken?: (g: Game, self: Obj, victim: Obj, n: number) => number
  onDamaged?: (g: Game, self: Obj, n: number) => void       // Wolverine: cura il danno precedente
  modifyCounters?: (g: Game, self: Obj, target: Obj, kind: string, n: number) => number
  /* Equipaggiamento / Veicolo */
  equip?: number
  equipWorthy?: number
  crew?: number
  /* Saga */
  chapters?: Effect[]
  chapterTargets?: (TargetSpec[] | undefined)[]
  /* informazioni per il bot */
  ai?: AiHint
  /* Quicksilver: può iniziare in campo */
  startInPlay?: boolean
  /* altre regole */
  attacksEachCombat?: boolean
  noMaxHand?: boolean
  seeTop?: boolean           // il controllore può guardare la prima carta del suo grimorio in qualsiasi momento (Daredevil, Iron Lad)
  playerHexproof?: (g: Game, self: Obj) => boolean        // "tu hai anti-malocchio" (Captain America, Super-Soldier)
  blockRestriction?: (g: Game, self: Obj, attacker: Obj, blocker: Obj) => boolean   // false = quel blocco non è permesso (Storm)
  attackRestriction?: (g: Game, self: Obj, attacker: Obj, defender: PlayerId) => boolean  // false = non può attaccare quel giocatore (Storm)
}

export type AiHint = {
  value?: number             // valore indicativo del permanente/carta (oltre a quello stimato)
  role?: 'removal' | 'burn' | 'pump' | 'protect' | 'draw' | 'counter' | 'threat' | 'ramp' | 'engine' | 'token' | 'bounce' | 'tempo' | 'utility'
  hold?: boolean             // tenere in mano per rispondere (trucchi, contromagie)
  when?: 'main1' | 'main2' | 'combat' | 'response' | 'endOfOppTurn'
  note?: string
}
