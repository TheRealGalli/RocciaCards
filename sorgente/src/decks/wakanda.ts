import type { Deck } from './types'

/* Wakanda Throne — verde-bianco con un tocco di blu, Eroi. Prezzi da msh.json (terre base a 0 €): main 31,37 € + side 3,54 € = 34,91 €.
   Giro di rinforzo (dicembre 2026). Il blu resta: dà King T'Challa (la carta più forte del mazzo e il volto del tema) e Shuri, e costa poco
   se la base è fatta bene. Prima: 6 fonti di blu per 3 carte. Ora 8 fonti per 4 carte: 4 Avengers Tower (ogni colore per magie e abilità
   degli Eroi: tutte le carte blu sono Eroi, trasformazione compresa), 3 Avengers Hangar, 1 Gleaming Bastion (stappata se abbiamo una base).
   Terre che entrano tappate: 7 su 24 (4 Plaza + 3 Hangar). Bianco 14 fonti (+4 Tower per gli Eroi), verde 10 (+4 Tower): l'unica magia verde
   non Eroe del main è Go Nuts!. Simulazione delle pescate (40.000 partite, di mano, terre tappate comprese): King T'Challa lanciabile entro il turno 4
   in circa due partite su tre, entro il turno 6 in quattro su cinque (prima: 57% e 73%); Vanguard al turno 4 perde pochi punti per le Hangar.
   Shuri al turno 2 esce una volta su due: va bene così, è un Eroe da due mana che fa scattare Vanguard anche più tardi.
   King T'Challa a 2 copie (11,70 € l'una, è quasi tutto il prezzo): è una carta a due facce modale, si lancia anche direttamente dal retro
   ({4}{W}{U}, lampo). Okoye 3, Wakandan Drone Flock 3, Super Villain Lockup 4; Hero in Training scende a 2 (generica), Panther Pounce a 3,
   Epic Fight va nel side. Side: via Claim the Kingdom e Hero in Training, dentro 2 Avengers Assemble! e la terza Storm.
   Carte non wakandiane, tematizzate: Guerrilla Gorilla (i Jabari di M'Baku), Hero in Training (le reclute), Super Villain Lockup e Go Nuts!
   (magie di servizio), Storm, Windrider (regina del Wakanda nei fumetti). Killmonger è nero-verde, Namor (5,87 €) vuole magie blu non creatura:
   restano nei testi. */

// Demo: Black Panther, Vanguard (4/4), Okoye (3/2) e Guerrilla Gorilla (2/2) pronti ad attaccare: 9 di forza.
// Ogni altro Eroe non pedina che entra fa scegliere a Vanguard +1/+1 a tutte le nostre creature: +3 sui tre che attaccano.
const dmg = (c: number) => 9 + 3 * c

