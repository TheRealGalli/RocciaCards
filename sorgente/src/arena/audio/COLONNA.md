# Arena · colonna sonora ed effetti

La musica e gli effetti dell'Arena (`?arena`). La musica si scrive come **dati** e si rende con l'officina di
`~/Desktop/Beat Superpersona` (`colonna.mjs`). Dal 13/12/2026 c'è **una colonna techno unica** (hard techno / hardtekk,
`brani/arena-techno`) che cambia con le **fasi della partita**, non col mazzo. La colonna vecchia per mazzo (`brani/arena`,
120 BPM, una scena per mazzo + menu) resta come **ripiego** finché la nuova non è pubblicata. Effetti: vedi §5 e `SFX.md`.

## 1. Architettura

```
Beat Superpersona/brani/arena-techno/partitura.json      direttore: tempo, giro, gancio, kit, scena «partita», linee, regia
Beat Superpersona/brani/arena-techno/linee/<linea>.json  una per agente: batteria, basso, melodia, atmosfera, gesti (+ firme, facoltativa)
Beat Superpersona/brani/arena-techno/compiti/*.md        i compiti degli agenti di fase 2 (comune.md + uno per linea)
        │  node colonna.mjs brani/arena-techno --scena partita,stinger --uscita <public/audio/arena/techno>
        ▼
public/audio/arena/techno/colonna.json                   manifesto (scena partita, strati, livelli, stinger)
public/audio/arena/techno/colonna/partita-<strato>-A.ogg|m4a, stinger-<id>.ogg|m4a
public/audio/arena/colonna.json + colonna/               colonna vecchia (ripiego)
        ▼
src/arena/audio/
  engine.ts          AudioContext unico, primo gesto, strati (livello / pericolo / turno / firme), drop a tempo, stinger, ducking, voci SFX
  useArenaAudio.ts   aggancio React: menu / partita, stato → livello, turno, drop, firme; ripiego degli effetti da g.fx
  sfx.ts, sfxBank.ts, synth.ts, stili/   effetti (vedi SFX.md)
  settings.ts        preferenze Musica / Effetti in localStorage (`rc-arena-audio`)
  AudioButton.tsx    pulsante altoparlante + pannellino; monta l'aggancio (unico punto toccato in GameScreen e DeckSelect)
```

## 2. La colonna techno

- **128 BPM** (720000/128 = 5625 campioni per sedicesimo), 4/4, **Sol minore** (tonica 55: il kit SP-hardtekk-v2 e il kick
  Trillium sono intonati su Sol). Una scena, **`partita`**, **16 battute = ciclo di 30 s**, sezione `A`.
- Giro, un accordo per battuta: `i i bVI bVI bIII bIII bVII bVII | i i bVI bVI iv iv v v` (Solm Mib Sib Fa | Solm Mib Dom Rem).
  Niente V maggiore né bII: qualunque motivo in Sol minore pentatonica sta sopra ogni battuta.
- Gancio del combattimento: il laserone suona `m_g1…m_g16` (dal gancio di «Le antenne», stesso giro i bVI bIII bVII).
- Timbri: campioni veri (kit **SP-hardtekk-v2** di Carlo, kick **Trillium**, VCSL / VSCO-2 / body_percussion CC0) e patch
  Surge XT campionate. Voci sintetiche del motore solo dentro una `pila`.

| strato | livello | linea | contenuto (bozza del direttore) | quando suona |
|---|---|---|---|---|
| `aria` | 0 | atmosfera | violoncelli e viole veri, pad caldo Surge, bordone SP (stereo) | sempre; resta da sola nel silenzio del drop |
| `polso` | 1 | batteria | charleston, shaker, tok e click a 3-3-2 | calma e oltre |
| `basso` | 1 | basso | rotolante in levare, 808 SP + E-Bass Surge, sidechain | calma e oltre |
| `cassa` | 2 | batteria | Trillium corto + corpo SP, Trillium lungo sugli uno di frase, clap, aperti, rullata | combattimento |
| `gancio` | 2 | melodia | laserone + supersaw Surge sul gancio (stereo) | combattimento |
| `pericolo` | 3 | atmosfera | tremolo di violoncelli (Sol, Re), battito di grancassa | la mia vita ≤ 5, sopra il resto |
| `mio` | 4 | melodia | campana sull'uno, «pium» tum tum tum sulle 2-3-4 | solo nel MIO turno |
| `suo` | 5 | melodia | ostinato scuro di hoove Surge a 3-3-2 + tom | solo nel turno dell'AVVERSARIO |

