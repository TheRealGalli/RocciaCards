import type { Deck } from './types'

/* Thanos — base nera con rosso e bianco; verde e blu solo per Undercover Skrull e per lo schiocco.
   Solo Thanos e il suo mondo: Loki (che nei film invade New York per lui), i Kree (l'impero di Ronan), gli Skrull
   (nei fumetti Ultimate i Chitauri sono la loro versione), il Cubo Cosmico (il Tesseract). Nel set non esistono Black Order,
   Gamora, Nebula, Chitauri né Outriders; The Mind Stone costa circa 50 € e resta fuori.
   Tre magie neutre: Dark Deed, Lightning Strike, Hour of Defeat. Una sola carta cara: 1 Cosmic Cube.
   Parità (lo zero è pari): pari = Undercover Skrull (2), Loki Laufeyson (2), Super-Skrull (4); dispari = Kree Commandos (3),
   Kree Sentinel (5). Thanos sceglie guardando il campo: lo schiocco non tocca lui.
   Terre: 8 rare che entrano stappate e danno {C} (4 Dark Fortress, 2 Gathering Place, 2 Gleaming Bastion) più i 4 covi; solo 4 entrano tappate.
   Otto terre base accendono le rare; l'Isola e la Foresta si cercano con Kree Sentinel.
   Demo del motore: ogni nostra creatura pari vale n = 1, ogni dispari n = 100, il Cubo (non creatura) n = 10000. */

const even = (c: number) => c % 100
const odd = (c: number) => Math.floor(c / 100) % 100

