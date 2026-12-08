import type { Deck } from './types'

/* Hulk · Gamma Rage — rosso-verde, Eroi. Versione potenziata, senza tetto di prezzo.
   Prezzi da msh.json: main 18,61 € + side 6,11 € = 24,72 € (terre base a 0 €).
   Red Hulk non è in nessuna lista (è il nemico nella storia del mazzo di Captain America): al suo posto la quarta Abomination, il terzo World War Hulk
   (il capitolo I ora fa entrare gratis Hulk, Gamma Goliath) e il terzo Wolverine (rimozione con il corpo).
   Creature con un nome: solo famiglia Gamma e Wolverine, nato sulle pagine di Hulk.
   Fuori le creature riempitivo (White Tiger, Hulkling, Hercules) e le accelerazioni di altri personaggi
   (Shang-Chi, Ant-Man's Army, Savage Land Dinosaur): tema prima di tutto.
   Due carte neutre, senza personaggio nel nome, per tappare il buco dei turni 2-3: 4 Undercover Skrull (2 mana,
   dà mana di qualsiasi colore: al terzo turno arriva un 4/4) e 3 Restorative Technique (terra base in più, 2 vite
   e un segnalino +1/+1, due con Doc Samson). Fuori Rick Jones, un Punishing Punch e tre terre base
   (22 terre, ma 4 Skrull e 3 Restorative Technique danno mana).
   Mana: 4 Training Compound (entra stappata e dà rosso o verde se abbiamo una terra base), 4 Avengers Tower,
   una sola terra che entra tappata. Bruce Banner costa {U}: lo pagano le 4 Avengers Tower, che danno un colore
   qualsiasi per gli Eroi, e Undercover Skrull. Banner non serve al primo turno: basta averlo in campo quando arrivano i sei mana per
   trasformarlo, e la Tower paga anche il rosso e il verde della trasformazione e dei Power-up degli Eroi.
   Abomination è un Cattivo: per lui la Tower dà solo mana incolore. */

