# Arena · colonna sonora ed effetti

La musica e gli effetti dell'Arena (`?arena`). La musica si scrive come **dati** e si rende con l'officina di
`~/Desktop/Beat Superpersona` (lo stesso metodo dei beat e delle colonne dei film CSD Station). Gli effetti sono
**sintesi WebAudio al volo**, un profilo per stile di mazzo.

## 1. Da dove viene (cosa c'era sul Desktop)

- **Beat Superpersona** (`LEGGIMI.md`): `officina.mjs` rende un brano JSON in strati in ciclo perfetto, `colonna.mjs` rende
  una colonna a **scene** scritta da più agenti (una **linea** ciascuno, la partitura è del direttore), con master per scena
  (LUFS, picco vero, curva di limitazione condivisa fra gli strati), verifica della cucitura, rapporto per scena, codifica
  Opus/AAC e manifesto `colonna.json` per il lettore. Motore in `lib/` (voci sintetiche e campionate, effetti), campioni CC0
  in `campioni/` (più il pianoforte Salamander CC BY, **non usato qui**).
- **video e slide / CSD Station**: le colonne dei film sono partiture Tone.js (`sistema/film/colonna-base.js`: `whoosh`, `riser`,
  `boom`, `crash`, `metallo`, `scatto`, piano) rese offline e mixate in Python (`progetti/*/audio/*.py`); `sound.py` della
  Station è sound design sintetizzato puro. Da lì viene il **vocabolario degli effetti** (soffi, tonfi, metalli, scatti,
  campane) che qui è tradotto in WebAudio in tempo reale (`synth.ts`).

## 2. Architettura

```
Beat Superpersona/brani/arena/partitura.json      direttore: tempo, accordi, motivi m_*, scene, linee, regia, budget
Beat Superpersona/brani/arena/linee/<linea>.json  una per agente: strumenti, pattern, strati (e stinger per «esiti»)
        │  node colonna.mjs brani/arena --scena <id> --uscita <public/audio/arena>
        ▼
public/audio/arena/colonna.json                   manifesto (scene rese, strati, livelli, stinger)
public/audio/arena/colonna/<scena>-<strato>-A.ogg|m4a, stinger-<id>.ogg|m4a
        ▼
src/arena/audio/
  engine.ts          AudioContext unico, primo gesto, scene a strati, dissolvenze, ducking, stinger, voci SFX
  useArenaAudio.ts   aggancio React: menu / partita, stato → livello, ripiego degli effetti da g.fx, suoni d'interfaccia
  sfx.ts             ricette base per tipo di mossa + suoni d'interfaccia + tabella del ducking
  synth.ts           attrezzi: tone, noise, bell (FM), boom, arp, riverbero, bitcrush
  stili/<stile>.ts   profilo sonoro di un mazzo (tonica, timbro, tocchi firmati), stili/index.ts il registro
  settings.ts        preferenze Musica / Effetti in localStorage (`rc-arena-audio`)
  AudioButton.tsx    pulsante altoparlante + pannellino; monta l'aggancio (unico punto toccato in GameScreen e DeckSelect)
```

Montaggio: `<ArenaAudioButton menu />` nell'intestazione della scelta dei mazzi, `<ArenaAudioButton game={{ g, version, me: setup.me }} />`
nell'intestazione della partita. Niente altro in quei file.

## 3. Identità musicale per mazzo

Tutte le scene: **120 BPM** (720000/120 = 6000 campioni per sedicesimo), 4/4, **8 battute = ciclo di 16 s**, sezione `A`.
Il tempo è unico (l'officina a scene ne vuole uno) ma il *feel* cambia: mezzo tempo (sente 60), galoppo in terzine (griglia
`t12:`), swing. La **tonalità è del mazzo**: gli accordi in partitura sono numeri romani relativi, ogni traccia mette la tonica
con `ottava_midi` (in `scene[].chiave`: `basso_midi`, `pad_midi`, `lead_midi`). Le melodie sono in semitoni dalla tonica.

