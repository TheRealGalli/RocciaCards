import type { Deck } from './types'

/* Scarlet Witch & Vision — rosso-blu. Un mazzo di magie: Wanda sconta le magie grandi, Vision, Wiccan e Speed reagiscono a ogni magia non creatura,
   Vision Quest riporta in campo Vision o Viv dal mazzo o dal cimitero. Solo la famiglia di Wanda e Vision tra le creature. Prezzi da msh.json (basi a 0 €).
   Giro di rinforzo (dicembre 2026): il set non ha altre carte di Wanda (niente Agatha, Darkhold, Westview), quindi la forza viene dai numeri:
   4 The Vision e 4 Vision Quest (il motore si trova sempre), 4 Lightning Strike (la risposta più economica del set), 1 Multiversal Incursion
   (le incursioni di Multiverse of Madness: con Wanda costa cinque e raddoppia la famiglia). Fuori Super Suit, Repulsor Blast (carta di Iron Man),
   Frozen in Ice (carta di Capitan America), Blazing Crescendo, 1 Vision of Love e 1 Atlantis Attacks dal main.
   Carte neutre, senza personaggi di altri mondi nel nome: S.H.I.E.L.D. Flying Car (lampo: esilia Wanda in risposta a una rimozione e la riporta
   alla fase finale; è un veicolo, quindi Truck Toss costa {R}{R} anche senza Wanda), Lightning Strike e Thirst for Knowledge. */

// Demo: Wanda a forza 2 toglie sempre 2 mana generici a ogni magia grande (tutte hanno almeno 2 mana generici nel costo).
const saved = (c: number) => 2 * c
// The Vision sceglie un effetto diverso a ogni magia non creatura: al massimo tre per turno.
const vis = (c: number) => Math.min(c, 3)

