import type { Deck } from './types'

/* S.H.I.E.L.D. — bianco-nero con un tocco di rosso per Hawkeye, Eroi. Solo agenti e mezzi dello S.H.I.E.L.D. (film e serie).
   Piano: un agente attacca da solo, la squadra resta alla base e lo copre.
   - Chi attacca da solo prende +1/+1 da ogni Agents of S.H.I.E.L.D., attacco improvviso e minacciare da Black Widow,
     Double Agent, e Agent 13 crea un Indizio. Coulson, che non attacca, mette un segnalino a turno sugli altri Eroi.
   - Chi resta a casa difende e paga il Teamwork (Helicarrier Strike, Widow's Bite, Cruel Alliance): Maria Hill pesca,
     Hawkeye tira le frecce ogni volta che si tappa.
   - Avengers Assemble! (lampo, +2/+2 agli Eroi) salva la squadra dai danni a tutto il tavolo e pesca a ogni turno.
   Tutte le creature sono Eroi: le 4 Avengers Tower danno qualsiasi colore per loro (anche il rosso di Hawkeye,
   con 2 Hell's Kitchen e il Quinjet: 7 fonti) e per il power-up di Nick Fury.
   Carte neutre (senza personaggio nel nome): Cruel Alliance e Avengers Assemble! (main), Web Up (side, unica risposta
   bianco-nera ad artefatti e incantesimi).
   Fuori: King T'Challa, The Wondrous Wasp, Captain Marvel, i Captain America (hanno il loro mazzo), tutto il blu.
   Prezzi da msh.json, terre base a 0 €. Testi Oracle verificati su Scryfall. */

