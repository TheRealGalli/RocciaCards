import type { Deck } from './types'

/* Quantum Realm — verde-blu. Ant-Man, Wasp, Stature e le formiche; Kang the Conqueror come minaccia del regno quantico.
   The Astonishing Ant-Man prende un segnalino +1/+1 a ogni carta pescata; Colony Commander crea un Insetto 1/1 al primo segnalino di ogni turno.
   Giant Growth e Pym Particles fanno crescere o passare gli attaccanti; Kang (4 copie nel main: è il nemico, ma anche la creatura migliore del mazzo)
   chiude in volo e, con otto terre, prende un turno in più. Rewrite History (Kang che riscrive la storia) fa pescare e scartare a ogni attacco: un segnalino su Ant-Man.
   Avengers Tower: mana di qualsiasi colore per gli Eroi (Ant-Man, Wasp, Stature) e, a partita lunga, ne cerca uno.
   Carte neutre: Epic Fight (lo scontro nel regno quantico) in main, Frozen in Ice (fermo nel tempo) e Go Nuts! (l'assalto delle formiche) in sideboard.
   Prezzi da msh.json (basi a 0 €). */

// Demo: un turno con Colony Commander in campo. Ogni segnalino è +1 di forza; l'Insetto nasce solo col primo segnalino del turno.
const ins = (c: number) => (c > 0 ? 1 : 0)