| scena | tonalità | feel | strumenti | motivo (`m_*`) | stato |
|---|---|---|---|---|---|
| menu | La minore | dritto, cresce 0→1→2 | pad di seghe larghe, arpeggio FM in eco, sub, shaker, cassa morbida, sigla | `m_arena` 0-7-12-10-7-3-5 | **resa** |
| stark | Mi minore | sedicesimi synth-rock | pad tagliato a ottavi, arpeggio FM «repulsore», basso a sega pulsante, cassa 4/4; pericolo: allarme HUD | `m_stark` | **resa** |
| doom | Do frigio | mezzo tempo regale | organo a quadre, campana da cattedrale, timpani, coro «o» | `m_doom` | da scrivere |
| hulk | Re minore (quinte vuote) | mezzo tempo pesante | 808 saturo col glide, tom, ottoni che ringhiano; pericolo: battito | `m_hulk` | **resa** |
| thor | La minore eolio | galoppo in terzine | corni, arpa FM in terzine, timpani, tuono; pericolo: tuono che rotola | `m_thor` | **resa** |
| hydra | Sib minore col tritono | marcia militare | rullante militare, bordone, sibilo, ottoni bassi | `m_hydra` | da scrivere |
| shield | Sol minore | ostinato spy | basso stoppato, sonar FM, hat, chitarra spy (quadra filtrata) | `m_shield` | da scrivere |
| thanos | Do# minore | lentissimo (accordi da 2 battute) | bordone sub, coro «a», campane cosmiche, passi del Titano | `m_thanos` | da scrivere |
| thunderbolts | Si minore | ottavi punk | basso a quadra distorta, lead saturato, rullante 2 e 4; pericolo: scariche | `m_thunderbolts` | da scrivere |
| witch | Fa# minore armonico | valzer in terzine | campane FM stonate, arpeggio in terzine, pad che si deforma, carillon sitcom | `m_witch` | da scrivere |
| cap | Sib maggiore | marcia | fanfara di ottoni, rullante da parata, piatti | `m_cap` | da scrivere |
| wakanda | Fa minore pentatonico | poliritmo 3 contro 4 | marimba FM, tamburi parlanti, shaker, ronzio del vibranio | `m_wakanda` | da scrivere |
| quantum | Re lidio | sedicesimi frizzanti | arpeggi a bolle, pizzichi che scivolano, basso elastico | `m_quantum` | da scrivere |
| ultron | Mib minore | industriale | arpeggio a quadra con bitcrush, metalli, basso granuloso | `m_ultron` | da scrivere |
| kitchen | Sol# minore | boom-bap, swing 0,14 | Rhodes FM scuro, cassa/rullante boom-bap, sirena lontana | `m_kitchen` | da scrivere |

Una scena non ancora resa suona la **sigla del menu** come ripiego (il lettore lo fa da solo).

## 4. Strati e stati di gioco

Ogni scena di mazzo ha cinque strati, sempre con questi nomi (il lettore è generico):

| strato | livello | contenuto | quando suona |
|---|---|---|---|
| `<id>_aria` | 0 | pad, droni, atmosfera (stereo) | sempre (anche a fine partita, attenuato) |
| `<id>_polso` | 1 | arpeggio, percussioni leggere (mono) | calma |
| `<id>_basso` | 1 | basso (mono) | calma |
| `<id>_lotta` | 2 | batteria piena + motivo del mazzo (stereo) | combattimento: dagli attaccanti dichiarati a ~4 s dopo i danni |
| `<id>_pericolo` | 3 | tensione (allarme, battito, tuono) (mono) | **la tua vita ≤ 5**, sopra il livello corrente |

Menu: `menu_aria` 0, `menu_polso` 1, `menu_basso` 1, `menu_gancio` 2; parte a 0 al primo gesto, 1 dopo 8 s, 2 dopo 16 s.
Fine partita: stinger `vittoria` (La maggiore che sale, cita la sigla) o `sconfitta` (la sigla capovolta che si spegne);
poi resta l'aria del mazzo a −6 / −9 dB. Cambi di livello sulla battuta (2 s), entrate rapide, uscite morbide; cambio di
scena con dissolvenza incrociata di 1,2 s. La musica non si ferma fra scelta dei mazzi e partita; esce dall'Arena → stop.

## 5. Effetti (SFX)

Fonte: evento `window` **`arena-sfx`** `{ kind, deck, power }` (mandato da ArenaFX quando parte un effetto visivo; `power` 0..1
viene riportato a 0,5..1,3). Ripiego: se non arriva alcun `arena-sfx` da 8 s, gli effetti si ricavano dal flusso `g.fx` del
motore (`mapFx` in `useArenaAudio.ts`, uno per tipo per gruppo). Lo stile è quello del mazzo **di chi fa la mossa**.