const deck: Deck = {
  id: 'thanos',
  name: 'Mad Titan',
  hero: 'Thanos',
  side: 'Cattivi',
  title: ['THANOS', 'SCEGLIE'],
  hud: 'Roccia · Titano 01',
  colors: 'Cinque colori, base nera',
  tagline: 'Il mazzo di Thanos. Pari o dispari: decide lui.',
  pitch: 'Thanos e chi lo serve: Loki, le macchine dei Kree, gli Skrull infiltrati e il Cubo Cosmico, che nei film è il Tesseract. Il covo dei cattivi paga i colori dello schiocco: il Titano sceglie pari o dispari e metà del campo sparisce. 75 carte nuove, sigillate, pronte da giocare.',
  tag: 'Titano',
  marquee: [
    'Thanos, the Mad Titan', 'Loki Laufeyson', 'Cosmic Cube', 'Super-Skrull', 'Undercover Skrull',
    'Kree Sentinel', 'Kree Commandos', 'Visions of Villainy', 'Villainous Hideout', 'Construct a Cosmic Cube',
  ],
  fan: ['loki-laufeyson', 'cosmic-cube', 'thanos-the-mad-titan', 'super-skrull', 'kree-sentinel'],
  list: [
    { title: 'Creature', cards: [
      { n: 4, name: 'Thanos, the Mad Titan', key: true },
      { n: 4, name: 'Undercover Skrull', key: true },
      { n: 4, name: 'Loki Laufeyson', key: true },
      { n: 4, name: 'Kree Commandos', key: true },
      { n: 2, name: 'Super-Skrull', key: true },
      { n: 4, name: 'Kree Sentinel', key: true },
    ] },
    { title: 'Magie e artefatti', cards: [
      { n: 4, name: 'Visions of Villainy', key: true },
      { n: 1, name: 'Cosmic Cube', key: true },
      { n: 4, name: 'Dark Deed' },
      { n: 3, name: 'Lightning Strike' },
      { n: 2, name: 'Hour of Defeat' },
    ] },
    { title: 'Terre', cards: [
      { n: 4, name: 'Villainous Hideout', key: true },
      { n: 4, name: 'Dark Fortress' },
      { n: 2, name: 'Gathering Place' },
      { n: 2, name: 'Gleaming Bastion' },
      { n: 3, name: 'Fisk Tower' },
      { n: 1, name: 'Asgardian Citadel' },
      { n: 3, name: 'Swamp' },
      { n: 2, name: 'Mountain' },
      { n: 1, name: 'Plains' },
      { n: 1, name: 'Forest' },
      { n: 1, name: 'Island' },
    ] },
    { title: 'Sideboard', cards: [
      { n: 4, name: 'Trickster\'s Stratagem', key: true },
      { n: 3, name: 'Construct a Cosmic Cube', key: true },
      { n: 2, name: 'Kid Loki', key: true },
      { n: 1, name: 'Loki, God of Mischief', key: true },
      { n: 2, name: 'Super-Skrull', key: true },
      { n: 2, name: 'Hour of Defeat' },
      { n: 1, name: 'Lightning Strike' },
    ] },
  ],
  tokens: [{ n: 2, name: 'Villain' }, { n: 2, name: 'Wall' }],   // pedine vere del set (tmsh), incluse oltre le 75 carte
  price: { main: 34.15, side: 4.23 },
  sale: 69.80,   // prezzo di vendita al pubblico, euro
  stars: [
    { slug: 'thanos-the-mad-titan', name: 'Thanos, the Mad Titan', copies: 4, role: 'Il Titano', text: 'Tre mana, 4/4 con tocco letale e legame vitale. Il suo potenziamento costa {C}{W}{U}{B}{R}{G}: prende due segnalini +1/+1, poi sceglie pari o dispari e distrugge tutte le altre creature con valore di mana di quel tipo. Se è entrato in questo turno, il potenziamento costa solo {C}{U}{G}. Lo zero è pari.' },
    { slug: 'villainous-hideout', name: 'Villainous Hideout', copies: 4, role: 'Il covo', text: 'Dà {C}, oppure un mana di qualsiasi colore per lanciare un Villain o attivare un\'abilità di un Villain. Qui ogni creatura è un Villain: il covo le lancia tutte e paga qualsiasi colore dello schiocco. Più avanti, con tre mana, fa tramare un nostro Villain.' },
    { slug: 'loki-laufeyson', name: 'Loki Laufeyson', copies: 4, role: 'Il fratello di Thor', text: 'Due mana, 2/1. Con {1} e tappandolo, la prossima magia istantanea o stregoneria del turno con valore di mana fino alla sua forza viene copiata: Dark Deed e Lightning Strike valgono doppio. Il potenziamento da {4}{R} gli dà due segnalini +1/+1.' },
    { slug: 'undercover-skrull', name: 'Undercover Skrull', copies: 4, role: 'L\'infiltrato', text: 'Due mana, 1/1 che si tappa per un mana di qualsiasi colore: paga il blu o il verde dello schiocco. Con due o più carte creatura nel nostro cimitero diventa 3/3. È pari: se Thanos sceglie pari, cade anche lui.' },
    { slug: 'cosmic-cube', name: 'Cosmic Cube', copies: 1, role: 'Il Cubo', text: 'Nei film è il Tesseract, che custodisce la Gemma dello Spazio. Artefatto a cinque mana con egida {2}. Ogni volta che attacchiamo guardiamo le prime sei carte del mazzo e possiamo lanciarne una gratis, se il suo valore di mana non supera la forza più alta tra chi attacca. Una sola copia: è la carta più cara del mazzo.' },
    { slug: 'super-skrull', name: 'Super-Skrull', copies: 2, role: 'Il guerriero Skrull', text: 'Quattro mana, 4/5 volante. Ha i poteri dei Fantastici Quattro: un muro 0/4, +4/+4, 4 danni a una creatura, quattro carte pescate. Il covo paga tutti i colori delle sue abilità. Altre due copie sono nella sideboard.' },
    { slug: 'kree-sentinel', name: 'Kree Sentinel', copies: 4, role: 'La sentinella', text: 'Cinque mana, artefatto 5/5 con raggiungere. Se serve una terra, si scarta pagando due mana e cerca una terra base: di solito l\'Isola o la Foresta che mancano allo schiocco. È dispari: resta in campo quando Thanos sceglie pari.' },
    { slug: 'kree-commandos', name: 'Kree Commandos', copies: 4, role: 'I soldati Kree', text: 'Tre mana, 2/1 con volare, cautela e prodezza: ogni nostra magia non creatura dà loro +1/+1 fino alla fine del turno. Attaccano in volo e restano stappati a difendere. Sono dispari.' },
    { slug: 'visions-of-villainy', name: 'Visions of Villainy', copies: 4, role: 'Il Pozzo dell\'Infinito', text: 'Sulla carta Thanos guarda nel Pozzo dell\'Infinito. Istantaneo a tre mana, due se controlliamo un Villain: peschiamo due carte e perdiamo 2 punti vita. Il legame vitale di Thanos li ripaga.' },
    { slug: 'dark-deed', name: 'Dark Deed', copies: 4, role: 'Il sacrificio', text: 'Nei film Thanos paga qualsiasi prezzo per una gemma. Istantaneo a due mana: una creatura prende -4/-4 fino alla fine del turno. Funziona anche sulle creature indistruttibili. Con Loki se ne copiano due.' },
    { slug: 'lightning-strike', name: 'Lightning Strike', copies: 3, role: 'Il fulmine rubato', text: 'Il fulmine è di Thor, ma qui lo usa suo fratello. Istantaneo a due mana: 3 danni a qualsiasi bersaglio. Copiato da Loki sono due fulmini, anche su bersagli diversi.' },
    { slug: 'hour-of-defeat', name: 'Hour of Defeat', copies: 2, role: 'L\'ora della sconfitta', text: 'Come nel finale di Avengers: Infinity War, per gli eroi arriva la sconfitta. Istantaneo a quattro mana: distrugge una creatura, poi sorvegliamo 1. Per le creature grosse che Dark Deed non uccide.' },
  ],
  lineage: {
    title: ['La corte', 'del Titano'],
    lead: 'Thanos non arriva da solo. Manda avanti chi lavora per lui: Loki, i Kree, gli alieni che cambiano forma. E cerca le gemme, a partire dal Cubo.',
    items: [
      { art: 'thanos-the-mad-titan', tag: 'Il Titano', name: 'Thanos', text: 'L\'Eterno nato su Titano che vuole dimezzare l\'universo.' },
      { art: 'loki-laufeyson', tag: 'L\'inviato', name: 'Loki', text: 'In The Avengers invade New York con l\'esercito che gli dà Thanos.' },
      { art: 'cosmic-cube', tag: 'La gemma', name: 'Il Cubo Cosmico', text: 'Nei film è il Tesseract: dentro c\'è la Gemma dello Spazio.' },
      { art: 'kree-sentinel', tag: 'L\'impero', name: 'I Kree', text: 'L\'impero di Ronan, che in Guardiani della Galassia serve Thanos.' },
      { art: 'undercover-skrull', tag: 'Gli infiltrati', name: 'Gli Skrull', text: 'Cambiano forma. Nei fumetti Ultimate la loro versione sono i Chitauri.' },
      { art: 'visions-of-villainy', tag: 'La visione', name: 'Il Pozzo dell\'Infinito', text: 'Nei fumetti è qui che Thanos scopre il potere delle gemme.' },
    ],
  },
  engine: {
    title: ['Pari o dispari:', 'metà sparisce'],
    lead: 'Il potenziamento di Thanos sceglie pari o dispari e distrugge tutte le altre creature con quel valore di mana, comprese le nostre. Prova tu: metti in campo le nostre carte e guarda quale scelta ci costa meno.',
    card: 'thanos-the-mad-titan',
    itemsLabel: 'Le nostre carte in campo',
    items: [
      { slug: 'undercover-skrull', name: 'Undercover Skrull (valore 2)', short: 'Skrull · 2', n: 1 },
      { slug: 'loki-laufeyson', name: 'Loki Laufeyson (valore 2)', short: 'Loki · 2', n: 1 },
      { slug: 'super-skrull', name: 'Super-Skrull (valore 4)', short: 'Super-Skrull · 4', n: 1 },
      { slug: 'kree-commandos', name: 'Kree Commandos (valore 3)', short: 'Commandos · 3', n: 100 },
      { slug: 'kree-sentinel', name: 'Kree Sentinel (valore 5)', short: 'Sentinel · 5', n: 100 },
      { slug: 'cosmic-cube', name: 'Cosmic Cube (artefatto, non creatura)', short: 'Cubo', n: 10000 },
    ],
    start: ['undercover-skrull', 'kree-sentinel'],
    mainLabel: 'Nostre creature pari',
    main: c => String(even(c)),
    mainUnit: '',
    sum: c => `Dispari: ${odd(c)} · lo schiocco toglie le une o le altre, Thanos resta e diventa 6/6`,
    subLabel: 'A noi costa meno',
    sub: c => even(c) === odd(c) ? 'uguale' : even(c) < odd(c) ? 'pari' : 'dispari',
    note: c => {
      const e = even(c), o = odd(c)
      if (e + o === 0) return 'Nessuna nostra creatura oltre a Thanos: lo schiocco costa solo all\'avversario. Il Cubo non è una creatura e resta.'
      if (e === o) return 'Ci costa uguale: sceglie il campo avversario. Pedine e creature da due o quattro mana sono pari.'
      if (e < o) return 'Con "pari" perdiamo meno: le nostre dispari, Commandos e Sentinel, restano in campo.'
      return 'Con "dispari" perdiamo meno: le nostre pari, Skrull, Loki e Super-Skrull, restano in campo.'
    },
    empty: 'Solo Thanos in campo: qualsiasi scelta colpisce soltanto l\'avversario.',
    fine: 'La demo conta solo le nostre creature. Non conta il mana per attivare lo schiocco, né il campo avversario, che di solito decide la scelta. Le creature indistruttibili restano: Doctor Doom sopravvive se l\'avversario controlla un artefatto creatura o un Piano.',
    panels: [
      { t: 'Sfoltisci', d: 'Dark Deed, Lightning Strike e Hour of Defeat eliminano le prime minacce. Loki copia le magie da due mana: una carta, due creature in meno.' },
      { t: 'Prepara il mana', d: 'Lo schiocco chiede sei mana, uno per colore più {C}. Villainous Hideout e Undercover Skrull danno qualsiasi colore, le terre rare danno anche {C}, Kree Sentinel cerca l\'Isola o la Foresta che manca.' },
      { t: 'Schiocca', d: 'Thanos prende due segnalini e diventa 6/6. Guardiamo il campo e scegliamo: pari toglie pedine e creature da due o quattro mana, dispari quelle da tre o cinque.' },
    ],
    scenes: [
      {
        title: 'Lo schiocco',
        line: 'Turno 6 contro Stark Tech: noi a 11, Iron Man con l\'armatura è 5/5 in volo',
        vs: 'Stark Tech', turn: 6, who: 'noi', lands: 5, oppLands: 5, oppLandsTapped: 4,
        life: { noi: 11, opp: 16 }, hand: 3, oppHand: 2,
        ours: ['undercover-skrull', 'kree-commandos', 'thanos-the-mad-titan'],
        theirs: ['iron-man-master-of-machines', 'iron-man-armor', 'hydraulic-helper', 'shuri-wakandan-inventor'],
        steps: [
          { do: 'land', note: 'Sesta terra' },
          { do: 'cast', card: 'thanos-the-mad-titan', cost: 3, note: '{R}{W}{B} dalle terre' },
          { do: 'pay', n: 2, note: 'Appena entrato: schiocco a {C}{U}{G}' },
          { do: 'tap', card: 'undercover-skrull', note: 'Lo Skrull dà il {U}' },
          { do: 'counter', card: 'thanos-the-mad-titan', n: 2, note: 'Thanos diventa 6/6' },
          { do: 'buff', card: 'thanos-the-mad-titan', text: 'PARI', note: 'Sceglie pari' },
          { do: 'destroy', card: 'iron-man-master-of-machines', note: 'Iron Man: valore 4' },
          { do: 'destroy', card: 'hydraulic-helper', note: 'Hydraulic Helper: valore 2' },
          { do: 'destroy', card: 'shuri-wakandan-inventor', note: 'Shuri: valore 2' },
          { do: 'destroy', card: 'undercover-skrull', note: 'Lo Skrull (2) cade con loro' },
        ],
        result: 'A loro resta solo l\'armatura. A noi Thanos 6/6 e i Commandos, che valgono 3',
      },
      {
        title: 'Loki raddoppia',
        line: 'Turno 5 contro Gamma Rage: noi a 16, loro hanno She-Hulk e Abomination',
        vs: 'Gamma Rage', turn: 5, who: 'noi', lands: 4, oppLands: 4, oppLandsTapped: 4,
        life: { noi: 16, opp: 18 }, hand: 4, oppHand: 3,
        ours: ['loki-laufeyson', 'kree-commandos', 'dark-deed', 'visions-of-villainy'],
        theirs: ['undercover-skrull', 'she-hulk-jade-defender', 'abomination-terrifying-titan'],
        steps: [
          { do: 'land', note: 'Quinta terra' },
          { do: 'pay', n: 1, note: 'L\'abilità di Loki costa {1}' },
          { do: 'tap', card: 'loki-laufeyson', note: 'La prossima magia fino a 2 si copia' },
          { do: 'cast', card: 'dark-deed', cost: 2, note: 'Dark Deed su She-Hulk: -4/-4' },
          { do: 'copy', card: 'dark-deed', note: 'La copia va su Abomination, 4/4' },
          { do: 'destroy', card: 'she-hulk-jade-defender' },
          { do: 'destroy', card: 'abomination-terrifying-titan' },
          { do: 'bin', card: 'dark-deed' },
          { do: 'cast', card: 'visions-of-villainy', cost: 2, note: 'Con un Villain costa due mana' },
          { do: 'draw', n: 2, note: 'Due carte' },
          { do: 'life', who: 'noi', n: -2, note: 'E due punti vita: noi a 14' },
          { do: 'bin', card: 'visions-of-villainy' },
          { do: 'attack', card: 'kree-commandos', vig: true, note: 'Prodezza due volte: 4/3 in volo' },
          { do: 'hit', from: 'kree-commandos', to: 'opp', n: 4, note: 'Quattro danni: loro a 14' },
        ],
        result: 'Una carta per due 4/4, due carte pescate: a loro resta solo lo Skrull',
      },
      {
        title: 'Super-Skrull spegne la mente',
        line: 'Turno 6 contro Doom Reigns: M.O.D.O.K. è entrato e le nostre creature hanno -1/-1',
        vs: 'Doom Reigns', turn: 6, who: 'noi', lands: 5, oppLands: 5, oppLandsTapped: 5,
        life: { noi: 18, opp: 18 }, hand: 3, oppHand: 2,
        ours: ['super-skrull', 'kree-sentinel'],
        theirs: ['doom-reigns-supreme', 'a-i-m-synthoids', 'm-o-d-o-k'],
        steps: [
          { do: 'land', note: 'Sesta terra' },
          { do: 'pay', n: 5, note: '{4}{R}: il rosso lo dà il covo' },
          { do: 'hit', from: 'super-skrull', to: 'm-o-d-o-k', n: 4, note: '4 danni a M.O.D.O.K., che è 2/2' },
          { do: 'destroy', card: 'm-o-d-o-k' },
          { do: 'buff', card: 'super-skrull', text: '4/5', note: 'Niente più -1/-1: torna 4/5' },
          { do: 'buff', card: 'kree-sentinel', text: '5/5', note: 'La Sentinel torna 5/5 e resta a difendere' },
          { do: 'attack', card: 'super-skrull', note: 'In volo: i Synthoids non bloccano' },
          { do: 'hit', from: 'super-skrull', to: 'opp', n: 4, note: 'Quattro danni: loro a 14' },
        ],
        result: 'M.O.D.O.K. eliminato senza spendere una carta, e quattro danni in volo',
      },
    ],
  },
  playLead: 'Si vince con creature solide e rimozioni: Thanos al terzo o quarto turno tiene il campo con tocco letale e legame vitale, Loki raddoppia le magie. Lo schiocco chiude la partita quando il campo è pieno.',
  legend: 'Le carte Titano sono Thanos e il suo mondo: Loki, i Kree, gli Skrull, il Cubo e il covo.',
  play: [
    { turn: 'Turni 1-2', title: 'Le terre e l\'inviato', text: 'Prima una terra base, così Dark Fortress e le altre terre rare danno colore; Fisk Tower entra tappata, meglio al primo turno. Al secondo Loki o Undercover Skrull, che il covo lancia con qualsiasi colore, oppure Dark Deed sulla prima minaccia.', cards: ['loki-laufeyson', 'undercover-skrull', 'dark-deed'] },
    { turn: 'Turno 3', title: 'Il Titano scende', text: 'Thanos a tre mana è un 4/4 con tocco letale e legame vitale: il covo e lo Skrull pagano il colore che manca. Se i colori non ci sono ancora, Kree Commandos in volo.', cards: ['thanos-the-mad-titan', 'kree-commandos', 'villainous-hideout'] },
    { turn: 'Turno 4', title: 'Loki raddoppia', text: 'Loki si tappa con un mana e copia Dark Deed o Lightning Strike. Oppure Super-Skrull, un 4/5 volante. Con un Villain in campo Visions of Villainy costa due mana e pesca due carte.', cards: ['super-skrull', 'lightning-strike', 'visions-of-villainy'] },
    { turn: 'Turno 5', title: 'Le macchine e il Cubo', text: 'Kree Sentinel è un 5/5 con raggiungere; se manca un colore si scarta per due mana e cerca l\'Isola o la Foresta. Il Cubo Cosmico regala una magia ogni volta che attacchiamo. Hour of Defeat toglie la creatura più grossa.', cards: ['kree-sentinel', 'cosmic-cube', 'hour-of-defeat'] },
    { turn: 'Con sei mana', title: 'Lo schiocco', text: 'Servono {C}{W}{U}{B}{R}{G}. Se Thanos è entrato in questo turno, bastano altri {C}{U}{G}. Si sceglie guardando il campo: pari o dispari. Ogni Thanos schiocca una volta sola: un secondo Thanos, lanciato più tardi, può farlo di nuovo.', cards: ['thanos-the-mad-titan', 'undercover-skrull', 'villainous-hideout'] },
  ],
  sideGuide: [
    ['Mazzi di pedine e creature piccole', '2 Super-Skrull, 1 Lightning Strike', '1 Cosmic Cube, 2 Hour of Defeat'],
    ['Doom Reigns', '3 Construct a Cosmic Cube, 2 Trickster\'s Stratagem, 2 Super-Skrull', '4 Kree Commandos, 2 Hour of Defeat, 1 Undercover Skrull'],
    ['Stark Tech', '2 Hour of Defeat, 1 Lightning Strike', '1 Cosmic Cube, 2 Visions of Villainy'],
    ['Gamma Rage e creature grosse', '4 Trickster\'s Stratagem, 2 Hour of Defeat', '3 Lightning Strike, 3 Kree Commandos'],
    ['Scarlet Witch e mazzi lenti', '3 Construct a Cosmic Cube, 2 Kid Loki, 1 Loki, God of Mischief', '2 Hour of Defeat, 4 Kree Commandos'],
  ],
  matchups: [
    { vs: 'Stark Tech', text: 'Molte loro creature sono pari: Iron Man e The Vision a quattro, Tony Stark, Shuri e Hydraulic Helper a due. Lo schiocco pari le toglie insieme, e ci costa Skrull, Loki e Super-Skrull. Il rischio è Iron Man che vola e cresce: con l\'armatura ha costituzione 5 e Dark Deed non basta. Servono Hour of Defeat o una Kree Sentinel, che lo blocca con raggiungere.' },
    { vs: 'Doom Reigns', text: 'M.O.D.O.K. dà -1/-1 alle nostre creature: Loki, i Commandos e lo Skrull piccolo muoiono. Va tolto subito con Lightning Strike, Dark Deed o i 4 danni di Super-Skrull. Doctor Doom resta indistruttibile finché controllano un artefatto creatura o un Piano, quindi sopravvive allo schiocco: lo uccide Dark Deed, Trickster\'s Stratagem lo rimette nel mazzo. We Say Thee Nay! può neutralizzare Thanos: meglio lanciarlo con mana in più.' },
    { vs: 'Gamma Rage', text: 'Le loro creature sono più grosse delle nostre. Dark Deed uccide She-Hulk e Abomination, che sono 4/4, e Loki ne copia due. Per Hulk, 6/5, servono Hour of Defeat o il tocco letale di Thanos in blocco. Lo schiocco qui si sceglie sul momento: Hulk e Doc Samson valgono cinque, She-Hulk, Abomination e Wolverine quattro. Attenzione al potenziamento di She-Hulk: distrugge un artefatto, cioè una Kree Sentinel o il Cubo.' },
  ],
}

export default deck
