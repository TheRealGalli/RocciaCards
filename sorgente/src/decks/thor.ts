import type { Deck } from './types'

/* Thor — blu-rosso con il bianco per gli Eroi, tutto Asgard. Quattro Thor Odinson e quattro Jane Foster volano, Loki in due versioni nel mazzo
   e Kid Loki in sideboard, una copia di Thor, God of Thunder e una di Mjölnir. Nessun ospite di altri film.
   Mana: 14 fonti rosse (4 Citadel, 4 Stark Industries, 6 Mountain), 8 blu (4 Stark Industries, 4 Island), 6 bianche (4 Citadel, 2 Plains);
   le 4 Avengers Tower entrano stappate e danno qualsiasi colore per gli Eroi: sono il bianco e il blu di Jane Foster e il bianco di Thor Odinson.
   Nessuna magia bianca che non sia un Eroe. Otto terre che entrano tappate.
   Degni di Mjölnir (leggendari, rossi e/o bianchi, non Villain): i due Thor e Jane Foster. I Loki sono Villain.
   Prezzi da msh.json (basi a 0 €). Nessuna pedina: nessuna carta della lista ne crea. */
const deck: Deck = {
  id: 'thor',
  name: 'Thor',
  hero: 'Thor',
  side: 'Eroi',
  title: ['DIO DEL', 'TUONO'],
  hud: 'Roccia · Asgard 01',
  colors: 'Blu-rosso, bianco per gli Eroi',
  tagline: 'Il martello, il fulmine e gli inganni di Loki. Tutto Asgard.',
  pitch: 'Solo Asgard: Thor Odinson vola e cresce con ogni magia, Jane Foster solleva Mjölnir, Loki copia i fulmini e pesca carte ma del martello non è degno. Thor, God of Thunder e Mjölnir sono una copia ciascuno: quando arrivano, ogni magia è un fulmine. 75 carte nuove, sigillate, pronte da giocare.',
  tag: 'Degno',
  legend: 'Le carte con l\'etichetta sono le creature degne di Mjölnir: leggendarie, rosse e/o bianche, non Villain. Sono i due Thor e Jane Foster. I Loki sono Villain: il martello non lo sollevano.',
  playLead: 'Si vince in volo. Jane Foster dal terzo turno e Thor dal quinto attaccano dall\'alto, i fulmini tolgono i bloccanti e ogni magia dà a Thor Odinson +2/+2. I Loki copiano le magie e pescano carte, We Say Thee Nay! protegge chi è in campo. Thor, God of Thunder e Mjölnir, una copia ciascuno, sono il colpo raro.',
  marquee: [
    'Thor Odinson', 'Thor, God of Thunder', 'The Mighty Thor, Jane Foster', 'Mjölnir, Hammer of Thor', 'Loki Laufeyson',
    'Loki, God of Mischief', 'Lightning Strike', 'We Say Thee Nay!', 'Trickster\'s Stratagem', 'Asgardian Citadel',
  ],
  fan: ['loki-laufeyson', 'the-mighty-thor-jane-foster', 'thor-odinson', 'mj-lnir-hammer-of-thor', 'thor-god-of-thunder'],
  list: [
    { title: 'Creature', cards: [
      { n: 4, name: 'Loki Laufeyson' },
      { n: 2, name: 'Loki, God of Mischief' },
      { n: 4, name: 'The Mighty Thor, Jane Foster', key: true },
      { n: 4, name: 'Thor Odinson', key: true },
      { n: 1, name: 'Thor, God of Thunder', key: true },
    ] },
    { title: 'Martello, fulmini e inganni', cards: [
      { n: 1, name: 'Mjölnir, Hammer of Thor' },
      { n: 4, name: 'Lightning Strike' },
      { n: 3, name: 'Truck Toss' },
      { n: 4, name: 'We Say Thee Nay!' },
      { n: 3, name: 'Trickster\'s Stratagem' },
      { n: 3, name: 'Blazing Crescendo' },
      { n: 3, name: 'Thirst for Knowledge' },
    ] },
    { title: 'Terre', cards: [
      { n: 4, name: 'Asgardian Citadel' }, { n: 4, name: 'Avengers Tower' }, { n: 4, name: 'Stark Industries' },
      { n: 6, name: 'Mountain' }, { n: 4, name: 'Island' }, { n: 2, name: 'Plains' },
    ] },
    { title: 'Sideboard', cards: [
      { n: 4, name: 'Depower' }, { n: 3, name: 'HULK SMASH!' }, { n: 3, name: 'Kid Loki' }, { n: 1, name: 'Avengers Disassembled' },
      { n: 1, name: 'Trickster\'s Stratagem' }, { n: 1, name: 'Truck Toss' }, { n: 1, name: 'Thirst for Knowledge' }, { n: 1, name: 'Blazing Crescendo' },
    ] },
  ],
  price: { main: 36.71, side: 2.84 },
  sale: 69.80,   // prezzo di vendita al pubblico, euro
  stars: [
    { slug: 'thor-odinson', name: 'Thor Odinson', copies: 4, role: 'Il figlio di Odino', text: '4/4 volante con cautela a cinque mana. Ha prodezza due volte: ogni magia non creatura che lanciamo gli dà +2/+2 fino a fine turno. È il Thor di ogni partita: quattro copie. È degno di Mjölnir.', quote: 'Now, my hammer shall speak for me . . . in a voice of thunder!' },
    { slug: 'thor-god-of-thunder', name: 'Thor, God of Thunder', copies: 1, role: 'Il dio del tuono', text: '5/5 volante a cinque mana, una copia. Quando entra esilia dal nostro cimitero un Equipaggiamento, un istantaneo o una stregoneria: possiamo giocarlo fino alla fine del nostro prossimo turno. Ogni volta che lanciamo una magia non creatura infligge danni pari al suo valore di mana a qualsiasi bersaglio.' },
    { slug: 'the-mighty-thor-jane-foster', name: 'The Mighty Thor, Jane Foster', copies: 4, role: 'La potente Thor', text: '3/3 volante a tre mana. Quando attacca possiamo esiliare un artefatto o una creatura non pedina: torna subito in campo, ma tappata. Un bloccante avversario non blocca più. Ogni volta che entra un nostro Equipaggiamento peschiamo una carta. È degna di Mjölnir.' },
    { slug: 'mj-lnir-hammer-of-thor', name: 'Mjölnir, Hammer of Thor', copies: 1, role: 'Il martello', text: 'Equipaggiamento leggendario a quattro mana, una copia. Quando entra infligge quattro danni a una creatura. Raddoppia tutti i danni di chi lo impugna. Si attacca per un solo mana, ma solo a una creatura degna: Thor o Jane. Dalla mano, scartandolo e pagando tre mana, infligge due danni a ogni creatura.' },
    { slug: 'loki-laufeyson', name: 'Loki Laufeyson', copies: 4, role: 'Il fratello', text: '2/1 a due mana. Con un mana si tappa e copia il prossimo istantaneo o stregoneria del turno che costi quanto la sua forza o meno: Lightning Strike diventa sei danni. Più avanti, con cinque mana, prende due segnalini +1/+1 e copia anche Truck Toss.' },
    { slug: 'loki-god-of-mischief', name: 'Loki, God of Mischief', copies: 2, role: 'Il dio dell\'inganno', text: '2/1 a due mana. Una volta per turno, quando una nostra abilità sceglie un bersaglio, peschiamo una carta. Succede con l\'attacco di Jane, con Mjölnir quando entra o si attacca, con il fulmine di Thor, God of Thunder.' },
    { slug: 'lightning-strike', name: 'Lightning Strike', copies: 4, role: 'Il fulmine', text: 'Istantaneo a due mana: tre danni a qualsiasi bersaglio. Dà +2/+2 a Thor Odinson, e Loki Laufeyson la copia.' },
    { slug: 'we-say-thee-nay', name: 'We Say Thee Nay!', copies: 4, role: 'Il no di Thor', text: 'Istantaneo a due mana, con Thor nell\'illustrazione. Annulla una magia se l\'avversario non paga due mana; quattro se per lanciarla tappiamo creature con forza totale due o più.' },
    { slug: 'trickster-s-stratagem', name: 'Trickster\'s Stratagem', copies: 3, role: 'La mossa di Loki', text: 'Stregoneria a quattro mana, con Loki alla scacchiera. Una creatura avversaria torna nel mazzo del proprietario, seconda dall\'alto o in fondo. Poi una nostra creatura pesca e scarta. Funziona anche su chi è indistruttibile.' },
    { slug: 'truck-toss', name: 'Truck Toss', copies: 3, role: 'L\'amico del lavoro', text: 'Istantaneo a quattro mana: quattro danni a qualsiasi bersaglio. È il colpo di Hulk, compagno di Thor in Thor: Ragnarok.' },
    { slug: 'blazing-crescendo', name: 'Blazing Crescendo', copies: 3, role: 'Il crescendo', text: 'Istantaneo a due mana: +3/+1 a una creatura, e la prima carta del mazzo va in esilio, giocabile fino alla fine del nostro prossimo turno. Su Thor Odinson diventa +5/+3. È il tuono che arriva dopo il lampo; se Loki la copia, le carte sono due.' },
    { slug: 'thirst-for-knowledge', name: 'Thirst for Knowledge', copies: 3, role: 'La sete di sapere', text: 'Istantaneo a tre mana: peschiamo tre carte e ne scartiamo due, oppure un solo artefatto. Nei fumetti Odino ha dato un occhio in cambio della conoscenza: a noi costa meno.' },
  ],
  lineage: {
    title: ['Il regno', 'di Asgard'],
    lead: 'Il dio del tuono, il suo martello, la sua casa, chi ne ha raccolto il nome e il fratello che lo inganna da sempre. In questo mazzo c\'è solo Asgard.',
    items: [
      { art: 'thor-odinson', tag: 'Il dio del tuono', name: 'Thor', text: 'Il figlio di Odino, principe di Asgard.' },
      { art: 'mj-lnir-hammer-of-thor', tag: 'Il martello', name: 'Mjölnir', text: 'Lo può sollevare solo chi ne è degno.' },
      { art: 'the-mighty-thor-jane-foster', tag: 'La potente Thor', name: 'Jane Foster', text: 'Solleva Mjölnir nei fumetti e in Thor: Love and Thunder.' },
      { art: 'loki-god-of-mischief', tag: 'Il fratello', name: 'Loki', text: 'Dio dell\'inganno, in tre versioni. Nessuna è degna del martello. Kid Loki aspetta in sideboard.' },
      { art: 'asgardian-citadel', tag: 'La casa', name: 'Asgard', text: 'La cittadella degli dei, oltre il ponte dell\'arcobaleno.' },
      { art: 'thor-god-of-thunder', tag: 'Il tuono', name: 'Dio del tuono', text: 'Thor, God of Thunder: ogni magia che lanciamo diventa un fulmine suo.' },
    ],
  },
  engine: {
    title: ['Ogni magia,', 'un tuono'],
    lead: 'Thor Odinson ha prodezza due volte: ogni magia non creatura che lanciamo gli dà +2/+2 fino a fine turno. Prova tu: lancia le magie del mazzo e guarda quanto cresce.',
    card: 'thor-odinson',
    itemsLabel: 'Magie da lanciare',
    items: [
      { slug: 'lightning-strike', name: 'Lightning Strike', short: 'Fulmine' },
      { slug: 'we-say-thee-nay', name: 'We Say Thee Nay!', short: 'Il no di Thor' },
      { slug: 'blazing-crescendo', name: 'Blazing Crescendo', short: 'Il crescendo' },
      { slug: 'thirst-for-knowledge', name: 'Thirst for Knowledge', short: 'Tre carte' },
      { slug: 'truck-toss', name: 'Truck Toss', short: 'Quattro danni' },
      { slug: 'trickster-s-stratagem', name: 'Trickster\'s Stratagem', short: 'La mossa di Loki' },
      { slug: 'mj-lnir-hammer-of-thor', name: 'Mjölnir, Hammer of Thor', short: 'Il martello' },
    ],
    start: [],
    mainLabel: 'Forza di Thor Odinson',
    main: c => String(4 + 2 * c),
    mainUnit: '/4',
    sum: c => `4 base + ${2 * c} da ${c} magi${c === 1 ? 'a' : 'e'} · ${4 + 2 * c}/${4 + 2 * c} in volo`,
    subLabel: 'Danni se impugna Mjölnir',
    sub: c => String(2 * (4 + 2 * c)),
    note: c => c === 0
      ? 'Thor aspetta la prima magia.'
      : c < 3
        ? 'Un fulmine toglie il bloccante e fa crescere Thor nello stesso momento.'
        : 'Il bonus dura fino a fine turno: in una partita vera due magie nello stesso turno sono già tante.',
    empty: 'Thor Odinson è un 4/4 volante con cautela. Lancia una magia non creatura.',
    fine: 'La demo somma le magie come se fossero lanciate tutte nello stesso turno e dà per scontato di avere il mana: il bonus finisce a fine turno. Non conta i danni delle magie stesse. La copia che fa Loki Laufeyson non è una magia lanciata e non dà il bonus. Non conta nemmeno il fulmine di Thor, God of Thunder. Lui e Mjölnir sono una copia ciascuno: il colpo raro, non il piano di ogni partita.',
    panels: [
      { t: 'Inganna', d: 'Nei primi turni scendono i Loki. Loki Laufeyson copia una Lightning Strike, Loki, God of Mischief pesca quando una nostra abilità sceglie un bersaglio. Le terre che entrano tappate si giocano qui.' },
      { t: 'Vola', d: 'Jane Foster al terzo turno, Thor Odinson al quinto. Quando Jane attacca, un bloccante avversario esce e rientra tappato. We Say Thee Nay! protegge chi è in campo.' },
      { t: 'Tuona', d: 'Ogni fulmine è +2/+2 per Thor Odinson. Mjölnir entra, infligge quattro danni e fa pescare Jane; in mano a Thor o a Jane raddoppia i danni. Thor, God of Thunder trasforma ogni magia in danni in più.' },
    ],
    scenes: [
      /* 1 · Noi di mano. T2 Loki God of Mischief, T3 Jane, T4 Jane attacca (flicker su Iron Man, loro a 17).
         Loro: T2 Helper, T3 Iron Man, T4 Armor (3) + Forge (2) = 4 terre + {U} di Helper, poi Iron Man 6/5 attacca: noi a 14.
         Nel nostro turno 5 sono tutti tappati tranne Iron Man (cautela). Thor Odinson = 5 terre su 5.
         Jane esilia Iron Man: rientra tappato come oggetto nuovo, l'Armatura resta in campo staccata. Loki pesca (una volta per turno). */
      {
        title: 'Jane spoglia Iron Man',
        line: 'Turno 5 contro Stark Tech: Iron Man 6/5 con l\'Armatura, loro tappati',
        vs: 'Stark Tech', turn: 5, who: 'noi', lands: 4, oppLands: 4, oppLandsTapped: 4, life: { noi: 14, opp: 17 }, hand: 4, oppHand: 3,
        tapped: ['hydraulic-helper'],
        ours: ['the-mighty-thor-jane-foster', 'loki-god-of-mischief', 'thor-odinson'],
        theirs: ['iron-man-master-of-machines', 'iron-man-armor', 'hydraulic-helper', 'futurist-forge'],
        steps: [
          { do: 'land', note: 'Quinta terra' },
          { do: 'cast', card: 'thor-odinson', cost: 5, note: 'Thor Odinson, 4/4 volante' },
          { do: 'attack', card: 'the-mighty-thor-jane-foster', note: 'Jane attacca: esilia Iron Man' },
          { do: 'destroy', card: 'iron-man-master-of-machines', note: 'Esiliato: l\'Armatura si stacca' },
          { do: 'enter', card: 'iron-man-master-of-machines', note: 'Torna subito in campo' },
          { do: 'tap', card: 'iron-man-master-of-machines', note: 'Ma tappato: non blocca' },
          { do: 'draw', n: 1, note: 'Loki: un\'abilità ha scelto un bersaglio' },
          { do: 'hit', from: 'the-mighty-thor-jane-foster', to: 'opp', n: 3, note: 'Helper non vola: tre danni' },
        ],
        result: 'Iron Man tappato e senza Armatura, una carta in più, loro a 14 e Thor in campo',
      },
      /* 2 · Noi di mano. Thor Odinson sceso al turno 5, Loki Laufeyson dal turno 2.
         Loro, turno 5: Abomination (4) + Lightning Strike (2) su Jane = 5 terre + Skrull. She-Hulk non ha attaccato contro Thor 4/4 con cautela: è stappata.
         Loki {1} + Lightning Strike {1}{R} = 3 terre su 6. Valore di mana 2 = forza di Loki: la copia è valida. La copia non è lanciata: prodezza una volta sola (+2/+2).
         She-Hulk 4/4 prende 3 + 3. Abomination non ha raggiungere. Restano tre terre stappate.
         Vite: She-Hulk ci ha colpito una volta, al loro turno 4 (noi 16); Jane e Loki li hanno portati a 16. */
      {
        title: 'Un fulmine, due volte',
        line: 'Turno 6 contro Gamma Rage: She-Hulk blocca in volo, loro tappati',
        vs: 'Gamma Rage', turn: 6, who: 'noi', lands: 5, oppLands: 5, oppLandsTapped: 5, life: { noi: 16, opp: 16 }, hand: 3, oppHand: 2,
        tapped: ['undercover-skrull'],
        ours: ['thor-odinson', 'loki-laufeyson', 'lightning-strike'],
        theirs: ['she-hulk-jade-defender', 'abomination-terrifying-titan', 'undercover-skrull'],
        steps: [
          { do: 'land', note: 'Sesta terra' },
          { do: 'pay', n: 1, note: 'Loki: un mana e si tappa' },
          { do: 'tap', card: 'loki-laufeyson', note: 'Copierà la prossima magia piccola' },
          { do: 'cast', card: 'lightning-strike', cost: 2, note: 'Lightning Strike su She-Hulk' },
          { do: 'buff', card: 'thor-odinson', text: '6/6', note: 'Prodezza due volte: +2/+2' },
          { do: 'copy', card: 'lightning-strike', note: 'Loki la copia' },
          { do: 'hit', from: 'lightning-strike', to: 'she-hulk-jade-defender', n: 3, note: 'La copia: tre danni' },
          { do: 'hit', from: 'lightning-strike', to: 'she-hulk-jade-defender', n: 3, note: 'L\'originale: altri tre su una 4/4' },
          { do: 'destroy', card: 'she-hulk-jade-defender', note: 'Via chi aveva raggiungere' },
          { do: 'bin', card: 'lightning-strike' },
          { do: 'attack', card: 'thor-odinson', vig: true, note: 'Abomination non vola: Thor passa' },
          { do: 'hit', from: 'thor-odinson', to: 'opp', n: 6, note: 'Sei in volo, e resta stappato' },
        ],
        result: 'Tre mana: She-Hulk distrutta, loro a 10, tre terre aperte per We Say Thee Nay!',
      },
      /* 3 · Noi di mano. Loro, turno 5: A.I.M. Scientists (4) + Aerial Doombot (1) = cinque terre, tutte tappate. Scientists 4/4 dopo connive.
         Mjölnir {3}{R} + equipaggia degno {1} = 5 terre su 6. Jane pesca per l'Equipaggiamento che entra; Loki pesca per il bersaglio
         dell'abilità di Mjölnir (una volta per turno: l'equipaggiamento e l'attacco di Jane non fanno pescare ancora).
         Aerial Doombot è un artefatto creatura non pedina: Jane lo esilia e rientra tappato. Jane 3 danni, raddoppiati.
         Vite: Jane attacca dal turno 4 (loro 20 - 3 - 3 = 14) e resta tappata: Synthoids 1/3 ci colpisce ai loro turni 3, 4 e 5 (noi 17). */
      {
        title: 'Jane solleva il martello',
        line: 'Turno 6 contro Doom Reigns: loro a 14 e tappati, noi a 17',
        vs: 'Doom Reigns', turn: 6, who: 'noi', lands: 5, oppLands: 5, oppLandsTapped: 5, life: { noi: 17, opp: 14 }, hand: 3, oppHand: 3,
        ours: ['the-mighty-thor-jane-foster', 'loki-god-of-mischief', 'mj-lnir-hammer-of-thor'],
        theirs: ['a-i-m-scientists', 'aerial-doombot', 'a-i-m-synthoids'],
        steps: [
          { do: 'land', note: 'Sesta terra' },
          { do: 'cast', card: 'mj-lnir-hammer-of-thor', cost: 4, note: 'Mjölnir entra: quattro danni' },
          { do: 'hit', from: 'mj-lnir-hammer-of-thor', to: 'a-i-m-scientists', n: 4, note: 'Sugli Scientists, 4/4' },
          { do: 'destroy', card: 'a-i-m-scientists' },
          { do: 'draw', n: 1, note: 'Jane: è entrato un Equipaggiamento' },
          { do: 'draw', n: 1, note: 'Loki: il martello ha scelto un bersaglio' },
          { do: 'pay', n: 1, note: 'Un mana: Jane è degna' },
          { do: 'buff', card: 'the-mighty-thor-jane-foster', text: 'danni ×2', note: 'Impugna Mjölnir' },
          { do: 'attack', card: 'the-mighty-thor-jane-foster', note: 'Attacca: esilia Aerial Doombot' },
          { do: 'destroy', card: 'aerial-doombot', note: 'L\'unico volante esce' },
          { do: 'enter', card: 'aerial-doombot', note: 'E rientra subito' },
          { do: 'tap', card: 'aerial-doombot', note: 'Tappato: non blocca' },
          { do: 'hit', from: 'the-mighty-thor-jane-foster', to: 'opp', n: 6, note: 'Tre danni, raddoppiati' },
        ],
        result: 'Cinque mana: Scientists distrutti, due carte pescate, loro a 8',
      },
    ],
  },
  play: [
    { turn: 'Turni 1-2', title: 'I Loki', text: 'Al primo turno una terra che entra tappata. Al secondo Loki Laufeyson o Loki, God of Mischief; se l\'avversario gioca una creatura, Lightning Strike.', cards: ['loki-laufeyson', 'loki-god-of-mischief', 'lightning-strike'] },
    { turn: 'Turno 3', title: 'La potente Thor', text: 'Jane Foster, 3/3 volante: Avengers Tower le dà il bianco o il blu che manca. Dal turno dopo, quando attacca, un bloccante avversario esce e rientra tappato. Con Loki, God of Mischief in campo è anche una carta pescata.', cards: ['the-mighty-thor-jane-foster', 'loki-god-of-mischief'] },
    { turn: 'Turno 4', title: 'Il martello o il no', text: 'Se in mano c\'è Mjölnir entra ora: quattro danni a una creatura e una carta da Jane. Altrimenti Jane attacca e teniamo due terre per We Say Thee Nay!, o tre per Thirst for Knowledge a fine turno avversario.', cards: ['mj-lnir-hammer-of-thor', 'we-say-thee-nay', 'thirst-for-knowledge'] },
    { turn: 'Turno 5', title: 'I due Thor', text: 'Thor Odinson, quattro copie, attacca e resta a difendere: dal turno dopo ogni magia gli dà +2/+2. Thor, God of Thunder, copia unica, riprende dal cimitero un fulmine o il martello.', cards: ['thor-odinson', 'thor-god-of-thunder', 'lightning-strike'] },
    { turn: 'Partita lunga', title: 'Gli inganni', text: 'Trickster\'s Stratagem rimette nel mazzo la creatura più grossa. Blazing Crescendo su Thor Odinson vale +5/+3 e una carta. Loki Laufeyson, con cinque mana, diventa 4/3 e copia anche Truck Toss: otto danni.', cards: ['trickster-s-stratagem', 'blazing-crescendo', 'truck-toss'] },
  ],
  sideGuide: [
    ['Stark Tech: artefatti e volanti', '3 HULK SMASH!', '3 Blazing Crescendo'],
    ['Gamma Rage e creature grosse', '1 Trickster\'s Stratagem, 1 Truck Toss, 2 Depower', '3 Blazing Crescendo, 1 Thirst for Knowledge'],
    ['HYDRA, S.H.I.E.L.D. e tante creature piccole', '4 Depower, 1 Avengers Disassembled, 1 Truck Toss', '4 We Say Thee Nay!, 2 Trickster\'s Stratagem'],
    ['Doom Reigns: rimozioni e controllo', '3 Kid Loki, 1 Thirst for Knowledge, 1 Blazing Crescendo', '3 Truck Toss, 2 Lightning Strike'],
  ],
  matchups: [
    { vs: 'Stark Tech', text: 'Iron Man, Master of Machines è 1/4: una Lightning Strike copiata da Loki Laufeyson lo elimina anche con l\'Armatura, Truck Toss solo senza. Quando Jane attacca e lo esilia, rientra tappato e senza equipaggiamenti. Dalla sideboard HULK SMASH! distrugge Iron Man Armor, oppure fa infliggere a Thor i suoi danni a una creatura; lo Scudo no, è indistruttibile. Attenzione a S.H.I.E.L.D. Flying Car, che lo salva dai fulmini, e a HULK SMASH! dalla loro sideboard, che distrugge Mjölnir.' },
    { vs: 'Doom Reigns', text: 'Partita lunga. Dark Deed dà -4/-4: Thor Odinson si salva se in risposta lanciamo un istantaneo, perché diventa 6/6. Contro Hour of Defeat serve We Say Thee Nay!. Dalla sideboard Kid Loki, un mana: una minaccia che cresce quando peschiamo la seconda carta del turno. M.O.D.O.K. dà -1/-1 alle nostre creature e i tre Loki non reggono: va colpito subito con Lightning Strike. Doctor Doom è indistruttibile: Trickster\'s Stratagem lo rimette nel mazzo. Non esiliarlo con Jane: rientrerebbe con altri due Doombot.' },
    { vs: 'Gamma Rage', text: 'Hulk e She-Hulk hanno raggiungere e fermano i nostri volanti. Una Lightning Strike copiata da Loki fa sei danni e basta per tutti e due; Trickster\'s Stratagem rimette Hulk nel mazzo. Quando Jane attacca, chi ha raggiungere esce e rientra tappato, e Thor passa. She-Hulk può distruggere Mjölnir. The Incredible Hulk non va colpito mentre attacca: ogni danno gli dà un segnalino e un altro combattimento.' },
  ],
}

export default deck