| tipo | ricetta base | ducking musica |
|---|---|---|
| cast | carica che sale (forma del mazzo, filtro che si apre) + soffio | −25 % |
| resolve | scintilla di campane sull'accordo firma | −15 % |
| countered | scarica che cade e si strozza + tonfo | −30 % |
| etb | tonfo + accordo che si accende | −20 % |
| attack | fendente d'aria + ringhio | −30 % |
| block | urto metallico (FM inarmonico) + click + tonfo | −25 % |
| damage | tonfo pieno + crepa, cresce con la potenza | −45 % |
| die | discesa + sbriciolamento | −35 % |
| exile | risucchio che sale e svanisce | −30 % |
| counter | pizzico verso l'alto | −8 % |
| lifegain | arpeggio di campane maggiore | −15 % |
| lifeloss | pulsazione grave con tremolo | −25 % |
| reveal | respiro d'accordo che si apre | −20 % |
| land | tonfo di legno e polvere | −8 % |
| token | pop | −12 % |

Tocchi firmati per stile (in `stili/<stile>.ts`, campo `extra`, o `replace` per sostituire la base):
stark fischio di carica, colpo di repulsore, servo e bip HUD, scudo d'energia · doom accordo d'organo, gong, armatura ·
hulk ruggito, terra che trema · thor crepitio elettrico, fulmine e tuono, martello · hydra sibilo, «ne crescono due» ·
shield bip radio, sonar, otturatore · thanos gemme cosmiche, sub, schiocco e polvere · thunderbolts scariche distorte ·
witch vortice di campane stonate, glide col vibrato · cap lo scudo che canta, rullante e ali · wakanda marimba, vibranio,
tamburi parlanti · quantum glide estremi (rimpicciolisce / ingrandisce), bolle · ultron bitcrush su tutto, metalli,
drone che si avvia · kitchen pugno secco, rullante boom-bap, sirena lontana, lo-fi.