const deck: Deck = {
  id: 'hulk',
  name: 'Gamma Rage',
  hero: 'Hulk',
  side: 'Eroi',
  title: ['GAMMA', 'RAGE'],
  hud: 'Roccia · Gamma 01',
  colors: 'Rosso-verde',
  tagline: 'Il mazzo di Hulk. Tutto Marvel Super Heroes.',
  pitch: 'Più lo colpisci, più diventa forte. Hulk rende economici i Power-up di tutta la famiglia Gamma, She-Hulk e Abomination entrano e colpiscono nello stesso turno, e Bruce Banner diventa The Incredible Hulk, che dopo ogni colpo attacca ancora. 75 carte nuove, sigillate, pronte da giocare.',
  tag: 'Gamma',
  marquee: ['Hulk, Gamma Goliath', 'The Incredible Hulk', 'Bruce Banner', 'She-Hulk', 'Abomination', 'Doc Samson', 'Wolverine', 'World War Hulk', 'Restorative Technique', 'HULK SMASH!'],
  fan: ['she-hulk-jade-defender', 'wolverine-fierce-fighter','hulk-gamma-goliath', 'bruce-banner-back', 'abomination-terrifying-titan'],
  list: [
    { title: 'Creature', cards: [
      { n: 4, name: 'Hulk, Gamma Goliath', key: true },
      { n: 2, name: 'Bruce Banner', back: 'bruce-banner-back', key: true },
      { n: 4, name: 'She-Hulk, Jade Defender', key: true },
      { n: 4, name: 'Abomination, Terrifying Titan', key: true },
      { n: 2, name: 'Doc Samson, Super Psychiatrist', key: true },
      { n: 3, name: 'Wolverine, Fierce Fighter' },
      { n: 4, name: 'Undercover Skrull' },
    ] },
    { title: 'Magie', cards: [
      { n: 3, name: 'World War Hulk', key: true },
      { n: 3, name: 'HULK SMASH!', key: true },
      { n: 3, name: 'Lightning Strike' },
      { n: 1, name: 'Punishing Punch' },
      { n: 2, name: 'Epic Fight' },
      { n: 3, name: 'Restorative Technique' },
    ] },
    { title: 'Terre', cards: [
      { n: 4, name: 'Training Compound' }, { n: 4, name: 'Avengers Tower' }, { n: 1, name: 'Los Diablos Missile Base' },
      { n: 6, name: 'Mountain' }, { n: 7, name: 'Forest' },
    ] },
    { title: 'Sideboard', cards: [
      { n: 3, name: 'Avengers Disassembled' }, { n: 3, name: 'Truck Toss' }, { n: 2, name: 'Giant Growth' },
      { n: 2, name: 'Go Nuts!' }, { n: 2, name: 'Punishing Punch' }, { n: 1, name: 'Lightning Strike' },
      { n: 1, name: 'HULK SMASH!', key: true }, { n: 1, name: 'World War Hulk', key: true },
    ] },
  ],
  price: { main: 17.78, side: 6.11 },
  sale: 44.80,   // prezzo di vendita al pubblico, euro
  stars: [
    { slug: 'hulk-gamma-goliath', name: 'Hulk, Gamma Goliath', copies: 4, role: 'Il gigante', text: '6/5 con raggiungere e travolgere a cinque mana. Finché è in campo, i Power-up delle altre nostre creature costano tre mana in meno. Il suo Power-up gli mette cinque segnalini +1/+1.' },
    { slug: 'bruce-banner', back: 'bruce-banner-back', name: 'Bruce Banner // The Incredible Hulk', copies: 2, role: 'Lo scienziato', text: 'Carta a due facce. Bruce Banner costa un mana blu, che pagano Avengers Tower e Undercover Skrull, ed è un 1/1 che pesca carte. Con sei mana diventa The Incredible Hulk, 8/8 con raggiungere e travolgere. Ogni volta che subisce danni prende un segnalino +1/+1; se sta attaccando, si stappa e c\'è un altro combattimento.' },
    { slug: 'she-hulk-jade-defender', name: 'She-Hulk, Jade Defender', copies: 4, role: 'La cugina', text: '4/4 con raggiungere e travolgere a quattro mana. Il suo Power-up distrugge un artefatto o un incantesimo e le dà un segnalino +1/+1. Con Hulk in campo, se entra in questo turno, il Power-up costa un solo mana verde.' },
    { slug: 'abomination-terrifying-titan', name: 'Abomination, Terrifying Titan', copies: 4, role: 'Il rivale', text: '4/4 con travolgere a quattro mana, si paga in rosso o in verde. Il Power-up gli dà un segnalino +1/+1 e lo fa combattere con una creatura avversaria. Con Hulk in campo entra e combatte per cinque mana in tutto.' },
    { slug: 'doc-samson-super-psychiatrist', name: 'Doc Samson, Super Psychiatrist', copies: 2, role: 'Il dottore', text: '3/6 a cinque mana. Quando mettiamo segnalini su un nostro permanente, ne mettiamo uno in più. Si tappa per dare tanto mana di un colore quanta è la sua forza.' },
    { slug: 'world-war-hulk', name: 'World War Hulk', copies: 3, role: 'La guerra', text: 'Saga in tre capitoli. I: la prossima creatura rossa o verde lanciata in questo turno è gratis, anche Hulk, Gamma Goliath. II: tre segnalini +1/+1 su una nostra creatura. III: una nostra creatura raddoppia forza e costituzione e ha travolgere fino a fine turno.' },
    { slug: 'wolverine-fierce-fighter', name: 'Wolverine, Fierce Fighter', copies: 3, role: 'L\'artiglio', text: '3/5 con rapidità a quattro mana. Quando entra può combattere con un\'altra creatura. Quando subisce danni, guarisce da tutti quelli presi in precedenza.' },
    { slug: 'hulk-smash', name: 'HULK SMASH!', copies: 3, role: 'Il pugno', text: 'Istantaneo a due mana: una nostra creatura infligge tanti danni quanta è la sua forza a una creatura avversaria. Se tappiamo creature con forza totale 4 o più, distrugge anche un artefatto non creatura.' },
    { slug: 'epic-fight', name: 'Epic Fight', copies: 2, role: 'La rissa', text: 'Stregoneria a tre mana. Raddoppia forza e costituzione di una creatura, poi la fa combattere con una creatura avversaria. Si possono scegliere tutte e due le cose.' },
    { slug: 'undercover-skrull', name: 'Undercover Skrull', copies: 4, role: 'L\'infiltrato nel laboratorio', text: 'Uno Skrull che ha preso l\'aspetto di un tecnico del laboratorio gamma: finché nessuno lo scopre, lavora per Banner. 1/1 a due mana che si tappa per un mana di qualsiasi colore: al terzo turno entra She-Hulk, Abomination o Wolverine, al quarto Hulk. Paga anche il blu di Bruce Banner. Con due creature nel nostro cimitero è un 3/3 di tutti i tipi di creatura, anche Gamma.' },
    { slug: 'restorative-technique', name: 'Restorative Technique', copies: 3, role: 'La cura di Doc Samson', text: 'La terapia del dottor Samson: rimette in piedi Banner e lo fa crescere. Stregoneria a tre mana: prendiamo una terra base dal mazzo e la mettiamo in campo tappata, guadagniamo 2 punti vita e mettiamo un segnalino +1/+1 su una creatura, due con Doc Samson. Al turno dopo ci sono cinque mana per Hulk.' },
  ],
  lineage: {
    title: ['La famiglia', 'Gamma'],
    lead: 'Una bomba a raggi gamma, un ragazzo da salvare e tutti quelli che sono venuti dopo.',
    items: [
      { art: 'bruce-banner', tag: 'L\'origine', name: 'Bruce Banner', text: 'Lo scienziato travolto dalla sua bomba gamma.' },
      { art: 'rick-jones-destined-sidekick', tag: 'L\'amico', name: 'Rick Jones', text: 'Il ragazzo che Banner salvò dall\'esplosione.' },
      { art: 'she-hulk-jade-defender', tag: 'La cugina', name: 'She-Hulk', text: 'Jennifer Walters, avvocata, col sangue di Bruce.' },
      { art: 'doc-samson-super-psychiatrist', tag: 'Il dottore', name: 'Doc Samson', text: 'Lo psichiatra che i raggi gamma hanno reso forte.' },
      { art: 'abomination-terrifying-titan', tag: 'Il rivale', name: 'Abomination', text: 'Emil Blonsky, più grosso e più cattivo di Hulk.' },
      { art: 'world-war-hulk', tag: 'La guerra', name: 'World War Hulk', text: 'Hulk torna dall\'esilio nello spazio e sfida gli eroi.' },
    ],
  },
  engine: {
    title: ['Più lo colpisci,', 'più colpisce'],
    lead: 'Ogni volta che The Incredible Hulk subisce danni mentre attacca, prende un segnalino +1/+1, si stappa e c\'è un altro combattimento. Prova tu: colpiscilo durante l\'attacco e conta quante volte attacca.',
    card: 'bruce-banner-back',
    itemsLabel: 'Colpi su Hulk mentre attacca',
    items: [
      { slug: 'lightning-strike', name: 'Lightning Strike sul nostro Hulk, dopo i bloccanti', short: 'Lightning Strike' },
      { slug: 'lightning-strike-2', art: 'lightning-strike', name: 'Un altro Lightning Strike nel combattimento dopo', short: 'Lightning Strike' },
      { slug: 'lightning-strike-3', art: 'lightning-strike', name: 'Il terzo Lightning Strike', short: 'Lightning Strike' },
      { slug: 'hulk-bloccato', art: 'bruce-banner-back', name: 'Una creatura lo blocca e gli fa danni', short: 'Bloccato' },
      { slug: 'hulk-bloccato-2', art: 'bruce-banner-back', name: 'Un\'altra lo blocca nel combattimento dopo', short: 'Bloccato' },
      { slug: 'truck-toss', name: 'Truck Toss sul nostro Hulk, dal sideboard', short: 'Truck Toss' },
    ],
    start: [],
    mainLabel: 'Attacchi di The Incredible Hulk',
    main: c => String(c + 1),
    mainUnit: ' in un turno',
    sum: c => `${c} ${c === 1 ? 'colpo' : 'colpi'} · The Incredible Hulk ${8 + c}/${8 + c}`,
    subLabel: 'Segnalini +1/+1',
    sub: c => String(c),
    note: c => c === 0
      ? 'Senza colpi attacca una volta sola: 8 danni con travolgere.'
      : `Ha preso il segnalino numero ${c}: si stappa e attacca ancora, ${c + 1} combattimenti in questo turno.`,
    empty: 'The Incredible Hulk attacca, 8/8, senza segnalini. Aspetta il primo colpo.',
    fine: 'Ogni voce è un colpo durante un combattimento: i bloccanti devono avere forza 1 o più. Senza Doc Samson, che darebbe due segnalini a ogni colpo. Non conta i danni che Hulk subisce: restano fino a fine turno e, se arrivano alla sua costituzione, muore. Non conta i danni che infligge.',
    panels: [
      { t: 'Accelera', d: 'Training Compound e Avengers Tower danno i colori giusti senza entrare tappate. Undercover Skrull e Restorative Technique danno un mana in più, Lightning Strike e HULK SMASH! fermano le prime creature avversarie.' },
      { t: 'Potenzia', d: 'Con Hulk, Gamma Goliath in campo i Power-up costano tre mana in meno: She-Hulk distrugge un artefatto o un incantesimo, Abomination combatte. World War Hulk fa entrare gratis Hulk, Gamma Goliath.' },
      { t: 'Scatena', d: 'The Incredible Hulk diventa più forte quando subisce danni: se sta attaccando si stappa e attacca ancora. Lightning Strike e i blocchi lo colpiscono di proposito, Wolverine guarisce a ogni colpo.' },
    ],
    scenes: [
      /* 1 · Smash sull'officina. Noi di mano, turno 6: 5 terre + la sesta. HULK SMASH! 2 + Wolverine 4 = 6.
         Hulk, Gamma Goliath è sceso al turno 5: ora può attaccare, ma lo tappiamo per il teamwork (forza 6, ne servono 4).
         Noi: She-Hulk al turno 4, tolta da Repulsor Blast. In mano 5 carte (12 viste, 5 terre, Hulk, She-Hulk).
         Loro: T2 Hydraulic Helper, T3 Iron Man (il {U} di Helper paga un artefatto), T4 Repulsor Blast e Iron Man ci colpisce per 2;
         T5 Iron Man Armor 3 + Futurist Forge 2 = 5 terre su 5. Iron Man con l'armatura, 6/5, non ha attaccato contro Hulk con raggiungere.
         Nel nostro turno hanno solo il {U} di Helper, spendibile solo per artefatti: Flying Car costa 3, non arriva.
         Iron Man: 1 + Helper, Forge, Armor = 4, +2/+1 dell'armatura = 6/5. Distrutta l'armatura: 1 + 2 = 3/4.
         HULK SMASH! non è un combattimento: Hulk infligge 6 e non ne subisce. Wolverine 3/5, rapidità: combatte con Helper 2/3
         (difensore), prende 2 e regge, poi attacca: nessuna creatura avversaria rimasta. */
      {
        title: 'Smash sull\'officina',
        line: 'Turno 6 contro Stark Tech: Iron Man con l\'armatura, loro tappati',
        vs: 'Stark Tech', turn: 6, who: 'noi', lands: 5, oppLands: 5, oppLandsTapped: 5, life: { noi: 18, opp: 20 }, hand: 5, oppHand: 3,
        ours: ['hulk-gamma-goliath', 'hulk-smash', 'wolverine-fierce-fighter'],
        theirs: ['iron-man-master-of-machines', 'iron-man-armor', 'hydraulic-helper', 'futurist-forge'],
        steps: [
          { do: 'land', note: 'Sesta terra' },
          { do: 'tap', card: 'hulk-gamma-goliath', note: 'Teamwork: Hulk ha forza 6' },
          { do: 'cast', card: 'hulk-smash', cost: 2, note: 'Con teamwork: tutte e due le modalità' },
          { do: 'destroy', card: 'iron-man-armor', note: 'Artefatto non creatura: distrutto' },
          { do: 'buff', card: 'iron-man-master-of-machines', text: '3/4', note: 'Senza armatura Iron Man è 3/4' },
          { do: 'hit', from: 'hulk-gamma-goliath', to: 'iron-man-master-of-machines', n: 6, note: 'Hulk infligge la sua forza' },
          { do: 'destroy', card: 'iron-man-master-of-machines' },
          { do: 'bin', card: 'hulk-smash' },
          { do: 'cast', card: 'wolverine-fierce-fighter', cost: 4, note: 'Entra e combatte con Helper' },
          { do: 'hit', from: 'wolverine-fierce-fighter', to: 'hydraulic-helper', n: 3 },
          { do: 'hit', from: 'hydraulic-helper', to: 'wolverine-fierce-fighter', n: 2, note: 'Wolverine 3/5 regge' },
          { do: 'destroy', card: 'hydraulic-helper' },
          { do: 'attack', card: 'wolverine-fierce-fighter', note: 'Rapidità: attacca subito' },
          { do: 'hit', from: 'wolverine-fierce-fighter', to: 'opp', n: 3 },
        ],
        result: 'Iron Man, armatura e Helper via con due carte: loro a 17',
      },
      /* 2 · Vantaggio. Noi di mano, turno 6: 5 terre + la sesta + Undercover Skrull = 7 mana.
         She-Hulk 4; Power-up {4}{G}{G} meno il suo costo {3}{G} (è entrata ora) = {1}{G}, meno {3} di Hulk = {G}: 1. HULK SMASH! 2.
         Kree Sentinel è una creatura artefatto: il Power-up di She-Hulk la distrugge. Loro tappati: 5 terre spese per la Sentinel al loro turno 5.
         Vite: Thanos (legame vitale) ci ha colpito una volta: noi 16, loro 24. */
      {
        title: 'Power-up a sconto',
        line: 'Turno 6 contro Mad Titan: loro tappati dopo la Kree Sentinel',
        vs: 'Mad Titan', turn: 6, who: 'noi', lands: 5, oppLands: 5, oppLandsTapped: 5, life: { noi: 16, opp: 24 }, hand: 4, oppHand: 3,
        ours: ['hulk-gamma-goliath', 'undercover-skrull', 'she-hulk-jade-defender', 'hulk-smash'],
        theirs: ['kree-sentinel', 'thanos-the-mad-titan'],
        steps: [
          { do: 'land', note: 'Sesta terra' },
          { do: 'tap', card: 'undercover-skrull', note: 'Lo Skrull: settimo mana' },
          { do: 'cast', card: 'she-hulk-jade-defender', cost: 4, note: 'Con Hulk il Power-up costa {G}' },
          { do: 'pay', n: 1, note: 'Power-up di She-Hulk' },
          { do: 'destroy', card: 'kree-sentinel', note: 'La Sentinel è un artefatto' },
          { do: 'counter', card: 'she-hulk-jade-defender', n: 1, note: 'She-Hulk 5/5' },
          { do: 'cast', card: 'hulk-smash', cost: 2, note: 'Hulk colpisce Thanos con la sua forza' },
          { do: 'hit', from: 'hulk-gamma-goliath', to: 'thanos-the-mad-titan', n: 6, note: 'Non è un combattimento: niente tocco letale' },
          { do: 'destroy', card: 'thanos-the-mad-titan' },
          { do: 'bin', card: 'hulk-smash' },
          { do: 'attack', card: 'hulk-gamma-goliath', note: 'In campo dal turno 5' },
          { do: 'hit', from: 'hulk-gamma-goliath', to: 'opp', n: 6 },
        ],
        result: 'Campo avversario vuoto, tre creature nostre: loro a 18',
      },
      /* 3 · Chiusura. Turno 8: 7 terre + l'ottava = 8 mana. Trasformazione {2}{R}{R}{G}{G} 6 + Lightning Strike {1}{R} 2 = 8.
         Banner è sceso al turno prima: dopo la trasformazione è lo stesso permanente, può attaccare.
         Loro, nel loro turno: HYDRA Assault Robot 2 + Madame Hydra 4 = 6 terre su 7; con una terra non hanno niente da lanciare.
         Le loro creature sono appena entrate: per questo non ci hanno attaccato, ma possono bloccare.
         Non bloccano (un danno a Hulk gli darebbe subito un altro combattimento). Lightning Strike sul nostro Hulk dopo i bloccanti:
         +1/+1 (9/9), si stappa, combattimento aggiuntivo. 12 - 9 = 3; nel secondo attacco anche il doppio blocco (costituzione 3+3) lascia passare 3.
         Se bloccano già al primo attacco finisce uguale: la furia scatta da sola e la Lightning Strike va all'avversario. */
      {
        title: 'Hulk attacca due volte',
        line: 'Turno 8 contro HYDRA: noi a 6, loro a 12 e quasi tappati',
        vs: 'HYDRA', turn: 8, who: 'noi', lands: 7, oppLands: 7, oppLandsTapped: 6, life: { noi: 6, opp: 12 }, hand: 2, oppHand: 1,
        ours: ['bruce-banner', 'bruce-banner-back', 'lightning-strike'],
        theirs: ['madame-hydra', 'hydra-assault-robot'],
        steps: [
          { do: 'land', note: 'Ottava terra' },
          { do: 'pay', n: 6, note: '{2}{R}{R}{G}{G}, da stregoneria' },
          { do: 'destroy', card: 'bruce-banner' },
          { do: 'enter', card: 'bruce-banner-back', note: '8/8: Banner era già in campo' },
          { do: 'attack', card: 'bruce-banner-back', note: 'Non bloccano: niente danni, niente furia' },
          { do: 'cast', card: 'lightning-strike', cost: 2, note: 'Lo colpiamo noi, dopo i bloccanti' },
          { do: 'bin', card: 'lightning-strike' },
          { do: 'counter', card: 'bruce-banner-back', n: 1, note: 'Subisce 3: segnalino, 9/9' },
          { do: 'untap', card: 'bruce-banner-back', note: 'Si stappa: ci sarà un altro combattimento' },
          { do: 'hit', from: 'bruce-banner-back', to: 'opp', n: 9, note: 'Intanto 9 danni: loro a 3' },
          { do: 'attack', card: 'bruce-banner-back', note: 'Secondo attacco: devono bloccare' },
          { do: 'block', card: 'madame-hydra', on: 'bruce-banner-back' },
          { do: 'block', card: 'hydra-assault-robot', on: 'bruce-banner-back', note: 'Doppio blocco: costituzione 3 più 3' },
          { do: 'hit', from: 'bruce-banner-back', to: 'opp', n: 3, note: 'Travolgere: 3 passano' },
        ],
        result: 'Due attacchi nello stesso turno: loro da 12 a 0',
      },
    ],
  },
  play: [
    { turn: 'Turni 1-2', title: 'Si prepara il terreno', text: 'Undercover Skrull al secondo turno dà un mana in più di qualsiasi colore. Bruce Banner entra con una Avengers Tower o con lo Skrull. Lightning Strike tiene a bada le prime creature avversarie.', cards: ['undercover-skrull', 'bruce-banner', 'lightning-strike'] },
    { turn: 'Turno 3', title: 'Arriva la famiglia', text: 'Con lo Skrull, già al terzo turno She-Hulk o Abomination, due 4/4, oppure Wolverine, che entra con rapidità e combatte subito. Senza, al terzo turno Restorative Technique prende una terra e al quarto ci sono cinque mana.', cards: ['she-hulk-jade-defender', 'restorative-technique', 'wolverine-fierce-fighter'] },
    { turn: 'Turni 4-5', title: 'Hulk entra in campo', text: 'Hulk, Gamma Goliath, già al quarto turno se abbiamo accelerato: da qui i Power-up delle altre creature costano tre mana in meno. Oppure World War Hulk al quinto turno: Hulk entra gratis nello stesso turno.', cards: ['hulk-gamma-goliath', 'world-war-hulk', 'undercover-skrull'] },
    { turn: 'Turni 5-6', title: 'Power-up a sconto', text: 'Con Hulk in campo, She-Hulk entra e distrugge un artefatto o un incantesimo per cinque mana in tutto. Abomination entra e combatte, sempre per cinque. Il secondo capitolo di World War Hulk mette tre segnalini, quattro con Doc Samson.', cards: ['she-hulk-jade-defender', 'abomination-terrifying-titan', 'doc-samson-super-psychiatrist'] },
    { turn: 'Partita lunga', title: 'Hulk spacca', text: 'Bruce Banner diventa The Incredible Hulk, 8/8: se Banner era già in campo, attacca nello stesso turno. Se lo bloccano subisce danni, si stappa e attacca ancora. HULK SMASH! e Punishing Punch, istantanei, gli liberano la strada.', cards: ['bruce-banner-back', 'hulk-smash', 'punishing-punch'] },
  ],
  sideGuide: [
    ['Artefatti e creature volanti (Stark Tech, Scarlet Witch & Vision)', '3 Truck Toss, 1 HULK SMASH!', '2 Restorative Technique, 1 Doc Samson, Super Psychiatrist, 1 World War Hulk'],
    ['Molte creature piccole (HYDRA, Thunderbolts)', '3 Avengers Disassembled, 2 Go Nuts!', '2 Restorative Technique, 2 Bruce Banner, 1 World War Hulk'],
    ['Rimozioni e contromagie (Doom Reigns, Thanos)', '2 Giant Growth, 1 World War Hulk', '2 Lightning Strike, 1 HULK SMASH!'],
    ['Tanti agenti piccoli (S.H.I.E.L.D.) e volanti (Thor)', '3 Avengers Disassembled, 1 Lightning Strike', '2 Restorative Technique, 2 Bruce Banner'],
  ],
  matchups: [
    { vs: 'Stark Tech', text: 'I loro artefatti sono il bersaglio di She-Hulk e di HULK SMASH!. Hulk, She-Hulk e The Incredible Hulk hanno raggiungere e fermano Iron Man in volo. Repulsor Blast infligge 5 danni e uccide Hulk, Gamma Goliath: meglio non puntare tutto su una creatura sola.' },
    { vs: 'Doom Reigns', text: 'Partita difficile: Doom ha rimozioni e contromagie. Dark Deed non basta contro Hulk, Gamma Goliath o The Incredible Hulk, Hour of Defeat sì. She-Hulk distrugge Doom Reigns Supreme, che è un incantesimo. Dal sideboard Giant Growth salva una creatura da Dark Deed.' },
    { vs: 'Thor', text: 'Thor Odinson e Jane Foster volano, ma Hulk e She-Hulk hanno raggiungere e li bloccano. She-Hulk distrugge Mjölnir o una Super Villain Lockup, e la creatura esiliata torna. Jane Foster, 3/3, e i tre Loki cadono con una Lightning Strike; dal sideboard Avengers Disassembled li spazza insieme, ma Thor Odinson, 4/4, resta.' },
  ],
}

export default deck