Stinger della colonna: **`drop`** (il gesto firma dell'hardtekk: BOOM + campana sull'uno, tum tum tum di laserone duro +
«pium» Trillium sulle 2-3-4), **`vittoria`** (boom + campana, laserone che sale Sol Sib Re Sol, accordo pieno),
**`sconfitta`** (laserone che scende, subdrop, archi).

Firme dei mazzi (**facoltative, fase successiva**): scene `firma_<mazzo>` della stessa colonna, uno strato mono di 16
battute col motivo `mf_<mazzo>_a b` (Sol minore pentatonica). Il lettore le aggiunge se esistono (§3); oggi nessuna è resa.

## 3. Fasi di gioco → musica (il lettore)

| fase | che cosa fa il lettore |
|---|---|
| menu / scelta del mazzo | `partita` a livello 0 (aria) al primo gesto, 1 dopo 8 s, a 16 s il **drop** e livello 2. Niente strati di turno |
| inizio partita | la stessa riproduzione continua **senza stacco**: livello 1 + strato del turno |
| mio turno / turno dell'avversario | `mio` (4) o `suo` (5) acceso, l'altro spento, sulla battuta |
| combattimento | livello 2 (cassa + gancio) dagli attaccanti dichiarati a ~4 s dopo i danni; all'inizio il **drop** (al massimo uno ogni 20 s) |
| momenti grossi | **drop**: una creatura di valore di mana ≥ 5 che entra, l'avversario che scende a ≤ 5 vita (al massimo uno ogni 12 s) |
| pericolo | `pericolo` (3) acceso con la mia vita ≤ 5 |
| fine | stinger `vittoria` / `sconfitta` della colonna techno (ripiego: quelli vecchi, poi un arpeggio sintetizzato); poi resta l'aria a −6 / −9 dB |

- **Niente stacchi**: tutti gli strati partono insieme e girano sempre; i cambi sono guadagni sulla **battuta** successiva
  (entrata 60 ms, uscita 0,4 s). Fra menu e partita la riproduzione non riparte.
- **Drop** (`arenaAudio.drop()`): sull'«uno» B a almeno 0,35 s: da B − ½ battuta tutto tace tranne l'aria; su B parte lo
  stinger `drop`; su B + 1 battuta gli strati tornano al livello voluto (anche se nel frattempo è cambiato). Se lo stinger
  non è ancora decodificato o c'è già un drop in corso, non fa niente.
- **Firme** (se rese): la mia a 1 quando attacco io; quando attacca l'avversario la sua a 1 e la mia a 0,6; la sua anche per
  ~8 s dopo una sua magia di valore di mana ≥ 4. La firma dell'avversario parte **2 battute avanti**: domanda e risposta.
- **Ripiego**: se `techno/colonna.json` manca o non ha la scena `partita`, si usa la colonna vecchia (scena del mio mazzo,
  sigla del menu), con i livelli 0–3 di prima.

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

- Master della scena: −15 LUFS sulla somma di **tutti** gli strati (compresi `mio` + `suo` + `pericolo`, che non suonano mai
  tutti insieme), picco vero −1,5 dBTP, margine codec −1,5 dB. Combinazioni reali nei file (`brani/arena-techno/misura.mjs`):
  menu (solo aria) −27,0 · calma −22,7 / −22,4 (mio / suo) · combattimento −17,0 · caso peggiore −16,8 LUFS; picco vero
  ≤ −3,8 dBTP. Il combattimento si sente arrivare (+5,5 dB).
- Stinger: drop −16,5, vittoria −15,5, sconfitta −17,5 LUFS (nei file).
- Lettore: musica 50 % (curva al quadrato ≈ −12 dB × 0,9), effetti 75 %, compressore leggero sul master (−10 dB, 4:1).
  Si parte acceso ma basso, solo dopo il primo gesto.
- Regole di mix: sub ≤ 30 % della somma (oggi 26,5 %), cucitura ≤ 1e-5, nessun avviso nel `rapporto.md` (oggi nessuno).

## 7. Formati, pesi, caricamento