const deck: Deck = {
  id: 'quantum',
  name: 'Quantum Realm',
  hero: 'Ant-Man',
  side: 'Eroi',
  fx: 'stark',
  title: ['QUANTUM', 'REALM'],
  hud: 'Roccia · Microverso 01',
  colors: 'Verde-blu',
  tagline: 'Il mazzo Ant-Man, con Wasp, Stature e Kang. Tutto Marvel Super Heroes.',
  pitch: 'Piccoli quando serve, giganti al momento giusto: ogni carta pescata fa crescere Ant-Man, e il primo segnalino di ogni turno fa nascere una formica. Wasp spegne la creatura più pericolosa, Stature passa senza essere bloccata, e dal regno quantico arriva Kang, che con otto terre si prende un turno in più. 75 carte nuove, sigillate, pronte da giocare.',
  tag: 'Quantum',
  legend: 'personaggi, formiche e tecnologia di casa Pym, i loro nemici e il tempo di Kang',
  playLead: 'Il mazzo vince con creature piccole che crescono: un segnalino a ogni carta pescata, un Insetto a ogni turno e un trucco da un mana per vincere i combattimenti. Kang chiude dal cielo.',
  theme: {
    bg: '#04090A', bg2: '#070D0F', surface: '#0C1517', surface2: '#121D20', line: '#1C2D31', line2: '#283E43',
    red: '#0F8A69', red2: '#2FD6A6', redDeep: '#074536',
    gold: '#D8F5EC', gold2: '#F2FFFA',
    arc: '#4B7BFF', arc2: '#BCCFFF',
  },
  marquee: [
    'The Astonishing Ant-Man', 'The Wondrous Wasp', 'Stature', 'Cassie Lang', 'Kang the Conqueror',
    'Ant-Man, Colony Commander', 'Ant-Man\'s Army', 'Giant-Sized Flying Ant', 'Pym Particles', 'Pym Technologies', 'Rewrite History', 'Ghost',
  ],
  fan: ['ant-man-colony-commander', 'the-wondrous-wasp', 'the-astonishing-ant-man', 'stature-size-shifter', 'kang-the-conqueror'],
  list: [
    { title: 'Creature', cards: [
      { n: 4, name: 'Stature, Size Shifter', key: true },
      { n: 4, name: 'The Astonishing Ant-Man', key: true },
      { n: 4, name: 'The Wondrous Wasp', key: true },
      { n: 4, name: 'Ant-Man, Colony Commander', key: true },
      { n: 2, name: 'Ant-Man\'s Army', key: true },
      { n: 3, name: 'Giant-Sized Flying Ant', key: true },
      { n: 4, name: 'Kang the Conqueror', key: true },
    ] },
    { title: 'Magie', cards: [
      { n: 4, name: 'Pym Particles', key: true },
      { n: 3, name: 'Giant Growth', key: true },
      { n: 2, name: 'Rewrite History', key: true },
      { n: 3, name: 'Epic Fight' },
    ] },
    { title: 'Terre', cards: [
      { n: 4, name: 'Pym Technologies', key: true }, { n: 2, name: 'Avengers Tower', key: true }, { n: 9, name: 'Island' }, { n: 8, name: 'Forest' },
    ] },
    { title: 'Sideboard', cards: [
      { n: 4, name: 'Frozen in Ice' }, { n: 2, name: 'Ghost, Spectral Saboteur', key: true }, { n: 2, name: 'Ant-Man\'s Army', key: true },
      { n: 1, name: 'Giant-Sized Flying Ant', key: true }, { n: 1, name: 'Giant Growth', key: true }, { n: 1, name: 'Worlds Within Worlds', key: true },
      { n: 1, name: 'Multiversal Incursion', key: true }, { n: 2, name: 'Go Nuts!' }, { n: 1, name: 'Epic Fight' },
    ] },
  ],
  tokens: [{ n: 6, name: 'Insect' }, { n: 2, name: 'Treasure' }, { n: 1, name: 'Food' }],   // pedine vere del set: Insetto 1/1 (Ant-Man, Colony Commander), Tesoro e Cibo (Ant-Man's Army)
  price: { main: 12.82, side: 2.48 },
  sale: 34.80,   // prezzo di vendita al pubblico, euro
  stars: [
    { slug: 'the-astonishing-ant-man', name: 'The Astonishing Ant-Man', copies: 4, role: 'Lo scienziato', text: '1/1 a due mana. Ogni volta che peschiamo una carta prende un segnalino +1/+1. Con {2}{G}, tappandosi, toglie quanti segnalini vuole e crea altrettanti Insetti 1/1.' },
    { slug: 'ant-man-colony-commander', name: 'Ant-Man, Colony Commander', copies: 4, role: 'Il comandante', text: '2/2 a tre mana. Quando attacca, pagando un mana, mette un segnalino +1/+1 su una creatura. Ogni volta che mettiamo un segnalino su una creatura nasce un Insetto 1/1, una volta per turno.' },
    { slug: 'the-wondrous-wasp', name: 'The Wondrous Wasp', copies: 4, role: 'La Vespa', text: '2/1 volante con lampo a due mana. Quando entra tappa fino a una creatura, che perde tutte le abilità finché Wasp resta in campo: Iron Man non vola più, Doctor Doom non è più indistruttibile.' },
    { slug: 'stature-size-shifter', name: 'Stature, Size Shifter', copies: 4, role: 'Cassie Lang', text: '1/1 a un mana, non può essere bloccata finché ha forza 1 o meno. Il power-up {X}{U}{U} le mette X segnalini +1/+1, e costa {U} in meno nel turno in cui entra.' },
    { slug: 'kang-the-conqueror', name: 'Kang the Conqueror', copies: 4, role: 'Il conquistatore', text: '4/5 volante a quattro mana. Il power-up gli dà un segnalino +1/+1 e un turno in più. Costa otto mana, ma solo {3}{U} nel turno in cui Kang entra: con otto terre, Kang e il turno extra insieme.' },
    { slug: 'ant-man-s-army', name: 'Ant-Man\'s Army', copies: 2, role: 'Lo sciame', text: '3/2 a tre mana. Quando entra crea un Tesoro, un mana di qualsiasi colore per arrivare prima a Kang, oppure un Cibo da tre punti vita.' },
    { slug: 'giant-sized-flying-ant', name: 'Giant-Sized Flying Ant', copies: 3, role: 'La formica gigante', text: '3/2 volante con lampo a quattro mana. Quando entra tappa un permanente non terra, oppure ne stappa uno. Prima dei loro attacchi ferma un attaccante; dopo i nostri stappa un bloccante.' },
    { slug: 'giant-growth', name: 'Giant Growth', copies: 3, role: 'Il gigante', text: 'Istantaneo da un mana: +3/+3 fino a fine turno. Lanciato dopo i bloccanti, Stature resta non bloccata e colpisce da 4/4.' },
    { slug: 'pym-particles', name: 'Pym Particles', copies: 4, role: 'Le particelle', text: 'Stregoneria da un mana: una creatura ha cautela e non può essere bloccata in questo turno. Peschiamo una carta, e The Astonishing Ant-Man cresce.' },
    { slug: 'epic-fight', name: 'Epic Fight', copies: 3, role: 'Lo scontro', text: 'La battaglia nel regno quantico. Stregoneria da tre mana, uno o entrambi i modi: raddoppia forza e costituzione di una creatura, e una nostra creatura combatte una avversaria. Kang diventa 8/10 e affronta Hulk.' },
    { slug: 'rewrite-history', name: 'Rewrite History', copies: 2, role: 'Il piano di Kang', text: 'Kang riscrive la storia. Incantesimo da tre mana: ogni volta che una o più nostre creature si tappano peschiamo una carta e ne scartiamo una, e Ant-Man cresce. Al quarto segnalino si sacrifica e riporta in mano fino a due istantanei o stregonerie.' },
  ],
  lineage: {
    title: ['Piccoli eroi,', 'grande nemico'],
    lead: 'Hank Pym scopre le particelle, Scott Lang eredita il costume, la Vespa e Cassie combattono con loro. Sotto il mondo visibile c\'è il regno quantico, e lì aspetta Kang. Sono tutti in questo mazzo.',
    items: [
      { art: 'pym-particles', tag: 'Lo scienziato', name: 'Hank Pym', text: 'Scopre le particelle e diventa il primo Ant-Man.' },
      { art: 'ant-man-colony-commander', tag: 'Il nuovo Ant-Man', name: 'Scott Lang', text: 'Ladro pentito: col casco di Pym parla alle formiche.' },
      { art: 'the-wondrous-wasp', tag: 'La Vespa', name: 'Wasp', text: 'Janet van Dyne, poi Hope: ali e pungiglione accanto ad Ant-Man.' },
      { art: 'stature-size-shifter', tag: 'La figlia', name: 'Stature', text: 'Cassie Lang, figlia di Scott, negli Young Avengers.' },
      { art: 'pym-technologies', tag: 'Il laboratorio', name: 'Pym Technologies', text: 'L\'azienda di Hank; nel primo film ne esce Yellowjacket.' },
      { art: 'kang-the-conqueror', tag: 'Il nemico', name: 'Kang', text: 'Il conquistatore esiliato nel regno quantico.' },
    ],
  },
  engine: {
    title: ['Ogni carta,', 'un segnalino'],
    lead: 'The Astonishing Ant-Man cresce a ogni carta pescata, e con Colony Commander il primo segnalino di ogni turno fa nascere una formica. Prova tu: metti i segnalini di un turno e guarda quanto cresce la squadra.',
    card: 'the-astonishing-ant-man',
    itemsLabel: 'Segnalini del turno',
    items: [
      { slug: 'the-astonishing-ant-man', name: 'Pescata del turno', short: '+1 su Ant-Man' },
      { slug: 'pym-particles', name: 'Pym Particles', short: 'pesca: +1 su Ant-Man' },
      { slug: 'ant-man-colony-commander', name: 'Colony Commander attacca', short: 'paga 1: +1 a una creatura' },
      { slug: 'rewrite-history', name: 'Rewrite History, attacchiamo', short: 'pesca e scarta: +1 su Ant-Man' },
      { slug: 'stature-size-shifter', name: 'Stature, power-up X=2', short: '+2 per {2}{U}{U}', n: 2 },
      { slug: 'kang-the-conqueror', name: 'Kang, power-up', short: '+1 e un turno in più' },
    ],
    start: ['ant-man-colony-commander'],
    mainLabel: 'Forza aggiunta',
    main: c => `+${c}`,
    mainUnit: '',
    sum: c => c === 0
      ? 'Nessun segnalino nel turno'
      : `${c} ${c === 1 ? 'segnalino' : 'segnalini'} +1/+1 · un Insetto 1/1 in campo`,
    subLabel: 'Insetti da Colony Commander',
    sub: c => `${ins(c)}/1`,
    note: c => c === 0
      ? 'Colony Commander aspetta il primo segnalino del turno: di solito arriva già con la pescata.'
      : c === 1
        ? 'Primo segnalino: nasce un Insetto 1/1. Il prossimo turno ne nasce un altro.'
        : c < 5
          ? 'L\'Insetto nasce una volta per turno, ma ogni segnalino resta: la squadra cresce e non torna piccola.'
          : `${c} segnalini in un turno. Più tardi The Astonishing Ant-Man può togliere i suoi e farne altrettanti Insetti.`,
    empty: 'Colony Commander in campo. Aggiungi i segnalini di un turno.',
    fine: 'La demo conta un solo turno con Colony Commander in campo: l\'Insetto nasce solo col primo segnalino. Non conta Giant Growth (+3/+3 fino a fine turno, senza segnalini) né gli Insetti che Ant-Man crea togliendo i suoi segnalini con {2}{G}.',
    panels: [
      { t: 'Rimpicciolisci', d: 'Stature passa non bloccata, The Astonishing Ant-Man cresce a ogni pescata, Wasp con lampo tappa la creatura migliore dell\'avversario e le toglie le abilità.' },
      { t: 'Moltiplica', d: 'Colony Commander fa nascere un Insetto a ogni turno, Ant-Man\'s Army porta un Tesoro, Giant-Sized Flying Ant arriva con lampo. The Astonishing Ant-Man toglie i suoi segnalini e ne fa altrettanti Insetti.' },
      { t: 'Cresci', d: 'Giant Growth dopo i bloccanti, Epic Fight contro la creatura più grossa, Pym Particles per far passare l\'attaccante. Kang 4/5 vola, e con otto terre prende un turno in più.' },
    ],
    scenes: [
      /* 1 · Noi di mano, turno 4, quarta terra (base) già giocata. Ant-Man (turno 2): segnalino al turno 3 e alla pescata di oggi = 3/3.
         Colony Commander (turno 3): il segnalino della pescata fa nascere l'Insetto. Wasp 2 + paga 1 + Giant Growth 1 = 4 terre su 4.
         HYDRA di rimando: Assault Robot al suo turno 2, Troopers al turno 3 (entra un Villain: il Robot ci fa 1 danno,
         noi 20→19; loro fermi a 20). Tre terre spese nel loro turno: restano tappate.
         Mani: noi 7+3 pescate -4 terre -2 creature = 4; loro 7+3 -3 terre -2 creature = 5. */
      {
        title: 'La Vespa e le formiche',
        line: 'Turno 4 contro HYDRA: loro tappati, il Robot in campo, noi a 19',
        vs: 'HYDRA', turn: 4, who: 'noi', lands: 4, oppLands: 3, oppLandsTapped: 3,
        life: { noi: 19, opp: 20 }, hand: 4, oppHand: 5,
        ours: ['the-astonishing-ant-man', 'ant-man-colony-commander', 'insect', 'the-wondrous-wasp', 'giant-growth'],
        theirs: ['hydra-assault-robot', 'hydra-troopers'],
        steps: [
          { do: 'counter', card: 'the-astonishing-ant-man', n: 2, note: 'Turno 3 e pescata di oggi: 3/3' },
          { do: 'token', card: 'insect', name: 'Insetto 1/1', note: 'Colony Commander: nasce un Insetto' },
          { do: 'cast', card: 'the-wondrous-wasp', cost: 2, note: 'Wasp punta il Robot' },
          { do: 'tap', card: 'hydra-assault-robot', note: 'Tappato e senza abilità finché c\'è Wasp' },
          { do: 'attack', card: 'the-astonishing-ant-man' },
          { do: 'attack', card: 'ant-man-colony-commander', note: 'Trigger di Colony Commander' },
          { do: 'pay', n: 1, note: 'Paghiamo un mana: un segnalino' },
          { do: 'counter', card: 'the-astonishing-ant-man', n: 1, note: 'Ant-Man 4/4' },
          { do: 'block', card: 'hydra-troopers', on: 'ant-man-colony-commander', note: 'I Troopers cercano lo scambio' },
          { do: 'cast', card: 'giant-growth', cost: 1, note: '+3/+3: Colony Commander 5/5' },
          { do: 'hit', from: 'ant-man-colony-commander', to: 'hydra-troopers', n: 5 },
          { do: 'destroy', card: 'hydra-troopers', note: 'Colony prende 3 e resta in piedi' },
          { do: 'bin', card: 'giant-growth' },
          { do: 'hit', from: 'the-astonishing-ant-man', to: 'opp', n: 4, note: 'Nessuno blocca il 4/4' },
        ],
        result: 'Robot spento, Troopers via, loro a 16: quattro mana spesi tutti',
      },
      /* 2 · Turno 8: Kang 4 + power-up ridotto {3}{U} = 8 terre su 8. Turno extra: si stappa tutto,
         pescata e Pym Particles = due segnalini su Ant-Man. Iron Man 3/4 (Helper e Forge) non può bloccare Kang. */
      {
        title: 'Il tempo è di Kang',
        line: 'Turno 8 contro Stark Tech: Iron Man in aria, loro a 12, noi a 10',
        vs: 'Stark Tech', turn: 8, who: 'noi', lands: 7, oppLands: 7, oppLandsTapped: 5,
        life: { noi: 10, opp: 12 }, hand: 3, oppHand: 2,
        ours: ['the-astonishing-ant-man', 'kang-the-conqueror', 'pym-particles'],
        theirs: ['iron-man-master-of-machines', 'hydraulic-helper', 'futurist-forge'],
        steps: [
          { do: 'land', note: 'Ottava terra' },
          { do: 'cast', card: 'kang-the-conqueror', cost: 4, note: 'Kang 4/5 volante' },
          { do: 'pay', n: 4, note: 'Power-up: oggi costa solo {3}{U}' },
          { do: 'counter', card: 'kang-the-conqueror', n: 1, note: 'Kang 5/6, poi un turno in più' },
          { do: 'turn', who: 'noi', note: 'Turno extra: Kang può attaccare' },
          { do: 'draw', n: 1, note: 'Pescata del turno extra' },
          { do: 'counter', card: 'the-astonishing-ant-man', n: 1, note: 'Ogni carta: un segnalino' },
          { do: 'cast', card: 'pym-particles', cost: 1, note: 'Kang non può essere bloccato' },
          { do: 'draw', n: 1, note: 'Pym Particles pesca' },
          { do: 'counter', card: 'the-astonishing-ant-man', n: 1 },
          { do: 'bin', card: 'pym-particles' },
          { do: 'attack', card: 'kang-the-conqueror', vig: true, note: 'Cautela: resta a difendere' },
          { do: 'hit', from: 'kang-the-conqueror', to: 'opp', n: 5, note: 'Iron Man non può fermarlo' },
        ],
        result: 'Un turno rubato: Kang 5/6 in campo, loro a 7, Ant-Man più grande di due',
      },
      /* 3 · Gamma Rage di mano: She-Hulk al loro turno 4, Hulk al loro turno 5 con cinque terre, tutte tappate.
         Nostro turno 5 (siamo di rimando): Kang (nostro turno 4) in campo. Epic Fight 3 + Giant Growth 1 = 4 terre su 5.
         Dopo il combattimento Kang 8/10 ha 6 danni: She-Hulk 4/4 con raggiungere lo blocca e lo ucciderebbe (6+4=10).
         Giant Growth dopo il blocco: Kang 11/13, 10 danni su 13, regge; She-Hulk prende 11 e muore. */
      {
        title: 'Kang contro Hulk',
        line: 'Turno 5 contro Gamma Rage: Hulk appena sceso, loro tappati, noi a 13',
        vs: 'Gamma Rage', turn: 5, who: 'noi', lands: 4, oppLands: 5, oppLandsTapped: 5,
        life: { noi: 13, opp: 17 }, hand: 3, oppHand: 2,
        ours: ['kang-the-conqueror', 'epic-fight', 'giant-growth'],
        theirs: ['hulk-gamma-goliath', 'she-hulk-jade-defender'],
        steps: [
          { do: 'land', note: 'Quinta terra' },
          { do: 'cast', card: 'epic-fight', cost: 3, note: 'Entrambi i modi, su Kang' },
          { do: 'buff', card: 'kang-the-conqueror', text: '8/10', note: 'Forza e costituzione raddoppiate' },
          { do: 'hit', from: 'kang-the-conqueror', to: 'hulk-gamma-goliath', n: 8, note: 'Kang combatte Hulk 6/5' },
          { do: 'hit', from: 'hulk-gamma-goliath', to: 'kang-the-conqueror', n: 6, note: 'Sei danni: Kang regge' },
          { do: 'destroy', card: 'hulk-gamma-goliath' },
          { do: 'bin', card: 'epic-fight' },
          { do: 'attack', card: 'kang-the-conqueror', note: 'Kang ha già sei danni' },
          { do: 'block', card: 'she-hulk-jade-defender', on: 'kang-the-conqueror', note: 'Raggiungere: quattro danni bastano' },
          { do: 'cast', card: 'giant-growth', cost: 1, note: 'Dopo il blocco: Kang 11/13' },
          { do: 'hit', from: 'she-hulk-jade-defender', to: 'kang-the-conqueror', n: 4, note: 'Dieci danni su tredici: regge' },
          { do: 'hit', from: 'kang-the-conqueror', to: 'she-hulk-jade-defender', n: 11 },
          { do: 'destroy', card: 'she-hulk-jade-defender' },
          { do: 'bin', card: 'giant-growth' },
        ],
        result: 'Hulk e She-Hulk via con due magie: Kang resta, il loro campo è vuoto',
      },
    ],
  },
  play: [
    { turn: 'Turni 1-2', title: 'Si parte piccoli', text: 'Stature al primo turno: dal secondo attacca e nessuno la blocca. Al secondo The Astonishing Ant-Man, e da qui ogni carta pescata gli mette un segnalino +1/+1. Oppure Wasp, tenuta con lampo per il turno avversario.', cards: ['stature-size-shifter', 'the-astonishing-ant-man', 'the-wondrous-wasp'] },
    { turn: 'Turno 3', title: 'Arrivano le formiche', text: 'Colony Commander: il primo segnalino di ogni turno fa nascere un Insetto 1/1, e con Ant-Man in campo arriva già con la pescata. Ant-Man\'s Army porta un Tesoro: tenuto da parte, fa scattare il turno di Kang con sette terre.', cards: ['ant-man-colony-commander', 'ant-man-s-army', 'the-astonishing-ant-man'] },
    { turn: 'Turno 4', title: 'Kang o il lampo', text: 'Kang the Conqueror, 4/5 volante, ferma gli attacchi in aria e a terra. Oppure si passa con quattro terre aperte: Giant-Sized Flying Ant entra con lampo e tappa la loro creatura migliore prima che attacchi.', cards: ['kang-the-conqueror', 'giant-sized-flying-ant'] },
    { turn: 'Turni 5-6', title: 'Crescere al momento giusto', text: 'Giant Growth dopo i bloccanti ribalta lo scambio, o salva una creatura da una magia. Epic Fight raddoppia una creatura e la fa combattere con la più grossa dell\'avversario. Pym Particles fa passare l\'attaccante migliore e pesca.', cards: ['giant-growth', 'epic-fight', 'pym-particles'] },
    { turn: 'Partita lunga', title: 'Il tempo di Kang', text: 'Con otto terre Kang entra e prende subito il turno in più: nel turno extra attacca. The Astonishing Ant-Man toglie i suoi segnalini e li trasforma in Insetti. Rewrite History fa pescare e scartare a ogni attacco, e Avengers Tower cerca un Eroe tra le prime tre carte.', cards: ['kang-the-conqueror', 'the-astonishing-ant-man', 'rewrite-history'] },
  ],
  sideGuide: [
    ['HYDRA: tante creature piccole con minaccia', '2 Ant-Man\'s Army, 2 Go Nuts!, 1 Giant-Sized Flying Ant', '2 Rewrite History, 2 Pym Particles, 1 Stature, Size Shifter'],
    ['Gamma Rage: creature grosse', '3 Frozen in Ice, 1 Epic Fight, 1 Giant-Sized Flying Ant', '2 Stature, Size Shifter, 2 Ant-Man\'s Army, 1 Giant Growth'],
    ['Stark Tech e Thor: volanti', '3 Frozen in Ice, 1 Giant-Sized Flying Ant', '2 Stature, Size Shifter, 2 Ant-Man\'s Army'],
    ['Doom Reigns: M.O.D.O.K. e rimozioni', '2 Frozen in Ice, 2 Ghost, Spectral Saboteur, 1 Giant Growth', '3 Stature, Size Shifter, 2 Ant-Man\'s Army'],
    ['Thunderbolts: Villain che tornano', '2 Frozen in Ice, 2 Ghost, Spectral Saboteur', '2 Stature, Size Shifter, 2 Ant-Man\'s Army'],
    ['Partite lunghe, campi fermi', '1 Worlds Within Worlds, 1 Multiversal Incursion', '2 Giant Growth'],
  ],
  matchups: [
    { vs: 'Stark Tech', text: 'Iron Man vola e cresce con ogni artefatto. Kang 4/5 lo blocca finché ha forza 4 o meno; Wasp lo tappa e gli toglie le abilità, volo e bonus compresi, finché resta in campo. Repulsor Blast toglie una creatura alla volta, noi ne abbiamo tante. Dalla loro sideboard può arrivare Photon Blast Barrage, un danno a creatura per ogni copia: le nostre piccole non vanno messe in campo tutte insieme. Dalla nostra entra Frozen in Ice, che spegne Iron Man per sempre.' },
    { vs: 'Doom Reigns', text: 'Il pericolo è M.O.D.O.K.: -1/-1 a tutte le nostre creature, e Stature, Wasp e gli Insetti muoiono. Va tolto subito: Kang lo combatte con Epic Fight, Giant-Sized Flying Ant lo tappa, Frozen in Ice dalla sideboard lo spegne per sempre. Senza M.O.D.O.K. in campo, Wasp toglie a Doctor Doom l\'indistruttibilità e la pescata. Giant Growth in risposta a Dark Deed salva una creatura con costituzione 2 o più.' },
    { vs: 'HYDRA', text: 'Gara di creature piccole, ma le nostre crescono: segnalini e Giant Growth vincono gli scambi. I 2/1 con minaccia si bloccano in due, Kang con un Insetto. Il secondo capitolo di Avengers: Under Siege fa due danni a ogni creatura non Villain: Kang è un Villain e resta. Wasp tappa HYDRA Assault Robot e gli toglie il danno a ogni arrivo.' },
  ],
}

export default deck
