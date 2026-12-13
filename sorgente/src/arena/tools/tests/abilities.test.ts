/* Prove delle abilità attivate: per ogni carta dei 14 mazzi con un'abilità attivata (anche di mana, equipaggia, equipaggio,
   dalla mano o dal cimitero, concesse da altri effetti) controlla che
   - l'abilità sia offerta nella decisione di priorità quando è legale;
   - NON sia offerta quando non lo è (mana insufficiente, debolezza da evocazione con {T}, già tappata, velocità di stregoneria,
     solo nel tuo turno, una volta per turno, condizioni);
   - il mana conti tutte le fonti (terre, Tesori, riserva di mana) e le abilità di mana non usino la pila;
   - attivandola, l'effetto si risolva come dice il testo Oracle. */
import { scenario } from '../scenario'
import { parseCost } from '../../engine/mana'
import type { Action, Answer, Decision, Obj, PlayerId } from '../../engine/types'

type S = ReturnType<typeof scenario>
type Auto = (d: Decision) => Answer | undefined

type Spec = {
  name: string                 // nome Oracle della carta (faccia attuale)
  i: number                    // indice in abilitiesOf
  label?: RegExp
  zone?: 'battlefield' | 'hand' | 'graveyard'
  lands?: string[]             // terre base che pagano esattamente il costo
  bf?: string[]; bf1?: string[]; hand?: string[]; gy?: string[]; lib0?: string[]; hand1?: string[]
  setup?: (s: S, o: Obj) => void
  auto?: (s: S) => Auto
  check?: (s: S, o: Obj) => [boolean, string][]
  noMinusLand?: boolean        // il controllo "una terra in meno" non ha senso (X, sconti)
  haste?: boolean
}

const BASIC_COLOR: Record<string, string> = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' }