const deck: Deck = {
  id: 'witch',
  name: 'Scarlet Witch & Vision',
  hero: 'Wanda e Vision',
  side: 'Eroi',
  title: ['WANDA', 'VISION'],
  hud: 'Roccia · Westview 01',
  colors: 'Rosso-blu',
  tagline: 'Wanda, Vision e i loro figli. Tutto Marvel Super Heroes.',
  pitch: 'Un mazzo di magie. Wanda rende più economiche le magie grandi; Vision, Wiccan e Speed reagiscono a ogni magia non creatura. Se Wanda cade, Vision Quest riporta in campo Vision o Viv e le carte continuano ad arrivare. Multiversal Incursion raddoppia tutta la famiglia. 75 carte nuove, sigillate, pronte da giocare.',
  tag: 'Famiglia',
  legend: 'Wanda, Vision, i figli Wiccan e Speed, Viv, il fratello Quicksilver e le magie della famiglia. Photon è Monica Rambeau, da WandaVision.',
  playLead: 'Wanda arriva al terzo turno e le magie da quattro mana o più costano due mana in meno. Vision Quest porta in campo Vision o Viv dal mazzo o dal cimitero, e le carte pescate tengono vivo il piano anche quando Wanda cade.',
  marquee: [
    'The Scarlet Witch', 'The Vision', 'Viv Vision, Teen Synthezoid', 'Wiccan, Rising Magician', 'Speed, Young Avenger',
    'Quicksilver, Brash Blur', 'Vision Quest', 'Hex Magic', 'Multiversal Incursion', 'Truck Toss',
  ],
  fan: ['wiccan-rising-magician', 'speed-young-avenger', 'the-scarlet-witch', 'the-vision', 'vision-quest'],
  list: [
    { title: 'Creature', cards: [
      { n: 1, name: 'Quicksilver, Brash Blur', key: true },
      { n: 2, name: 'Speed, Young Avenger', key: true },
      { n: 4, name: 'The Scarlet Witch', key: true },
      { n: 3, name: 'Viv Vision, Teen Synthezoid', key: true },
      { n: 4, name: 'The Vision', key: true },
      { n: 2, name: 'Wiccan, Rising Magician', key: true },
    ] },
    { title: 'Magie', cards: [
      { n: 4, name: 'Lightning Strike' },
      { n: 2, name: 'We Say Thee Nay!' },
      { n: 2, name: 'S.H.I.E.L.D. Flying Car' },
      { n: 2, name: 'Thirst for Knowledge' },
      { n: 1, name: 'Hex Magic', key: true },
      { n: 3, name: 'Truck Toss' },
      { n: 1, name: 'Trickster\'s Stratagem' },
      { n: 1, name: 'Photon Blast Barrage', key: true },
      { n: 4, name: 'Vision Quest', key: true },
      { n: 1, name: 'Atlantis Attacks' },
      { n: 1, name: 'Multiversal Incursion', key: true },
    ] },
    { title: 'Terre', cards: [
      { n: 4, name: 'Stark Industries' }, { n: 2, name: 'Avengers Tower' }, { n: 9, name: 'Mountain' }, { n: 7, name: 'Island' },
    ] },
    { title: 'Sideboard', cards: [
      { n: 3, name: 'Avengers Disassembled', key: true }, { n: 1, name: 'Photon Blast Barrage', key: true }, { n: 2, name: 'Depower' },
      { n: 2, name: 'Trickster\'s Stratagem' }, { n: 2, name: 'We Say Thee Nay!' }, { n: 1, name: 'Truck Toss' },
      { n: 1, name: 'Hex Magic', key: true }, { n: 1, name: 'Vision of Love', key: true }, { n: 1, name: 'Atlantis Attacks' },
      { n: 1, name: 'Wiccan, Rising Magician', key: true },
    ] },
  ],
  tokens: [{ n: 1, name: 'Leviathan' }],   // pedine vere del set (tmsh), incluse oltre le 75 carte
  price: { main: 10.21, side: 5.95 },
  sale: 34.80,   // prezzo di vendita al pubblico, euro
  stars: [
    { slug: 'the-scarlet-witch', name: 'The Scarlet Witch', copies: 4, role: 'La strega', text: '2/3 a tre mana. Le istantanee e le stregonerie con valore di mana 4 o più costano meno: tanti mana generici quanta è la sua forza. Con forza 2, Truck Toss costa solo {R}{R}.' },
    { slug: 'the-vision', name: 'The Vision', copies: 4, role: 'Il sintezoide', text: 'Artefatto creatura 2/5 volante con cautela, a quattro mana. Ogni volta che lanciamo una magia non creatura sceglie un effetto non ancora scelto nel turno: doppio attacco, indistruttibile o pescare una carta.' },
    { slug: 'viv-vision-teen-synthezoid', name: 'Viv Vision, Teen Synthezoid', copies: 3, role: 'La figlia', text: 'Artefatto creatura 2/2 volante a tre mana. Quando attacca pesca una carta, se ha forza 4 o più. Il suo power-up costa sette, ma solo quattro nel turno in cui entra: due segnalini +1/+1.' },
    { slug: 'vision-quest', name: 'Vision Quest', copies: 4, role: 'Il ritorno', text: 'Stregoneria {X}{U}{R}. Cerca nel mazzo o nel cimitero un artefatto creatura con valore di mana X o meno e lo mette in campo con X segnalini +1/+1. Con X 4 o più ha rapidità. Con Wanda, X=3 costa {1}{U}{R} e porta Viv 5/5 che pesca quando attacca.' },
    { slug: 'wiccan-rising-magician', name: 'Wiccan, Rising Magician', copies: 2, role: 'Il figlio mago', text: '4/4 volante a cinque mana. Ogni volta che lanciamo una magia non creatura, esilia un altro permanente non terra e non pedina, che torna all\'inizio della fase finale. Un bloccante sparisce per il turno.' },
    { slug: 'speed-young-avenger', name: 'Speed, Young Avenger', copies: 2, role: 'Il figlio veloce', text: '2/2 con rapidità a due mana. Ogni volta che lanciamo una magia non creatura possiamo pagare un mana: una creatura con rapidità può essere bloccata solo da creature con rapidità in questo turno.' },
    { slug: 'multiversal-incursion', name: 'Multiversal Incursion', copies: 1, role: 'L\'incursione', text: 'Gli universi che si scontrano di Multiverse of Madness. Stregoneria da sette mana, cinque con Wanda: per ogni nostra creatura non pedina crea una copia non leggendaria. Due Wanda scontano quattro mana, due Vision reagiscono a ogni magia.' },
    { slug: 'thirst-for-knowledge', name: 'Thirst for Knowledge', copies: 2, role: 'La scorta', text: 'Vision impara tutto quello che può. Istantaneo da tre mana: peschiamo tre carte, poi ne scartiamo due, oppure un solo artefatto. Una copia in più di Vision o di Viv va nel cimitero, e Vision Quest la va a riprendere.' },
    { slug: 'hex-magic', name: 'Hex Magic', copies: 1, role: 'La magia del caos', text: 'Stregoneria da tre mana. Esilia tutta la mano e pesca altrettante carte. Fino alla fine del nostro prossimo turno possiamo giocare anche le carte esiliate: è come avere due mani.' },
    { slug: 'truck-toss', name: 'Truck Toss', copies: 3, role: 'Il colpo', text: 'Istantaneo da quattro mana: quattro danni a qualsiasi bersaglio. Con Wanda in campo, o con S.H.I.E.L.D. Flying Car, costa solo {R}{R}.' },
    { slug: 's-h-i-e-l-d-flying-car', name: 'S.H.I.E.L.D. Flying Car', copies: 2, role: 'Il passaggio degli Avengers', text: 'Wanda e Vision sono Avengers: quando serve, lo S.H.I.E.L.D. manda un\'auto. Veicolo volante 3/3 con lampo a tre mana. Quando entra esilia una nostra creatura, che torna in campo alla fase finale: in risposta a una rimozione Wanda sparisce e poi ritorna. Speed lo guida, e con un veicolo Truck Toss costa {R}{R} anche senza Wanda.' },
    { slug: 'we-say-thee-nay', name: 'We Say Thee Nay!', copies: 2, role: 'Lo scudo', text: 'Istantaneo da due mana: neutralizza una magia, a meno che chi la lancia paghi {2}. Con il gioco di squadra (teamwork 2) deve pagare {4}. Tiene in vita Wanda contro le rimozioni: Speed da solo basta per il gioco di squadra.' },
  ],
  lineage: {
    title: ['La famiglia', 'di Wanda'],
    lead: 'Wanda Maximoff, il sintezoide Vision, i figli Billy e Tommy, Viv e il fratello Pietro. Il mazzo li mette tutti in campo insieme.',
    items: [
      { art: 'the-scarlet-witch', tag: 'La madre', name: 'Scarlet Witch', text: 'Wanda Maximoff, la strega che piega la realtà.' },
      { art: 'the-vision', tag: 'Il padre', name: 'Vision', text: 'Il sintezoide degli Avengers, che impara a essere umano.' },
      { art: 'viv-vision-teen-synthezoid', tag: 'La figlia di Vision', name: 'Viv Vision', text: 'La giovane sintezoide costruita da Vision.' },
      { art: 'wiccan-rising-magician', tag: 'Il figlio', name: 'Wiccan', text: 'Billy Kaplan, mago come la madre.' },
      { art: 'speed-young-avenger', tag: 'Il gemello', name: 'Speed', text: 'Tommy Shepherd, veloce come lo zio.' },
      { art: 'quicksilver-brash-blur', tag: 'Lo zio', name: 'Quicksilver', text: 'Pietro Maximoff, fratello gemello di Wanda.' },
    ],
  },
  engine: {
    title: ['Magie grandi,', 'mana piccolo'],
    lead: 'Con Wanda in campo ogni istantaneo o stregoneria da quattro mana o più costa due mana in meno. E ogni magia fa scattare Vision e Wiccan. Prova tu: lancia le magie grandi e guarda quanto risparmi.',
    card: 'the-scarlet-witch',
    itemsLabel: 'Magie grandi lanciate',
    items: [
      { slug: 'truck-toss', name: 'Truck Toss', short: '4 danni per {R}{R}' },
      { slug: 'trickster-s-stratagem', name: 'Trickster\'s Stratagem', short: 'via una creatura per {1}{U}' },
      { slug: 'photon-blast-barrage', name: 'Photon Blast Barrage', short: 'X=2: tre colpi da 1 per {R}{R}' },
      { slug: 'vision-quest', name: 'Vision Quest', short: 'X=4: Vision 6/9 per {2}{U}{R}' },
      { slug: 'atlantis-attacks', name: 'Atlantis Attacks', short: 'Leviatano o rimbalzo per {3}{U}{U}' },
      { slug: 'multiversal-incursion', name: 'Multiversal Incursion', short: 'una copia di ogni creatura per {3}{U}{U}' },
    ],
    start: [],
    mainLabel: 'Mana risparmiati con Wanda',
    main: c => String(saved(c)),
    mainUnit: ' mana',
    sum: c => c === 0
      ? 'Nessuna magia lanciata'
      : `${c} ${c === 1 ? 'magia' : 'magie'} non creatura · Wiccan esilia fino a ${c} ${c === 1 ? 'permanente' : 'permanenti'} per il turno`,
    subLabel: 'Effetti di The Vision',
    sub: c => `${vis(c)}/3`,
    note: c => c === 0
      ? 'Wanda a forza 2 toglie due mana generici a ogni magia grande. Il mana colorato resta.'
      : c === 1
        ? 'Una magia: The Vision sceglie un effetto. Di solito una carta, o il doppio attacco se attacca.'
        : c === 2
          ? 'Due magie: The Vision pesca e prende anche doppio attacco o indistruttibile.'
          : `Dalla terza magia The Vision ha già tutto: doppio attacco, indistruttibile e una carta. Wanda invece continua a scontare: ${saved(c)} mana in tutto.`,
    empty: 'Wanda a forza 2, The Vision e Wiccan in campo. Aggiungi le magie grandi.',
    fine: 'La demo conta Wanda a forza 2, Vision Quest con X=4 e Photon Blast Barrage con X=2. Non conta il mana per lanciarle, i segnalini che Trickster\'s Stratagem può mettere su Wanda, la seconda Wanda creata da Multiversal Incursion né il mana che si paga per Speed. Lo sconto toglie solo mana generico, mai quello colorato.',
    panels: [
      { t: 'Prepara', d: 'Speed e Quicksilver tengono il ritmo, quattro Lightning Strike tolgono le prime minacce. Al terzo turno arriva Wanda o Viv Vision. We Say Thee Nay! e S.H.I.E.L.D. Flying Car la proteggono dalle rimozioni.' },
      { t: 'Sconta', d: 'Con Wanda in campo Truck Toss e Trickster\'s Stratagem costano due mana: due rimozioni nello stesso turno. Thirst for Knowledge e Hex Magic riempiono la mano.' },
      { t: 'Chiudi', d: 'Vision Quest porta Vision o Viv dal mazzo o dal cimitero, grandi e volanti. Ogni magia dopo dà a Vision doppio attacco, indistruttibilità o una carta, e Wiccan toglie di mezzo un bloccante. Multiversal Incursion copia tutta la famiglia.' },
    ],
    scenes: [
      {
        title: 'Due giganti, un turno',
        line: 'Turno 6 contro Gamma Rage: Hulk appena sceso, loro tappati, noi a 11',
        vs: 'Gamma Rage', turn: 6, who: 'noi', lands: 5, oppLands: 5, oppLandsTapped: 5,
        life: { noi: 11, opp: 18 }, hand: 4, oppHand: 2,
        ours: ['the-scarlet-witch', 'trickster-s-stratagem', 'truck-toss'],
        theirs: ['hulk-gamma-goliath', 'she-hulk-jade-defender'],
        steps: [
          { do: 'land', note: 'Sesta terra' },
          { do: 'cast', card: 'trickster-s-stratagem', cost: 2, note: 'Wanda sconta 2: costa {1}{U}' },
          { do: 'destroy', card: 'hulk-gamma-goliath', note: 'Hulk torna nel loro mazzo' },
          { do: 'draw', n: 1, note: 'Wanda trama: peschiamo e scartiamo' },
          { do: 'counter', card: 'the-scarlet-witch', n: 1, note: 'Scartata una magia: Wanda è 3/4' },
          { do: 'bin', card: 'trickster-s-stratagem' },
          { do: 'cast', card: 'truck-toss', cost: 2, note: 'Istantaneo da quattro, pagato {R}{R}' },
          { do: 'hit', from: 'truck-toss', to: 'she-hulk-jade-defender', n: 4, note: 'Quattro danni: She-Hulk è 4/4' },
          { do: 'destroy', card: 'she-hulk-jade-defender' },
          { do: 'bin', card: 'truck-toss', note: 'Restano due terre stappate' },
        ],
        result: 'Quattro mana, due giganti via: Wanda cresce e il campo è libero',
      },
      {
        title: 'Vision torna, si chiude',
        line: 'Turno 6 contro Stark Tech: loro a 10 e tappati, Vision è nel cimitero',
        vs: 'Stark Tech', turn: 6, who: 'noi', lands: 5, oppLands: 6, oppLandsTapped: 6,
        life: { noi: 12, opp: 10 }, hand: 3, oppHand: 2,
        ours: ['the-scarlet-witch', 'wiccan-rising-magician', 'vision-quest', 'the-vision'],
        theirs: ['iron-man-master-of-machines', 'futurist-forge'],
        steps: [
          { do: 'land', note: 'Sesta terra' },
          { do: 'cast', card: 'vision-quest', cost: 4, note: 'X=4: con Wanda costa {2}{U}{R}' },
          { do: 'destroy', card: 'iron-man-master-of-machines', note: 'Wiccan: Iron Man esiliato fino a fine turno' },
          { do: 'enter', card: 'the-vision', note: 'Dal cimitero, con rapidità' },
          { do: 'counter', card: 'the-vision', n: 4, note: 'Ora è 6/9 volante' },
          { do: 'bin', card: 'vision-quest' },
          { do: 'attack', card: 'the-vision', vig: true, note: 'Cautela: resta stappato' },
          { do: 'attack', card: 'wiccan-rising-magician', note: 'Nessun volante a bloccare' },
          { do: 'hit', from: 'the-vision', to: 'opp', n: 6 },
          { do: 'hit', from: 'wiccan-rising-magician', to: 'opp', n: 4 },
        ],
        result: 'Iron Man fuori per un turno: 10 danni in volo, partita chiusa',
      },
      {
        title: 'Vision non muore',
        line: 'Turno 6 contro Thunderbolts, dopo il side: Hour of Defeat su The Vision',
        vs: 'Thunderbolts', turn: 6, who: 'opp', lands: 5, oppLands: 6,
        life: { noi: 13, opp: 15 }, hand: 4, oppHand: 3,
        ours: ['the-scarlet-witch', 'the-vision', 'truck-toss'],
        theirs: ['winter-soldier-icy-assassin', 'hour-of-defeat'],
        steps: [
          { do: 'cast', card: 'hour-of-defeat', cost: 4, who: 'opp', note: 'Dal loro side: bersaglio The Vision' },
          { do: 'cast', card: 'truck-toss', cost: 2, note: 'In risposta: {R}{R} grazie a Wanda' },
          { do: 'buff', card: 'the-vision', text: 'indistruttibile', note: 'Vision sceglie: indistruttibile' },
          { do: 'hit', from: 'truck-toss', to: 'winter-soldier-icy-assassin', n: 4, note: 'Quattro danni a Winter Soldier' },
          { do: 'destroy', card: 'winter-soldier-icy-assassin' },
          { do: 'bin', card: 'truck-toss' },
          { do: 'bin', card: 'hour-of-defeat', note: 'Vision indistruttibile: non muore' },
        ],
        result: 'Due mana: Winter Soldier giù, Vision salva, la loro rimozione sprecata',
      },
    ],
  },
  play: [
    { turn: 'Turni 1-2', title: 'Si parte veloci', text: 'Quicksilver può iniziare già in campo. Speed attacca subito. Lightning Strike pulisce la strada: sono quattro, e a fine partita vanno in faccia.', cards: ['quicksilver-brash-blur', 'speed-young-avenger', 'lightning-strike'] },
    { turn: 'Turno 3', title: 'Wanda o Viv', text: 'The Scarlet Witch è il motore: da qui le magie da quattro mana o più costano due mana in meno. Se l\'avversario ha rimozioni pronte, prima Viv Vision o Thirst for Knowledge, e Wanda quando c\'è mana per coprirla: We Say Thee Nay! o S.H.I.E.L.D. Flying Car, che la esilia e la riporta alla fase finale.', cards: ['the-scarlet-witch', 'we-say-thee-nay', 's-h-i-e-l-d-flying-car'] },
    { turn: 'Turno 4', title: 'Due magie in un turno', text: 'Con Wanda, Truck Toss costa {R}{R} e Trickster\'s Stratagem {1}{U}: due rimozioni nello stesso turno. Oppure Vision Quest con X=3 a {1}{U}{R}: Viv entra 5/5 volante e pesca quando attacca.', cards: ['truck-toss', 'trickster-s-stratagem', 'vision-quest'] },
    { turn: 'Turno 5-6', title: 'Arriva Vision', text: 'Vision Quest con X=4 costa quattro mana con Wanda: The Vision entra dal mazzo o dal cimitero come 6/9 volante, con cautela e rapidità. Attacca subito, e ogni magia gli dà un effetto.', cards: ['vision-quest', 'the-vision', 'the-scarlet-witch'] },
    { turn: 'Partita lunga', title: 'Le carte non finiscono', text: 'Se Wanda cade, il piano va avanti: Thirst for Knowledge e Hex Magic riempiono la mano, Vision pesca, Vision Quest riprende i sintezoidi dal cimitero. Wiccan esilia un bloccante a ogni magia. Con Wanda e Vision in campo, Multiversal Incursion a cinque mana li raddoppia.', cards: ['hex-magic', 'multiversal-incursion', 'wiccan-rising-magician'] },
  ],
  sideGuide: [
    ['HYDRA e S.H.I.E.L.D.: tante creature piccole', '3 Avengers Disassembled, 1 Photon Blast Barrage, 2 Depower', '2 We Say Thee Nay!, 1 Atlantis Attacks, 1 Multiversal Incursion, 1 Hex Magic, 1 Trickster\'s Stratagem'],
    ['Gamma Rage: creature grosse e danni', '2 Trickster\'s Stratagem, 1 Truck Toss, 2 Depower', '1 Photon Blast Barrage, 1 Quicksilver, Brash Blur, 2 Speed, Young Avenger, 1 Hex Magic'],
    ['Stark Tech e Thor: volanti ed equipaggiamenti', '2 Trickster\'s Stratagem, 1 Atlantis Attacks, 1 Truck Toss', '1 Photon Blast Barrage, 1 Quicksilver, Brash Blur, 2 Speed, Young Avenger'],
    ['Doom Reigns: rimozioni e controllo', '2 We Say Thee Nay!, 1 Hex Magic, 1 Vision of Love, 1 Wiccan, Rising Magician, 1 Trickster\'s Stratagem', '1 Photon Blast Barrage, 1 Quicksilver, Brash Blur, 2 Speed, Young Avenger, 1 Lightning Strike, 1 Multiversal Incursion'],
    ['Thunderbolts: creature che tornano', '2 Trickster\'s Stratagem, 2 We Say Thee Nay!', '1 Photon Blast Barrage, 1 Quicksilver, Brash Blur, 1 Speed, Young Avenger, 1 Atlantis Attacks'],
    ['Thanos', '2 Trickster\'s Stratagem, 2 We Say Thee Nay!, 1 Truck Toss', '1 Photon Blast Barrage, 1 Quicksilver, Brash Blur, 2 Speed, Young Avenger, 1 Hex Magic'],
  ],
  matchups: [
    { vs: 'Stark Tech', text: 'Iron Man vola e cresce con ogni artefatto: Lightning Strike lo prende solo da piccolo, poi servono Truck Toss o Trickster\'s Stratagem, che con Wanda costano due mana. Anche loro hanno The Vision e Vision Quest. Wiccan esilia il loro artefatto migliore a ogni nostra magia, Atlantis Attacks ne rimanda in mano due. Dalla sideboard altri due Trickster\'s Stratagem rimettono Iron Man nel mazzo.' },
    { vs: 'Doom Reigns', text: 'Doom ha molte rimozioni e Dark Deed uccide Wanda. Non è più la fine: le copie di Wanda sono quattro, Viv e Vision fanno il lavoro anche da soli e Vision Quest li riprende dal cimitero. We Say Thee Nay! protegge le carte chiave e S.H.I.E.L.D. Flying Car salva Wanda da Dark Deed e da Hour of Defeat. Doctor Doom può essere indistruttibile: Trickster\'s Stratagem lo rimette nel mazzo.' },
    { vs: 'HYDRA', text: 'Tante creature piccole con minaccia. Quattro Lightning Strike e Photon Blast Barrage le tolgono a poco prezzo, The Vision 2/5 ferma gli attacchi a terra e in volo. Dalla sideboard Avengers Disassembled, la storia in cui Wanda scioglie gli Avengers, fa tre danni a ogni creatura: va lanciata prima di Wanda, che ha solo tre di costituzione.' },
  ],
}

export default deck
