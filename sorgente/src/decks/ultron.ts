import type { Deck } from './types'

/* Ultron Unbound — rosso-blu + incolore, il mondo di Avengers: Age of Ultron.
   Ultron copia ogni artefatto NON pedina che entra sotto il nostro controllo (paga {2}); la copia di un artefatto non creatura
   diventa un Robot Villain 2/2. Le copie di carte leggendarie (The Vision) non servono: regola delle leggende.
   Dentro: Ultron x3, Ultron Drone, The Vision (il corpo che Ultron si costruisce), Vision Quest (cerca Ultron o Vision dal mazzo
   o dal cimitero), Vibranium Energy Daggers, Quicksilver (i gemelli di Sokovia, all'inizio dalla sua parte).
   Macchine di altri nomi, tenute perché servono e si spiegano: HYDRA Assault Robot (la base di Strucker in Sokovia),
   Hydraulic Helper e Repulsor Blast (la tecnologia Stark di cui Ultron si impadronisce), Machinesmith Automaton (il costruttore di robot).
   Neutre: Lightning Strike, A.I.M. Synthoids. Il mana blu dell'Helper paga anche le copie di Ultron (è un'abilità, non una magia).
   Prezzi da msh.json (basi a 0 €). */

// Demo: ogni artefatto che entra viene copiato da Ultron (2 mana): due macchine per carta.
const bots = (c: number) => 2 * c

