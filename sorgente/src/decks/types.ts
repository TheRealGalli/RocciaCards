/* Formato unico di un mazzo. Ogni mazzo è un file in questa cartella che esporta `default` un oggetto Deck.
   slug di una carta = nome in minuscolo con i caratteri non alfanumerici sostituiti da '-' (es. 'a-i-m-synthoids'). */

export type Entry = { n: number; name: string; back?: string; key?: boolean }   // key = carta "di casa" del tema (riceve l'etichetta `tag`)
export type Star = { slug: string; back?: string; name: string; copies: number; role: string; text: string; quote?: string; by?: string } // copies 0 = pedina

/* Scene del motore: piccole sequenze animate che FANNO VEDERE come gira il mazzo (2-3 per mazzo).
   Ogni passo è un'azione semplice che il sito anima sulle carte. Tutto deve essere vero secondo il testo delle carte. */
export type SceneStep =
  | { do: 'enter'; card: string; note?: string }                         // la carta entra in campo (deve essere in `ours` o `theirs`)
  | { do: 'tap'; card: string; note?: string }                           // la carta si tappa / attiva un'abilità
  | { do: 'counter'; card: string; n: number; note?: string }            // riceve n segnalini +1/+1
  | { do: 'buff'; card: string; text: string; note?: string }            // scritta breve che compare sulla carta: '+3/+0', 'vola', 'indistruttibile'
  | { do: 'hit'; from: string; to: string; n: number; note?: string }    // n danni da una carta a un'altra carta, oppure to: 'opp' = l'avversario
  | { do: 'life'; who: 'noi' | 'opp'; n: number; note?: string }         // punti vita che cambiano (n negativo = persi)
  | { do: 'draw'; n: number; note?: string }                             // peschiamo n carte
  | { do: 'token'; card: string; name: string; n?: number; note?: string } // crea n pedine (card = slug dell'immagine della pedina, deve essere in `ours`)
  | { do: 'destroy'; card: string; note?: string }                       // la carta lascia il campo (distrutta, esiliata, rimbalzata)
  | { do: 'copy'; card: string; note?: string }                          // la carta o la magia viene copiata
  | { do: 'mana'; n: number; note?: string }                             // n mana in più o di sconto
  /* --- passi "da partita vera" (who: chi agisce, default 'noi') --- */
  | { do: 'turn'; who: 'noi' | 'opp'; note?: string }                    // comincia il turno di `who`: stappa le sue terre e le sue carte, il contatore del turno avanza quando tocca di nuovo a chi ha iniziato la scena
  | { do: 'land'; who?: 'noi' | 'opp'; note?: string }                   // gioca la terra del turno (+1 terra stappata)
  | { do: 'cast'; card: string; cost: number; who?: 'noi' | 'opp'; note?: string } // paga `cost` (tappa quelle terre) e la carta entra: permanente in campo, magia in pila (poi 'bin')
  | { do: 'pay'; n: number; who?: 'noi' | 'opp'; note?: string }         // tappa n terre per un'abilità attivata
  | { do: 'attack'; card: string; vig?: boolean; note?: string }         // la creatura attacca (si tappa, salvo vig = cautela)
  | { do: 'block'; card: string; on: string; note?: string }             // `card` blocca l'attaccante `on`
  | { do: 'untap'; card: string; note?: string }                         // la carta si stappa
  | { do: 'reveal'; card: string; who?: 'noi' | 'opp'; note?: string }   // la carta esce dalla mano e va in pila senza essere lanciata (es. abilità che si attiva scartandola); non parte in campo; poi 'bin'
  | { do: 'bin'; card: string; note?: string }                           // la magia risolta va al cimitero (esce dal tavolo senza effetto di distruzione)
export type Scene = {
  title: string            // 2-4 parole, MAIUSCOLO non necessario: 'Ogni artefatto, più forza'
  line: string             // una riga sola che dice cosa stiamo per vedere
  ours: string[]           // slug delle nostre carte nella scena (2-5), nell'ordine in cui compaiono
  theirs?: string[]        // slug di carte avversarie (0-2): carte di ALTRI mazzi della linea, con immagine esistente
  steps: SceneStep[]       // 4-8 passi; `note` = didascalia breve (max ~8 parole) mostrata durante il passo
  /* situazione di partenza, come in una partita vera (tutti facoltativi ma da compilare nelle scene nuove) */
  vs?: string              // contro chi: 'Doom Reigns' oppure 'Izzet Prowess · mazzo da torneo'
  turn?: number            // numero del turno in cui comincia la scena (es. 5)
  who?: 'noi' | 'opp'      // di chi è il turno all'inizio (default 'noi')
  lands?: number           // terre che controlliamo all'inizio (stappate se il turno è nostro)
  oppLands?: number        // terre dell'avversario all'inizio
  life?: { noi: number; opp: number }   // punti vita all'inizio (default 20/20)
  hand?: number            // carte nella nostra mano all'inizio
  oppHand?: number         // carte nella mano avversaria all'inizio
  landsTapped?: number     // quante delle nostre terre sono già tappate all'inizio
  oppLandsTapped?: number  // quante terre avversarie sono già tappate all'inizio (es. hanno speso tutto nel loro turno)
  tapped?: string[]        // carte che all'inizio sono già tappate (es. chi ha attaccato nel turno prima)
  result: string           // riga finale: cosa abbiamo ottenuto ('Iron Man attacca per 7 in volo')
}