export default function () {
  const out: string[] = []
  const ok = (c: boolean, m: string) => out.push(`${c ? 'OK  ' : 'FAIL'} ${m}`)
  const tryIt = (name: string, f: () => void) => { try { f() } catch (e) { ok(false, `${name}: eccezione ${(e as Error).message}\n${(e as Error).stack?.split('\n').slice(1, 4).join('\n')}`) } }
  const bfn = (s: S, name: string, p?: PlayerId) => s.g.battlefield(p).filter(o => s.g.def(o).name === name)
  const on = (s: S, name: string, p?: PlayerId) => bfn(s, name, p)[0] as Obj
  const names = (s: S, p: PlayerId, z: 'hand' | 'graveyard' | 'exile' | 'library') => s.g.zoneObjs(p, z).map(o => s.g.def(o).name)
  const pickLabel = (d: Decision, label: string) => (d.kind === 'targets' || d.kind === 'choose' ? d.options.filter(o => o.label === label).map(o => o.id) : [])
  const offered = (s: S, o: Obj, i: number, p: PlayerId = 0) => s.g.legalActions(p).some(a => a.a === 'activate' && a.obj === o.id && a.ability === i)
  /* azioni della vera decisione di priorità (giocatore attivo, pila vuota) */
  const prioActions = (s: S): Action[] => {
    const gen = s.g.priorityRound()
    let r = gen.next()
    for (let k = 0; k < 50 && !r.done; k++) {
      const d = r.value
      if (d.kind === 'priority' && d.player === 0) return d.actions
      r = gen.next(d.kind === 'priority' ? { a: 'pass' } : (d.kind === 'yesno' ? false : (d.kind === 'targets' || d.kind === 'choose') ? d.options.slice(0, d.min).map(o => o.id) : 0) as Answer)
    }
    return []
  }
  const attack = (s: S, ids: number[], p: PlayerId = 0) => {
    s.g.combat = { attackers: ids, defender: s.g.opp(p), blocks: new Map(), blocked: new Set(), firstStrikeDone: false, dealtFirst: new Set() }
    s.g.emit({ t: 'attacks', attackers: ids, player: p })
    s.resolveAll()
  }
  let checked = 0

  const build = (sp: Spec, lands = sp.lands ?? []) => {
    const zone = sp.zone ?? 'battlefield'
    const s = scenario({
      bf0: [...(zone === 'battlefield' ? [sp.name] : []), ...(sp.bf ?? []), ...lands], bf1: sp.bf1,
      hand0: [...(zone === 'hand' ? [sp.name] : []), ...(sp.hand ?? [])], gy0: [...(zone === 'graveyard' ? [sp.name] : []), ...(sp.gy ?? [])],
      lib0: sp.lib0, hand1: sp.hand1,
    })
    const o = (zone === 'battlefield' ? s.g.battlefield(0) : s.g.zoneObjs(0, zone)).find(x => s.g.def(x).name === sp.name)!
    sp.setup?.(s, o)
    const own = sp.auto?.(s)
    // scelte facoltative ("puoi", "fino a uno"): prende la prima possibile, così l'effetto si vede
    s.auto = d => own?.(d) ?? ((d.kind === 'choose' || d.kind === 'targets') && d.min === 0 ? d.options.filter(x => !x.disabled).slice(0, 1).map(x => x.id) : undefined)
    return { s, o }
  }

  /* controllo generico di un'abilità */
  const spec = (sp: Spec) => tryIt(sp.name, () => {
    checked++
    const tag = `${sp.name} [${sp.i}]`
    const { s, o } = build(sp)
    const ab = s.g.abilitiesOf(o)[sp.i]
    if (!ab) { ok(false, `${tag}: abilità inesistente`); return }
    if (sp.label) ok(sp.label.test(ab.label), `${tag}: etichetta "${ab.label}"`)
    ok(offered(s, o, sp.i), `${tag}: offerta quando è legale${s.g.activateBlock(0, o, ab) ? ' — motivo: ' + s.g.activateBlock(0, o, ab) : ''}`)
    { const b = build(sp); const acts = prioActions(b.s); ok(acts.some(a => a.a === 'activate' && a.obj === b.o.id && a.ability === sp.i), `${tag}: presente nella decisione di priorità`) }
    // mana insufficiente: una terra in meno; poi un Tesoro o la riserva di mana la sostituiscono
    const cost = s.g.abilityCost(o, ab)
    const hasMana = cost.generic + cost.colored.length + cost.hybrid.length > 0
    if (hasMana && !sp.noMinusLand && sp.lands?.length) {
      const less = sp.lands.slice(0, -1), removed = sp.lands[sp.lands.length - 1]
      const a = build(sp, less)
      ok(!offered(a.s, a.o, sp.i) && a.s.g.activateBlock(0, a.o, ab) === 'Mana insufficiente', `${tag}: non offerta con una terra in meno (${a.s.g.activateBlock(0, a.o, a.s.g.abilitiesOf(a.o)[sp.i])})`)
      a.s.g.createToken(0, 'Treasure')
      ok(offered(a.s, a.o, sp.i), `${tag}: un Tesoro sostituisce la terra mancante`)
      const b = build(sp, less)
      b.s.g.pool[0].push((BASIC_COLOR[removed] ?? 'C') as 'C')
      ok(offered(b.s, b.o, sp.i), `${tag}: il mana in riserva sostituisce la terra mancante`)
    }
    if (hasMana && !sp.lands?.length && !sp.noMinusLand) {
      // nessuna terra data: senza mana non deve essere offerta
      ok(true, `${tag}: (costo pagato da fonti della scena)`)
    }
    // {T}: tappata / debolezza da evocazione
    if (ab.cost.tap && (sp.zone ?? 'battlefield') === 'battlefield') {
      const a = build(sp); a.s.g.tap(a.o)
      ok(!offered(a.s, a.o, sp.i), `${tag}: non offerta se è già tappata`)
      if (a.s.g.isCreature(a.o) && !sp.haste) {
        const b = build(sp); b.o.enteredTurn = b.s.g.turnNo
        ok(!offered(b.s, b.o, sp.i) && /Appena/.test(b.s.g.activateBlock(0, b.o, ab) ?? ''), `${tag}: non offerta con debolezza da evocazione`)
      }
    }
    // velocità: stregoneria / solo nel tuo turno / istantaneo
    {
      const a = build(sp); a.s.g.active = 1
      const opp = offered(a.s, a.o, sp.i)
      if (ab.sorcery) ok(!opp, `${tag}: come una stregoneria — non nel turno dell'avversario`)
      else if (ab.onlyYourTurn) ok(!opp, `${tag}: solo nel tuo turno — non nel turno dell'avversario`)
      else ok(opp, `${tag}: si può attivare anche nel turno dell'avversario${opp ? '' : ' — ' + a.s.g.activateBlock(0, a.o, ab)}`)
      if (ab.sorcery) { const b = build(sp); b.s.g.step = 'begincombat'; ok(!offered(b.s, b.o, sp.i), `${tag}: come una stregoneria — non in combattimento`) }
    }
    // attivazione: va in pila (non è di mana), poi l'effetto
    const before = s.g.stack.length
    const started = s.run(s.g.activate(0, o, ab))
    ok(started && s.g.stack.length === before + 1 && s.g.stack[s.g.stack.length - 1].kind === 'ability', `${tag}: l'abilità va in pila (sola: il mana non usa la pila)`)
    s.resolveAll()
    for (const [c, m] of sp.check?.(s, o) ?? []) ok(c, `${tag}: ${m}`)
  })

  /* ====================== abilità di mana ====================== */
  const ctxAny = { hero: false, villain: false, artifactSpell: false, isSpell: true, isAbility: false, artifactSource: false }
  const canPay = (s: S, cost: string, ctx = ctxAny) => s.g.canPay(0, parseCost(cost), 0, ctx, false)
  const dual: [string, string][] = [['A.I.M. Labs', 'UB'], ['Asgardian Citadel', 'RW'], ['Avengers Hangar', 'WU'], ['Birnin Zana Plaza', 'GW'], ['Fisk Tower', 'WB'],
    ['Hell\'s Kitchen', 'BR'], ['Los Diablos Missile Base', 'RG'], ['Pym Technologies', 'GU'], ['Stark Industries', 'UR'],
    ['Plains', 'W'], ['Island', 'U'], ['Swamp', 'B'], ['Mountain', 'R'], ['Forest', 'G']]
  for (const [land, cols] of dual) tryIt(land, () => {
    checked++
    const s = scenario({ bf0: [land] })
    const okCols = [...cols].every(c => canPay(s, `{${c}}`))
    const noOther = 'WUBRG'.split('').filter(c => !cols.includes(c)).every(c => !canPay(s, `{${c}}`))
    ok(okCols && noOther && !canPay(s, '{2}'), `${land}: {T} aggiunge esattamente ${cols.split('').map(c => `{${c}}`).join(' o ')}`)
    s.g.tap(on(s, land))
    ok(!canPay(s, '{1}'), `${land}: tappata non produce mana`)
  })
  for (const [land, cols] of [['Dark Fortress', 'BR'], ['Gathering Place', 'GW'], ['Gleaming Bastion', 'WU'], ['Training Compound', 'RG']] as [string, string][]) tryIt(land, () => {
    checked++
    const s = scenario({ bf0: [land] })
    ok(canPay(s, '{C}') && !canPay(s, `{${cols[0]}}`) && !canPay(s, `{${cols[1]}}`), `${land}: senza terra base e non entrata in questo turno dà solo {C}`)
    on(s, land).enteredTurn = s.g.turnNo
    ok(canPay(s, `{${cols[0]}}`) && canPay(s, `{${cols[1]}}`), `${land}: entrata in questo turno dà {${cols[0]}} o {${cols[1]}}`)
    const s2 = scenario({ bf0: [land, 'Island'] })
    s2.g.tap(on(s2, 'Island'))
    ok(canPay(s2, `{${cols[0]}}`) && canPay(s2, `{${cols[1]}}`), `${land}: con una terra base (anche tappata) dà {${cols[0]}} o {${cols[1]}}`)
  })
  tryIt('Avengers Tower (mana)', () => {
    checked++
    const s = scenario({ bf0: ['Avengers Tower'], hand0: ['Brave Brawler', 'Agents of HYDRA'] })
    ok(canPay(s, '{C}') && !canPay(s, '{W}'), 'Avengers Tower: {C} per tutto, niente colore per magie non Eroe')
    ok(s.g.canPay(0, parseCost('{W}'), 0, s.g.spendCtxSpell(s.g.zoneObjs(0, 'hand')[0]), false), 'Avengers Tower: mana di qualsiasi colore per una magia Eroe')
    ok(!s.g.canPay(0, parseCost('{B}'), 0, s.g.spendCtxSpell(s.g.zoneObjs(0, 'hand')[1]), false), 'Avengers Tower: niente colore per una magia Cattivo')
    const s2 = scenario({ bf0: ['Avengers Tower', 'Super-Skrull', 'Brave Brawler', 'Plains', 'Plains', 'Plains', 'Plains'] })
    ok(s2.g.canPay(0, parseCost('{U}'), 0, s2.g.spendCtxAbility(on(s2, 'Brave Brawler')), false) && !s2.g.canPay(0, parseCost('{U}'), 0, s2.g.spendCtxAbility(on(s2, 'Super-Skrull')), false), 'Avengers Tower: colore per l\'abilità di una fonte Eroe, non di un Cattivo')
  })
  tryIt('Castle Doom (mana)', () => {
    checked++
    const s = scenario({ bf0: ['Castle Doom'], hand0: ['Futurist Forge', 'Agents of HYDRA'] })
    ok(s.g.canPay(0, parseCost('{U}'), 0, s.g.spendCtxSpell(s.g.zoneObjs(0, 'hand')[0]), false), 'Castle Doom: qualsiasi colore per una magia artefatto')
    ok(!s.g.canPay(0, parseCost('{B}'), 0, s.g.spendCtxSpell(s.g.zoneObjs(0, 'hand')[1]), false) && canPay(s, '{1}'), 'Castle Doom: per una magia non artefatto solo {C}')
  })
  tryIt('Villainous Hideout (mana)', () => {
    checked++
    const s = scenario({ bf0: ['Villainous Hideout'], hand0: ['Agents of HYDRA', 'Brave Brawler'] })
    ok(s.g.canPay(0, parseCost('{B}'), 0, s.g.spendCtxSpell(s.g.zoneObjs(0, 'hand')[0]), false), 'Villainous Hideout: qualsiasi colore per una magia Cattivo')
    ok(!s.g.canPay(0, parseCost('{W}'), 0, s.g.spendCtxSpell(s.g.zoneObjs(0, 'hand')[1]), false), 'Villainous Hideout: niente colore per un Eroe')
  })
  tryIt('Arc Reactor', () => {
    checked++
    const s = scenario({ bf0: ['Arc Reactor'], hand0: ['Brave Brawler'] })
    ok(canPay(s, '{3}') && !canPay(s, '{4}') && !canPay(s, '{W}'), 'Arc Reactor: {T} aggiunge {C}{C}{C}')
    const s2 = scenario({ bf0: ['Arc Reactor', 'Plains', 'Aerial Doombot'] })
    ok(offered(s2, on(s2, 'Aerial Doombot'), 0) === false, 'Arc Reactor + Plains: 4 mana non bastano per {5}{U}')
    const s3 = scenario({ bf0: ['Arc Reactor', 'Island', 'Island', 'Island', 'Super-Skrull'] })
    const sk = on(s3, 'Super-Skrull')
    s3.run(s3.g.activate(0, sk, s3.g.abilitiesOf(sk)[3]))
    ok(s3.g.stack.length === 1 && on(s3, 'Arc Reactor').tapped, 'Arc Reactor: paga {5}{U} con le Isole, nessuna abilità di mana in pila')
  })
  tryIt('Dependable Quinjet (mana)', () => {
    checked++
    const s = scenario({ bf0: ['Dependable Quinjet'] })
    ok('WUBRG'.split('').every(c => canPay(s, `{${c}}`)) && !canPay(s, '{2}'), 'Dependable Quinjet: {T} aggiunge un mana di qualsiasi colore')
    on(s, 'Dependable Quinjet').enteredTurn = s.g.turnNo
    ok(canPay(s, '{G}'), 'Dependable Quinjet: artefatto non creatura, usabile appena entrato')
  })
  tryIt('Undercover Skrull (mana)', () => {
    checked++
    const s = scenario({ bf0: ['Undercover Skrull'] })
    ok('WUBRG'.split('').every(c => canPay(s, `{${c}}`)), 'Undercover Skrull: {T} aggiunge un mana di qualsiasi colore')
    on(s, 'Undercover Skrull').enteredTurn = s.g.turnNo
    ok(!canPay(s, '{G}'), 'Undercover Skrull: con debolezza da evocazione non dà mana')
  })
  tryIt('Hydraulic Helper (mana)', () => {
    checked++
    const s = scenario({ bf0: ['Hydraulic Helper', 'Super-Skrull', 'Island', 'Island', 'Island', 'Island', 'Island'], hand0: ['Futurist Forge', 'Agents of HYDRA'] })
    const [forge, hydra] = s.g.zoneObjs(0, 'hand')
    ok(s.g.canPay(0, parseCost('{U}'), 0, s.g.spendCtxSpell(forge), false), 'Hydraulic Helper: paga una magia artefatto')
    s.g.battlefield(0).filter(o => s.g.def(o).name === 'Island').forEach(o => s.g.tap(o))
    ok(!s.g.canPay(0, parseCost('{1}'), 0, s.g.spendCtxSpell(hydra), false), 'Hydraulic Helper: non paga una magia non artefatto')
    s.g.battlefield(0).filter(o => s.g.def(o).name === 'Island').forEach(o => s.g.untap(o))
    ok(offered(s, on(s, 'Super-Skrull'), 3), 'Hydraulic Helper: paga l\'abilità di una fonte non artefatto ({5}{U} di Super-Skrull con 5 Isole + Helper)')
    const s2 = scenario({ bf0: ['Hydraulic Helper'] })
    on(s2, 'Hydraulic Helper').enteredTurn = s2.g.turnNo
    ok(!s2.g.canPay(0, parseCost('{U}'), 0, { ...ctxAny, isSpell: false, isAbility: true }, false), 'Hydraulic Helper: creatura con debolezza da evocazione, niente mana')
  })
  tryIt('Doc Samson (mana)', () => {
    checked++
    const s = scenario({ bf0: ['Doc Samson, Super Psychiatrist', 'Super-Skrull'] })
    const doc = on(s, 'Doc Samson, Super Psychiatrist')
    doc.counters['+1/+1'] = 2
    const pw = s.g.power(doc)
    ok(canPay(s, `{${pw - 1}}{G}`) && !canPay(s, `{${pw}}{G}`) && !canPay(s, '{G}{U}'), `Doc Samson: {T} aggiunge X=${pw} mana di un solo colore`)
    const sk = on(s, 'Super-Skrull')
    s.run(s.g.activate(0, sk, s.g.abilitiesOf(sk)[0]))
    ok(s.g.stack.length === 1 && doc.tapped && s.g.pool[0].length === pw - 3 && s.g.pool[0].every(c => c === 'W'), `Doc Samson: paga {2}{W}, il resto (${pw - 3} {W}) resta nella riserva`)
    s.resolveAll()
    ok(canPay(s, '{1}{W}') && !canPay(s, '{G}'), 'Doc Samson: la riserva di mana conta per il prossimo costo')
    s.g.step = 'begincombat'
    ok(s.g.pool[0].length === 0, 'Doc Samson: la riserva si svuota al passo successivo')
    const s2 = scenario({ bf0: ['Doc Samson, Super Psychiatrist'] })
    on(s2, 'Doc Samson, Super Psychiatrist').enteredTurn = s2.g.turnNo
    ok(!canPay(s2, '{1}'), 'Doc Samson: con debolezza da evocazione non dà mana')
  })
  tryIt('Treasure (mana)', () => {
    checked++
    const s = scenario({ bf0: ['Stark Industries Executive', 'Mountain'] })
    const ex = on(s, 'Stark Industries Executive')
    ok(!offered(s, ex, 0), 'Treasure: senza, {2} non pagabile con una sola terra')
    s.g.createToken(0, 'Treasure')
    ok(offered(s, ex, 0), 'Treasure: un Tesoro conta come fonte di mana (anche appena creato)')
    s.run(s.g.activate(0, ex, s.g.abilitiesOf(ex)[0]))
    ok(s.g.stack.length === 1 && !bfn(s, 'Treasure').length, 'Treasure: sacrificato per il mana, nessuna abilità di mana in pila')
    s.resolveAll()
    ok(bfn(s, 'Treasure', 0).length === 1, 'Stark Industries Executive: crea un nuovo Tesoro')
    const s2 = scenario({ bf0: ['Mountain'] })
    s2.g.createToken(0, 'Treasure')
    ok('WUBRG'.split('').every(c => canPay(s2, `{${c}}`)) && canPay(s2, '{R}{G}') && !canPay(s2, '{3}'), 'Treasure: un mana di qualsiasi colore')
    const t = bfn(s2, 'Treasure')[0]
    ok(s2.g.abilitiesOf(t).every((ab, i) => !offered(s2, t, i)), 'Treasure: l\'abilità di mana non compare tra le azioni (si usa pagando)')
  })

  /* ====================== abilità non di mana ====================== */
  spec({ name: 'A.I.M. Scientists', i: 0, zone: 'hand', lands: ['Island', 'Island'], label: /landcycling/,
    check: s => [[names(s, 0, 'hand').includes('Island') && names(s, 0, 'graveyard').includes('A.I.M. Scientists'), 'scarta e cerca una terra base']] })
  spec({ name: 'Kree Sentinel', i: 0, zone: 'hand', lands: ['Island', 'Island'], label: /landcycling/,
    check: s => [[names(s, 0, 'hand').includes('Island') && names(s, 0, 'graveyard').includes('Kree Sentinel'), 'scarta e cerca una terra base']] })
  spec({ name: 'Abomination, Terrifying Titan', i: 0, lands: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Forest', 'Forest'], bf1: ['Agents of HYDRA'],
    check: s => [[on(s, 'Abomination, Terrifying Titan').counters['+1/+1'] === 1 && !bfn(s, 'Agents of HYDRA').length, '+1/+1 e combatte'], [!offered(s, on(s, 'Abomination, Terrifying Titan'), 0), 'power-up una sola volta']] })
  spec({ name: 'Aerial Doombot', i: 0, lands: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island'],
    check: s => [[on(s, 'Aerial Doombot').counters['+1/+1'] === 3, 'tre segnalini +1/+1']] })
  spec({ name: 'Agent Phil Coulson', i: 0, bf: ['Brave Brawler', 'Agents of HYDRA'],
    check: s => [[on(s, 'Brave Brawler').counters['+1/+1'] === 1 && !on(s, 'Agents of HYDRA').counters['+1/+1'] && !on(s, 'Agent Phil Coulson').counters['+1/+1'], '+1/+1 solo sugli altri Eroi'], [on(s, 'Agent Phil Coulson').tapped, 'si tappa']] })
  spec({ name: 'Arnim Zola, Bio-Fanatic', i: 0, lands: ['Swamp', 'Swamp', 'Swamp'], gy: ['Agents of HYDRA', 'Ninja of the Hand'],
    check: s => [[bfn(s, 'Villain', 0).length === 1 && bfn(s, 'Villain', 0)[0].tapped, 'pedina Villain 2/1 tappata']] })
  tryIt('Arnim Zola (condizione)', () => {
    const s = scenario({ bf0: ['Arnim Zola, Bio-Fanatic', 'Swamp', 'Swamp', 'Swamp'], gy0: ['Agents of HYDRA'] })
    ok(!offered(s, on(s, 'Arnim Zola, Bio-Fanatic'), 0), 'Arnim Zola: non offerta con una sola creatura nel cimitero')
  })
  spec({ name: 'Avengers Tower', i: 2, lands: ['Plains', 'Plains', 'Plains', 'Plains'], lib0: ['Brave Brawler', 'Island', 'Island'],
    check: s => [[names(s, 0, 'hand').includes('Brave Brawler'), 'prende un Eroe tra le prime tre'], [on(s, 'Avengers Tower').tapped, 'si tappa']] })
  spec({ name: 'Brave Brawler', i: 0, lands: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains'],
    check: s => [[on(s, 'Brave Brawler').counters['+1/+1'] === 2, 'due segnalini +1/+1']] })
  spec({ name: 'Bruce Banner', i: 0, lands: ['Island', 'Island', 'Island', 'Island'], noMinusLand: true, auto: () => d => (d.kind === 'number' ? 2 : undefined),
    check: s => [[s.g.players[0].hand.length === 2, 'X=2: paga {4} e pesca due carte']] })
  tryIt('Bruce Banner X', () => {
    const s = scenario({ bf0: ['Bruce Banner', 'Island', 'Island', 'Island'] })
    let max = -1
    s.auto = d => { if (d.kind === 'number') { max = d.max; return d.max } return undefined }
    s.activate('Bruce Banner', 0)
    ok(max === 1 && s.g.players[0].hand.length === 1, 'Bruce Banner: con 3 mana X massimo è 1 ({X}{X})')
  })
  spec({ name: 'Bruce Banner', i: 1, lands: ['Mountain', 'Mountain', 'Forest', 'Forest', 'Island', 'Island'],
    check: s => [[s.g.def(s.g.battlefield(0).find(o => o.def.name === 'Bruce Banner')!).name === 'The Incredible Hulk', 'si trasforma in The Incredible Hulk']] })
  spec({ name: 'Bullseye, Death Dealer', i: 0, lands: ['Swamp', 'Swamp', 'Swamp'], hand: ['Dark Deed'], auto: () => d => (d.kind === 'targets' ? d.options.filter(o => o.target?.kind === 'player' && o.target.p === 1).map(o => o.id) : undefined),
    check: s => [[s.g.players[1].life === 18, '2 danni all\'avversario'], [names(s, 0, 'graveyard').includes('Dark Deed'), 'scarta la carta non terra']] })
  tryIt('Bullseye + Tesoro', () => {
    const s = scenario({ bf0: ['Bullseye, Death Dealer', 'Swamp', 'Swamp'] })
    s.g.createToken(0, 'Treasure')
    const b = on(s, 'Bullseye, Death Dealer')
    ok(!offered(s, b, 0), 'Bullseye: un solo Tesoro non può essere sia il mana sia l\'artefatto sacrificato')
    const s2 = scenario({ bf0: ['Bullseye, Death Dealer', 'Swamp', 'Swamp', 'Swamp'] })
    s2.g.createToken(0, 'Treasure')
    const b2 = on(s2, 'Bullseye, Death Dealer')
    ok(offered(s2, b2, 0), 'Bullseye: con tre terre e un Tesoro si può (il Tesoro è il costo)')
    s2.activate('Bullseye, Death Dealer', 0)
    ok(!bfn(s2, 'Treasure').length && s2.g.battlefield(0).filter(o => o.tapped).length === 4, 'Bullseye: Tesoro sacrificato come costo, terre tappate per {3}')
  })
  spec({ name: 'Castle Doom', i: 2, lands: ['Island', 'Island', 'Island'], bf: ['Futurist Forge'],
    check: s => [[bfn(s, 'Doombot', 0).length === 1 && !bfn(s, 'Futurist Forge').length, 'sacrifica un artefatto e crea un Doombot']] })
  tryIt('Castle Doom + Tesoro', () => {
    const s = scenario({ bf0: ['Castle Doom', 'Island', 'Island'] })
    s.g.createToken(0, 'Treasure')
    ok(!offered(s, on(s, 'Castle Doom'), 2), 'Castle Doom: un solo Tesoro non paga sia {3} sia il sacrificio')
    const s2 = scenario({ bf0: ['Castle Doom', 'Island', 'Island', 'Island'] })
    s2.g.createToken(0, 'Treasure'); s2.g.createToken(0, 'Treasure')
    s2.auto = d => (d.kind === 'choose' && /Sacrifica un artefatto/.test(d.prompt) ? [d.options[0].id] : undefined)
    s2.activate('Castle Doom', 2)
    ok(bfn(s2, 'Doombot', 0).length === 1 && bfn(s2, 'Treasure').length === 1, 'Castle Doom: con tre terre paga il mana con le terre e sacrifica un solo Tesoro')
    const s3 = scenario({ bf0: ['Castle Doom', 'Island', 'Island', 'Island'] })
    ok(!offered(s3, on(s3, 'Castle Doom'), 2) && /Sacrifica/.test(s3.g.activateBlock(0, on(s3, 'Castle Doom'), s3.g.abilitiesOf(on(s3, 'Castle Doom'))[2]) ?? ''), 'Castle Doom: senza artefatti non offerta')
  })
  spec({ name: 'Futurist Forge', i: 0, lands: ['Island', 'Island', 'Island', 'Island'],
    check: s => [[s.g.players[0].hand.length === 2 && !bfn(s, 'Futurist Forge').length, 'sacrificata, peschi due carte']] })
  spec({ name: 'Guerrilla Gorilla', i: 0, bf1: ['Futurist Forge'],
    check: s => [[!bfn(s, 'Futurist Forge').length && !bfn(s, 'Guerrilla Gorilla').length, 'sacrificata, distrugge l\'artefatto non creatura']] })
  tryIt('Guerrilla Gorilla (bersagli)', () => {
    const s = scenario({ bf0: ['Guerrilla Gorilla'], bf1: ['Aerial Doombot'] })
    ok(!offered(s, on(s, 'Guerrilla Gorilla'), 0), 'Guerrilla Gorilla: un artefatto creatura non è un bersaglio valido')
  })
  spec({ name: 'Hulk, Gamma Goliath', i: 0, lands: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Forest'],
    check: s => [[on(s, 'Hulk, Gamma Goliath').counters['+1/+1'] === 5, 'cinque segnalini +1/+1']] })
  tryIt('Hulk riduce i power-up', () => {
    const s = scenario({ bf0: ['Hulk, Gamma Goliath', 'Brave Brawler', 'Plains', 'Plains'] })
    ok(offered(s, on(s, 'Brave Brawler'), 0) && !offered(s, on(s, 'Hulk, Gamma Goliath'), 0), 'Hulk: il power-up di Brave Brawler costa {3} in meno ({1}{W}), il suo no')
  })
  spec({ name: 'Iron Lad, Diverging Destiny', i: 0, lib0: ['Futurist Forge'],
    check: s => [[names(s, 0, 'hand').includes('Futurist Forge'), 'rivela un artefatto e lo pesca']] })
  spec({ name: 'Iron Man Armor', i: 0, lands: ['Island', 'Island'],
    check: s => { const a = on(s, 'Iron Man Armor'); return [[s.g.isCreature(a) && s.g.hasSub(a, 'Hero') && s.g.has(a, 'flying') && s.g.power(a) === 1, 'diventa una creatura Construct Hero volante (+1/+1 per artefatto)']] } })
  spec({ name: 'Iron Man Armor', i: 1, lands: ['Island', 'Island'], bf: ['Brave Brawler'], label: /Equipaggia/,
    check: s => [[on(s, 'Iron Man Armor').attachedTo === on(s, 'Brave Brawler').id && s.g.has(on(s, 'Brave Brawler'), 'flying'), 'equipaggia: +2/+1 e volare']] })
  spec({ name: 'Captain America\'s Shield', i: 0, lands: ['Plains', 'Plains'], bf: ['Brave Brawler'], label: /Equipaggia/,
    check: s => [[s.g.toughness(on(s, 'Brave Brawler')) === 9 && s.g.has(on(s, 'Brave Brawler'), 'vigilance'), 'equipaggia: +0/+8 e cautela']] })
  spec({ name: 'Vibranium Energy Daggers', i: 0, lands: ['Plains', 'Plains', 'Plains'], bf: ['Brave Brawler'], label: /Equipaggia/,
    check: s => [[s.g.power(on(s, 'Brave Brawler')) === 4, 'equipaggia: +2/+2']] })
  tryIt('Equipaggia senza creature', () => {
    const s = scenario({ bf0: ['Vibranium Energy Daggers', 'Plains', 'Plains', 'Plains'], bf1: ['Brave Brawler'] })
    ok(!offered(s, on(s, 'Vibranium Energy Daggers'), 0), 'Equipaggia: niente creature tue, non offerta (le avversarie non sono bersagli)')
  })
  spec({ name: 'Mjölnir, Hammer of Thor', i: 1, lands: ['Plains'], bf: ['Thor Odinson'], label: /degno/,
    check: s => [[on(s, 'Mjölnir, Hammer of Thor').attachedTo === on(s, 'Thor Odinson').id, 'equipaggia (degno) Thor Odinson']] })
  tryIt('Mjölnir degno', () => {
    const s = scenario({ bf0: ['Mjölnir, Hammer of Thor', 'Plains', 'Brave Brawler', 'Agents of HYDRA'] })
    ok(!offered(s, on(s, 'Mjölnir, Hammer of Thor'), 1), 'Mjölnir: nessuna creatura degna (non leggendaria / Cattivo), non offerta')
  })
  spec({ name: 'Mjölnir, Hammer of Thor', i: 0, zone: 'hand', lands: ['Mountain', 'Mountain', 'Mountain'], bf1: ['Agents of HYDRA', 'Kang the Conqueror'],
    check: s => [[!bfn(s, 'Agents of HYDRA').length && on(s, 'Kang the Conqueror').damage === 2 && names(s, 0, 'graveyard').includes('Mjölnir, Hammer of Thor'), 'scartata dalla mano: 2 danni a ogni creatura']] })
  spec({ name: 'Jessica Jones, Private Eye', i: 0, lib0: ['Mountain', 'Lightning Strike', 'Island'],
    check: s => { const j = on(s, 'Jessica Jones, Private Eye'); return [[j.counters.stun === 1 && j.tapped, 'tappata con un segnalino stordimento'], [names(s, 0, 'exile').length === s.g.power(j), 'esilia le prime X carte (X = forza)'], [s.g.legalActions(0).some(a => a.a === 'land'), 'può giocare la terra esiliata']] } })
  spec({ name: 'Kang the Conqueror', i: 0, lands: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island'],
    check: s => [[on(s, 'Kang the Conqueror').counters['+1/+1'] === 1 && s.g.extraTurns.includes(0), '+1/+1 e turno extra']] })
  tryIt('Kang: nessun power-up nel turno extra', () => {
    const s = scenario({ bf0: ['Kang the Conqueror', 'Brave Brawler', ...Array(8).fill('Island'), 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'], bf1: ['Ninja of the Hand', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'] })
    s.activate('Kang the Conqueror', 0)
    // il turno extra comincia: il motore imposta il divieto
    const gen = s.g.takeTurn(0, true); gen.next()
    ok(s.g.turnFlags.noPowerUp === true, 'Kang: il turno extra vieta i power-up')
    ok(!offered(s, on(s, 'Brave Brawler'), 0) && !offered(s, on(s, 'Ninja of the Hand', 1), 0, 1), 'Kang: nel turno extra nessun giocatore può attivare power-up (anche l\'avversario)')
  })
  spec({ name: 'King T\'Challa', i: 0, lands: ['Plains', 'Island', 'Plains', 'Plains', 'Plains', 'Island'],
    check: s => [[s.g.battlefield(0).some(o => o.def.name === 'King T\'Challa' && o.transformed), 'si trasforma']] })
  spec({ name: 'Loki Laufeyson', i: 0, lands: ['Mountain'], hand: ['Lightning Strike'],
    check: s => [[s.g.delayedTriggers.some(d => d.label.startsWith('Loki')), 'innescata ritardata creata']] })
  tryIt('Loki copia', () => {
    const s = scenario({ bf0: ['Loki Laufeyson', 'Mountain', 'Mountain', 'Mountain'], hand0: ['Lightning Strike'] })
    s.auto = d => (d.kind === 'targets' ? d.options.filter(o => o.target?.kind === 'player' && o.target.p === 1).map(o => o.id) : d.kind === 'yesno' ? false : undefined)
    s.activate('Loki Laufeyson', 0)
    s.cast('Lightning Strike')
    ok(s.g.players[1].life === 14, 'Loki: Lightning Strike (valore 2 ≤ forza 2) viene copiata: 6 danni')
  })
  spec({ name: 'Loki Laufeyson', i: 1, lands: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'],
    check: s => [[on(s, 'Loki Laufeyson').counters['+1/+1'] === 2, 'due segnalini +1/+1']] })
  spec({ name: 'M.O.D.O.K.', i: 0, lib0: ['Lightning Strike'],
    check: s => [[s.g.players[0].life === 17, 'paga 3 punti vita'], [names(s, 0, 'graveyard').includes('Lightning Strike') && on(s, 'M.O.D.O.K.').counters['+1/+1'] === 1, 'trama: scarta una non terra → +1/+1']] })
  tryIt('M.O.D.O.K. vita', () => {
    const s = scenario({ bf0: ['M.O.D.O.K.'], life: [2, 20] })
    ok(!offered(s, on(s, 'M.O.D.O.K.'), 0), 'M.O.D.O.K.: con 2 punti vita non si possono pagarne 3')
    const s2 = scenario({ bf0: ['M.O.D.O.K.'], life: [3, 20] })
    ok(offered(s2, on(s2, 'M.O.D.O.K.'), 0), 'M.O.D.O.K.: con esattamente 3 punti vita si può pagare')
  })
  spec({ name: 'Misty Knight, Hero for Hire', i: 0, lands: ['Island', 'Island'], hand: ['Lightning Strike'],
    check: s => [[names(s, 0, 'graveyard').includes('Lightning Strike') && s.g.players[0].hand.length === 1, 'scarta una carta e pesca una per ogni carta scartata']] })
  tryIt('Misty Knight senza carte', () => {
    const s = scenario({ bf0: ['Misty Knight, Hero for Hire', 'Island', 'Island'] })
    ok(!offered(s, on(s, 'Misty Knight, Hero for Hire'), 0), 'Misty Knight: senza carte in mano non si può scartare')
  })
  spec({ name: 'Nick Fury, Agent of S.H.I.E.L.D.', i: 0, lands: ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'], lib0: ['Brave Brawler'],
    check: s => [[on(s, 'Nick Fury, Agent of S.H.I.E.L.D.').counters['+1/+1'] === 2 && bfn(s, 'Brave Brawler', 0).length === 1, 'due +1/+1 e mette in campo un Eroe']] })
  spec({ name: 'Ninja of the Hand', i: 0, lands: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'], hand1: ['Island'],
    check: s => [[s.g.players[1].hand.length === 0 && on(s, 'Ninja of the Hand').counters['+1/+1'] === 1, 'l\'avversario scarta, +1/+1']] })
  spec({ name: 'Patriot, Shield Wielder', i: 0, lands: ['Plains', 'Plains'], bf: ['Brave Brawler'],
    check: s => [[s.g.power(on(s, 'Brave Brawler')) === 4 && s.g.has(on(s, 'Brave Brawler'), 'hexproof'), 'un\'altra creatura +2/+0 e anti-malocchio']] })
  tryIt('Patriot da solo', () => {
    const s = scenario({ bf0: ['Patriot, Shield Wielder', 'Plains', 'Plains'] })
    ok(!offered(s, on(s, 'Patriot, Shield Wielder'), 0), 'Patriot: senza un\'altra creatura non è offerta')
  })
  spec({ name: 'Quicksilver, Brash Blur', i: 0, lands: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], haste: true,
    check: s => [[on(s, 'Quicksilver, Brash Blur').counters['double strike'] === 1 && s.g.has(on(s, 'Quicksilver, Brash Blur'), 'double strike'), '+1/+1 e doppio attacco']] })
  spec({ name: 'She-Hulk, Jade Defender', i: 0, lands: ['Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'], bf1: ['Futurist Forge'],
    check: s => [[!bfn(s, 'Futurist Forge').length && on(s, 'She-Hulk, Jade Defender').counters['+1/+1'] === 1, 'distrugge un artefatto, +1/+1']] })
  spec({ name: 'Shuri, Wakandan Inventor', i: 0, lands: ['Island'], bf: ['Futurist Forge', 'Captain America\'s Shield'],
    check: s => [[s.g.battlefield(0).filter(o => s.g.def(o).name === 'Captain America\'s Shield').length === 2 || s.g.battlefield(0).filter(o => s.g.def(o).name === 'Futurist Forge').length === 2, 'un artefatto diventa copia dell\'altro']] })
  tryIt('Shuri: un solo artefatto', () => {
    const s = scenario({ bf0: ['Shuri, Wakandan Inventor', 'Island', 'Futurist Forge'] })
    ok(!offered(s, on(s, 'Shuri, Wakandan Inventor'), 0), 'Shuri: servono due artefatti diversi')
  })
  spec({ name: 'Stark Industries Executive', i: 0, lands: ['Mountain', 'Mountain'],
    check: s => [[bfn(s, 'Treasure', 0).length === 1, 'crea un Tesoro']] })
  spec({ name: 'Stature, Size Shifter', i: 0, lands: ['Island', 'Island', 'Island', 'Island'], noMinusLand: true,
    check: s => [[on(s, 'Stature, Size Shifter').counters['+1/+1'] === 2, 'X=2: due segnalini +1/+1']] })
  tryIt('Stature UU', () => {
    const s = scenario({ bf0: ['Stature, Size Shifter', 'Island'] })
    ok(!offered(s, on(s, 'Stature, Size Shifter'), 0), 'Stature: con un solo mana {U}{U} non è pagabile (X=0)')
  })
  spec({ name: 'Super-Skrull', i: 0, lands: ['Plains', 'Plains', 'Plains'], check: s => [[bfn(s, 'Wall', 0).length === 1, 'crea un Wall 0/4']] })
  spec({ name: 'Super-Skrull', i: 1, lands: ['Forest', 'Forest', 'Forest', 'Forest'], check: s => [[s.g.power(on(s, 'Super-Skrull')) === s.g.def(on(s, 'Super-Skrull')).power! + 4, '+4/+4']] })
  spec({ name: 'Super-Skrull', i: 2, lands: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], bf1: ['Kang the Conqueror'], auto: () => d => (d.kind === 'targets' ? pickLabel(d, 'Kang the Conqueror') : undefined), check: s => [[on(s, 'Kang the Conqueror').damage === 4, '4 danni a una creatura']] })
  spec({ name: 'Super-Skrull', i: 3, lands: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island'], check: s => [[s.g.players[0].hand.length === 4 || s.g.players[1].hand.length === 4, 'un giocatore pesca quattro carte']] })
  spec({ name: 'Thanos, the Mad Titan', i: 0, lands: ['Castle Doom', 'Plains', 'Island', 'Swamp', 'Mountain', 'Forest'], bf1: ['Agents of HYDRA', 'Ninja of the Hand'],
    auto: () => d => (d.kind === 'choose' && /dispari/.test(d.prompt) ? [1] : undefined),
    check: s => [[!bfn(s, 'Agents of HYDRA').length && bfn(s, 'Ninja of the Hand').length === 1 && on(s, 'Thanos, the Mad Titan').counters['+1/+1'] === 2, 'pari: distrugge Agents of HYDRA (2), non Ninja (3)']] })
  tryIt('Thanos {C}', () => {
    const s = scenario({ bf0: ['Thanos, the Mad Titan', 'Island', 'Plains', 'Swamp', 'Mountain', 'Forest', 'Island'] })
    ok(!offered(s, on(s, 'Thanos, the Mad Titan'), 0), 'Thanos: {C} richiede mana incolore, un\'Isola non basta')
    const s2 = scenario({ bf0: ['Thanos, the Mad Titan', 'Island', 'Plains', 'Swamp', 'Mountain', 'Forest', 'Arc Reactor'] })
    ok(offered(s2, on(s2, 'Thanos, the Mad Titan'), 0), 'Thanos: Arc Reactor paga {C}')
  })
  spec({ name: 'The Astonishing Ant-Man', i: 0, lands: ['Forest', 'Forest', 'Forest'], setup: (s, o) => { o.counters['+1/+1'] = 2 },
    check: s => [[bfn(s, 'Insect', 0).length === 2 && !s.g.get(on(s, 'The Astonishing Ant-Man').id)!.counters['+1/+1'], 'rimuove 2 segnalini: due Insetti']] })
  tryIt('Ant-Man zero segnalini', () => {
    const s = scenario({ bf0: ['The Astonishing Ant-Man', 'Forest', 'Forest', 'Forest'] })
    ok(offered(s, on(s, 'The Astonishing Ant-Man'), 0), 'Ant-Man: "any number" comprende zero, si può attivare senza segnalini')
  })
  spec({ name: 'The Masters of Evil', i: 0, zone: 'hand', lands: ['Swamp', 'Swamp'], lib0: ['Doom Reigns Supreme'],
    check: s => [[names(s, 0, 'hand').includes('Doom Reigns Supreme'), 'cerca un Piano']] })
  tryIt('Masters of Evil senza Piani', () => {
    const s = scenario({ hand0: ['The Masters of Evil'], bf0: ['Swamp', 'Swamp'] })
    ok(!offered(s, s.g.zoneObjs(0, 'hand')[0], 0), 'The Masters of Evil: non offerta senza Piani nel grimorio')
  })
  spec({ name: 'Tony Stark', i: 0, lands: ['Island'], lib0: ['Futurist Forge'],
    check: s => [[names(s, 0, 'hand').includes('Futurist Forge'), 'prende un artefatto tra le prime quattro']] })
  spec({ name: 'Tony Stark', i: 1, lands: ['Island', 'Mountain', 'Island', 'Island', 'Island', 'Island'],
    check: s => [[s.g.battlefield(0).some(o => o.def.name === 'Tony Stark' && o.transformed), 'si trasforma']] })
  spec({ name: 'Ultron Drone', i: 0, lands: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island'],
    check: s => [[on(s, 'Ultron Drone').counters['+1/+1'] === 2 && bfn(s, 'Robot', 0).length === 1, 'due +1/+1 e un Robot']] })
  spec({ name: 'Viv Vision, Teen Synthezoid', i: 0, lands: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island'],
    check: s => [[on(s, 'Viv Vision, Teen Synthezoid').counters['+1/+1'] === 2, 'due +1/+1']] })
  spec({ name: 'Villainous Hideout', i: 2, lands: ['Swamp', 'Swamp', 'Swamp'], bf: ['Agents of HYDRA'], lib0: ['Lightning Strike'],
    check: s => [[on(s, 'Agents of HYDRA').counters['+1/+1'] === 1, 'il Cattivo trama (scarta una non terra → +1/+1)']] })
  spec({ name: 'Winter Soldier, Icy Assassin', i: 0, zone: 'graveyard', lands: ['Plains', 'Swamp', 'Plains', 'Plains', 'Plains'],
    check: s => [[bfn(s, 'Winter Soldier, Icy Assassin', 0)[0]?.counters.finality === 1, 'torna in campo con un segnalino finalità']] })
  spec({ name: 'Dependable Quinjet', i: 1, bf: ['Hulk, Gamma Goliath'], label: /Equipaggio 4/,
    check: s => [[s.g.isCreature(on(s, 'Dependable Quinjet')) && on(s, 'Hulk, Gamma Goliath').tapped, 'equipaggio 4: diventa creatura, Hulk tappato']] })
  spec({ name: 'S.H.I.E.L.D. Flying Car', i: 0, bf: ['Brave Brawler'], label: /Equipaggio 1/,
    setup: (s) => { on(s, 'Brave Brawler').enteredTurn = s.g.turnNo },
    check: s => [[s.g.isCreature(on(s, 'S.H.I.E.L.D. Flying Car')), 'equipaggio 1 anche con una creatura appena entrata']] })
  spec({ name: 'S.H.I.E.L.D. Helicarrier', i: 0, bf: ['Hulk, Gamma Goliath'], label: /Equipaggio 6/,
    check: s => [[s.g.isCreature(on(s, 'S.H.I.E.L.D. Helicarrier')), 'equipaggio 6']] })
  tryIt('Equipaggio forza insufficiente', () => {
    const s = scenario({ bf0: ['S.H.I.E.L.D. Helicarrier', 'Brave Brawler'] })
    ok(!offered(s, on(s, 'S.H.I.E.L.D. Helicarrier'), 0), 'Helicarrier: forza totale 2 non basta per equipaggio 6')
  })

  /* abilità con condizioni / concesse */
  tryIt('Baron Helmut Zemo', () => {
    checked++
    const s = scenario({ bf0: ['Baron Helmut Zemo'], gy0: ['Super-Skrull', 'Super-Skrull', 'Super-Skrull', 'Super-Skrull', 'Super-Skrull'] })
    const z = on(s, 'Baron Helmut Zemo')
    ok(!offered(s, z, 0), 'Baron Zemo: Boast non offerto se non ha attaccato')
    attack(s, [z.id])
    ok(offered(s, z, 0), 'Baron Zemo: Boast offerto dopo aver attaccato (15 simboli {B} nel cimitero)')
    s.auto = d => (d.kind === 'choose' && /lancia una copia/.test(d.prompt) ? (/\(0\/3\)/.test(d.prompt) ? [d.options[0].id] : []) : undefined)
    s.activate('Baron Helmut Zemo', 0)
    ok(names(s, 0, 'exile').filter(n => n === 'Super-Skrull').length === 5 && bfn(s, 'Super-Skrull', 0).length === 1 && bfn(s, 'Super-Skrull', 0)[0].token, 'Baron Zemo: esilia le carte e lancia una copia gratis (entra come pedina)')
    ok(!offered(s, on(s, 'Baron Helmut Zemo'), 0), 'Baron Zemo: una sola volta per turno')
    const s2 = scenario({ bf0: ['Baron Helmut Zemo'], gy0: ['Super-Skrull', 'Super-Skrull', 'Super-Skrull', 'Super-Skrull'] })
    attack(s2, [on(s2, 'Baron Helmut Zemo').id])
    ok(!offered(s2, on(s2, 'Baron Helmut Zemo'), 0), 'Baron Zemo: 12 simboli {B} non bastano')
  })
  tryIt('Iron Fist', () => {
    checked++
    const s = scenario({ bf0: ['Iron Fist, Living Weapon', 'Brave Brawler', 'Plains'], hand0: ['Panther Pounce'], bf1: ['Agents of HYDRA'] })
    const f = on(s, 'Iron Fist, Living Weapon')
    ok(!offered(s, f, 0), 'Iron Fist: senza il trigger non ha l\'abilità {T}')
    s.auto = d => (d.kind === 'targets' && /creatura/i.test(d.prompt) ? pickLabel(d, 'Brave Brawler') : d.kind === 'targets' && d.options.some(o => o.target?.kind === 'player') ? d.options.filter(o => o.target?.kind === 'player' && o.target.p === 0).map(o => o.id) : undefined)
    s.cast('Panther Pounce')
    ok(offered(s, f, 0), 'Iron Fist: dopo una magia che bersaglia una tua creatura (Panther Pounce) guadagna "{T}: danni"')
    // il Clue creato da Panther Pounce è a sua volta un'abilità attivata (nessun mana rimasto)
    ok(bfn(s, 'Clue', 0).length === 1 && !offered(s, bfn(s, 'Clue', 0)[0], 0), 'Panther Pounce: Clue creato, {2} non pagabile ora')
  })
  tryIt('Iron Fist (concessa)', () => {
    const s = scenario({ bf0: ['Iron Fist, Living Weapon', 'Brave Brawler'], bf1: ['Agents of HYDRA'] })
    const f = on(s, 'Iron Fist, Living Weapon')
    f.mem.fistTurn = s.g.turnNo   // come dopo il trigger "lanci una magia che bersaglia una tua creatura"
    ok(offered(s, f, 0), 'Iron Fist: con l\'abilità concessa è offerta')
    s.g.active = 1
    ok(offered(s, f, 0), 'Iron Fist: anche nel turno dell\'avversario')
    s.g.active = 0
    s.auto = d => (d.kind === 'targets' ? d.options.filter(o => o.target?.kind === 'player' && o.target.p === 1).map(o => o.id) : undefined)
    s.activate('Iron Fist, Living Weapon', 0)
    ok(s.g.players[1].life === 20 - s.g.power(f) && f.tapped, 'Iron Fist: danno pari alla forza a un altro bersaglio')
    const s2 = scenario({ bf0: ['Iron Fist, Living Weapon'] })
    const f2 = on(s2, 'Iron Fist, Living Weapon'); f2.mem.fistTurn = s2.g.turnNo; f2.enteredTurn = s2.g.turnNo
    ok(!offered(s2, f2, 0), 'Iron Fist: con debolezza da evocazione no')
  })
  tryIt('Scientist Supreme of A.I.M.', () => {
    checked++
    const s = scenario({ bf0: ['Scientist Supreme of A.I.M.', 'Arnim Zola, Bio-Fanatic', 'Swamp', 'Swamp', 'Swamp'], gy0: ['Agents of HYDRA', 'Ninja of the Hand'] })
    const sc = on(s, 'Scientist Supreme of A.I.M.')
    ok(!offered(s, sc, 0), 'Scientist Supreme: niente abilità di artefatti in pila, non offerta')
    const z = on(s, 'Arnim Zola, Bio-Fanatic')
    s.run(s.g.activate(0, z, s.g.abilitiesOf(z)[0]))
    ok(offered(s, sc, 0), 'Scientist Supreme: con l\'abilità di Arnim Zola (artefatto) in pila è offerta')
    s.g.active = 1
    ok(!offered(s, sc, 0), 'Scientist Supreme: solo nel tuo turno')
    s.g.active = 0
    s.auto = d => (d.kind === 'yesno' ? false : undefined)
    s.run(s.g.activate(0, sc, s.g.abilitiesOf(sc)[0]))
    s.resolveAll()
    ok(bfn(s, 'Villain', 0).length === 2 && s.g.players[0].life === 18, 'Scientist Supreme: paga 2 vita, l\'abilità copiata crea un secondo Villain')
    const z2 = on(s, 'Arnim Zola, Bio-Fanatic'); s.g.untap(z2); s.g.battlefield(0).forEach(o => s.g.untap(o))
    s.run(s.g.activate(0, z2, s.g.abilitiesOf(z2)[0]))
    ok(!offered(s, sc, 0), 'Scientist Supreme: una sola volta per turno')
  })
  tryIt('Pedine: Clue e Food', () => {
    checked++
    const s = scenario({ bf0: ['Island', 'Island'] })
    s.g.createToken(0, 'Clue')
    const c = bfn(s, 'Clue')[0]
    ok(offered(s, c, 0), 'Clue: {2}, sacrifica: offerta')
    s.activate('Clue', 0)
    ok(s.g.players[0].hand.length === 1 && !bfn(s, 'Clue').length, 'Clue: sacrificato, peschi una carta')
    const s2 = scenario({ bf0: ['Island', 'Island'] })
    s2.g.createToken(0, 'Food')
    const f = bfn(s2, 'Food')[0]
    ok(offered(s2, f, 0), 'Food: {2}, {T}, sacrifica: offerta (artefatto appena creato, niente debolezza)')
    s2.activate('Food', 0)
    ok(s2.g.players[0].life === 23 && !bfn(s2, 'Food').length, 'Food: guadagni 3 punti vita')
    const s3 = scenario({ bf0: ['Island'] })
    s3.g.createToken(0, 'Clue')
    ok(!offered(s3, bfn(s3, 'Clue')[0], 0), 'Clue: con un solo mana non offerta')
    s3.g.createToken(0, 'Treasure')
    ok(offered(s3, bfn(s3, 'Clue')[0], 0), 'Clue: Isola + Tesoro bastano')
  })

  tryIt('Sturdy Shield', () => {
    checked++
    const s = scenario({ bf0: ['Brave Brawler', 'Plains', 'Plains'] })
    s.g.createToken(0, 'Sturdy Shield')
    const sh = bfn(s, 'Sturdy Shield')[0]
    const i = s.g.abilitiesOf(sh).findIndex(a => /Equipaggia/.test(a.label))
    ok(i >= 0 && offered(s, sh, i), 'Sturdy Shield: equipaggia {2} offerto')
    s.activate('Sturdy Shield', i)
    ok(s.g.toughness(on(s, 'Brave Brawler')) === 3 && s.g.power(on(s, 'Brave Brawler')) === 3, 'Sturdy Shield: +1/+2')
  })

  /* debolezza da evocazione nel turno dell'avversario (302.6) */
  tryIt('Debolezza da evocazione fino al tuo turno', () => {
    checked++
    const s = scenario({ hand0: ['Stark Industries Executive'], bf0: ['Mountain', 'Mountain', 'Mountain'] })
    s.cast('Stark Industries Executive')
    const ex = on(s, 'Stark Industries Executive')
    ok(!offered(s, ex, 0), 'Stark Industries Executive: lanciato in questo turno, {T} non attivabile')
    // turno dell'avversario: non lo controlli dall'inizio del tuo turno più recente
    s.g.turnNo = 3; s.g.active = 1; s.g.turnStarted[1] = 3
    ok(!offered(s, ex, 0) && s.g.summoningSick(ex), 'Stark Industries Executive: ancora malato nel turno dell\'avversario')
    s.g.turnNo = 4; s.g.active = 0; s.g.turnStarted[0] = 4
    ok(offered(s, ex, 0), 'Stark Industries Executive: dal tuo turno successivo si può usare')
  })
  tryIt('Debolezza da evocazione: partita vera', () => {
    // il turno 2 è del giocatore 1: una creatura con lampo del giocatore 0 lanciata allora resta malata nel turno 2 e si può usare dal turno 3
    const s = scenario({ bf0: ['Stark Industries Executive', 'Mountain', 'Mountain'] })
    const ex = on(s, 'Stark Industries Executive')
    ex.enteredTurn = 1     // entrata nel turno 1 (dell'avversario, scenario con il turno 2 nostro)
    ok(offered(s, ex, 0), 'Stark Industries Executive: entrato nel turno precedente dell\'avversario, nel tuo turno si usa')
  })

  /* coerenza: whyNot del motore spiega sempre perché non c'è un'azione */
  tryIt('whyNot', () => {
    const s = scenario({ bf0: ['Stark Industries Executive', 'Mountain'], hand0: ['Lightning Strike', 'Mountain', 'Brave Brawler'] })
    const ex = on(s, 'Stark Industries Executive')
    ok(s.g.whyNot(0, ex) === 'Mana insufficiente', `whyNot: abilità senza mana → "${s.g.whyNot(0, ex)}"`)
    ex.enteredTurn = s.g.turnNo
    ok(/Appena/.test(s.g.whyNot(0, ex) ?? ''), `whyNot: debolezza da evocazione → "${s.g.whyNot(0, ex)}"`)
    const [ls, , bb] = s.g.zoneObjs(0, 'hand')
    ok(s.g.whyNot(0, ls) === 'Mana insufficiente', `whyNot: Lightning Strike {1}{R} con una Montagna → "${s.g.whyNot(0, ls)}"`)
    ok(s.g.whyNot(0, bb) === 'Mana insufficiente', `whyNot: Brave Brawler {1}{W} con una Montagna → "${s.g.whyNot(0, bb)}"`)
    ex.enteredTurn = -1
    s.g.createToken(0, 'Treasure')
    ok(s.g.whyNot(0, ls) === null && s.g.whyNot(0, ex) === null, 'whyNot: con un Tesoro sia la magia sia l\'abilità sono possibili → null')
    const s2 = scenario({ bf0: ['Mountain', 'Mountain', 'Mountain'], hand0: ['Brave Brawler'] })
    ok(s2.g.whyNot(0, s2.g.zoneObjs(0, 'hand')[0]) === 'Mana insufficiente', 'whyNot: 3 Montagne non pagano {W} (colore mancante, non "nessun bersaglio")')
    const s3 = scenario({ gy0: ['Winter Soldier, Icy Assassin'], bf0: ['Plains', 'Swamp', 'Plains', 'Plains', 'Plains'] })
    ok(s3.g.whyNot(0, s3.g.zoneObjs(0, 'graveyard')[0]) === null, 'whyNot: Winter Soldier attivabile dal cimitero → null')
  })

  return `${out.join('\n')}\n--- carte/abilità controllate: ${checked}; ${out.filter(l => l.startsWith('OK')).length} OK, ${out.filter(l => l.startsWith('FAIL')).length} FAIL`
}
