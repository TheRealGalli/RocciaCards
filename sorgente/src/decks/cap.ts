import type { Deck } from './types'

/* Wings & Shield — tutto bianco, Eroi. Il Captain America di oggi: Sam Wilson con le ali e lo scudo,
   Steve Rogers che torna al suo fianco, Patriot e U.S.Agent che lo scudo l'hanno portato, e gli amici di Cap:
   War Machine (Rhodes), Agent 13 (Sharon Carter), Maria Hill, Coulson.
   Motore (dal testo): Captain America, Wings of Freedom dà +X/+X a ogni altro Hero quando attacca, X = la sua costituzione.
   Con Captain America's Shield (+0/+8) X è 9; con Super-Soldier Serum il Siero attacca lo scudo durante l'attacco e X sale a 11.
   Steve (Super-Soldier) con il segnalino scudo dà anti-bersaglio a noi e agli altri Hero; Patriot dà anti-bersaglio a chiunque.
   Perché tutto bianco: il rosso serviva solo a Red Hulk {4}{R}{R} (un Villain, senza bonus dalle ali) e a 3 Lightning Strike,
   e costava 7 Mountain che non lanciano nessuna delle nostre carte bianche più 4 terre tappate. Ora ogni terra dà bianco.
   War Machine costa {2}{R/W}: il mana ibrido si paga in bianco. U.S.Agent costa {3}{W/B}: idem.
   Red Hulk resta nella storia (lineage) come nemico di Sam, non nella lista.
   Rimozioni in bianco: lo scudo tappa una creatura quando Sam attacca e Super Villain Lockup (lampo) esilia una creatura tappata;
   Helicarrier Strike in combattimento (con Maria Hill tappata per il gioco di squadra peschiamo una carta); Web Up e Murdock's Crusade di side.
   Carte neutre (senza legame diretto con Cap): Brave Brawler ("la recluta del nuovo Cap"), Super Villain Lockup ("la cella"),
   Helicarrier Strike ("il supporto dello S.H.I.E.L.D."). Coulson è S.H.I.E.L.D., ma è il fan numero uno di Cap;
   Maria Hill e Sharon Carter sono con Steve e Sam in The Winter Soldier.
   Prezzi da msh.json, terre base a 0 come negli altri mazzi.
   Base di mana: 20 Plains e 3 Avengers Tower (mana di ogni colore per i nostri Hero, incolore per il resto). */

// Demo: Sam con lo scudo ha costituzione 9. Ogni altro Hero che attacca con lui prende +9/+9.
const SAM = 3   // Sam 3/9 in volo con lo scudo