export type Theme = {
  bg: string; bg2: string; surface: string; surface2: string; line: string; line2: string
  red: string; red2: string; redDeep: string      // colore principale, versione chiara, versione scura
  gold: string; gold2: string                     // colore dei titoli evidenziati
  arc: string; arc2: string                       // colore d'accento
}

export type Deck = {
  id: string                      // 'hulk'
  name: string                    // 'Gamma Rage'
  hero: string                    // personaggio, per le frecce: 'Hulk'
  side: 'Eroi' | 'Cattivi'
  fx?: 'stark' | 'doom' | 'hulk' | 'thor' | 'hydra' | 'shield' | 'thanos' | 'thunderbolts' | 'witch'   // mazzi nuovi: di quale mazzo esistente riusano effetti, glifi e font
  title: [string, string]         // due righe del titolo grande, MAIUSCOLE e corte (max 7 lettere l'una)
  hud: string                     // 'Roccia · Latveria 01'
  colors: string                  // 'Rosso-verde'
  tagline: string
  pitch: string                   // 2-3 frasi, finisce con '75 carte nuove, sigillate, pronte da giocare.'
  tag: string                     // etichetta delle carte key nella lista: 'Doom', 'Stark', 'Gamma'…
  theme?: Theme                   // lo compila chi monta il sito
  marquee: string[]               // 8-10 nomi che scorrono sotto la hero
  fan: [string, string, string, string, string]   // 5 slug per il ventaglio della hero: [sinistra esterna, sinistra, CENTRO, destra, destra esterna]
  list: { title: string; cards: Entry[] }[]        // gruppi: 'Creature', '<altro>', 'Terre', 'Sideboard' (60 + 15)
  tokens?: Entry[]                // pedine incluse nella confezione, oltre le 75 carte (non contano nel mazzo)
  price: { main: number; side: number }            // euro, calcolati da msh.json
  sale: number                                     // prezzo di vendita al pubblico, euro (carte in inglese)
  saleIt?: number                                  // prezzo con le carte in italiano; se manca lo calcola priceOf() in data.ts
  stars: Star[]                   // 10-12 carte per la vetrina, testo = cosa fa in parole semplici
  lineage: { title: [string, string]; lead: string; items: { art: string; tag: string; name: string; text: string }[] } // 6 voci; art = slug
  engine: {
    title: [string, string]       // 'Ogni Villain,' + 'un punto vita' (la seconda parte è evidenziata)
    lead: string
    card: string                  // slug della carta-motore mostrata grande
    itemsLabel: string            // 'Villain del mazzo'
    items: { slug: string; name: string; short: string; n?: number; art?: string }[]  // 6-10 pezzi che il visitatore fa entrare; n = quanto conta (default 1)
    start: string[]               // slug già in campo all'inizio
    mainLabel: string             // 'Vita dell\'avversario'
    main: (count: number) => string      // numero grande, es. c => String(20 - c)
    mainUnit: string              // '/20'
    sum: (count: number) => string       // riga sotto, es. c => `${c} Villain entrati · noi a ${20 + c}`
    subLabel: string              // 'Segnalini sul piano'
    sub: (count: number) => string       // es. c => `${Math.min(c, 5)}/5`
    note: (count: number) => string      // frase che cambia al crescere di count
    empty: string                 // testo a campo vuoto
    fine: string                  // nota piccola: cosa NON conta la demo
    panels: { t: string; d: string }[]   // 3 pannelli: le tre fasi del piano di gioco
    scenes?: Scene[]              // 2-3 scene animate: i motori del mazzo fatti vedere, non spiegati
  }
  play: { turn: string; title: string; text: string; cards: string[] }[]   // 5 passi; cards = slug (max 3)
  sideGuide: [string, string, string][]   // [contro cosa, cosa entra, cosa esce]; entrate e uscite in numero uguale
  playLead?: string               // una frase: come vince il mazzo
  legend?: string                 // cosa indica l'etichetta `tag`
  matchups: { vs: string; text: string }[] // 2-3 righe: come va contro Stark Tech, Doom Reigns e un altro mazzo della linea
}