- Opus in Ogg 64 kbps stereo / 32 mono, AAC in m4a 72 / 40 (Safari). Il lettore sceglie con `canPlayType`; per l'AAC senza
  edit list salta i 1024 campioni di priming.
- Peso: la scena `partita` ≈ 1,2 MB ogg (aria e gancio stereo ≈ 245 kB l'uno, sei strati mono ≈ 105–125 kB), 1,5 MB m4a;
  stinger 36–60 kB. È **l'unico download musicale** dell'Arena (prima: menu 370 kB + scena del mazzo 460 kB), dopo il primo
  gesto. Memoria decodificata ≈ 60 MB (8 strati × 30 s, stereo a 48 kHz).

## 8. Licenze

- Kit **SP-hardtekk-v2**: suoni di Carlo, fatti a codice (`drumkit/fabbrica_v2_*.py`).
- Kick **«HARDTEKK - KICK» di TRILLIUM HARDTEKK** (`campioni/pium-trillium/`, versioni intonate su Sol1, corta e «pium»):
  **licenza ignota**, origine prima sconosciuta (remake FL gratuiti). **Carlo ne autorizza esplicitamente l'uso nei suoi
  brani e nel suo sito** (decisione del 13/12/2026, vedi `campioni/pium-trillium/PROVENIENZA.md`); non va nel drum kit da vendere.
- VCSL, VSCO-2 CE, body_percussion: CC0. Surge XT: patch di fabbrica campionate (il suono reso non è coperto dalla GPL).
- **Vietati**: pianoforte Salamander e ogni sorgente CC BY (imporrebbe un credito nel sito); kit scaricati da terzi.

## 9. Come si rende

```sh
cd ~/Desktop/Beat\ Superpersona
node colonna.mjs brani/arena-techno --scena partita              # prova: WAV in resa/arena-techno/partita/, rapporto.md (≈ 1 min)
node colonna.mjs brani/arena-techno --scena stinger              # solo drop / vittoria / sconfitta
node brani/arena-techno/misura.mjs                               # LUFS delle combinazioni come le sente il giocatore
node colonna.mjs brani/arena-techno --scena partita,stinger --uscita "$HOME/Desktop/Roccia Industries/RocciaCards/sorgente/public/audio/arena/techno"
```

`--uscita` scrive `<dir>/colonna/` e `<dir>/colonna.json`: per questo la colonna techno ha la sua cartella `techno/` e non
tocca il manifesto vecchio. `colonna.mjs` accetta anche un **elenco** di casse di riferimento in `sidechain` (una per scena:
si tengono solo quelle già scritte, e la cache di uno strato dipende solo dalla cassa della sua scena).

## 10. Pubblicazione: attenzione

`pubblica.sh` copia nella radice solo `dist/assets` e `dist/index.html`. I file di `public/audio/arena/` (colonna vecchia,
`techno/`, `sfx/`) finiscono in `dist/audio/arena/` ma **non** arrivano nella radice pubblicata. Prima di pubblicare va
copiata la cartella (una riga in `pubblica.sh`, da decidere dalla sessione principale):

```sh
rm -rf audio && cp -R sorgente/dist/audio ./audio
```

## 11. Lavoro rimasto (fase 2)

Cinque agenti in parallelo, ognuno possiede **solo** il suo file di linea (compiti in `Beat Superpersona/brani/arena-techno/compiti/`,
regole comuni in `comune.md`):

| agente | compito | file posseduto |
|---|---|---|
| batteria | cassa (più suoni, non solo Trillium) e polso, variazioni alle battute 8 e 16 | `linee/batteria.json` |
| basso | basso rotolante «vivo ma non guasto» | `linee/basso.json` |
| melodia | gancio del laserone, strati del turno `mio` e `suo` | `linee/melodia.json` |
| atmosfera | aria (anche menu) e pericolo | `linee/atmosfera.json` |
| gesti | stinger drop / vittoria / sconfitta (+ proposta `cambio`) | `linee/gesti.json` |

Poi la sessione principale: una resa finale con `--uscita` (§9), `misura.mjs`, `npx tsc -p tsconfig.app.json --noEmit | grep arena`,
`npx vite build`, prova nel browser, decisione su `pubblica.sh` (§10). Fase successiva facoltativa: la linea `firme`
(14 firme di mazzo, motivi `mf_*` già in partitura; il lettore le suona già se esistono).