const deck: Deck = {
  id: 'cap',
  name: 'Wings & Shield',
  hero: 'Captain America',
  side: 'Eroi',
  fx: 'shield',
  title: ['WINGS', 'SHIELD'],
  hud: 'Roccia · Washington 01',
  colors: 'Bianco',
  tagline: 'Sam Wilson con le ali e lo scudo, Steve Rogers al suo fianco. Tutto Marvel Super Heroes.',
  pitch: 'Sam Wilson vola con lo scudo: quando attacca, ogni altro Hero prende tanta forza quanta è la sua costituzione, e con lo scudo sono +9/+9. Steve Rogers torna a coprirgli le spalle, e con loro ci sono gli amici di sempre: War Machine, Sharon Carter, Maria Hill. 75 carte nuove, sigillate, pronte da giocare.',
  tag: 'Cap',
  legend: 'i due Captain America, lo scudo, il siero, gli amici di Cap e chi ne ha raccolto l\'eredità',
  playLead: 'Sam arriva al terzo turno, lo scudo al quarto: da lì ogni suo attacco dà +9/+9 agli altri Hero. Steve e Patriot lo tengono lontano dalle rimozioni, Avengers Assemble! e gli indizi di Agent 13 reggono la partita lunga.',
  theme: {
    bg: '#070816', bg2: '#0A0C1E', surface: '#10132A', surface2: '#171B38', line: '#262B50', line2: '#353C68',
    red: '#D92B45', red2: '#FF5C74', redDeep: '#6B0F22',
    gold: '#F4F6FB', gold2: '#FFFFFF',
    arc: '#C9D4EC', arc2: '#F2F6FF',
  },
  marquee: [
    'Captain America, Wings of Freedom', 'Captain America\'s Shield', 'Captain America, Super-Soldier', 'Patriot, Shield Wielder',
    'U.S.Agent, John Walker', 'Super-Soldier Serum', 'Take Up the Shield', 'War Machine, Legacy of Iron', 'Agent 13, Sharon Carter', 'Avengers Assemble!', 'Agent Phil Coulson', 'Agent Maria Hill',
  ],
  fan: ['patriot-shield-wielder', 'captain-america-super-soldier', 'captain-america-wings-of-freedom', 'captain-america-s-shield', 'war-machine-legacy-of-iron'],
  list: [
    { title: 'Creature', cards: [
      { n: 2, name: 'Agent Maria Hill', key: true },
      { n: 3, name: 'Patriot, Shield Wielder', key: true },
      { n: 2, name: 'Brave Brawler' },
      { n: 2, name: 'Agent Phil Coulson', key: true },
      { n: 4, name: 'Captain America, Wings of Freedom', key: true },
      { n: 2, name: 'Captain America, Super-Soldier', key: true },
      { n: 3, name: 'War Machine, Legacy of Iron', key: true },
      { n: 2, name: 'Agent 13, Sharon Carter', key: true },
      { n: 3, name: 'U.S.Agent, John Walker', key: true },
    ] },
    { title: 'Scudo e magie', cards: [
      { n: 3, name: 'Captain America\'s Shield', key: true },
      { n: 2, name: 'Super-Soldier Serum', key: true },
      { n: 2, name: 'Take Up the Shield', key: true },
      { n: 3, name: 'Helicarrier Strike' },
      { n: 2, name: 'Super Villain Lockup' },
      { n: 2, name: 'Avengers Assemble!' },
    ] },
    { title: 'Terre', cards: [
      { n: 3, name: 'Avengers Tower' }, { n: 20, name: 'Plains' },
    ] },
    { title: 'Sideboard', cards: [
      { n: 1, name: 'Captain America, Super-Soldier', key: true }, { n: 2, name: 'Take Up the Shield', key: true },
      { n: 1, name: 'Agent 13, Sharon Carter', key: true }, { n: 1, name: 'Avengers Assemble!' },
      { n: 1, name: 'Brave Brawler' }, { n: 1, name: 'Helicarrier Strike' }, { n: 1, name: 'Super Villain Lockup' },
      { n: 2, name: 'Raft Security Officer' }, { n: 2, name: 'Web Up' }, { n: 3, name: 'Murdock\'s Crusade' },
    ] },
  ],
  tokens: [{ n: 2, name: 'Sturdy Shield' }, { n: 2, name: 'Clue' }],   // pedine vere del set (tmsh): l'equipaggiamento di U.S.Agent e gli indizi di Agent 13
  price: { main: 12.88, side: 3.80 },   // da msh.json, terre base a 0 come negli altri mazzi
  sale: 34.80,   // prezzo di vendita al pubblico, euro
  stars: [
    { slug: 'captain-america-wings-of-freedom', name: 'Captain America, Wings of Freedom', copies: 4, role: 'Sam Wilson', text: '3/1 volante con attacco improvviso e salvaguardia {1}, a tre mana. Quando attacca, ogni altro nostro Hero prende +X/+X fino a fine turno: X è la sua costituzione. Con lo scudo X è 9.' },
    { slug: 'captain-america-s-shield', name: 'Captain America\'s Shield', copies: 3, role: 'Lo scudo', text: 'Equipaggiamento leggendario e indistruttibile a due mana, equipaggia {2}. Dà +0/+8 e cautela. Ogni volta che chi lo porta attacca, tappa una creatura dell\'avversario: un bloccante in meno.' },
    { slug: 'captain-america-super-soldier', name: 'Captain America, Super-Soldier', copies: 2, role: 'Steve Rogers', text: '3/2 con attacco improvviso a tre mana. Entra con un segnalino scudo, che si toglie al posto di un danno o di una distruzione. Finché lo ha, noi e gli altri nostri Hero siamo anti-bersaglio.' },
    { slug: 'patriot-shield-wielder', name: 'Patriot, Shield Wielder', copies: 3, role: 'La guardia', text: '2/2 a due mana. Per {2} e tap, un\'altra nostra creatura prende +2/+0 e anti-bersaglio fino a fine turno. Usato in risposta a una rimozione, la lascia senza bersaglio: va a vuoto.' },
    { slug: 'super-soldier-serum', name: 'Super-Soldier Serum', copies: 2, role: 'Il siero', text: 'Aura a due mana: +2/+2, attacco improvviso e cautela. Quando la creatura attacca o blocca, le attacchiamo gratis i nostri equipaggiamenti. Su Sam facciamo risolvere il Siero prima delle ali: prende lo scudo e X sale a 11, ma in quell\'attacco lo scudo non tappa nessuno.' },
    { slug: 'u-s-agent-john-walker', name: 'U.S.Agent, John Walker', copies: 3, role: 'L\'altro Cap', text: '3/2 a quattro mana, si lancia col solo bianco. Entra con Sturdy Shield, una pedina equipaggiamento che dà +1/+2: è subito un 4/4. Con le ali di Sam attacca da 13/13.' },
    { slug: 'agent-13-sharon-carter', name: 'Agent 13, Sharon Carter', copies: 2, role: 'Sharon Carter', text: '3/2 a tre mana, Hero. Ogni volta che una nostra creatura attacca da sola, indaghiamo: una pedina Indizio, che per {2} si sacrifica e fa pescare una carta. Sam con lo scudo attacca da solo senza rischi, in volo e con cautela: un indizio a turno.' },
    { slug: 'agent-phil-coulson', name: 'Agent Phil Coulson', copies: 2, role: 'Il fan numero uno', text: '2/2 con cautela a due mana. Tap: un segnalino +1/+1 su ogni altro nostro Hero. Su Sam alza la costituzione, quindi anche il bonus che dà a tutti quando attacca.' },
    { slug: 'take-up-the-shield', name: 'Take Up the Shield', copies: 2, role: 'Il passaggio', text: 'Istantaneo a due mana: un segnalino +1/+1, legame vitale e indistruttibile fino a fine turno. Salva un Hero da Lightning Strike o da Hour of Defeat, e vince un combattimento.' },
    { slug: 'avengers-assemble', name: 'Avengers Assemble!', copies: 2, role: 'Il grido', text: 'Incantesimo con lampo a cinque mana: i nostri Hero prendono +2/+2. Alla fine di ogni turno in cui abbiamo attaccato con un Hero, o ne è entrato uno, peschiamo una carta.' },
    { slug: 'helicarrier-strike', name: 'Helicarrier Strike', copies: 3, role: 'Il supporto', text: 'Istantaneo a un mana: 2 danni a una creatura che attacca o blocca. Con il gioco di squadra (tappiamo creature con forza totale 2 o più) i danni sono 4.' },
    { slug: 'super-villain-lockup', name: 'Super Villain Lockup', copies: 2, role: 'La cella', text: 'Incantesimo con lampo a due mana: esilia una creatura TAPPATA dell\'avversario finché resta in campo. Lo scudo ne tappa una ogni volta che Sam attacca: la tappiamo e la chiudiamo in cella. Funziona anche su chi ha appena attaccato.' },
    { slug: 'war-machine-legacy-of-iron', name: 'War Machine, Legacy of Iron', copies: 3, role: 'L\'aviazione', text: 'James Rhodes, colonnello dell\'aviazione: è lui che accoglie Sam quando consegna lo scudo. 1/3 volante a tre mana: costa {2}{R/W}, e il mana ibrido lo paghiamo in bianco. A ogni nostro combattimento dà a un\'altra creatura +X/+0, con X la sua forza. È un Hero: con le ali di Sam attacca in volo da 10/12.' },
    { slug: 'agent-maria-hill', name: 'Agent Maria Hill', copies: 2, role: 'La vice di Fury', text: '2/1 a un mana, Hero: la nostra giocata del primo turno. Ogni volta che la tappiamo per pagare un gioco di squadra prende un segnalino +1/+1 e peschiamo una carta: con Helicarrier Strike sono 4 danni e una carta in più.' },
    { slug: 'brave-brawler', name: 'Brave Brawler', copies: 2, role: 'La recluta', text: 'Una recluta del nuovo Cap. 2/1 con legame vitale a due mana; power-up {4}{W}: due segnalini +1/+1. Con le ali di Sam attacca da 11/10, e ogni danno che fa diventa vita per noi.' },
  ],
  lineage: {
    title: ['Lo scudo', 'passa di mano'],
    lead: 'Da Steve a Sam, con chi lo scudo l\'ha portato e chi l\'ha sfidato. Il mazzo li mette in campo insieme.',
    items: [
      { art: 'captain-america-wings-of-freedom', tag: 'Il nuovo Cap', name: 'Sam Wilson', text: 'L\'ex Falcon con lo scudo e le ali: è Captain America in Brave New World (2025).' },
      { art: 'captain-america-super-soldier', tag: 'Il ritorno', name: 'Steve Rogers', text: 'Chris Evans torna nei suoi panni in Avengers: Doomsday, in sala dal 16 dicembre.' },
      { art: 'captain-america-s-shield', tag: 'L\'eredità', name: 'Lo scudo', text: 'In Endgame Steve lo consegna a Sam.' },
      { art: 'patriot-shield-wielder', tag: 'Il nipote', name: 'Patriot', text: 'Eli Bradley, nipote di Isaiah, il super-soldato dimenticato.' },
      { art: 'u-s-agent-john-walker', tag: 'Il Cap del governo', name: 'U.S.Agent', text: 'John Walker ha portato lo scudo, poi è finito nei Thunderbolts*.' },
      { art: 'red-hulk', tag: 'Il nemico', name: 'Red Hulk', text: 'Thaddeus Ross diventa Red Hulk e affronta Sam. Nel mazzo non c\'è: sta dall\'altra parte.' },
    ],
  },
  engine: {
    title: ['Uno scudo,', '+9/+9 a tutti'],
    lead: 'Sam con lo scudo ha costituzione 9: quando attacca, ogni altro Hero prende +9/+9. Prova tu: fai attaccare i nostri Hero insieme a lui e guarda i danni salire.',
    card: 'captain-america-wings-of-freedom',
    itemsLabel: 'Hero che attaccano con Sam',
    items: [
      { slug: 'agent-maria-hill', name: 'Agent Maria Hill', short: '2/1 → 11/10', n: 11 },
      { slug: 'patriot-shield-wielder', name: 'Patriot, Shield Wielder', short: '2/2 → 11/11', n: 11 },
      { slug: 'brave-brawler', name: 'Brave Brawler', short: '2/1 → 11/10, legame vitale', n: 11 },
      { slug: 'agent-phil-coulson', name: 'Agent Phil Coulson', short: '2/2 → 11/11, cautela', n: 11 },
      { slug: 'war-machine-legacy-of-iron', name: 'War Machine, Legacy of Iron', short: '1/3 → 10/12, in volo', n: 10 },
      { slug: 'agent-13-sharon-carter', name: 'Agent 13, Sharon Carter', short: '3/2 → 12/11', n: 12 },
      { slug: 'captain-america-super-soldier', name: 'Captain America, Super-Soldier', short: '3/2 → 12/11, attacco improvviso', n: 12 },
      { slug: 'u-s-agent-john-walker', name: 'U.S.Agent con Sturdy Shield', short: '4/4 → 13/13', n: 13 },
    ],
    start: ['captain-america-wings-of-freedom', 'captain-america-s-shield'],
    mainLabel: 'Danni in un attacco',
    main: c => String(SAM + c),
    mainUnit: ' danni',
    sum: c => c === 0
      ? 'Solo Sam: 3 in volo, e lo scudo tappa un bloccante'
      : `Sam 3 in volo · ${c} dagli altri Hero`,
    subLabel: 'Avversario partito da 20',
    sub: c => String(Math.max(0, 20 - SAM - c)),
    note: c => c === 0
      ? 'Da solo Sam fa poco. Il bonus va agli altri Hero: ne basta uno.'
      : c <= 13
        ? 'Un Hero da due mana diventa un gigante. Lo scudo tappa il bloccante più pericoloso.'
        : 'Più di venti danni in un attacco: l\'avversario deve bloccare tutti o la partita è finita.',
    empty: 'Sam con lo scudo è in campo. Fai attaccare gli altri Hero.',
    fine: 'La demo conta Sam a costituzione 9 (solo lo scudo) e tutti gli attaccanti non bloccati. Non conta la debolezza da evocazione, il Siero (X sale a 11), Avengers Assemble!, i segnalini di Coulson, il +1/+0 di War Machine, i bloccanti che restano.',
    panels: [
      { t: 'Schiera', d: 'Maria Hill a un mana, Patriot, Brave Brawler e Coulson a due. Ogni terra dà bianco: niente terre tappate. Helicarrier Strike toglie i primi attaccanti e i primi bloccanti.' },
      { t: 'Equipaggia', d: 'Sam al terzo turno, lo scudo al quarto: 3/9 volante con cautela. Steve dà anti-bersaglio agli altri Hero, Patriot copre chi resta scoperto.' },
      { t: 'Attacca', d: 'Sam attacca: lo scudo tappa un bloccante e gli altri Hero prendono +9/+9. Super Villain Lockup esilia la creatura appena tappata. Nella partita lunga Avengers Assemble! e Agent 13 pescano carte.' },
    ],
    scenes: [
      {
        title: 'Lo scudo a Sam',
        /* Loro di mano, cinque terre: T3 HYDRA Troopers, T4 Crossbones, T5 Madame Hydra (Crossbones prende un segnalino e ci toglie 2).
           Noi: T2 Coulson, T3 Sam, T4 Patriot + lo scudo = 9 mana in quattro terre. */
        line: 'Turno 5 contro HYDRA: loro a 15, appena scesa Madame Hydra; noi a 12',
        vs: 'HYDRA', turn: 5, who: 'noi', lands: 4, oppLands: 5, oppLandsTapped: 4,
        life: { noi: 12, opp: 15 }, hand: 3, oppHand: 1,
        ours: ['captain-america-wings-of-freedom', 'agent-phil-coulson', 'patriot-shield-wielder', 'captain-america-s-shield'],
        theirs: ['hydra-troopers', 'madame-hydra', 'crossbones-malicious-mercenary'],
        steps: [
          { do: 'land', note: 'Quinta terra' },
          { do: 'pay', n: 2, note: 'Equipaggia lo scudo a Sam: 3/9' },
          { do: 'attack', card: 'captain-america-wings-of-freedom', vig: true, note: 'Sam attacca: X è 9' },
          { do: 'attack', card: 'agent-phil-coulson', vig: true },
          { do: 'attack', card: 'patriot-shield-wielder' },
          { do: 'tap', card: 'crossbones-malicious-mercenary', note: 'Lo scudo tappa Crossbones, tocco letale' },
          { do: 'buff', card: 'agent-phil-coulson', text: '11/11', note: 'Ali: +9/+9 agli altri Hero' },
          { do: 'buff', card: 'patriot-shield-wielder', text: '11/11' },
          { do: 'block', card: 'hydra-troopers', on: 'agent-phil-coulson' },
          { do: 'block', card: 'madame-hydra', on: 'patriot-shield-wielder', note: 'Devono bloccare tutti e due' },
          { do: 'hit', from: 'captain-america-wings-of-freedom', to: 'opp', n: 3, note: 'Sam in volo: loro a 12' },
          { do: 'destroy', card: 'hydra-troopers', note: 'Coulson: 11 danni' },
          { do: 'destroy', card: 'madame-hydra', note: 'Patriot: 11 danni' },
        ],
        result: 'Due bloccanti sacrificati, loro a 12; Sam e Coulson restano stappati',
      },
      {
        title: 'Steve copre, Sam colpisce',
        /* Loro di mano, nel loro turno 6. Noi cinque terre in cinque turni: Patriot 2, Sam 3, scudo 2 + equipaggia 2, Steve 3 = 12 mana;
           al nostro turno 5 Steve, tre terre tappate. Poi il nostro turno 6. */
        line: 'Turno 6 contro Thunderbolts: Dark Deed in arrivo, noi con due terre aperte',
        vs: 'Thunderbolts', turn: 6, who: 'opp', lands: 5, landsTapped: 3, oppLands: 5, oppLandsTapped: 0,
        life: { noi: 14, opp: 13 }, hand: 2, oppHand: 3,
        ours: ['captain-america-super-soldier', 'captain-america-wings-of-freedom', 'patriot-shield-wielder', 'captain-america-s-shield'],
        theirs: ['winter-soldier-icy-assassin', 'black-widow-double-agent', 'dark-deed'],
        steps: [
          { do: 'cast', card: 'dark-deed', cost: 2, who: 'opp', note: 'Sam e Patriot intoccabili: puntano Steve' },
          { do: 'pay', n: 2, note: 'In risposta: Patriot, {2} e tap' },
          { do: 'tap', card: 'patriot-shield-wielder', note: 'Steve +2/+0 e anti-bersaglio' },
          { do: 'bin', card: 'dark-deed', note: 'Bersaglio illegale: Dark Deed a vuoto' },
          { do: 'turn', who: 'noi', note: 'Nostro turno: tutto si stappa' },
          { do: 'attack', card: 'captain-america-wings-of-freedom', vig: true, note: 'Sam 3/9 attacca con lo scudo' },
          { do: 'attack', card: 'captain-america-super-soldier' },
          { do: 'attack', card: 'patriot-shield-wielder' },
          { do: 'tap', card: 'black-widow-double-agent', note: 'Lo scudo tappa Black Widow' },
          { do: 'buff', card: 'captain-america-super-soldier', text: '12/11', note: 'Ali: gli altri Hero +9/+9' },
          { do: 'buff', card: 'patriot-shield-wielder', text: '11/11' },
          { do: 'block', card: 'winter-soldier-icy-assassin', on: 'captain-america-super-soldier', note: 'Winter Soldier blocca Steve' },
          { do: 'hit', from: 'patriot-shield-wielder', to: 'opp', n: 11 },
          { do: 'hit', from: 'captain-america-wings-of-freedom', to: 'opp', n: 3, note: 'Loro a -1' },
        ],
        result: 'Dark Deed sprecato, poi 14 danni: partita chiusa',
      },
      {
        title: 'Rhodes in volo',
        line: 'Turno 6 contro Stark Tech: Iron Man 6/5 in volo con l\'armatura, loro a 16 e tappati',
        vs: 'Stark Tech', turn: 6, who: 'noi', lands: 5, oppLands: 5, oppLandsTapped: 5,
        life: { noi: 14, opp: 16 }, hand: 2, oppHand: 2,
        ours: ['captain-america-wings-of-freedom', 'captain-america-s-shield', 'war-machine-legacy-of-iron', 'patriot-shield-wielder', 'super-villain-lockup'],
        theirs: ['iron-man-master-of-machines', 'iron-man-armor', 'hydraulic-helper', 'futurist-forge'],
        steps: [
          { do: 'land', note: 'Sesta terra' },
          { do: 'buff', card: 'patriot-shield-wielder', text: '+1/+0', note: 'Inizio combattimento: War Machine dà +1/+0' },
          { do: 'attack', card: 'captain-america-wings-of-freedom', vig: true, note: 'Sam 3/9 attacca con lo scudo' },
          { do: 'attack', card: 'war-machine-legacy-of-iron' },
          { do: 'attack', card: 'patriot-shield-wielder' },
          { do: 'tap', card: 'iron-man-master-of-machines', note: 'Lo scudo tappa Iron Man' },
          { do: 'buff', card: 'war-machine-legacy-of-iron', text: '10/12', note: 'Ali: +9/+9 agli altri Hero' },
          { do: 'buff', card: 'patriot-shield-wielder', text: '12/11' },
          { do: 'cast', card: 'super-villain-lockup', cost: 2, note: 'Lampo, prima dei blocchi' },
          { do: 'destroy', card: 'iron-man-master-of-machines', note: 'Iron Man tappato: esiliato' },
          { do: 'block', card: 'hydraulic-helper', on: 'patriot-shield-wielder', note: 'Resta solo Helper, a terra' },
          { do: 'hit', from: 'captain-america-wings-of-freedom', to: 'opp', n: 3, note: 'Sam in volo' },
          { do: 'hit', from: 'war-machine-legacy-of-iron', to: 'opp', n: 10, note: 'War Machine in volo: loro a 3' },
          { do: 'destroy', card: 'hydraulic-helper', note: 'Patriot: 12 danni' },
        ],
        result: 'Iron Man in cella, 13 danni in volo: loro a 3, Sam resta stappato',
      },
    ],
  },
  play: [
    { turn: 'Turni 1-2', title: 'Si parte subito', text: 'Ogni terra dà bianco e nessuna entra tappata. Al primo turno Maria Hill, al secondo Patriot, Brave Brawler o Coulson: sono tutti Hero, e con Sam in arrivo ognuno diventa una minaccia. Helicarrier Strike, a un mana, ferma il primo attaccante.', cards: ['agent-maria-hill', 'patriot-shield-wielder', 'brave-brawler', 'agent-phil-coulson'] },
    { turn: 'Turno 3', title: 'Un Captain America', text: 'Sam se l\'avversario ha poche rimozioni, Steve se ne ha tante. Finché Steve ha il segnalino scudo, noi e gli altri Hero siamo anti-bersaglio: Sam può scendere al turno dopo, già coperto. Senza un Cap in mano, War Machine vola e Agent 13 prepara gli indizi.', cards: ['captain-america-wings-of-freedom', 'captain-america-super-soldier', 'war-machine-legacy-of-iron'] },
    { turn: 'Turno 4', title: 'Lo scudo a Sam', text: 'Lanciare lo scudo e equipaggiarlo costa quattro mana. Sam diventa 3/9 volante con cautela: Lightning Strike, Dark Deed e Repulsor Blast non lo uccidono più. Senza scudo in mano, U.S.Agent entra già 4/4.', cards: ['captain-america-s-shield', 'captain-america-wings-of-freedom', 'u-s-agent-john-walker'] },
    { turn: 'Turno 5', title: 'Tutti +9/+9', text: 'Sam attacca con gli altri Hero: lo scudo tappa il bloccante più pericoloso, le ali danno +9/+9, e con due terre Super Villain Lockup esilia la creatura appena tappata. Oppure tieni le due terre per Patriot o Take Up the Shield, in risposta a una rimozione.', cards: ['captain-america-wings-of-freedom', 'super-villain-lockup', 'patriot-shield-wielder', 'take-up-the-shield'] },
    { turn: 'Partita lunga', title: 'Gli Avengers e Sharon', text: 'Avengers Assemble!, con il lampo, dà +2/+2 ai Hero e pesca a ogni turno in cui attacchiamo. Se il tavolo è bloccato Sam attacca da solo, in volo: Agent 13 crea un indizio a ogni attacco. Avengers Tower, con quattro mana, cerca un Hero tra le prime tre carte.', cards: ['avengers-assemble', 'agent-13-sharon-carter'] },
  ],
  sideGuide: [
    ['Doom Reigns: rimozioni, M.O.D.O.K. e Doctor Doom indistruttibile', '2 Web Up, 1 Super Villain Lockup, 1 Captain America, Super-Soldier, 1 Take Up the Shield', '2 Brave Brawler, 2 Agent Maria Hill, 1 Helicarrier Strike'],
    ['Thunderbolts: Dark Deed, The Sentry e la Conspiracy', '2 Web Up, 2 Murdock\'s Crusade, 1 Captain America, Super-Soldier, 1 Take Up the Shield, 1 Agent 13, Sharon Carter', '2 Brave Brawler, 2 Agent Maria Hill, 3 Helicarrier Strike'],
    ['Stark Tech: Iron Man in volo e artefatti', '2 Web Up, 1 Super Villain Lockup, 1 Helicarrier Strike', '2 Brave Brawler, 2 Agent 13, Sharon Carter'],
    ['Gamma Rage: creature grosse con raggiungere', '3 Murdock\'s Crusade, 1 Super Villain Lockup, 1 Avengers Assemble!', '2 Agent Maria Hill, 2 Agent 13, Sharon Carter, 1 Brave Brawler'],
    ['HYDRA: pedine con minaccia e Avengers: Under Siege', '2 Raft Security Officer, 1 Captain America, Super-Soldier, 1 Take Up the Shield, 1 Helicarrier Strike, 1 Brave Brawler', '2 Agent 13, Sharon Carter, 2 Super-Soldier Serum, 1 Avengers Assemble!, 1 War Machine, Legacy of Iron'],
  ],
  matchups: [
    { vs: 'Stark Tech', text: 'Iron Man, 1/4 volante, blocca Sam: i suoi 3 danni non bastano. Ma quando Sam attacca lo scudo lo tappa, e da tappato Super Villain Lockup lo esilia; se blocca, Helicarrier Strike con il gioco di squadra gli dà 4 danni. Repulsor Blast non uccide Sam con lo scudo. Attenzione a Photon Blast Barrage dalla loro sideboard: un danno a creatura per ogni copia, i nostri Hero più piccoli muoiono.' },
    { vs: 'Doom Reigns', text: 'Il pericolo è M.O.D.O.K.: dà -1/-1 alle nostre creature, e Sam senza scudo, Maria Hill e Brave Brawler muoiono. Non abbiamo più il fulmine: lo fermiamo con Helicarrier Strike se attacca o blocca, o con lo scudo che lo tappa e Super Villain Lockup che lo esilia; dalla sideboard Web Up. Dark Deed non uccide Sam con lo scudo, Hour of Defeat sì: Patriot, Steve e Take Up the Shield rispondono. Doctor Doom è indistruttibile finché hanno un artefatto creatura o un Piano: lo scudo lo tappa e Super Villain Lockup lo esilia.' },
    { vs: 'Gamma Rage', text: 'Le loro creature sono più grosse e Hulk e She-Hulk hanno raggiungere: Sam non passa libero in volo, ma lo scudo tappa un bloccante a ogni attacco. Il gigante tappato dallo scudo finisce in Super Villain Lockup; Helicarrier Strike con il gioco di squadra fa 4 danni a chi blocca. Non colpire il loro The Incredible Hulk mentre attacca: ogni danno gli dà un segnalino e un altro combattimento. Dalla sideboard Murdock\'s Crusade esilia chi ha costituzione 4 o più.' },
  ],
}

export default deck