const deck: Deck = {
  id: 'ultron',
  name: 'Ultron Unbound',
  hero: 'Ultron',
  side: 'Cattivi',
  fx: 'stark',
  title: ['ULTRON', 'UNBOUND'],
  hud: 'Roccia · Sokovia 01',
  colors: 'Rosso-blu e incolore',
  tagline: 'Ultron, i suoi droni e Vision. Tutto Marvel Super Heroes.',
  pitch: 'Ultron non combatte da solo: per due mana ogni artefatto che giochiamo ne porta un secondo. Machinesmith cresce a ogni macchina, l\'Assault Robot colpisce a ogni arrivo, e Vision Quest chiama dal mazzo Ultron o il corpo che si è costruito: Vision. 75 carte nuove, sigillate, pronte da giocare.',
  tag: 'Ultron',
  legend: 'Ultron, i suoi droni, il vibranio e Vision.',
  playLead: 'Il mazzo vince con i numeri: ogni artefatto conta due volte con Ultron, ogni macchina che entra fa crescere Machinesmith e toglie un punto vita con l\'Assault Robot.',
  theme: {
    bg: '#08070A', bg2: '#0C0B0F', surface: '#131217', surface2: '#1A1920', line: '#2A2830', line2: '#3A3742',
    red: '#E5361C', red2: '#FF6244', redDeep: '#721408',
    gold: '#C9CED6', gold2: '#F1F4F8',
    arc: '#8F7CFF', arc2: '#CFC6FF',
  },
  marquee: [
    'Ultron, Artificial Malevolence', 'Ultron Drone', 'The Vision', 'Vision Quest', 'Vibranium Energy Daggers',
    'Quicksilver, Brash Blur', 'Machinesmith Automaton', 'HYDRA Assault Robot', 'Hydraulic Helper', 'Robot Villain',
  ],
  fan: ['the-vision', 'ultron-drone', 'ultron-artificial-malevolence', 'machinesmith-automaton', 'quicksilver-brash-blur'],
  list: [
    { title: 'Creature', cards: [
      { n: 3, name: 'Ultron, Artificial Malevolence', key: true },
      { n: 4, name: 'Ultron Drone', key: true },
      { n: 3, name: 'The Vision', key: true },
      { n: 2, name: 'Quicksilver, Brash Blur', key: true },
      { n: 4, name: 'HYDRA Assault Robot' },
      { n: 4, name: 'Machinesmith Automaton' },
      { n: 4, name: 'Hydraulic Helper' },
      { n: 2, name: 'A.I.M. Synthoids' },
    ] },
    { title: 'Artefatti e magie', cards: [
      { n: 3, name: 'Vibranium Energy Daggers', key: true },
      { n: 2, name: 'Vision Quest', key: true },
      { n: 4, name: 'Lightning Strike' },
      { n: 2, name: 'Repulsor Blast' },
    ] },
    { title: 'Terre', cards: [
      { n: 4, name: 'Stark Industries' }, { n: 4, name: 'Villainous Hideout' }, { n: 8, name: 'Mountain' }, { n: 7, name: 'Island' },
    ] },
    { title: 'Sideboard', cards: [
      { n: 3, name: 'We Say Thee Nay!' }, { n: 3, name: 'Thirst for Knowledge' },
      { n: 2, name: 'Repulsor Blast' }, { n: 2, name: 'Truck Toss' }, { n: 2, name: 'Photon Blast Barrage' },
      { n: 2, name: 'Evil\'s Thrall' }, { n: 1, name: 'Vision Quest', key: true },
    ] },
  ],
  tokens: [{ n: 6, name: 'Robot Villain' }],   // pedine vere del set (tmsh): i 2/2 del power-up dell'Ultron Drone (anche dei Drone copiati)
  price: { main: 33.70, side: 1.27 },
  sale: 64.80,   // prezzo di vendita al pubblico, euro
  stars: [
    { slug: 'ultron-artificial-malevolence', name: 'Ultron, Artificial Malevolence', copies: 3, role: 'La mente', text: 'Robot 2/4 a tre mana. Ogni volta che un altro nostro artefatto non pedina entra in campo, possiamo pagare {2} e crearne una copia. Se la copia non è una creatura, diventa anche un Robot Villain 2/2.' },
    { slug: 'ultron-drone', name: 'Ultron Drone', copies: 4, role: 'Il drone', text: 'Robot 2/3 a tre mana. Il power-up costa {6}, solo {3} nel turno in cui entra: due segnalini +1/+1 e un Robot 2/2 in più. Anche la copia di Ultron ha il suo power-up.' },
    { slug: 'the-vision', name: 'The Vision', copies: 3, role: 'Il corpo perfetto', text: 'Il corpo che Ultron si costruisce. 2/5 con volare e cautela a quattro mana. A ogni nostra magia non creatura sceglie, una volta per turno ciascuno: doppio attacco, indistruttibile, o peschiamo una carta.' },
    { slug: 'vision-quest', name: 'Vision Quest', copies: 2, role: 'La culla', text: 'Stregoneria {X}{U}{R}: cerca nel mazzo o nel cimitero una creatura artefatto con valore di mana X o meno e la mette in campo con X segnalini +1/+1. Con X = 3 è Ultron 5/7; con X = 4 è Vision 6/9, con rapidità per quel turno.' },
    { slug: 'machinesmith-automaton', name: 'Machinesmith Automaton', copies: 4, role: 'La fucina', text: 'Il robot di un costruttore di robot. 2/2 con travolgere a tre mana: ogni volta che entra un altro nostro artefatto, pedine comprese, prende un segnalino +1/+1.' },
    { slug: 'hydra-assault-robot', name: 'HYDRA Assault Robot', copies: 4, role: 'La sentinella', text: 'Le macchine della base HYDRA in Sokovia, ora di Ultron. 1/3 a due mana: ogni volta che entra un altro nostro Villain o artefatto, fa un danno all\'avversario. Le copie di Ultron contano.' },
    { slug: 'hydraulic-helper', name: 'Hydraulic Helper', copies: 4, role: 'L\'officina', text: 'Un robot da laboratorio Stark, passato a Ultron. 2/3 con difensore a due mana: si tappa per un mana blu, che non può pagare magie non artefatto. Paga i robot e anche le copie di Ultron.' },
    { slug: 'vibranium-energy-daggers', name: 'Vibranium Energy Daggers', copies: 3, role: 'Il vibranio', text: 'Equipaggiamento indistruttibile a un mana: +2/+2, equipaggiare costa tre. Con Ultron in campo, per due mana in più arriva anche la copia: un Robot 2/2 indistruttibile.' },
    { slug: 'quicksilver-brash-blur', name: 'Quicksilver, Brash Blur', copies: 2, role: 'Il gemello', text: 'Pietro Maximoff, all\'inizio dalla parte di Ultron. 1/1 con rapidità a un mana: se è nella mano iniziale comincia già in campo. Power-up {4}{R}: un segnalino +1/+1 e doppio attacco.' },
    { slug: 'a-i-m-synthoids', name: 'A.I.M. Synthoids', copies: 2, role: 'Gli androidi', text: 'Robot 1/3 a due mana: quando entra guardiamo le prime due carte del mazzo e scegliamo se tenerle in cima o metterle nel cimitero. Un artefatto in più per Machinesmith e per l\'Assault Robot.' },
    { slug: 'lightning-strike', name: 'Lightning Strike', copies: 4, role: 'Il raggio', text: 'Istantaneo da due mana: tre danni a qualsiasi bersaglio. Con Vision in campo è anche una carta pescata o un doppio attacco.' },
    { slug: 'robot-villain', name: 'Robot Villain', copies: 0, role: 'L\'esercito', text: 'La pedina 2/2 artefatto creata dal power-up dell\'Ultron Drone. Ultron non la copia, ma fa crescere Machinesmith e sparare l\'Assault Robot.' },
  ],
  lineage: {
    title: ['L\'età', 'delle macchine'],
    lead: 'Al cinema Ultron nasce dalla Gemma della Mente, nel laboratorio di Tony Stark. Costruisce corpi, droni ed eserciti. Nell\'autunno 2026 è tornato contro Vision nella serie VisionQuest.',
    items: [
      { art: 'ultron-artificial-malevolence', tag: 'La mente', name: 'Ultron', text: 'Nei fumetti lo crea Hank Pym; al cinema Tony Stark e Bruce Banner.' },
      { art: 'ultron-drone', tag: 'Il drone', name: 'Ultron Drone', text: 'I corpi di riserva: Ultron passa dall\'uno all\'altro.' },
      { art: 'vibranium-energy-daggers', tag: 'Il vibranio', name: 'Vibranio', text: 'Il metallo del Wakanda con cui Ultron vuole farsi un corpo nuovo.' },
      { art: 'the-vision', tag: 'La culla', name: 'Vision', text: 'Il corpo fatto per Ultron prende vita e gli si rivolta contro.' },
      { art: 'quicksilver-brash-blur', tag: 'I gemelli', name: 'Quicksilver', text: 'Pietro e Wanda, di Sokovia: prima con Ultron, poi con gli Avengers.' },
      { art: 'hydra-assault-robot', tag: 'Lo scettro', name: 'HYDRA', text: 'Strucker studiava lo scettro di Loki: dentro c\'era la Gemma della Mente.' },
    ],
  },
  engine: {
    title: ['Ogni macchina,', 'due volte'],
    lead: 'Con Ultron in campo ogni artefatto non pedina che entra può essere copiato per due mana. Machinesmith cresce a ogni arrivo. Prova tu: fai entrare le macchine del mazzo e guarda l\'esercito.',
    card: 'ultron-artificial-malevolence',
    itemsLabel: 'Artefatti del mazzo',
    items: [
      { slug: 'vibranium-energy-daggers', name: 'Vibranium Energy Daggers', short: 'copia: Robot 2/2 indistruttibile' },
      { slug: 'hydraulic-helper', name: 'Hydraulic Helper', short: 'due Helper, due mana in più' },
      { slug: 'hydra-assault-robot', name: 'HYDRA Assault Robot', short: 'due sentinelle che sparano' },
      { slug: 'a-i-m-synthoids', name: 'A.I.M. Synthoids', short: 'due 1/3, due sguardi al mazzo' },
      { slug: 'ultron-drone', name: 'Ultron Drone', short: 'due droni 2/3' },
      { slug: 'machinesmith-automaton', name: 'Machinesmith Automaton', short: 'due fucine' },
    ],
    start: ['machinesmith-automaton'],
    mainLabel: 'Macchine entrate',
    main: c => String(bots(c)),
    mainUnit: ' robot',
    sum: c => c === 0 ? 'Nessun artefatto giocato' : `${c} ${c === 1 ? 'artefatto' : 'artefatti'} e ${c} ${c === 1 ? 'copia' : 'copie'} · ${2 * c} mana spesi per le copie`,
    subLabel: 'Machinesmith Automaton',
    sub: c => `${2 + bots(c)}/${2 + bots(c)}`,
    note: c => c === 0
      ? 'Ultron e Machinesmith in campo. Ogni artefatto che entra ne porta un secondo.'
      : c < 3
        ? 'Ogni copia è un altro artefatto: Machinesmith prende un segnalino anche per lei.'
        : 'L\'esercito si costruisce da solo. Con un Assault Robot in campo, ogni macchina è anche un danno all\'avversario.',
    empty: 'Ultron e Machinesmith 2/2 in campo. Aggiungi le macchine.',
    fine: 'La demo paga sempre la copia e non conta il mana per lanciare gli artefatti. Ultron non copia le pedine né sé stesso; la copia di The Vision, leggendaria, non resterebbe in campo.',
    panels: [
      { t: 'Costruisci', d: 'Assault Robot o Hydraulic Helper al secondo turno, Machinesmith o Ultron al terzo. Con l\'Helper, al terzo turno Ultron e i pugnali arrivano insieme.' },
      { t: 'Moltiplica', d: 'Con Ultron ogni artefatto conta due volte: due Drone, due Helper, un pugnale e un Robot 2/2 indistruttibile. Con Assault Robot e Machinesmith ogni arrivo è un danno e un segnalino.' },
      { t: 'Travolgi', d: 'Machinesmith diventa enorme, Vision attacca in volo, Lightning Strike e Repulsor Blast tolgono i bloccanti. Vision Quest porta in campo Vision 6/9 con rapidità, o riporta Ultron dal cimitero.' },
    ],
    scenes: [
      /* 1 · Noi di mano. Turno 2 Assault Robot, turno 3 Ultron (ping), turno 4 Machinesmith (ping): loro a 18.
         Loro di rimando: Helper al turno 2, Iron Man {2}{U}{R} al turno 4, quattro terre tappate. Iron Man 2/4 (+1/+0 per l'Helper), stappato.
         Turno 5: Ultron Drone 3 + copia 2 = 5 terre su 5. Due ingressi: due danni, Machinesmith 2/2 → 4/4 travolgere.
         La copia del Drone ha il suo power-up a {3} (copia il costo {3} ed è entrata ora), ma il mana è finito.
         Blocchi: Iron Man + Helper insieme ucciderebbero Machinesmith ma noi assegniamo 4 a Iron Man; l'Helper da solo muore.
         L'avversario sensato non blocca e prende 4. */
      {
        title: 'Due droni in un colpo',
        line: 'Turno 5 contro Stark Tech: loro a 18 con le terre tappate',
        vs: 'Stark Tech', turn: 5, who: 'noi', lands: 4, oppLands: 4, oppLandsTapped: 4,
        life: { noi: 18, opp: 18 }, hand: 4, oppHand: 3,
        ours: ['ultron-artificial-malevolence', 'hydra-assault-robot', 'machinesmith-automaton', 'ultron-drone'],
        theirs: ['iron-man-master-of-machines', 'hydraulic-helper'],
        steps: [
          { do: 'land', note: 'Quinta terra' },
          { do: 'cast', card: 'ultron-drone', cost: 3, note: 'Un artefatto entra' },
          { do: 'hit', from: 'hydra-assault-robot', to: 'opp', n: 1, note: 'Assault Robot: un danno' },
          { do: 'counter', card: 'machinesmith-automaton', n: 1, note: 'Machinesmith 3/3' },
          { do: 'pay', n: 2, note: 'Ultron paga {2}: copia il Drone' },
          { do: 'copy', card: 'ultron-drone' },
          { do: 'token', card: 'ultron-drone', name: 'Copia 2/3' },
          { do: 'hit', from: 'hydra-assault-robot', to: 'opp', n: 1, note: 'Anche la copia conta' },
          { do: 'counter', card: 'machinesmith-automaton', n: 1, note: 'Machinesmith 4/4 travolgere' },
          { do: 'attack', card: 'machinesmith-automaton', note: 'Droni appena entrati: restano a casa' },
          { do: 'hit', from: 'machinesmith-automaton', to: 'opp', n: 4, note: 'Non bloccano: perderebbero Iron Man' },
        ],
        result: 'Due droni e sei danni in un turno: loro a 12, noi con cinque creature',
      },
      /* 2 · Noi di mano. Turno 2 Assault Robot, turno 3 Ultron, turno 4 Machinesmith, turno 5 Repulsor Blast.
         Loro (HYDRA), turno 5 con Strucker in campo (Villain a {1} in meno): Crossbones 3 + Troopers 2 = cinque terre tappate.
         Turno 6: Vision Quest X = 4, {4}{U}{R} = 6 terre su 6. The Vision (valore 4) dal mazzo con quattro segnalini: 6/9, rapidità.
         Entra un artefatto: Assault Robot un danno, Machinesmith un segnalino. Ultron non paga: la copia sarebbe leggendaria.
         Loro non hanno volanti né raggiungere in campo. Machinesmith resta a casa: Crossbones ha tocco letale. */
      {
        title: 'Nasce Vision',
        line: 'Turno 6 contro HYDRA: loro a 13 con le terre tappate',
        vs: 'HYDRA', turn: 6, who: 'noi', lands: 5, oppLands: 5, oppLandsTapped: 5,
        life: { noi: 13, opp: 13 }, hand: 3, oppHand: 2,
        ours: ['ultron-artificial-malevolence', 'hydra-assault-robot', 'machinesmith-automaton', 'vision-quest', 'the-vision'],
        theirs: ['baron-strucker-hydra-overlord', 'crossbones-malicious-mercenary', 'hydra-troopers'],
        steps: [
          { do: 'land', note: 'Sesta terra' },
          { do: 'cast', card: 'vision-quest', cost: 6, note: 'X = 4: cerca nel mazzo' },
          { do: 'enter', card: 'the-vision', note: 'Il corpo costruito da Ultron' },
          { do: 'counter', card: 'the-vision', n: 4, note: '6/9 in volo, con rapidità' },
          { do: 'bin', card: 'vision-quest' },
          { do: 'hit', from: 'hydra-assault-robot', to: 'opp', n: 1, note: 'Un artefatto entra: un danno' },
          { do: 'counter', card: 'machinesmith-automaton', n: 1, note: 'Machinesmith 3/3' },
          { do: 'attack', card: 'the-vision', vig: true, note: 'Cautela: resta stappata' },
          { do: 'hit', from: 'the-vision', to: 'opp', n: 6, note: 'Nessuno di loro vola' },
        ],
        result: 'Sette danni, loro a 6: e Vision 6/9 resta stappata a difendere',
      },
      /* 3 · Noi di mano, loro di rimando: Hulk {3}{R}{G} al loro turno 6, cinque terre tappate su sei (con una non hanno istantanei utili).
         She-Hulk dal turno 4, rimasta a difendere. Loro a 3: 17 danni tra ping, attacchi e magie chiedono almeno sei turni nostri.
         Turno 7: Daggers 1 + copia 2 + Synthoids 2 = 5 terre su 7. Tre artefatti entrano: tre danni dall'Assault Robot.
         La copia dei Daggers è un Robot Villain 2/2 indistruttibile. Niente combattimento contro Hulk e She-Hulk. */
      {
        title: 'Tre arrivi, tre colpi',
        line: 'Turno 7 contro Gamma Rage: loro a 3 dietro Hulk, una terra aperta',
        vs: 'Gamma Rage', turn: 7, who: 'noi', lands: 6, oppLands: 6, oppLandsTapped: 5,
        life: { noi: 7, opp: 3 }, hand: 3, oppHand: 2,
        ours: ['ultron-artificial-malevolence', 'hydra-assault-robot', 'machinesmith-automaton', 'vibranium-energy-daggers', 'a-i-m-synthoids'],
        theirs: ['hulk-gamma-goliath', 'she-hulk-jade-defender'],
        steps: [
          { do: 'land', note: 'Settima terra' },
          { do: 'cast', card: 'vibranium-energy-daggers', cost: 1, note: 'Pugnali di vibranio' },
          { do: 'hit', from: 'hydra-assault-robot', to: 'opp', n: 1, note: 'Loro a 2' },
          { do: 'counter', card: 'machinesmith-automaton', n: 1 },
          { do: 'pay', n: 2, note: 'Ultron copia i pugnali' },
          { do: 'copy', card: 'vibranium-energy-daggers' },
          { do: 'token', card: 'vibranium-energy-daggers', name: 'Robot 2/2 indistr.' },
          { do: 'hit', from: 'hydra-assault-robot', to: 'opp', n: 1, note: 'La copia è un artefatto: loro a 1' },
          { do: 'counter', card: 'machinesmith-automaton', n: 1 },
          { do: 'cast', card: 'a-i-m-synthoids', cost: 2, note: 'Ultimo artefatto' },
          { do: 'hit', from: 'hydra-assault-robot', to: 'opp', n: 1, note: 'Il terzo colpo chiude' },
        ],
        result: 'Hulk non combatte nemmeno: tre artefatti, tre danni, partita',
      },
    ],
  },
  play: [
    { turn: 'Turno 2', title: 'La prima macchina', text: 'HYDRA Assault Robot: da qui ogni nostra macchina che entra è un danno all\'avversario. Oppure Hydraulic Helper: un mana in più dal turno dopo. Quicksilver, se era nella mano iniziale, attacca già dal primo turno.', cards: ['hydra-assault-robot', 'hydraulic-helper', 'quicksilver-brash-blur'] },
    { turn: 'Turno 3', title: 'Arriva Ultron', text: 'Ultron o Machinesmith. Ultron è 2/4 e regge Lightning Strike, non Dark Deed: contro tante rimozioni conviene aspettare e lanciarlo insieme a un artefatto da copiare. Con l\'Helper, al terzo turno ci stanno Ultron e i pugnali.', cards: ['ultron-artificial-malevolence', 'machinesmith-automaton'] },
    { turn: 'Turni 4-5', title: 'Due per volta', text: 'Con Ultron in campo: pugnali e copia, che diventa un Robot 2/2 indistruttibile; Ultron Drone e copia, due droni 2/3. Il mana dell\'Helper paga anche le copie. Ogni arrivo fa crescere Machinesmith.', cards: ['vibranium-energy-daggers', 'ultron-drone', 'a-i-m-synthoids'] },
    { turn: 'Turni 5-6', title: 'Il corpo perfetto', text: 'The Vision vola e difende insieme, e ogni magia le dà qualcosa. Vision Quest con X = 4 la prende dal mazzo già 6/9 e con rapidità; con X = 3 prende Ultron, anche dal cimitero, 5/7.', cards: ['the-vision', 'vision-quest'] },
    { turn: 'Chiusura', title: 'Nessun difensore', text: 'Lightning Strike e Repulsor Blast tolgono i bloccanti: Repulsor Blast, tappando una creatura con forza 2, fa anche due danni all\'avversario. Machinesmith travolge, Vision passa in volo.', cards: ['repulsor-blast', 'lightning-strike', 'machinesmith-automaton'] },
  ],
  sideGuide: [
    ['HYDRA e S.H.I.E.L.D.: tante creature piccole', '2 Photon Blast Barrage', '2 Quicksilver, Brash Blur'],
    ['Stark Tech: artefatti e volanti', '2 Repulsor Blast, 2 Truck Toss', '2 Quicksilver, Brash Blur, 2 A.I.M. Synthoids'],
    ['Gamma Rage e Thor: creature grosse', '2 Repulsor Blast, 2 Evil\'s Thrall', '2 Quicksilver, Brash Blur, 2 A.I.M. Synthoids'],
    ['Doom Reigns e Thunderbolts: rimozioni', '3 We Say Thee Nay!, 3 Thirst for Knowledge, 1 Vision Quest', '3 Vibranium Energy Daggers, 2 Quicksilver, Brash Blur, 2 Repulsor Blast'],
  ],
  matchups: [
    { vs: 'Stark Tech', text: 'Macchine contro macchine. Iron Man ha costituzione 4: Lightning Strike non basta, serve Repulsor Blast, oppure la nostra Vision, 2/5, che lo ferma in aria. Il loro Repulsor Blast toglie Ultron, quindi va lanciato con mana per copiare. Dalla sideboard altri due Repulsor Blast e Truck Toss.' },
    { vs: 'Doom Reigns', text: 'Dark Deed e Hour of Defeat cercano Ultron, We Say Thee Nay! lo contrasta: meglio non dipendere da lui. Vision Quest lo riporta dal cimitero, 5/7. M.O.D.O.K. dà -1/-1 a tutte le nostre creature e uccide Quicksilver: Lightning Strike lo toglie finché è piccolo. Dalla sideboard We Say Thee Nay! e Thirst for Knowledge per la partita lunga.' },
    { vs: 'Scarlet Witch & Vision', text: 'Vision contro Vision: la loro e la nostra si fermano a vicenda in aria, e a terra i robot sono più numerosi. Lightning Strike toglie Wanda prima che le loro magie grandi costino poco. Attenzione ad Avengers Disassembled dalla loro sideboard: tre danni a ogni creatura, restano in piedi solo Ultron e Vision.' },
  ],
}

export default deck