Interfaccia (profilo del mio mazzo, `menu` nella scelta): **pick** (classe `is-drag` che compare sul tavolo), **drop** /
**cancel** (sparisce, sopra o fuori da una zona), **deny** (animazione CSS `arDeny`, nessun osservatore sul DOM),
**button** (clic su un pulsante dell'Arena), **select** (tessera di un mazzo).

Prestazioni: nessun file per gli effetti; 2–8 nodi per colpo, spenti dall'inviluppo; massimo 14 voci; lo stesso suono a
raffica (< 70 ms) parte una volta; riverbero a convoluzione unico (risposta generata una volta); contesto sospeso quando la
scheda è nascosta. La musica è decodificata da `decodeAudioData` (fuori dal thread principale) solo per la scena corrente.

## 6. Volumi e loudness

- Scene: −16 LUFS sulla somma piena (tutti gli strati), picco vero −1,5 dBTP, margine codec −1,5 dB → nei file ≈ −17,5 LUFS.
  In calma (livelli 0–1) la scena suona ≈ 5–7 dB sotto il pieno: il combattimento si sente arrivare.
- Stinger: vittoria −14, sconfitta −16 LUFS.
- Lettore: musica 50 % (curva al quadrato ≈ −12 dB × 0,9), effetti 75 %, compressore leggero sul master (−10 dB, 4:1).
  Si parte **acceso ma basso**, solo dopo il primo gesto. Preferenze in `localStorage.rc-arena-audio`.
- Regole di mix (dal rapporto dell'officina): sub ≤ 30 % della somma (i portatili non lo riproducono e il master lo paga),
  cucitura ≤ 1e-5 (riverberi ≤ 2,8 s con preroll di 2 battute), nessun avviso nel `rapporto.md`.

## 7. Formati, pesi, caricamento

- Opus in Ogg 64 kbps stereo / 32 mono, AAC in m4a 72 / 40 (Safari senza Opus). Il lettore sceglie con `canPlayType`.
  Per l'AAC senza edit list salta i 1024 campioni di priming (`loopStart`).
- Peso misurato: scena di mazzo ≈ 460 kB ogg (≈ 500 kB m4a), menu ≈ 370 kB, ogni stinger ≈ 53 kB. Quindici scene ≈ 7 MB
  per formato su disco, ma un giocatore ne scarica **due**: menu (dopo il primo gesto) e il suo mazzo (all'avvio della
  partita), più uno stinger. Prima del primo gesto: zero byte.
- Memoria: una scena decodificata ≈ 25 MB (5 strati × 16 s, i mono a metà), due durante la dissolvenza; le altre si liberano.

## 8. Licenze

Le scene rese finora sono **solo sintesi** (voci `synth`, `fm`, `cassa`, `b808`, `hat`, `clap`, `rullante`, `impatto`,
`piatto` dell'officina): nessun campione, nessun credito dovuto. Le linee possono usare i pacchetti **CC0** di
`Beat Superpersona/campioni/` (VCSL, VSCO-2 CE, body_percussion), che non chiedono attribuzione. **Vietato** il pianoforte
Salamander (CC BY 3.0): imporrebbe un credito nel sito. Nessun download di campioni dalla rete. Gli effetti sono codice.

## 9. Come si rende (per gli agenti di linea)

```sh
cd ~/Desktop/Beat\ Superpersona
node colonna.mjs brani/arena --scena doom                     # prova: WAV in resa/arena-colonna/doom/, rapporto.md
node colonna.mjs brani/arena --scena doom --uscita "$HOME/Desktop/Roccia Industries/RocciaCards/sorgente/public/audio/arena"
```

- Scrivete **solo** `brani/arena/linee/<mazzo>.json` (linea = id del mazzo) e solo gli strati `<mazzo>_aria|polso|basso|lotta|pericolo`.
  Nomi di strumenti e pattern col prefisso del mazzo (es. `dm_organo`), altrimenti la fusione si ferma. Modello: `linee/stark.json`.
- Sequenze: `"sequenza": { "<mazzo>": { "A": [8 nomi di pattern] } }`; accordi e tonica già in partitura (`scene[].chiave`).
- Una resa dura ≈ 2–3 min (5 min se ne girano tre insieme). Controllate `resa/arena-colonna/<mazzo>/rapporto.md`: avvisi
  vuoti, sub < 30 %, cucitura < 1e-5, LUFS da solo dei livelli 0–1 non più di 8 dB sotto `lotta`.
- Il manifesto si riscrive a ogni `--uscita` guardando i file presenti: a fine giro **una** resa finale veloce
  (`--scena menu,stinger --uscita …`, ≈ 30 s dalla cache) rimette in `colonna.json` tutte le scene rese.

## 10. Pubblicazione: attenzione

`pubblica.sh` copia nella radice solo `dist/assets` e `dist/index.html`. I file di `public/audio/arena/` finiscono in
`dist/audio/arena/` ma **non** arrivano nella radice pubblicata (come `fonts/` e `img/`, che stanno già nella radice).
Prima di pubblicare va copiata la cartella (una riga in `pubblica.sh`, da decidere dal direttore):

```sh
rm -rf audio && cp -R sorgente/dist/audio ./audio
```

Senza, in produzione la musica tace (il lettore non trova `colonna.json` e resta muto) mentre gli effetti funzionano.

## 11. Lavoro rimasto (fan-out)

Ogni agente possiede **esattamente** i file indicati; nessuno tocca partitura, motore o file altrui.

| agente | lavoro | file posseduti |
|---|---|---|
| 1 | scena **doom** + rifinitura SFX doom | `Beat Superpersona/brani/arena/linee/doom.json`, `src/arena/audio/stili/doom.ts` |
| 2 | scena **hydra** + SFX | `linee/hydra.json`, `stili/hydra.ts` |
| 3 | scena **shield** + SFX | `linee/shield.json`, `stili/shield.ts` |
| 4 | scena **thanos** + SFX | `linee/thanos.json`, `stili/thanos.ts` |
| 5 | scena **thunderbolts** + SFX | `linee/thunderbolts.json`, `stili/thunderbolts.ts` |
| 6 | scena **witch** + SFX | `linee/witch.json`, `stili/witch.ts` |
| 7 | scena **cap** + SFX | `linee/cap.json`, `stili/cap.ts` |
| 8 | scena **wakanda** + SFX | `linee/wakanda.json`, `stili/wakanda.ts` |
| 9 | scena **quantum** + SFX | `linee/quantum.json`, `stili/quantum.ts` |
| 10 | scena **ultron** + SFX | `linee/ultron.json`, `stili/ultron.ts` |
| 11 | scena **kitchen** + SFX | `linee/kitchen.json`, `stili/kitchen.ts` |
| 12 | rifinitura delle scene già rese (stark, hulk, thor, menu: più presenza 2–5 kHz, seconda sezione B facoltativa) e dei loro SFX; ascolto comparato di tutti i profili | `linee/stark.json`, `linee/hulk.json`, `linee/thor.json`, `linee/menu.json`, `linee/esiti.json`, `stili/stark.ts`, `stili/hulk.ts`, `stili/thor.ts`, `stili/menu.ts`, `src/arena/audio/sfx.ts` (solo ricette base) |

Dopo il giro, la sessione principale: resa finale del manifesto (§9), `npx tsc -p tsconfig.app.json --noEmit | grep arena`,
`npm run build`, prova nel browser, decisione su `pubblica.sh` (§10).