const deck: Deck = {
  id: 'shield',
  name: 'S.H.I.E.L.D.',
  hero: 'S.H.I.E.L.D.',
  side: 'Eroi',
  title: ['AGENTI', 'SEGRETI'],
  hud: 'Roccia · Triskelion 01',
  colors: 'Bianco-nero, tocco di rosso',
  tagline: 'Un agente in missione, tutta la squadra a coprirlo. Nick Fury, Black Widow, Hawkeye, Coulson e Maria Hill: tutto Marvel Super Heroes.',
  pitch: 'Attacca un agente solo, e la squadra rimasta alla base lo rende più forte, lo fa passare e raccoglie indizi. Chi resta stappato difende e paga il Teamwork: Maria Hill pesca, l\'Helicarrier copre dall\'alto. 75 carte nuove, sigillate, pronte da giocare.',
  tag: 'S.H.I.E.L.D.',
  marquee: [
    'Nick Fury, Agent of S.H.I.E.L.D.', 'Agent Phil Coulson', 'Agent Maria Hill', 'Black Widow, Super Spy', 'Black Widow, Double Agent',
    'Hawkeye, Master Marksman', 'Agent 13, Sharon Carter', 'Agents of S.H.I.E.L.D.', 'S.H.I.E.L.D. Helicarrier', 'Dependable Quinjet',
  ],
  fan: ['black-widow-double-agent', 'hawkeye-master-marksman', 'nick-fury-agent-of-s-h-i-e-l-d', 'agent-phil-coulson', 'agent-maria-hill'],
  list: [
    { title: 'Creature', cards: [
      { n: 4, name: 'Agent Maria Hill', key: true },
      { n: 2, name: 'Nick Fury, Agent of S.H.I.E.L.D.', key: true },
      { n: 3, name: 'Agent Phil Coulson', key: true },
      { n: 3, name: 'Black Widow, Super Spy', key: true },
      { n: 2, name: 'Hawkeye, Master Marksman', key: true },
      { n: 3, name: 'Black Widow, Double Agent', key: true },
      { n: 3, name: 'Agent 13, Sharon Carter', key: true },
      { n: 4, name: 'Agents of S.H.I.E.L.D.', key: true },
    ] },
    { title: 'Magie e veicoli', cards: [
      { n: 3, name: 'Helicarrier Strike', key: true },
      { n: 3, name: 'Cruel Alliance' },
      { n: 2, name: 'Widow\'s Bite', key: true },
      { n: 2, name: 'Avengers Assemble!' },
      { n: 2, name: 'S.H.I.E.L.D. Helicarrier', key: true },
      { n: 1, name: 'Dependable Quinjet', key: true },
    ] },
    { title: 'Terre', cards: [
      { n: 4, name: 'Fisk Tower' }, { n: 4, name: 'Avengers Tower' }, { n: 2, name: 'Hell\'s Kitchen' },
      { n: 8, name: 'Plains' }, { n: 5, name: 'Swamp' },
    ] },
    { title: 'Sideboard', cards: [
      { n: 3, name: 'Web Up' }, { n: 2, name: 'Spider-Woman, Secret Agent', key: true },
      { n: 2, name: 'S.H.I.E.L.D. Helicarrier', key: true }, { n: 2, name: 'Quake, Agent of S.H.I.E.L.D.', key: true },
      { n: 1, name: 'Avengers Assemble!' }, { n: 1, name: 'Cruel Alliance' }, { n: 1, name: 'Widow\'s Bite', key: true },
      { n: 1, name: 'Helicarrier Strike', key: true }, { n: 1, name: 'Mockingbird, Ace Agent', key: true },
      { n: 1, name: 'Black Widow, Super Spy', key: true },
    ] },
  ],
  tokens: [{ n: 2, name: 'Clue' }, { n: 2, name: 'Soldier' }],   // pedine vere del set: gli Indizi di Agent 13 e i Soldati dell'Helicarrier
  price: { main: 11.45, side: 3.59 },
  sale: 34.80,   // prezzo di vendita al pubblico, euro
  stars: [
    { slug: 'nick-fury-agent-of-s-h-i-e-l-d', name: 'Nick Fury, Agent of S.H.I.E.L.D.', copies: 2, role: 'Il direttore', text: '2/1 a un mana: parte subito e paga da solo il Teamwork 2. Il suo power-up costa un mana per ogni colore: due segnalini +1/+1 su di lui, poi guardiamo le prime sette carte e mettiamo in campo un Eroe o un Veicolo. Qui i cinque colori arrivano solo da Avengers Tower e dal Quinjet: capita di rado, a partita lunga.' },
    { slug: 'agent-phil-coulson', name: 'Agent Phil Coulson', copies: 3, role: 'Il coordinatore', text: '2/2 con cautela a due mana. Si tappa per mettere un segnalino +1/+1 su ogni altro nostro Eroe. Tutte le creature del mazzo sono Eroi. Resta alla base e fa crescere chi va in missione.' },
    { slug: 'agent-maria-hill', name: 'Agent Maria Hill', copies: 4, role: 'La vicedirettrice', text: '2/1 a un mana. Ogni volta che la tappiamo per pagare un Teamwork, prende un segnalino +1/+1 e peschiamo una carta. Il mazzo ha otto magie con Teamwork: non attacca quasi mai, lavora dalla base.' },
    { slug: 'black-widow-double-agent', name: 'Black Widow, Double Agent', copies: 3, role: 'La copertura', text: '3/2 con tocco letale a tre mana. Ogni volta che una nostra creatura attacca da sola, quella creatura ha attacco improvviso e minacciare fino a fine turno. Se attacca lei, i due bloccanti muoiono prima di colpire, a meno che abbiano attacco improvviso.' },
    { slug: 'black-widow-super-spy', name: 'Black Widow, Super Spy', copies: 3, role: 'L\'infiltrata', text: '2/1 con minacciare a due mana. Quando infligge danno da combattimento all\'avversario, lui esilia carte dalla cima del grimorio fino a una non terra: o lei prende un segnalino +1/+1, o lanciamo noi quella carta nel turno, con mana di qualsiasi tipo.' },
    { slug: 'agent-13-sharon-carter', name: 'Agent 13, Sharon Carter', copies: 3, role: 'L\'investigatrice', text: '3/2 a tre mana. Ogni volta che una nostra creatura attacca da sola, crea un Indizio: con due mana lo sacrifichiamo e peschiamo una carta. Un attacco, una carta in più.' },
    { slug: 'agents-of-s-h-i-e-l-d', name: 'Agents of S.H.I.E.L.D.', copies: 4, role: 'La squadra', text: '2/4 a tre mana. Ogni volta che una nostra creatura attacca da sola, quella creatura prende +1/+1 fino a fine turno. Più copie, più bonus. Intanto restano a casa a bloccare.' },
    { slug: 'hawkeye-master-marksman', name: 'Hawkeye, Master Marksman', copies: 2, role: 'L\'arciere', text: '2/2 con raggiungere e attacco improvviso a due mana. Ogni volta che si tappa, anche per pagare un Teamwork o fare da equipaggio, possiamo pagare un mana fino a tre volte e scegliere altrettante frecce: una creatura non può bloccare, due danni a un giocatore, scartare e pescare. È rosso: lo lanciamo con Avengers Tower, Hell\'s Kitchen o il Quinjet.' },
    { slug: 's-h-i-e-l-d-helicarrier', name: 'S.H.I.E.L.D. Helicarrier', copies: 2, role: 'La base volante', text: 'Veicolo 4/5 volante a quattro mana. Quando entra crea due Soldati 1/1. Equipaggio 6: tappiamo creature con forza totale 6 e decolla. Se attacca da solo, prende gli stessi bonus degli agenti.' },
    { slug: 'helicarrier-strike', name: 'Helicarrier Strike', copies: 3, role: 'Il fuoco dal cielo', text: 'Istantaneo a un mana: due danni a una creatura che attacca o blocca. Con Teamwork 2, cioè tappando nostre creature con forza totale 2, i danni diventano quattro. Maria Hill o Nick Fury bastano da soli.' },
    { slug: 'cruel-alliance', name: 'Cruel Alliance', copies: 3, role: 'L\'operazione congiunta', text: 'Carta senza personaggio: qui è la cattura fatta in squadra. Stregoneria a tre mana: esilia una creatura con valore di mana 3 o meno. Con Teamwork 2 esilia qualunque creatura e ci dà 3 punti vita. Se paga Maria Hill, peschiamo anche.' },
    { slug: 'avengers-assemble', name: 'Avengers Assemble!', copies: 2, role: 'L\'Iniziativa di Fury', text: 'Nei film è Nick Fury a riunire gli Avengers. Incantesimo con lampo a cinque mana: i nostri Eroi prendono +2/+2, e tutte le creature del mazzo sono Eroi. In risposta a una magia che fa danni a tutto il tavolo salva la squadra. A ogni fine turno in cui un Eroe ha attaccato o è entrato, peschiamo una carta.' },
  ],
  lineage: {
    title: ['La squadra', 'dello S.H.I.E.L.D.'],
    lead: 'Il direttore, i suoi agenti e i mezzi dell\'agenzia che protegge il mondo dietro le quinte.',
    items: [
      { art: 'nick-fury-agent-of-s-h-i-e-l-d', tag: 'Il direttore', name: 'Nick Fury', text: 'L\'uomo con la benda: dirige lo S.H.I.E.L.D. e riunisce gli Avengers.' },
      { art: 'agent-phil-coulson', tag: 'Il coordinatore', name: 'Phil Coulson', text: 'L\'agente di fiducia di Fury, dai film alla serie Agents of S.H.I.E.L.D.' },
      { art: 'agent-maria-hill', tag: 'Il comando', name: 'Maria Hill', text: 'La vicedirettrice, sul ponte dell\'Helicarrier accanto a Fury.' },
      { art: 'black-widow-super-spy', tag: 'La spia', name: 'Black Widow', text: 'Natasha Romanoff, addestrata nella Stanza Rossa e poi agente dello S.H.I.E.L.D.' },
      { art: 'agent-13-sharon-carter', tag: 'L\'agente 13', name: 'Sharon Carter', text: 'Nipote di Peggy Carter, sotto copertura accanto a Steve Rogers.' },
      { art: 's-h-i-e-l-d-helicarrier', tag: 'La base', name: 'Helicarrier', text: 'La portaerei volante dello S.H.I.E.L.D., che copre gli agenti dall\'alto.' },
    ],
  },
  engine: {
    title: ['Un agente in missione,', 'la squadra lo copre'],
    lead: 'Attacca una creatura sola, e ogni agente rimasto alla base le dà qualcosa: +1/+1, attacco improvviso e minacciare, un Indizio. Prova tu: fai entrare la squadra e guarda chi copre la missione.',
    card: 'black-widow-double-agent',
    itemsLabel: 'Agenti alla base',
    items: [
      { slug: 'agents-of-s-h-i-e-l-d', name: 'Agents of S.H.I.E.L.D.', short: '+1/+1 a chi attacca da solo' },
      { slug: 'agent-13-sharon-carter', name: 'Agent 13, Sharon Carter', short: 'un Indizio a ogni attacco' },
      { slug: 'agent-phil-coulson', name: 'Agent Phil Coulson', short: 'un segnalino +1/+1 a turno' },
      { slug: 'agent-maria-hill', name: 'Agent Maria Hill', short: 'paga il Teamwork e pesca' },
      { slug: 'hawkeye-master-marksman', name: 'Hawkeye, Master Marksman', short: 'frecce ogni volta che si tappa' },
      { slug: 'agents-of-s-h-i-e-l-d', name: 'Altri Agents of S.H.I.E.L.D.', short: 'un altro +1/+1' },
    ],
    start: ['black-widow-double-agent'],
    mainLabel: 'Agenti che coprono la missione',
    main: c => String(c),
    mainUnit: ' agenti',
    sum: c => `Black Widow attacca da sola · ${c} ${c === 1 ? 'agente resta' : 'agenti restano'} alla base`,
    subLabel: 'Creature che attaccano',
    sub: () => '1',
    note: c => c === 0
      ? 'Black Widow attacca da sola: tocco letale, attacco improvviso e minacciare.'
      : c < 3
        ? 'Ogni agente alla base aggiunge un effetto all\'attacco, e intanto difende.'
        : c < 6
          ? 'La missione rende ogni turno: danni, un Indizio, segnalini. E la difesa resta in piedi.'
          : 'Squadra al completo: una sola creatura rischia, tutte le altre lavorano dalla base.',
    empty: 'Black Widow, Double Agent è in campo: se attacca da sola ha attacco improvviso e minacciare. Fai entrare la squadra.',
    fine: 'I bonus scattano solo se attacca una creatura sola e durano fino a fine turno. Coulson, quando si tappa per i segnalini, non blocca. La demo non conta il mana, le rimozioni avversarie né chi viene tappato per il Teamwork.',
    panels: [
      { t: 'Infiltra', d: 'Maria Hill o Nick Fury al primo turno, Coulson o Black Widow, Super Spy al secondo. Al terzo arriva la copertura: Black Widow, Double Agent, Agent 13 o gli Agents of S.H.I.E.L.D.' },
      { t: 'Una missione', d: 'Attacca una creatura sola. Gli Agents le danno +1/+1, Black Widow attacco improvviso e minacciare, Agent 13 un Indizio. Coulson, dalla base, mette un segnalino a turno sugli altri Eroi.' },
      { t: 'Copri', d: 'Chi non attacca resta stappato: blocca, oppure paga il Teamwork. Helicarrier Strike fa quattro danni con un mana, Cruel Alliance esilia qualunque creatura, e se paga Maria Hill peschiamo una carta. Avengers Assemble!, con il lampo, dà +2/+2 a tutti.' },
    ],
    scenes: [
      {
        title: 'Una sola in missione',
        line: 'Turno 6 contro Gamma Rage: loro a 15 con She-Hulk e Abomination, noi a 14',
        vs: 'Gamma Rage', turn: 6, who: 'noi', lands: 5, oppLands: 5, oppLandsTapped: 4, life: { noi: 14, opp: 15 }, hand: 2, oppHand: 2,
        ours: ['agent-phil-coulson', 'black-widow-double-agent', 'agent-13-sharon-carter', 'agents-of-s-h-i-e-l-d', 'clue'],
        theirs: ['she-hulk-jade-defender', 'abomination-terrifying-titan', 'undercover-skrull'],
        steps: [
          { do: 'land', note: 'Sesta terra' },
          { do: 'tap', card: 'agent-phil-coulson', note: 'Un segnalino a ogni altro Eroe' },
          { do: 'counter', card: 'black-widow-double-agent', n: 1, note: 'Black Widow 4/3' },
          { do: 'counter', card: 'agent-13-sharon-carter', n: 1, note: 'Agent 13 4/3' },
          { do: 'counter', card: 'agents-of-s-h-i-e-l-d', n: 1, note: 'Agents 3/5' },
          { do: 'attack', card: 'black-widow-double-agent', note: 'Attacca da sola: la squadra la copre' },
          { do: 'buff', card: 'black-widow-double-agent', text: '+1/+1', note: 'Agents of S.H.I.E.L.D.: 5/4' },
          { do: 'buff', card: 'black-widow-double-agent', text: 'attacco improvviso, minacciare', note: 'Più il suo tocco letale' },
          { do: 'token', card: 'clue', name: 'Indizio', note: 'Agent 13 indaga: un Indizio' },
          { do: 'hit', from: 'black-widow-double-agent', to: 'opp', n: 5, note: 'Bloccarla in due? Morirebbero entrambi' },
          { do: 'pay', n: 2, note: 'Due mana: sacrifichiamo l\'Indizio' },
          { do: 'destroy', card: 'clue' },
          { do: 'draw', n: 1, note: 'Una carta, e quattro terre aperte' },
        ],
        result: 'Cinque danni e una carta in più: Agent 13 e gli Agents restano stappati a difendere',
      },
      {
        title: 'Il morso della Vedova',
        line: 'Turno 6 contro Doom Reigns: M.O.D.O.K. dà -1/-1 a tutti i nostri. Noi a 12, loro a 17',
        vs: 'Doom Reigns', turn: 6, who: 'noi', lands: 5, oppLands: 5, oppLandsTapped: 5, life: { noi: 12, opp: 17 }, hand: 3, oppHand: 3,
        ours: ['agent-phil-coulson', 'agent-13-sharon-carter', 'black-widow-double-agent', 'widow-s-bite', 'clue'],
        theirs: ['m-o-d-o-k', 'a-i-m-synthoids'],
        steps: [
          { do: 'land', note: 'Sesta terra' },
          { do: 'cast', card: 'widow-s-bite', cost: 2, note: 'Con Teamwork 3: tutti e due gli effetti' },
          { do: 'tap', card: 'agent-13-sharon-carter', note: 'Agent 13 paga: forza 2 con il -1/-1' },
          { do: 'tap', card: 'agent-phil-coulson', note: 'Più Coulson, forza 1' },
          { do: 'buff', card: 'm-o-d-o-k', text: '-2/-2', note: 'M.O.D.O.K. è un 2/2' },
          { do: 'destroy', card: 'm-o-d-o-k', note: 'Muore: i nostri tornano interi' },
          { do: 'bin', card: 'widow-s-bite' },
          { do: 'attack', card: 'black-widow-double-agent', note: 'Black Widow attacca da sola: 3/2' },
          { do: 'buff', card: 'black-widow-double-agent', text: 'attacco improvviso, minacciare', note: 'Un Synthoid solo non può bloccarla' },
          { do: 'token', card: 'clue', name: 'Indizio', note: 'Agent 13 indaga, anche da tappata' },
          { do: 'hit', from: 'black-widow-double-agent', to: 'opp', n: 3 },
          { do: 'pay', n: 2, note: 'Due mana: sacrifichiamo l\'Indizio' },
          { do: 'destroy', card: 'clue' },
          { do: 'draw', n: 1, note: 'Una carta in più' },
        ],
        result: 'M.O.D.O.K. eliminato con due mana, tre danni e una carta: restano due terre aperte',
      },
      {
        title: 'Decolla l\'Helicarrier',
        line: 'Turno 7 contro Stark Tech: loro a 5 e tappati, Iron Man in armatura. Noi a 7',
        vs: 'Stark Tech', turn: 7, who: 'noi', lands: 6, oppLands: 6, oppLandsTapped: 6, life: { noi: 7, opp: 5 }, hand: 2, oppHand: 2,
        ours: ['s-h-i-e-l-d-helicarrier', 'black-widow-double-agent', 'agent-13-sharon-carter', 'agents-of-s-h-i-e-l-d', 'clue'],
        theirs: ['iron-man-master-of-machines', 'iron-man-armor', 'hydraulic-helper'],
        steps: [
          { do: 'land', note: 'Settima terra' },
          { do: 'cast', card: 'agents-of-s-h-i-e-l-d', cost: 3, note: 'Arrivano gli Agents' },
          { do: 'tap', card: 'black-widow-double-agent', note: 'Equipaggio 6: Black Widow, forza 3' },
          { do: 'tap', card: 'agent-13-sharon-carter', note: 'Più Agent 13, forza 3' },
          { do: 'attack', card: 's-h-i-e-l-d-helicarrier', note: 'Decolla da solo: 4/5 volante' },
          { do: 'buff', card: 's-h-i-e-l-d-helicarrier', text: '+1/+1', note: 'Agents of S.H.I.E.L.D.: 5/6' },
          { do: 'buff', card: 's-h-i-e-l-d-helicarrier', text: 'attacco improvviso, minacciare', note: 'Black Widow copre anche da tappata' },
          { do: 'token', card: 'clue', name: 'Indizio', note: 'Agent 13 indaga' },
          { do: 'hit', from: 's-h-i-e-l-d-helicarrier', to: 'opp', n: 5, note: 'Iron Man da solo non può bloccare' },
        ],
        result: 'Cinque danni dal cielo, loro a 0: servono due volanti per fermarlo, Stark Tech ne ha uno',
      },
    ],
  },
  play: [
    { turn: 'Turni 1-2', title: 'Gli agenti arrivano', text: 'Maria Hill o Nick Fury al primo turno. Al secondo Coulson, oppure Black Widow, Super Spy: con minacciare passa presto e a ogni colpo cresce o ci fa lanciare una carta dell\'avversario.', cards: ['agent-maria-hill', 'nick-fury-agent-of-s-h-i-e-l-d', 'black-widow-super-spy'] },
    { turn: 'Turno 3', title: 'La copertura', text: 'Black Widow, Double Agent, Agent 13 o gli Agents of S.H.I.E.L.D. Ognuno dà qualcosa a chi attacca da solo: attacco improvviso e minacciare, un Indizio, +1/+1.', cards: ['black-widow-double-agent', 'agent-13-sharon-carter', 'agents-of-s-h-i-e-l-d'] },
    { turn: 'Ogni nostro turno', title: 'Una sola in missione', text: 'Prima Coulson si tappa e mette un segnalino sugli altri Eroi, poi attacca una creatura sola con tutti i bonus. Hawkeye, quando si tappa, con un mana impedisce a una creatura di bloccare o fa due danni all\'avversario.', cards: ['agent-phil-coulson', 'black-widow-double-agent', 'hawkeye-master-marksman'] },
    { turn: 'Turno avversario', title: 'La squadra copre', text: 'Chi non ha attaccato è stappato. Blocca, oppure paga il Teamwork: Helicarrier Strike fa quattro danni a chi attacca, Widow\'s Bite dà tocco letale a un bloccante e -2/-2 a un\'altra creatura. Se paga Maria Hill, peschiamo.', cards: ['helicarrier-strike', 'widow-s-bite', 'agent-maria-hill'] },
    { turn: 'Partita lunga', title: 'Avengers, uniti', text: 'Avengers Assemble! dà +2/+2 a tutti gli Eroi e pesca a ogni turno in cui attacchiamo. L\'Helicarrier porta due Soldati e, con equipaggio 6, attacca da solo in volo. Cruel Alliance con Teamwork esilia la loro creatura migliore, gli Indizi tengono la mano piena.', cards: ['avengers-assemble', 's-h-i-e-l-d-helicarrier', 'cruel-alliance'] },
  ],
  sideGuide: [
    ['Gamma Rage e creature grosse', '2 Spider-Woman, Secret Agent, 1 Cruel Alliance, 1 Widow\'s Bite', '2 S.H.I.E.L.D. Helicarrier, 2 Nick Fury, Agent of S.H.I.E.L.D.'],
    ['Stark Tech: Iron Man, armatura e artefatti', '3 Web Up, 2 Spider-Woman, Secret Agent, 1 Cruel Alliance', '2 Widow\'s Bite, 2 Nick Fury, Agent of S.H.I.E.L.D., 1 Helicarrier Strike, 1 Dependable Quinjet'],
    ['Doom Reigns: rimozioni, Piani e M.O.D.O.K.', '2 S.H.I.E.L.D. Helicarrier, 2 Web Up, 1 Avengers Assemble!, 1 Widow\'s Bite', '3 Helicarrier Strike, 2 Nick Fury, Agent of S.H.I.E.L.D., 1 Agent Maria Hill'],
    ['Mazzi con danni a tutto il tavolo', '2 S.H.I.E.L.D. Helicarrier, 1 Avengers Assemble!, 1 Mockingbird, Ace Agent', '2 Nick Fury, Agent of S.H.I.E.L.D., 1 Black Widow, Super Spy, 1 Agent Maria Hill'],
    ['Tante creature piccole', '1 Helicarrier Strike, 1 Widow\'s Bite, 2 Quake, Agent of S.H.I.E.L.D.', '2 S.H.I.E.L.D. Helicarrier, 1 Dependable Quinjet, 1 Nick Fury, Agent of S.H.I.E.L.D.'],
    ['Eroi che attaccano in volo', '2 Spider-Woman, Secret Agent, 1 Helicarrier Strike, 1 Cruel Alliance', '2 Nick Fury, Agent of S.H.I.E.L.D., 2 Black Widow, Super Spy'],
  ],
  playLead: 'Attacca un agente solo, con i bonus di tutta la squadra. Gli altri restano alla base: difendono, pagano il Teamwork e fanno pescare. Avengers Assemble!, gli Indizi e l\'Helicarrier chiudono le partite lunghe.',
  legend: 'Agenti e mezzi dello S.H.I.E.L.D.',
  matchups: [
    { vs: 'Stark Tech', text: 'Iron Man vola, ha cautela e cresce con gli artefatti. Cruel Alliance con Teamwork lo esilia; Helicarrier Strike lo abbatte quando attacca, finché non indossa l\'armatura. Hawkeye, con raggiungere, può bloccarlo. Dalla sideboard Web Up esilia Iron Man Armor o un altro artefatto, Spider-Woman tappa Iron Man e lo tiene fermo.' },
    { vs: 'Doom Reigns', text: 'La partita più dura. Doom ha molte rimozioni e M.O.D.O.K. dà -1/-1 a tutte le nostre creature: Maria Hill, Nick Fury e Black Widow, Super Spy non reggono. Widow\'s Bite e Cruel Alliance tolgono M.O.D.O.K., Cruel Alliance esilia anche Doctor Doom indistruttibile, Avengers Assemble! rimette in piedi la squadra. Dalla sideboard Web Up esilia un Piano, e gli Helicarrier non temono le rimozioni finché restano fermi.' },
    { vs: 'Gamma Rage', text: 'Le loro creature sono più grosse delle nostre, e molte hanno raggiungere. Non le affrontiamo di forza: Black Widow, Double Agent attacca da sola con tocco letale e attacco improvviso, Widow\'s Bite fa uccidere Hulk a un bloccante qualsiasi, Cruel Alliance lo esilia. Contro Avengers Disassembled dal loro sideboard, tre danni a ogni creatura, teniamo cinque mana per Avengers Assemble!: gli Agents reggono comunque.' },
  ],
}

export default deck