const deck: Deck = {
  id: 'wakanda',
  name: 'Wakanda Throne',
  hero: 'Black Panther',
  side: 'Eroi',
  fx: 'shield',
  title: ['WAKANDA', 'THRONE'],
  hud: 'Roccia · Birnin Zana 01',
  colors: 'Verde-bianco, tocco di blu',
  tagline: 'Black Panther e il suo regno. Tutto Marvel Super Heroes.',
  pitch: 'Ogni Eroe che entra rende più forte il Wakanda. Black Panther porta un Soldato o +1/+1 a tutta la squadra, Okoye scende con due guerriere, King T\'Challa entra con il lampo e pesca, poi diventa Black Panther: doppio attacco e nessun danno. 75 carte nuove, sigillate, pronte da giocare.',
  tag: 'Wakanda',
  // nero pantera, viola magenta dell'energia cinetica del costume (spostato da Mad Titan), argento del vibranio, verde-acqua della tecnologia wakandiana
  theme: {
    bg: '#070609', bg2: '#0B0910', surface: '#110E18', surface2: '#181421', line: '#262033', line2: '#342C46',
    red: '#A23FD6', red2: '#CF86FF', redDeep: '#4A1670',
    gold: '#D9DEE8', gold2: '#F4F6FA',
    arc: '#3FD9B0', arc2: '#A6F5DE',
  },
  legend: 'le carte del Wakanda: la famiglia reale, le guardie, il vibranio',
  playLead: 'Tanti Eroi a buon prezzo: ognuno che entra fa scattare Black Panther, Vanguard, e la squadra attacca più grande. Okoye e i Soldati riempiono il campo, Go Nuts! e Panther Pounce aprono la strada.',
  marquee: [
    'King T\'Challa', 'Black Panther, Hope Enduring', 'Black Panther, Vanguard', 'Shuri, Wakandan Inventor', 'Okoye, Dora Milaje Leader',
    'Wakandan Royal Guard', 'Wakandan Drone Flock', 'Panther Pounce', 'Vibranium Energy Daggers', 'Birnin Zana Plaza',
  ],
  fan: ['okoye-dora-milaje-leader', 'king-t-challa', 'king-t-challa-back', 'black-panther-vanguard', 'shuri-wakandan-inventor'],
  list: [
    { title: 'Creature', cards: [
      { n: 4, name: 'Guerrilla Gorilla' },
      { n: 2, name: 'Shuri, Wakandan Inventor', key: true },
      { n: 2, name: 'Hero in Training' },
      { n: 2, name: 'King T\'Challa', back: 'king-t-challa-back', key: true },
      { n: 4, name: 'Black Panther, Vanguard', key: true },
      { n: 3, name: 'Okoye, Dora Milaje Leader', key: true },
      { n: 3, name: 'Wakandan Drone Flock', key: true },
      { n: 2, name: 'Storm, Windrider' },
      { n: 3, name: 'Wakandan Royal Guard', key: true },
    ] },
    { title: 'Magie ed equipaggiamenti', cards: [
      { n: 3, name: 'Panther Pounce', key: true },
      { n: 2, name: 'Vibranium Energy Daggers', key: true },
      { n: 4, name: 'Super Villain Lockup' },
      { n: 2, name: 'Go Nuts!' },
    ] },
    { title: 'Terre', cards: [
      { n: 4, name: 'Birnin Zana Plaza', key: true }, { n: 4, name: 'Avengers Tower' }, { n: 3, name: 'Avengers Hangar' }, { n: 1, name: 'Gleaming Bastion' },
      { n: 6, name: 'Plains' }, { n: 6, name: 'Forest' },
    ] },
    { title: 'Sideboard', cards: [
      { n: 3, name: 'Punishing Punch' }, { n: 2, name: 'Epic Fight' }, { n: 2, name: 'Giant Growth' },
      { n: 2, name: 'Avengers Assemble!' }, { n: 1, name: 'Storm, Windrider' }, { n: 1, name: 'Go Nuts!' },
      { n: 1, name: 'Okoye, Dora Milaje Leader', key: true }, { n: 1, name: 'Wakandan Royal Guard', key: true },
      { n: 1, name: 'Wakandan Drone Flock', key: true }, { n: 1, name: 'Panther Pounce', key: true },
    ] },
  ],
  tokens: [{ n: 4, name: 'Soldier' }, { n: 2, name: 'Clue' }],
  price: { main: 31.37, side: 3.54 },
  sale: 64.80,   // prezzo di vendita al pubblico, euro
  stars: [
    { slug: 'king-t-challa', back: 'king-t-challa-back', name: 'King T\'Challa // Black Panther, Hope Enduring', copies: 2, role: 'Il re', text: 'Carta a due facce. King T\'Challa è un 3/2 con lampo a tre mana: ogni volta che un giocatore pesca la seconda carta del turno, peschiamo anche noi. Con sei mana si trasforma, da stregoneria, oppure si lancia direttamente dal retro, con lampo: Black Panther, 3/3 con doppio attacco, non subisce danni e pesca una carta ogni volta che colpisce un giocatore.' },
    { slug: 'black-panther-vanguard', name: 'Black Panther, Vanguard', copies: 4, role: 'Il protettore', text: '4/4 a quattro mana. Ogni volta che entra un altro nostro Eroe, non pedina, scegliamo: una pedina Soldato 1/1, oppure +1/+1 a tutte le nostre creature fino a fine turno.' },
    { slug: 'okoye-dora-milaje-leader', name: 'Okoye, Dora Milaje Leader', copies: 3, role: 'La generale', text: '3/2 a quattro mana. Quando entra crea due Soldati 1/1. Le nostre pedine che attaccano hanno attacco improvviso: in combattimento colpiscono per prime.' },
    { slug: 'shuri-wakandan-inventor', name: 'Shuri, Wakandan Inventor', copies: 2, role: 'La scienziata', text: '2/1 a due mana. Le nostre magie artefatto costano un mana in meno: Wakandan Drone Flock costa tre, i Vibranium Energy Daggers niente. Per un mana e tappandola, da stregoneria, un nostro artefatto diventa copia di un altro fino a fine turno: con un drone in campo, un Indizio diventa un secondo drone 3/3 volante.' },
    { slug: 'wakandan-royal-guard', name: 'Wakandan Royal Guard', copies: 3, role: 'La guardia reale', text: '4/4 con cautela a cinque mana. Quando entra mette un segnalino +1/+1 su una creatura, due se è un altro Eroe. Ed è un Eroe: Black Panther, Vanguard scatta.' },
    { slug: 'wakandan-drone-flock', name: 'Wakandan Drone Flock', copies: 3, role: 'I droni', text: 'Artefatto creatura 3/3 volante a quattro mana, tre con Shuri. Quando entra guardiamo le prime due carte del mazzo e scegliamo cosa tenere sopra. È un Robot, non un Eroe: non fa scattare Vanguard.' },
    { slug: 'panther-pounce', name: 'Panther Pounce', copies: 3, role: 'Il balzo', text: 'Istantaneo da un mana. Una creatura prende +1/+0 e volare fino a fine turno e si stappa: attacca e resta pronta a bloccare. In più creiamo un Indizio: per due mana lo sacrifichiamo e peschiamo. Sacrificato nel nostro turno è la seconda carta pescata: con King T\'Challa ne peschiamo un\'altra.' },
    { slug: 'vibranium-energy-daggers', name: 'Vibranium Energy Daggers', copies: 2, role: 'Il vibranio', text: 'Equipaggiamento indistruttibile da un mana, gratis con Shuri. La creatura equipaggiata prende +2/+2. Si sposta per tre mana.' },
    { slug: 'storm-windrider', name: 'Storm, Windrider', copies: 2, role: 'La regina', text: 'Nei fumetti Ororo sposa T\'Challa e diventa regina del Wakanda. 4/4 volante a quattro mana. Le creature con volare non possono attaccarci né bloccare le nostre. Quando lanciamo una magia che bersaglia delle creature, quelle volano fino a fine turno.' },
    { slug: 'guerrilla-gorilla', name: 'Guerrilla Gorilla', copies: 4, role: 'Lo scimmione', text: 'Il nostro richiamo a M\'Baku, che nei fumetti si fa chiamare Man-Ape. Eroe 2/2 con raggiungere a due mana. Sacrificandolo, da stregoneria, distrugge un artefatto o un incantesimo che non sia una creatura.' },
    { slug: 'hero-in-training', name: 'Hero in Training', copies: 2, role: 'La recluta', text: 'Le giovani reclute del Wakanda. Eroe 2/2 a tre mana: quando entra peschiamo una carta, e se controlliamo un altro Eroe guadagniamo 2 punti vita. Nel nostro turno è la seconda carta pescata: con King T\'Challa in campo ne peschiamo un\'altra. Ed è un Eroe: Black Panther, Vanguard scatta.' },
    { slug: 'birnin-zana-plaza', name: 'Birnin Zana Plaza', copies: 4, role: 'La capitale', text: 'La piazza della capitale del Wakanda. Terra che entra tappata, ci fa guadagnare un punto vita e dà mana verde o bianco: i due colori principali del mazzo.' },
  ],
  lineage: {
    title: ['Il regno', 'nascosto'],
    lead: 'Il Wakanda: un re, la sua famiglia, le guerriere che lo proteggono e chi viene a prendersi il trono.',
    items: [
      { art: 'king-t-challa', tag: 'Il re', name: 'T\'Challa', text: 'Re del Wakanda e Black Panther, nei film e nei fumetti.' },
      { art: 'shuri-wakandan-inventor', tag: 'La sorella', name: 'Shuri', text: 'Il genio del vibranio. Nei film diventa lei Black Panther.' },
      { art: 'okoye-dora-milaje-leader', tag: 'La generale', name: 'Okoye', text: 'Nei film guida le Dora Milaje, le guerriere che proteggono il re.' },
      { art: 'birnin-zana-plaza', tag: 'La capitale', name: 'Birnin Zana', text: 'La Città d\'Oro, cuore del Wakanda.' },
      { art: 'black-panther-vanguard', tag: 'La sfida', name: 'Le Cascate', text: 'Nel primo film M\'Baku e poi Killmonger sfidano T\'Challa per il trono.' },
      { art: 'vibranium-energy-daggers', tag: 'Il metallo', name: 'Il vibranio', text: 'Il Wakanda sorge su un meteorite di vibranio: ne è fatto anche lo scudo di Captain America.' },
    ],
  },
  engine: {
    title: ['Ogni Eroe,', 'tutti più forti'],
    lead: 'Ogni volta che entra un altro nostro Eroe, Black Panther, Vanguard dà +1/+1 a tutte le nostre creature, oppure un Soldato. Prova tu: fai entrare gli Eroi e guarda crescere l\'attacco.',
    card: 'black-panther-vanguard',
    itemsLabel: 'Eroi che entrano',
    items: [
      { slug: 'shuri-wakandan-inventor', name: 'Shuri, Wakandan Inventor', short: 'Eroe da 2 mana' },
      { slug: 'guerrilla-gorilla', name: 'Guerrilla Gorilla', short: 'Eroe da 2 mana' },
      { slug: 'hero-in-training', name: 'Hero in Training', short: 'Eroe che pesca' },
      { slug: 'king-t-challa', name: 'King T\'Challa', short: 'Eroe con lampo' },
      { slug: 'storm-windrider', name: 'Storm, Windrider', short: 'Eroe volante' },
      { slug: 'wakandan-royal-guard', name: 'Wakandan Royal Guard', short: 'Eroe con segnalini' },
    ],
    start: ['black-panther-vanguard', 'okoye-dora-milaje-leader', 'guerrilla-gorilla'],
    mainLabel: 'Danni in attacco',
    main: c => String(dmg(c)),
    mainUnit: ' danni',
    sum: c => c === 0
      ? 'Nessun Eroe entrato · Black Panther 4/4'
      : `${c} ${c === 1 ? 'Eroe entrato' : 'Eroi entrati'} · Black Panther ${4 + c}/${4 + c}`,
    subLabel: 'Oppure Soldati 1/1',
    sub: c => String(c),
    note: c => c === 0
      ? 'Black Panther, Okoye e il Gorilla attaccano per 9. Ogni Eroe che entra aggiunge +1/+1 a tutti e tre.'
      : c === 1
        ? 'Un Eroe: +3 danni nello stesso turno. Chi entra adesso non attacca, ma il bonus va a chi è già pronto.'
        : c < 4
          ? `${c} Eroi: ${dmg(c)} danni. Contro le rimozioni conviene scegliere i Soldati, che restano in campo.`
          : `${dmg(c)} danni in un turno: più dei 20 punti vita di partenza.`,
    empty: 'Black Panther, Vanguard, Okoye e Guerrilla Gorilla sono pronti ad attaccare. Fai entrare gli Eroi.',
    fine: 'La demo non conta il mana per lanciare gli Eroi, i Soldati di Okoye, i segnalini di Wakandan Royal Guard né i bloccanti. Il bonus vale fino a fine turno. Wakandan Drone Flock e le pedine non fanno scattare Vanguard.',
    panels: [
      { t: 'Prepara', d: 'Guerrilla Gorilla e Shuri al secondo turno, Hero in Training al terzo. Con due mana aperti Super Villain Lockup, che ha il lampo, esilia chi ci ha attaccato.' },
      { t: 'Riunisci', d: 'Black Panther, Vanguard al quarto turno. Da lì ogni Eroe che entra porta un Soldato o +1/+1 a tutti. Okoye aggiunge due Soldati con attacco improvviso, Storm toglie i volanti avversari.' },
      { t: 'Chiudi', d: 'Wakandan Royal Guard mette due segnalini su un Eroe, Go Nuts! fa combattere Vanguard e la squadra attacca. King T\'Challa con sei mana diventa Black Panther: doppio attacco e nessun danno subito.' },
    ],
    scenes: [
      /* 1 · Lampo contro l'indistruttibile. Loro di mano: al loro turno 6 Doctor Doom (6 terre) con due Doombot 3/3; Doom Reigns Supreme
         in campo da prima (i tre Villain ci hanno tolto 3 punti vita). Noi al turno 6 (6 terre): Hero in Training (3), che ha pescato,
         e tre terre aperte. Loro al turno 7: settima terra, attacca solo Doom, indistruttibile perché controllano creature artefatto:
         Vanguard non lo ferma, i Doombot restano a difesa. Lockup {1}{W}: Doom attaccante è tappato, viene esiliato (l'indistruttibile
         non conta, Too Evil to Stay Dead non lo riprende dall'esilio, niente pescata a fine turno). Seconda fase principale:
         Visions of Villainy costa {1}{B} = 2 con i Doombot (Villain). Noi al turno 7: settima terra, Okoye {3}{W} = 4: due Soldati,
         e Okoye è un Eroe non pedina, Vanguard dà il terzo Soldato. Un solo Doombot in `theirs`: il lettore toglie i doppioni. */
      {
        title: 'Doom in gabbia',
        line: 'Turno 7 contro Doom Reigns: attacca Doctor Doom, due Doombot a difesa',
        vs: 'Doom Reigns', turn: 7, who: 'opp', lands: 6, landsTapped: 3, oppLands: 6, life: { noi: 12, opp: 15 }, hand: 3, oppHand: 3,
        ours: ['black-panther-vanguard', 'hero-in-training', 'super-villain-lockup', 'okoye-dora-milaje-leader', 'soldier'],
        theirs: ['doctor-doom', 'doombot', 'doom-reigns-supreme', 'visions-of-villainy'],
        steps: [
          { do: 'land', who: 'opp', note: 'Settima terra' },
          { do: 'attack', card: 'doctor-doom', note: 'Indistruttibile: attacca da solo' },
          { do: 'cast', card: 'super-villain-lockup', cost: 2, note: 'Lampo: esilia una creatura tappata' },
          { do: 'destroy', card: 'doctor-doom', note: 'Esiliato: l\'indistruttibile non basta' },
          { do: 'cast', card: 'visions-of-villainy', cost: 2, who: 'opp', note: 'Con un Villain costa due' },
          { do: 'bin', card: 'visions-of-villainy', note: 'Pescano due carte' },
          { do: 'life', who: 'opp', n: -2, note: 'E perdono 2 punti vita' },
          { do: 'turn', who: 'noi', note: 'Tocca a noi' },
          { do: 'land', note: 'Settima terra' },
          { do: 'cast', card: 'okoye-dora-milaje-leader', cost: 4, note: 'Okoye entra' },
          { do: 'token', card: 'soldier', name: 'Soldato', n: 2, note: 'Due Dora Milaje 1/1' },
          { do: 'token', card: 'soldier', name: 'Soldato', note: 'Vanguard: un altro Soldato' },
        ],
        result: 'Doctor Doom esiliato per sempre, tre Soldati in più: loro a 13',
      },
      /* 2 · Trasformazione (King T'Challa è a due copie: è il colpo forte, non il piano). Noi di mano, turno 7: 6 terre + la settima.
         {4}{W}{U} = 6: il blu viene da un'Avengers Tower (abilità di una fonte Eroe), da un Avengers Hangar o da Gleaming Bastion; + Pounce {W} = 7.
         T'Challa in campo da prima: la trasformazione lo lascia lo stesso permanente e attacca (il sito la mostra come destroy + enter,
         come Bruce Banner in hulk.ts). Loro: 6 terre, 5 spese nel loro turno per Hulk {3}{R}{G}; con una terra non hanno Lightning Strike
         né HULK SMASH! (due mana) da usare sul re prima che si trasformi.
         Non bloccano: Black Panther non subisce danni e il doppio attacco (3 + 3) ucciderebbe Hulk 6/5 o She-Hulk. Due colpi al giocatore: due carte.
         Dopo il combattimento Panther Pounce lo stappa: blocca Hulk nel loro turno senza subire danni. */
      {
        title: 'Diventa Black Panther',
        line: 'Turno 7 contro Gamma Rage: noi a 12, loro a 14 con una terra aperta',
        vs: 'Gamma Rage', turn: 7, who: 'noi', lands: 6, oppLands: 6, oppLandsTapped: 5, life: { noi: 12, opp: 14 }, hand: 3, oppHand: 2,
        ours: ['king-t-challa', 'king-t-challa-back', 'black-panther-vanguard', 'panther-pounce', 'clue'],
        theirs: ['hulk-gamma-goliath', 'she-hulk-jade-defender'],
        steps: [
          { do: 'land', note: 'Settima terra' },
          { do: 'pay', n: 6, note: '{4}{W}{U}, da stregoneria' },
          { do: 'destroy', card: 'king-t-challa', note: 'Si trasforma' },
          { do: 'enter', card: 'king-t-challa-back', note: 'In campo da prima: può attaccare' },
          { do: 'attack', card: 'king-t-challa-back', note: 'Doppio attacco: chi blocca muore' },
          { do: 'hit', from: 'king-t-challa-back', to: 'opp', n: 3, note: 'Primo colpo' },
          { do: 'draw', n: 1, note: 'Danno a un giocatore: una carta' },
          { do: 'hit', from: 'king-t-challa-back', to: 'opp', n: 3, note: 'Secondo colpo' },
          { do: 'draw', n: 1, note: 'E un\'altra carta' },
          { do: 'cast', card: 'panther-pounce', cost: 1, note: 'Dopo il combattimento' },
          { do: 'untap', card: 'king-t-challa-back', note: 'Si stappa: pronto a bloccare Hulk' },
          { do: 'token', card: 'clue', name: 'Indizio', note: 'E un Indizio per noi' },
          { do: 'bin', card: 'panther-pounce' },
        ],
        result: 'Loro a 8, noi due carte in più: Black Panther difende senza subire danni',
      },
      /* 3 · Tutti insieme. Noi di mano, turno 6: 5 terre + la sesta. Okoye 4 + Go Nuts! 1 = 5.
         Vanguard (sceso al turno 4) e Gorilla (turno 2) possono attaccare. Okoye è un Eroe: i suoi due Soldati entrano, poi il +1/+1 di Vanguard
         (ordiniamo noi i due trigger) vale anche per loro. Go Nuts! con teamwork 3: tappiamo i due Soldati 2/2 (forza 4; tappare per il
         teamwork non è un'abilità con {T}, va bene anche appena entrati). Tutte e due le scelte: segnalino su Vanguard (6/6), poi combatte
         Iron Man, 1/4 + 2 artefatti (Hydraulic Helper, Futurist Forge) = 3/4. Loro: 5 terre, 4 spese per Iron Man al loro turno: con una
         terra niente We Say Thee Nay! ({1}{U}; il mana di Hydraulic Helper vale solo per artefatti). Non bloccano: Hydraulic Helper
         morirebbe e Vanguard non cadrebbe. Okoye {3}{W}, Go Nuts! {G}: il verde e il bianco vengono da Forest, Plains, Birnin Zana Plaza. */
      {
        title: 'Okoye chiama, Vanguard risponde',
        line: 'Turno 6 contro Stark Tech: Iron Man appena sceso, loro con una terra',
        vs: 'Stark Tech', turn: 6, who: 'noi', lands: 5, oppLands: 5, oppLandsTapped: 4, life: { noi: 15, opp: 15 }, hand: 4, oppHand: 3,
        ours: ['black-panther-vanguard', 'guerrilla-gorilla', 'okoye-dora-milaje-leader', 'soldier', 'go-nuts'],
        theirs: ['iron-man-master-of-machines', 'hydraulic-helper', 'futurist-forge'],
        steps: [
          { do: 'land', note: 'Sesta terra' },
          { do: 'cast', card: 'okoye-dora-milaje-leader', cost: 4, note: 'Okoye entra' },
          { do: 'token', card: 'soldier', name: 'Soldato', n: 2, note: 'Due Dora Milaje 1/1' },
          { do: 'buff', card: 'black-panther-vanguard', text: '+1/+1 a tutti', note: 'Vanguard: tutte le nostre +1/+1' },
          { do: 'tap', card: 'soldier', note: 'Teamwork 3: due Soldati 2/2, forza 4' },
          { do: 'cast', card: 'go-nuts', cost: 1, note: 'Con teamwork: tutte e due le scelte' },
          { do: 'counter', card: 'black-panther-vanguard', n: 1, note: 'Vanguard 6/6' },
          { do: 'hit', from: 'black-panther-vanguard', to: 'iron-man-master-of-machines', n: 6, note: 'Combatte Iron Man 3/4' },
          { do: 'destroy', card: 'iron-man-master-of-machines', note: 'Iron Man ne rende 3: Vanguard regge' },
          { do: 'bin', card: 'go-nuts' },
          { do: 'attack', card: 'black-panther-vanguard', note: 'In campo dal turno 4' },
          { do: 'attack', card: 'guerrilla-gorilla', note: '3/3 col bonus: non bloccano' },
          { do: 'hit', from: 'black-panther-vanguard', to: 'opp', n: 6 },
          { do: 'hit', from: 'guerrilla-gorilla', to: 'opp', n: 3 },
        ],
        result: 'Iron Man distrutto, tre creature nuove: loro da 15 a 6',
      },
    ],
  },
  play: [
    { turn: 'Turni 1-2', title: 'Le prime guardie', text: 'Birnin Zana Plaza e Avengers Hangar entrano tappate: meglio al primo turno. Al secondo Guerrilla Gorilla o Shuri. Il Gorilla blocca i volanti piccoli e, sacrificato, distrugge un artefatto o un incantesimo. Con Shuri i Vibranium Energy Daggers costano zero.', cards: ['guerrilla-gorilla', 'shuri-wakandan-inventor', 'vibranium-energy-daggers'] },
    { turn: 'Turno 3', title: 'Occhi aperti', text: 'Hero in Training pesca una carta e, con un altro Eroe, dà 2 punti vita. Se l\'avversario attacca, tieni due mana per Super Villain Lockup: con il lampo esilia una creatura tappata. King T\'Challa entra anche lui con il lampo, appena c\'è il blu: Avengers Tower, Avengers Hangar o Gleaming Bastion.', cards: ['hero-in-training', 'super-villain-lockup', 'king-t-challa'] },
    { turn: 'Turno 4', title: 'Arriva Black Panther', text: 'Black Panther, Vanguard: da qui ogni Eroe che entra porta un Soldato o +1/+1 a tutti. Contro i volanti, prima Storm: non possono più attaccarci né bloccare i nostri. Wakandan Drone Flock vola e sistema le prime due carte del mazzo.', cards: ['black-panther-vanguard', 'storm-windrider', 'wakandan-drone-flock'] },
    { turn: 'Turni 5-6', title: 'Il Wakanda in campo', text: 'Okoye porta due Soldati che in attacco colpiscono per primi, Wakandan Royal Guard due segnalini +1/+1 su un altro Eroe. Con Vanguard, ogni arrivo fa crescere la squadra. Go Nuts!: tappando creature con forza totale 3, anche i Soldati appena entrati, un segnalino e un combattimento.', cards: ['okoye-dora-milaje-leader', 'wakandan-royal-guard', 'go-nuts'] },
    { turn: 'Partita lunga', title: 'I rinforzi', text: 'Con quattro mana Avengers Tower cerca un Eroe tra le prime tre carte. Panther Pounce dà volare e stappa: si attacca e si resta pronti a bloccare, più un Indizio da pescare. Con sei mana King T\'Challa diventa Black Panther, o entra già così con il lampo: doppio attacco e nessun danno subito.', cards: ['avengers-tower', 'panther-pounce', 'king-t-challa'] },
  ],
  sideGuide: [
    ['Doom Reigns: rimozioni nere e M.O.D.O.K.', '2 Avengers Assemble!, 2 Giant Growth, 1 Storm, Windrider, 1 Wakandan Royal Guard', '2 Shuri, Wakandan Inventor, 2 Vibranium Energy Daggers, 2 Panther Pounce'],
    ['Gamma Rage: creature grosse', '3 Punishing Punch, 2 Epic Fight, 1 Wakandan Royal Guard', '2 Shuri, Wakandan Inventor, 2 Vibranium Energy Daggers, 2 Wakandan Drone Flock'],
    ['HYDRA: tante pedine con minaccia', '1 Okoye, Dora Milaje Leader, 1 Wakandan Royal Guard, 2 Giant Growth', '2 Shuri, Wakandan Inventor, 2 Vibranium Energy Daggers'],
    ['Stark Tech: Iron Man vola e ha cautela', '3 Punishing Punch, 1 Storm, Windrider, 1 Wakandan Drone Flock', '3 Super Villain Lockup, 2 Panther Pounce'],
  ],
  matchups: [
    { vs: 'Stark Tech', text: 'Iron Man vola, cresce con gli artefatti e ha cautela: attacca senza tapparsi, quindi Super Villain Lockup non lo prende. Storm gli impedisce di attaccarci, Go Nuts! lo fa combattere con Vanguard, Punishing Punch dal side gli fa il doppio della forza di Vanguard. Guerrilla Gorilla distrugge Iron Man Armor o Futurist Forge. Repulsor Blast fa 5 danni a una creatura e Photon Blast Barrage, dal loro side, uno a creatura per ogni copia: meglio non mettere tutte le piccole in campo insieme.' },
    { vs: 'Doom Reigns', text: 'M.O.D.O.K. dà -1/-1 a tutte le nostre creature: Soldati e Shuri muoiono subito. Storm ferma lui e gli Aerial Doombot, che volano e non possono più attaccarci. Doom ha anche Dark Deed e Hour of Defeat: meglio tanti Eroi che uno grande. Dal side Giant Growth salva da Dark Deed e Avengers Assemble! dà +2/+2 agli Eroi e una carta a turno. Super Villain Lockup esilia Doctor Doom quando attacca, anche se è indistruttibile; il Gorilla distrugge Doom Reigns Supreme.' },
    { vs: 'Gamma Rage', text: 'Le loro creature sono più grosse delle nostre: Hulk 6/5, She-Hulk 4/4 e The Incredible Hulk 8/8 hanno raggiungere e fermano anche Storm e i droni. Super Villain Lockup esilia chi attacca, Punishing Punch dal side fa colpire Vanguard per 8. Black Panther, Hope Enduring non subisce danni: Lightning Strike e HULK SMASH! non lo toccano. I Soldati di Vanguard aiutano a ricostruire.' },
  ],
}

export default deck
