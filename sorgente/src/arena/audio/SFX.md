# Arena · effetti registrati (one-shot)

Libreria di one-shot rese offline, a strati, da **registrazioni vere** (versione 2, 13/12/2026): strumenti acustici
VCSL / VSCO-2 / body_percussion (CC0), registrazioni sul campo di pubblico dominio (NOAA, PMEL, NPS, USGS, NASA) e foley
di pubblico dominio (Wikimedia Commons / PDsounds.org). Il kit SUPERPERSONA hardtekk v2 (sintesi propria) resta solo come
colla col brano, in 6 strati su 330 (v1: 111 su 255); il kick Trillium sta sotto i colpi grossi. Stile: cinema + hard techno, colpi corti e secchi, intonati in **Sol**
dove hanno un'altezza (il lettore li traspone sulla tonica della scena del mazzo, vedi sotto).
La sintesi (`sfx.ts` + `stili/`) resta come ripiego finché i file non sono pronti o se mancano.

## File e caricamento

- `public/audio/arena/sfx/sfx.json` (manifesto: `pacchi` → id, `suoni[id] = { d: durata s, p: 1 se intonato }`)
- `public/audio/arena/sfx/<pacco>/<id>.ogg` (Opus 56 kb/s mono 48 kHz) e `.m4a` (AAC 64 kb/s mono, per Safari).
- Pacchi: `comune` (22 suoni) + uno per stile (`stark`, `hulk`, … 4–6 suoni). Nessun byte prima del primo gesto.
  `sfxBank.ts` scarica `comune` + il pacco dello stile la prima volta che uno stile suona (UI compresa: il primo clic in
  partita porta il mio mazzo); l'avversario arriva al suo primo effetto, che intanto suona con gli strati comuni.
  `preloadSfx(['stark','hulk'])` (esportata da `sfxBank.ts`) li chiede in anticipo: da chiamare a inizio partita con
  il mio stile e quello dell'avversario (in `useArenaAudio.ts`, file del direttore musicale: non ancora fatto).
- Decodifica con un `OfflineAudioContext` proprio (48 kHz): gli AudioBuffer valgono in ogni contesto, la banca non tocca
  `engine.ts`. Memoria: ~3 MB decodificati per `comune`, ~0,5–0,8 MB per pacco di mazzo.

## Come suonano (sfx.ts, stili/*.ts, sfxBank.ts)

- `stili/index.ts` avvolge ogni ricetta: `playKind()` prova `p.samples[kind]` (strati del mazzo, che possono usare anche
  i `c-*`), poi `SBASE[kind]` (pacco comune), e solo se nessuno dei due è pronto la sintesi di sempre (replace/BASE + extra).
  Il motore non cambia: voci (max 14), anti-raffica 70 ms, ducking (`DUCK`), volume Effetti e crush di Ultron restano suoi.
- Strato: `{ id, g, at, rate, rev, min, max }`; `min/max` = soglie di potenza 0..1 (es. danno: `c-impact` < 0,6,
  `c-impact-heavy` 0,6–0,9, `c-lethal` ≥ 0,9). Potenza → guadagno (`gk`) e, sui non intonati, lettura un filo più lenta
  (−5 % al massimo) + ±2 % di variazione casuale; gli intonati si trasportano di −6..+5 semitoni sulla tonica del profilo.
- UI: pick/cancel `c-pick`, drop `c-drop`, deny `c-deny`, button `c-tick`, select `c-card`, flight `c-flight`.
- Il volo della carta (`UI.flight`, culmine del soffio a `FLIGHT_LAND_S` = 0,6 s) è pronto ma **non collegato**: l'etb
  arriva da ArenaFX solo all'atterraggio. Serve in `ArenaFX.tsx` (mossa summon) un `arenaAudio.ui('flight', style)` alla
  partenza del volo, o un evento dedicato ascoltato da `useArenaAudio.ts`.
- Il gesto firma della colonna (BOOM + campana, poi tre colpi di laserone) è del direttore musicale: nessun effetto lo
  ripete; i laserone qui sono colpi singoli lavorati (repulsore, raggio di Doom, teste di HYDRA).

## Loudness e regole

M max = loudness momentanea massima (EBU R128, finestra 400 ms) misurata con ffmpeg `ebur128`; picco vero ≤ −1 dBTP
(clip morbido oltre, al più 5 dB). Bersagli per classe: grande −12, colpo −14, medio −16, morbido −19, UI −23 LUFS.
Code sopra 6 kHz spente 0,1 s dopo il picco della banda alta (`tame_air`): nessuna coda di sibilo; misura in `check.py`
(coda > 6 kHz dopo picco + 0,1 s ≤ −30 dB rispetto al picco del suono, per tutti). Riverbero solo sugli strati intonati.
Durata massima 1,6 s (la voce del motore si stacca a 2,6 s).
Unica eccezione misurata: `kitchen-crack` (0,25 s) arriva a −14,9 invece di −14: è più corto della finestra di 400 ms
del momentaneo e già compresso; resta così (v1: −16,8).

## Studio: la colonna e gli effetti (13/12/2026, solo misure)

Nessuno ha ascoltato: le scelte vengono da misure (`ffmpeg ebur128`, spettro a bande, cromagramma, decadimento) sui file
pubblicati in `public/audio/arena/techno/colonna/` e sugli effetti, prima e dopo.

**La colonna** (128 BPM, Sol minore): il cromagramma degli strati dà Sol, Re, Si♭ in testa (aria, suo, stinger); il gancio
gira su Do-Re-Fa-Sol. Bande della somma in combattimento (aria + polso + basso + cassa + gancio, quota di energia):

| 20–60 | 60–120 | 120–250 | 250–500 | 0,5–1 k | 1–2 k | 2–4 k | 4–8 k | 8–16 k Hz |
|---|---|---|---|---|---|---|---|---|
| −6,9 | −11,9 | −9,2 | −5,7 | −9,8 | −7,8 | −13,6 | −16,3 | −22,3 dB |

- Il **sub (20–60 Hz) è della cassa** (Trillium, −3 dB della sua banda nello strato `cassa`) e del basso; il corpo sta a
  250–500 Hz (archi, pad, gancio); il polso (charleston, clap) sta a 1–2 kHz. Sopra i 2 kHz la colonna è **scura**
  (−14…−22 dB): lo spazio libero per gli effetti è 2–6 kHz.
- Transitori: fattore di cresta 14–20 dB per strato (colpi secchi, poca compressione). Spazio: strati quasi asciutti, l'aria
  e gli stinger hanno coda (−20 dB in 0,9–1,8 s): il riverbero lungo è un fatto della colonna, non degli effetti.
- Timbri firma: kick Trillium, campana FM del drop, laserone (gancio), archi veri VSCO-2, pad Surge.

**Gli effetti di prima** (v1): 111 strati su 255 dal kit SP (sintesi propria). Medi e morbidi molto chiari: 2–8 kHz a
−6…−11 dB (la colonna lì sta a −14…−16): soffi e bip sintetici sopra una base scura, cioè proprio il «troppo sintetico».
I colpi grossi avevano il fondo sul sub (−4 dB a 20–60 Hz), dove già batte la cassa.

**Decisioni** (v2):
- Il corpo di ogni suono è una registrazione vera; il kit SP resta solo come **colla** col brano, basso (−10…−14 dB
  sotto lo strato principale) e in pochi suoni: la campana FM in `c-cast`, `c-resolve`, `c-lifegain` (la stessa campana
  del drop), il laserone in `stark-repulsor` e `doom-blast` (il gancio), l'808 in `c-lifeloss` (il basso).
- Le casse sintetiche (SP2_Kick_*) sono sostituite da una **grancassa vera portata a Sol** (VCSL Bass Drum 1, Fa2 → Sol2,
  accorciata e saturata) e dalla grancassa da concerto (Fa1 → Sol1); il Trillium resta solo sotto i colpi grossi, a −5 dB.
- «Subdrop» e «boom» sintetici → timpano vero che scende col pedale (varispeed, un'ottava) e colpo di cannone (NPS).
- Campane e pium sintetici → glockenspiel, vibrafono (anche con l'archetto), campane tubolari, bicchiere strofinato
  (Re), kalimba, marimba e balafon (VCSL), già in Sol o Re o portati lì: l'altezza resta Sol per il lettore.
- Soffi sintetici → respiro ventoso e passaggio di jet veri; riverso → crescendo vero di piatto sospeso.
- Restano corti (≤ 1,6 s) e asciutti sui non intonati; riverbero solo sugli intonati, come prima.
- Mazzi: Stark idraulica, manopole e fiamma pressurizzata; Hulk cannone, sassi, ghiaccio; Thor tuono vero, frusta,
  scintille; Doom chiavistelli, ante di metallo, gong e organo; Ultron ronzio di rete a 50 Hz (≈ Sol1), condotti d'aria,
  pressa, robottino; Wakanda marimba, balafon, tamburo a fessura; Wanda/Visione bicchieri, vibrafono con l'archetto;
  Hydra trombone vero a tritono, meccanismi d'arma; S.H.I.E.L.D. jet, sparo soffocato, interruttori; Thunderbolts ronzii.

**Dopo** (v2, stesse bande, quota di energia per classe): i colpi (`hit`) hanno lasciato il sub alla cassa della colonna
(20–60 Hz da −3…−5 dB a −10 dB) e mettono il corpo a 60–120 Hz (pelle vera); grandi con un filo meno sub (20–60 Hz da −4 a −6…−8 dB:
cannone e grancassa da concerto al posto di boom e subdrop); medi del comune 2–4 kHz da −11 a −16 dB, morbidi da −9 a −15 dB
(meno «aria» sintetica sopra una base scura); UI dei mazzi passate a 5,5–6 kHz di passa-basso. Altezze: 44 suoni
intonati, la parziale dominante sta su Sol o Re nella maggior parte (`check.py`); quelli che scivolano (glide, cluster
stonati di Wanda, tritono di Hydra) danno altre note per costruzione. Strati SP: 6 su 333.

## Officina

Ricette e attrezzi: `Beat Superpersona/strumenti/sfx-arena/` (`build.py` una funzione per suono, `dsp.py`, `check.py`,
`encode.sh`, `manifest.py`, `table.py`); WAV resi e `meta.json` in `Beat Superpersona/resa/arena-sfx/wav/`.
La versione 1 delle ricette è in `build_v1.py` (stesso posto). Attrezzi nuovi in `build.py`: `grab()` ritaglia l'evento
più forte (o l'n-esimo) da una registrazione lunga, `loudest()` la finestra più piena di un rumore continuo, `kreal()` la
grancassa vera in Sol, `bdeep()` la grancassa da concerto, `tdrop()` il timpano che scende, `swoosh()` il fendente d'aria,
`cresc()` il crescendo di piatto. Ogni foley di Commons ha un ripiego vero già su disco (`has()`), se il file manca.
`render()` porta alla loudness della classe; se i transitori sono troppo di picco comprime rapido (4:1, 0,3 ms) e riprova.

```sh
cd ~/Desktop/Beat\ Superpersona
.venv/bin/python -I strumenti/sfx-arena/build.py [id …]   # WAV 48 kHz + misura/normalizza
.venv/bin/python -I strumenti/sfx-arena/check.py          # code acute, intonazione, regole (loudness, picco, durata), strati SP
zsh strumenti/sfx-arena/encode.sh                          # ogg + m4a in public/audio/arena/sfx/
.venv/bin/python -I strumenti/sfx-arena/manifest.py        # sfx.json
```

## Licenze

Tutto ciò che è pubblicato è CC0, pubblico dominio o materiale dell'autore: nessun credito dovuto.
- Kit SP-hardtekk-v2 (`drumkit/`): sintesi propria dell'autore. Surge (`campioni/surge/`): note rese dall'autore.
- Kick e pium Trillium (`campioni/pium-trillium/`): licenza d'origine non nota, uso **autorizzato esplicitamente dall'autore**.
- VCSL, VSCO-2 CE, body_percussion: CC0 1.0 (`campioni/LICENZE.md`).
  VCSL: il 13/12/2026 lo sparse checkout di `campioni/vcsl/` (stesso repository CC0) è stato esteso a campane tubolari,
  glockenspiel, vibrafono, marimba, balafon, tamburo a fessura, blocco di legno, frusta, triangoli, piatto sospeso, gong 1,
  bicchieri, kalimba, ocean drum, grancassa 2, didgeridoo, mark tree, cimbalini.
- NOAA / PMEL (calving A53, bloop, capodoglio, foca), NPS (bisonti, alligatore, fumarola), USGS (lago di lava),
  NASA (terremoto su Marte, Juno-Ganimede): pubblico dominio, opere del governo USA (`suoni/sorgenti/provenienza.json`).
- **Nuovi (13/12/2026)**, tutti in `suoni/sorgenti/provenienza.json` con URL e licenza:
  - `suoni/sorgenti/nps-galleria/`: NPS Sound Gallery (tuono, tuono a Yellowstone, cannone, moschetto, jet, motosega,
    battaglia), credito «NPS», pubblico dominio (opere del governo USA).
  - `suoni/sorgenti/commons-pd/`: foley di Wikimedia Commons marcati **Public domain** (`License: pd`, quasi tutti della
    categoria PDsounds.org, PD-author: stephan, gregoryweir, stilgar, hugh, hokuspokus, natalie; più `MainsBrum50Hz` di
    Julo e `Peitschen` di Basel), controllati file per file dall'API di Commons prima di scaricare.
- **Esclusi**: Salamander (CC BY), AWI e coro gregoriano (CC BY), risposte OpenAIR (CC BY) e Voxengo, SampleRadar
  (vietato ridistribuire), le registrazioni NASA con crediti di partner esteri (SuperCam: LANL/CNES/…) o solo
  JPL-Caltech: nessuno di questi entra nei file.

## Elenco (♪ = intonato in Sol, trasposto alla tonica del mazzo)

Totale 93 suoni: 515 kB ogg · 635 kB m4a (v1: 509 / 631 kB). Id, pacchi e intonati (`p`) identici alla v1: `sfx.json`
e lettore non cambiano.
**comune** — 118 kB ogg · 143 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `c-impact-heavy` | colpo pesante: cannone (NPS) + grancassa da concerto e orchestrale + sassi + piatto scuro + crepa di ghiaccio; Trillium sotto | 1.20 | -12.0 | -1.2 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); assorted-gravel-rock-and-stones.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); bassdrum_hit_ff.wav (VCSL CC0); bdrum_fff_1.wav (VSCO-2 CE CC0); cymbal_crash1_ff2.wav (VCSL CC0); kick_trillium_Sol1.wav (Trillium (ok dell'autore)); nps-cannone.mp3 (pubblico dominio (NPS)); pmel-calving-A53-x3.wav (pubblico dominio (gov. USA)) |
| `c-impact` | colpo medio: grancassa vera in Sol + rullante e clap (VCSL) + petto (body); Trillium corto sotto | 0.50 | -13.9 | -1.6 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); Clap_rr2.wav (VCSL CC0); Snare2_HitNS_v4_rr1_Mid.wav (VCSL CC0); chestthump_l_vl2_rr1.wav (body_percussion CC0); kick_trillium_corto_Sol1.wav (Trillium (ok dell'autore)) |
| `c-whoosh` | fendente d'aria: respiro ventoso (PD) + passaggio di jet (NPS), tagliati sul culmine | 0.34 | -15.9 | -1.4 | nps-jet.mp3 (pubblico dominio (NPS)); windy-breath.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `c-flight` | volo della carta: soffio vero che arriva a terra dopo 0,6 s, fruscio di pagine (PD), tonfo morbido | 0.93 | -19.0 | -3.7 | HDrumL_HitMuted_v2_rr1_Sum.wav (VCSL CC0); book-paper-pages-assorted.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); chestthump_l_vl1_rr1.wav (body_percussion CC0); nps-jet.mp3 (pubblico dominio (NPS)); windy-breath.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `c-land` | terra: tamburo a cornice smorzato + passo (body) + sassi veri (PD) e lava (USGS) | 0.45 | -16.1 | -1.2 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); HDrumL_HitMuted_v3_rr1_Sum.wav (VCSL CC0); assorted-gravel-rock-and-stones.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); stomp_l_vl1_rr1.wav (body_percussion CC0); usgs-lago-di-lava-halemaumau.mp3 (pubblico dominio (gov. USA)) |
| `c-card` | carta che schiocca: pagina vera (PD) + cabasa + clap di dita, passa-alto | 0.16 | -23.0 | -4.5 | Cabasa1_Hit_rr1_Mid.wav (VCSL CC0); book-paper-pages-assorted.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); fingerclap_vl1_rr1.wav (body_percussion CC0) |
| `c-tick` | pulsante: blocco di legno + legnetti | 0.09 | -23.0 | -2.9 | Claves1_Hit_v1_rr1_Mid.wav (VCSL CC0); wood_click_mp.wav (VCSL CC0) |
| `c-pick` ♪ | prendi la carta: marimba vera in Sol, corta e acuta | 0.08 | -23.0 | -6.5 | Marimba_hit_Outrigger_G4_loud_01.wav (VCSL CC0); wood_click_pp_rr1.wav (VCSL CC0) |
| `c-drop` | posa: petto (body) + carta posata (PD) + legno | 0.18 | -23.0 | -4.1 | book-paper-pages-assorted.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); chestthump_l_vl1_rr2.wav (body_percussion CC0); wood_click_mp.wav (VCSL CC0) |
| `c-deny` | rifiuto: due colpi di tamburo a fessura (legno, grave) | 0.24 | -23.0 | -5.1 | LogDrumLo_MedM_v2_rr1_Sum.wav (VCSL CC0) |
| `c-cast` ♪ | lancio: piatto sospeso vero che cresce + campana tubolare in Sol + glockenspiel; campana del kit come colla | 1.28 | -16.0 | -4.4 | SP_Campana_fm_G4.wav (kit SP (sintesi propria)); chimes_G#3_ff_rr1.wav (VCSL CC0); glock_medium_G5_01.wav (VCSL CC0); susCymb1_cresc_1.5s.wav (VCSL CC0) |
| `c-resolve` ♪ | risolve: vibrafono e glockenspiel veri Sol-Re-Sol in arpeggio, aria; campana del kit come colla | 0.90 | -19.0 | -7.9 | SP_Campana_fm_G4.wav (kit SP (sintesi propria)); Vibes_hard_D4_v3_rr1_Main.wav (VCSL CC0); Vibes_hard_G3_v3_rr1_Main.wav (VCSL CC0); glock_medium_G4_01.wav (VCSL CC0) |
| `c-countered` | neutralizzata: gong strisciato (VSCO-2) che precipita e si strozza + gong soffocato + grancassa vera + timpano | 0.63 | -14.1 | -1.2 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); Timpani1_Hit_v3_rr1_Sum.wav (VSCO-2 CE CC0); gong_scrape_1.wav (VSCO-2 CE CC0); gong_smack_1.wav (VSCO-2 CE CC0) |
| `c-die` | muore: timpano che crolla di un'ottava + guiro che si sbriciola + sassi (PD) + rombo di ghiaccio (NOAA) | 0.95 | -16.0 | -4.9 | Guiro_Fast_rr1_Mid.wav (VCSL CC0); Timpani1_Hit_v3_rr1_Sum.wav (VSCO-2 CE CC0); assorted-gravel-rock-and-stones.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); pmel-calving-A53-x3.wav (pubblico dominio (gov. USA)) |
| `c-exile` ♪ | esilio: respiro rovesciato che risucchia + bicchiere strofinato (Re) che sale + glockenspiel | 1.14 | -16.0 | -1.4 | glass4_D5_Fast_1_Main.wav (VCSL CC0); glock_medium_G5_01.wav (VCSL CC0); nps-jet.mp3 (pubblico dominio (NPS)); windy-breath.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `c-lifegain` ♪ | vita: vibrafono e glockenspiel veri Sol-Re-Sol-Re in salita, violoncelli (cielo) | 1.03 | -19.0 | -9.6 | SP_Campana_fm_G4.wav (kit SP (sintesi propria)); Vibes_hard_D4_v3_rr1_Main.wav (VCSL CC0); Vibes_hard_G3_v3_rr1_Main.wav (VCSL CC0); glock_medium_C5_01.wav (VCSL CC0); glock_medium_G4_01.wav (VCSL CC0); susvib_G3_v3_1.wav (VSCO-2 CE CC0) |
| `c-lifeloss` ♪ | vita persa: timpano in Sol con tremolo + violoncelli in tremolo (Sol1) + petto; 808 del kit sotto come colla | 0.60 | -15.9 | -1.7 | SP2_Bass_808_Sol1.wav (kit SP (sintesi propria)); Timpani2_Hit_v3_rr1_Sum.wav (VSCO-2 CE CC0); chestthump_l_vl2_rr2.wav (body_percussion CC0); trem_G1_v2_1.wav (VSCO-2 CE CC0) |
| `c-reveal` ♪ | rivela: vibrafono con l'archetto (Sol) che si apre + bicchiere (Re) + glockenspiel | 1.18 | -19.0 | -9.9 | Vibes_bowed_G3_rr1_Main.wav (VCSL CC0); glass4_D5_Fast_1_Main.wav (VCSL CC0); glock_soft_G5_01.wav (VCSL CC0) |
| `c-token` ♪ | pedina: kalimba vera (Fa# → Sol) + schiocco di dita | 0.43 | -23.0 | -7.9 | Mbira6_Normal_MainSpirit_F#4_k14_vl3_rr2.wav (VCSL CC0); snap_l_rr1.wav (body_percussion CC0) |
| `c-counter` ♪ | segnalino: kalimba vera in Re, breve, + legno | 0.25 | -23.0 | -6.8 | Mbira6_Normal_MainSpirit_F#4_k14_vl3_rr2.wav (VCSL CC0); wood_click_pp_rr2.wav (VCSL CC0) |
| `c-block` | blocco: incudine + tamburo di freno + metallo che cade (PD) + grancassa vera + petto | 0.45 | -14.4 | -1.1 | Anvil_Hit1_v3_rr1_Mid.wav (VCSL CC0); BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); BrakeDrum1_Hammer_v3_rr1_Mid.wav (VCSL CC0); chestthump_l_vl2_rr3.wav (body_percussion CC0); metal-drop-thump.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `c-lethal` | colpo letale: Trillium + cannone (NPS) + timpano che crolla + crollo di ghiaccio + tuono (NPS), saturo (danno >= 0,9) | 1.30 | -12.0 | -2.1 | Timpani1_Hit_v3_rr1_Sum.wav (VSCO-2 CE CC0); bassdrum_hit_ff.wav (VCSL CC0); bdrum_fff_1.wav (VSCO-2 CE CC0); kick_trillium_Sol1.wav (Trillium (ok dell'autore)); nps-cannone.mp3 (pubblico dominio (NPS)); nps-tuono.mp3 (pubblico dominio (NPS)); pmel-calving-A53-x3.wav (pubblico dominio (gov. USA)) |

**stark** — 24 kB ogg · 29 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `stark-charge` ♪ | repulsore che si carica: pistone idraulico (PD) e fischio di sirena (VCSL) in salita + bicchiere, scatto di metallo | 0.48 | -19.0 | -5.9 | Main_SirenWhistle-005.wav (VCSL CC0); glass4_D5_Fast_1_Main.wav (VCSL CC0); hydraulic-lift-pushing-up.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); metal-rotary-knob.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `stark-repulsor` ♪ | colpo di repulsore: getto di fiamma pressurizzata (PD) + aria compressa (PD) + gabbia di metallo + cassa; laserone come colla | 0.45 | -13.9 | -1.2 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); SP_Laserone_stab-duro_G4.wav (kit SP (sintesi propria)); air-duster-short.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); glock_loud_G5_01.wav (VCSL CC0); hitting-a-wire-cage.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); pressurized-fire.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `stark-servo` | servomotore dell'armatura: pistone idraulico (PD) accelerato + manopola di metallo che scatta (PD) + cricchetto + chiusura | 0.45 | -19.0 | -4.8 | BrakeDrum1_Hammer_v1_rr1_Mid.wav (VCSL CC0); Ratchet1_Slow_rr1_Mid.wav (VCSL CC0); hydraulic-lift-pushing-up.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); metal-rotary-knob.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `stark-hud` ♪ | HUD: doppio bip di glockenspiel vero (Re, Sol) | 0.17 | -23.0 | -11.1 | glock_medium_C5_01.wav (VCSL CC0); glock_soft_G5_01.wav (VCSL CC0) |
| `stark-shield` ♪ | scudo d'energia: vibrafono con l'archetto e bicchiere con sfarfallio a 32 Hz + tamburo di freno strofinato | 0.70 | -16.0 | -6.9 | BrakeDrum2_Bowed_rr1_Mid.wav (VCSL CC0); Vibes_bowed_G3_rr1_Main.wav (VCSL CC0); glass4_D5_Fast_1_Main.wav (VCSL CC0); wood_click_mp.wav (VCSL CC0) |
| `stark-armor` ♪ | l'armatura incassa: incudine e tamburo di freno intonati + anta di metallo (PD) + grancassa vera | 0.50 | -14.3 | -1.1 | Anvil_Hit2_v3_rr1_Mid.wav (VCSL CC0); BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); BrakeDrum2_Hammer3_v3_rr1_Mid.wav (VCSL CC0); metal-cabinet-door-jarring.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |

**hulk** — 40 kB ogg · 48 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `hulk-smash` | HULK SPACCA: cannone (NPS) + grancasse + timpano + crollo di ghiaccio (NOAA) + sassi (PD) + piatto, saturo; Trillium sotto | 1.40 | -12.0 | -3.4 | Timpani5_Hit_v4_rr1_Sum.wav (VSCO-2 CE CC0); assorted-gravel-rock-and-stones.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); bassdrum_hit_ff.wav (VCSL CC0); bdrum_fff_2.wav (VSCO-2 CE CC0); cymbal_crash1_ff3.wav (VCSL CC0); kick_trillium_Sol1.wav (Trillium (ok dell'autore)); nps-cannone.mp3 (pubblico dominio (NPS)); pmel-bloop-x16.wav (pubblico dominio (gov. USA)); pmel-calving-A53-x3.wav (pubblico dominio (gov. USA)) |
| `hulk-roar` | ruggito: bisonte in calore (NPS) + foca (NOAA) + alligatore (NPS) più gravi, saturi | 1.25 | -14.0 | -5.3 | noaa-foca-comune-ruggito.wav (pubblico dominio (gov. USA)); nps-alligatore.mp3 (pubblico dominio (gov. USA)); nps-bisonti-in-calore.mp3 (pubblico dominio (gov. USA)) |
| `hulk-stomp` | passo che fa tremare: piede (body) + grancassa smorzata + terremoto su Marte (NASA) + sassi (PD) + timpano che scende | 0.80 | -14.0 | -2.3 | Timpani1_Hit_v3_rr1_Sum.wav (VSCO-2 CE CC0); assorted-gravel-rock-and-stones.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); bdrum_muted_fff_1.wav (VSCO-2 CE CC0); nasa-terremoto-su-marte.wav (pubblico dominio (gov. USA)); stomp_l_vl1_rr2.wav (body_percussion CC0) |
| `hulk-rubble` | macerie: sassi e ghiaia veri (PD) + crollo di ghiaccio (NOAA) + lava (USGS) | 1.00 | -16.0 | -9.2 | assorted-gravel-rock-and-stones.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); bdrum_ff_1.wav (VSCO-2 CE CC0); pmel-calving-A53-x3.wav (pubblico dominio (gov. USA)); usgs-lago-di-lava-halemaumau.mp3 (pubblico dominio (gov. USA)) |
| `hulk-grunt` | sbuffo: bisonte (NPS) breve e grave | 0.60 | -16.0 | -6.4 | nps-bisonti-in-calore.mp3 (pubblico dominio (gov. USA)) |

**thor** — 30 kB ogg · 40 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `thor-thunder` | tuono vero (NPS) + crollo di ghiaccio (NOAA) + cannone (NPS) + piatto, saturo | 1.60 | -12.0 | -3.2 | bassdrum_hit_ff.wav (VCSL CC0); cymbal_crash1_ff3.wav (VCSL CC0); nps-cannone.mp3 (pubblico dominio (NPS)); nps-tuono.mp3 (pubblico dominio (NPS)); pmel-calving-A53-x3.wav (pubblico dominio (gov. USA)) |
| `thor-lightning` | fulmine: frusta d'orchestra (VCSL) e schiocchi di frusta veri (PD) + crepa del tuono (NPS) + clic di capodoglio (NOAA) + rullante e clap (VCSL) | 0.35 | -14.0 | -1.9 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); Clap_rr3.wav (VCSL CC0); Snare2_HitSN_v7_rr1_Mid.wav (VCSL CC0); noaa-capodoglio-click.mp3 (pubblico dominio (gov. USA)); nps-tuono.mp3 (pubblico dominio (NPS)); peitschen.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); slapstick_rr1.wav (VCSL CC0) |
| `thor-hammer` ♪ | Mjolnir: incudine intonata + timpano + cannone (NPS) + grancassa; Trillium sotto | 0.90 | -12.0 | -1.1 | Anvil_Hit3_v3_rr1_Mid.wav (VCSL CC0); Timpani4_Hit_v4_rr1_Sum.wav (VSCO-2 CE CC0); bassdrum_hit_ff.wav (VCSL CC0); kick_trillium_Sol1.wav (Trillium (ok dell'autore)); nps-cannone.mp3 (pubblico dominio (NPS)) |
| `thor-crackle` | carica elettrica: ronzio elettrico (PD) + scintille di pietra focaia (PD) + clic di capodoglio (NOAA) | 0.39 | -19.0 | -12.1 | aggressive-electric-buzzing.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); flintstone.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); noaa-capodoglio-click.mp3 (pubblico dominio (gov. USA)) |
| `thor-throw` | lancio del martello: passaggio di jet (NPS) rallentato + soffio grave, colpo di legno all'arrivo | 0.90 | -16.0 | -3.7 | LogDrumLo_MedM_v3_rr1_Sum.wav (VCSL CC0); nps-jet.mp3 (pubblico dominio (NPS)); windy-breath.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |

**doom** — 40 kB ogg · 50 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `doom-gong` ♪ | gong (VSCO-2) intonato + pedale d'organo (VSCO-2) | 1.60 | -16.0 | -5.0 | Rode_Pedal_07.wav (VSCO-2 CE CC0); gong_hit_ff.wav (VSCO-2 CE CC0) |
| `doom-organ` ♪ | accordo d'organo frigio (Sol-La bem.-Re) dal pedale VSCO-2, che si gonfia | 1.27 | -16.0 | -4.5 | Rode_Pedal_07.wav (VSCO-2 CE CC0) |
| `doom-armor` | armatura di ferro: incudine grave + chiavistello arrugginito e anta di metallo (PD) + tamburo di freno + grancassa vera | 0.50 | -14.1 | -1.1 | Anvil_Hit2_v3_rr1_Mid.wav (VCSL CC0); BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); BrakeDrum1_Hammer_v3_rr1_Mid.wav (VCSL CC0); Ratchet2_Crank_v1_rr1_Mid.wav (VCSL CC0); metal-cabinet-door-jarring.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); rusty-metal-door-clasp.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `doom-hex` ♪ | magia nera: gong strisciato rovesciato + Juno-Ganimede (NASA) grave + organo | 1.40 | -16.0 | -4.9 | Rode_Pedal_07.wav (VSCO-2 CE CC0); gong_scrape_2.wav (VSCO-2 CE CC0); nasa-juno-ganimede.wav (pubblico dominio (gov. USA)) |
| `doom-blast` ♪ | raggio verde: fiamma pressurizzata (PD) grave e satura + gong schiaffo + organo (VSCO-2) + Trillium; laserone come colla | 0.60 | -13.9 | -1.4 | Rode_Pedal_07.wav (VSCO-2 CE CC0); SP_Laserone_stab-duro_G4.wav (kit SP (sintesi propria)); gong_smack_low_1.wav (VSCO-2 CE CC0); kick_trillium_Sol1.wav (Trillium (ok dell'autore)); pressurized-fire.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |

**thanos** — 41 kB ogg · 51 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `thanos-snap` ♪ | lo schiocco: due schiocchi di dita (body percussion) + silenzio + timpano che crolla + campana tubolare e glockenspiel (gemme) | 1.50 | -14.0 | -1.3 | Timpani1_Hit_v3_rr1_Sum.wav (VSCO-2 CE CC0); bassdrum_hit_ff.wav (VCSL CC0); chimes_D4_ff_rr2.wav (VCSL CC0); glock_medium_G5_01.wav (VCSL CC0); snap_l_rr1.wav (body_percussion CC0); snap_l_rr2.wav (body_percussion CC0) |
| `thanos-gem` ♪ | gemma dell'infinito: grappolo di glockenspiel, vibrafono e bicchiere veri in Sol con vibrazione + Juno (NASA) | 1.15 | -19.0 | -7.3 | Vibes_hard_D4_v3_rr1_Main.wav (VCSL CC0); glass4_D5_Fast_1_Main.wav (VCSL CC0); glock_medium_C5_01.wav (VCSL CC0); glock_medium_G4_01.wav (VCSL CC0); nasa-juno-ganimede.wav (pubblico dominio (gov. USA)) |
| `thanos-sub` | il Titano: timpano che crolla + terremoto su Marte (NASA) + grancassa da concerto + cannone (NPS) | 1.20 | -14.0 | -4.4 | Timpani1_Hit_v3_rr1_Sum.wav (VSCO-2 CE CC0); bassdrum_hit_ff.wav (VCSL CC0); bdrum_fff_1.wav (VSCO-2 CE CC0); nasa-terremoto-su-marte.wav (pubblico dominio (gov. USA)); nps-cannone.mp3 (pubblico dominio (NPS)) |
| `thanos-dust` | polvere: cabasa strofinata + guiro lento + pagine che si sbriciolano (PD), scuro (cenere) | 0.77 | -19.0 | -7.0 | Cabasa1_Rub_v1_rr1_Mid.wav (VCSL CC0); Guiro_Slow_rr2_Mid.wav (VCSL CC0); book-paper-pages-assorted.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `thanos-punch` | pugno del Titano: petto (body) + grancasse + cannone (NPS); Trillium sotto | 0.80 | -12.0 | -1.4 | bassdrum_hit_ff.wav (VCSL CC0); bdrum_fff_2.wav (VSCO-2 CE CC0); chestthump_l_vl2_rr1.wav (body_percussion CC0); kick_trillium_Sol1.wav (Trillium (ok dell'autore)); nps-cannone.mp3 (pubblico dominio (NPS)) |

**ultron** — 20 kB ogg · 25 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `ultron-metal` ♪ | metallo: tamburo di freno sospeso + incudine + gabbia di metallo (PD), intonati, schiacciati | 0.51 | -14.3 | -1.1 | Anvil_Hit1_v2_rr1_Mid.wav (VCSL CC0); BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); BrakeDrum2_Susp_v2_rr1_Mid.wav (VCSL CC0); hitting-a-wire-cage.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `ultron-glitch` ♪ | glitch: ronzio elettrico e robottino (PD) a scatti, intonati in Sol, bitcrush e sample-and-hold | 0.28 | -15.9 | -1.6 | aggressive-electric-buzzing.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); little-robot-buzzing.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `ultron-data` ♪ | raffica di dati: glockenspiel vero in trentaduesimi (Sol) + interruttori (PD), crush | 0.28 | -19.0 | -8.1 | clickick-switch.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); glock_soft_G4_01.wav (VCSL CC0) |
| `ultron-drone` ♪ | drone che si accende: ronzio di rete a 50 Hz (≈ Sol1, PD) + condotti d'aria di sala macchine (PD) + violoncelli, velocità che sale, crush | 0.82 | -16.0 | -2.3 | alien-machine-room-air-ducts.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); mainsbrum50hz.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); trem_G1_v2_1.wav (VSCO-2 CE CC0) |
| `ultron-hit` | colpo di macchina: pressa (PD) + grancassa vera + incudine + clap (VCSL) schiacciati | 0.45 | -14.0 | -1.1 | Anvil_Hit3_v2_rr1_Mid.wav (VCSL CC0); BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); Clap_rr4.wav (VCSL CC0); stomping-machine.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |

**cap** — 24 kB ogg · 33 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `cap-shield` ♪ | lo scudo che canta: tamburo di freno sospeso + agogo + campanaccio (VCSL) intonati Sol/Re | 0.83 | -15.8 | -1.3 | Agogo_Low_v2_rr1_Mid.wav (VCSL CC0); BrakeDrum1_Susp_v3_rr1_Mid.wav (VCSL CC0); Cowbell1_Hit_v3_rr1_Mid.wav (VCSL CC0) |
| `cap-throw` ♪ | lancio dello scudo: soffio vero a passaggio + anello breve all'arrivo | 0.67 | -16.1 | -1.1 | Agogo_Low_v2_rr1_Mid.wav (VCSL CC0); BrakeDrum1_Susp_v3_rr1_Mid.wav (VCSL CC0); Cowbell1_Hit_v3_rr1_Mid.wav (VCSL CC0); nps-jet.mp3 (pubblico dominio (NPS)); windy-breath.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `cap-snare` | rullante da parata (VCSL) con rullo breve | 0.39 | -16.0 | -1.7 | Snare2_HitNS_v5_rr1_Mid.wav (VCSL CC0) |
| `cap-block` ♪ | lo scudo para: anello + incudine + piatto corto + grancassa vera | 0.72 | -14.0 | -1.3 | Agogo_Low_v2_rr1_Mid.wav (VCSL CC0); Anvil_Hit1_v3_rr1_Mid.wav (VCSL CC0); BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); BrakeDrum1_Susp_v3_rr1_Mid.wav (VCSL CC0); Cowbell1_Hit_v3_rr1_Mid.wav (VCSL CC0); cymbal_crash1_mf2.wav (VCSL CC0) |
| `cap-wings` | ali (Falcon): respiro ventoso (PD) e jet (NPS), gravi e larghi | 0.70 | -19.0 | -5.9 | nps-jet.mp3 (pubblico dominio (NPS)); windy-breath.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |

**wakanda** — 30 kB ogg · 40 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `wakanda-vibranium` ♪ | vibranio: gong leggero rovesciato (assorbe) e rilasciato + conga + tamburo a fessura + grancassa vera | 1.19 | -14.3 | -1.2 | Conga_HitFM_v2_rr1_Sum.wav (VCSL CC0); LogDrumLo_MedM_v3_rr1_Sum.wav (VCSL CC0); bassdrum_hit_ff.wav (VCSL CC0); hit_light2.mp3 (VCSL CC0) |
| `wakanda-drum` | tamburo parlante: conga con la pelle che sale (varispeed) + tamburo a cornice | 0.50 | -15.9 | -1.5 | Conga_HitN_v2_rr1_Sum.wav (VCSL CC0); HDrumL_Hit_v2_rr1_Sum.wav (VCSL CC0) |
| `wakanda-marimba` ♪ | marimba e balafon veri (VCSL) Sol-Re, legno e zucche | 0.60 | -19.0 | -7.2 | EthnicXylo_hardM_C4_vl3_rr1_Mid.wav (VCSL CC0); Marimba_hit_Outrigger_G2_loud_01.wav (VCSL CC0); Marimba_hit_Outrigger_G4_med_01.wav (VCSL CC0) |
| `wakanda-claw` | artigli: soffio vero corto + guiro veloce acuto + schiocco | 0.98 | -15.8 | -1.4 | Guiro_Fast_rr1_Mid.wav (VCSL CC0); nps-jet.mp3 (pubblico dominio (NPS)); snap_l_rr2.wav (body_percussion CC0); windy-breath.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `wakanda-roar` | pantera: alligatore (NPS) e foca (NOAA) più acuti, ringhio | 0.89 | -14.0 | -7.6 | noaa-foca-comune-ruggito.wav (pubblico dominio (gov. USA)); nps-alligatore.mp3 (pubblico dominio (gov. USA)) |

**quantum** — 22 kB ogg · 29 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `quantum-shrink` ♪ | rimpicciolisce: kalimba e soffio veri a nastro che accelerano ×4 | 0.40 | -16.0 | -4.2 | Mbira6_Normal_MainSpirit_F#4_k14_vl3_rr2.wav (VCSL CC0); nps-jet.mp3 (pubblico dominio (NPS)); windy-breath.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `quantum-grow` ♪ | ingrandisce: marimba e soffio veri che rallentano fino al grave + grancasse | 0.57 | -14.0 | -2.5 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); Marimba_hit_Outrigger_G4_loud_01.wav (VCSL CC0); bassdrum_hit_ff.wav (VCSL CC0); nps-jet.mp3 (pubblico dominio (NPS)); windy-breath.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `quantum-bubble` ♪ | bolle quantiche: kalimba e glockenspiel veri in salita, brevi | 0.31 | -23.0 | -11.4 | Mbira6_Normal_MainSpirit_F#4_k14_vl3_rr2.wav (VCSL CC0); glock_soft_G5_01.wav (VCSL CC0) |
| `quantum-ants` | le formiche: guiro e cricchetto velocissimi, acuti | 0.35 | -19.0 | -3.5 | Guiro_Fast_rr1_Mid.wav (VCSL CC0); Ratchet1_Fast_rr1_Mid.wav (VCSL CC0) |
| `quantum-realm` ♪ | regno quantico: Juno-Ganimede (NASA) + respiro rovesciato + glockenspiel | 1.18 | -19.0 | -6.0 | glock_soft_G5_01.wav (VCSL CC0); nasa-juno-ganimede.wav (pubblico dominio (gov. USA)); nps-jet.mp3 (pubblico dominio (NPS)); windy-breath.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |

**witch** — 36 kB ogg · 39 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `witch-chaos` ♪ | magia del caos: flessatono (VCSL) + bicchiere, glockenspiel e vibrafono stonati in chorus + Juno (NASA) | 1.36 | -16.0 | -3.8 | Vibes_hard_D4_v3_rr1_Main.wav (VCSL CC0); flexatone_fast.wav (VCSL CC0); glass4_D5_Fast_1_Main.wav (VCSL CC0); glock_medium_G4_01.wav (VCSL CC0); nasa-juno-ganimede.wav (pubblico dominio (gov. USA)) |
| `witch-hex` ♪ | maleficio: campana tubolare e vibrafono rovesciati che salgono + bicchiere + flessatono rapido | 1.31 | -19.0 | -11.7 | Vibes_hard_D4_v3_rr1_Main.wav (VCSL CC0); chimes_G#3_ff_rr1.wav (VCSL CC0); flexatone1.wav (VCSL CC0); glass4_D5_Fast_1_Decay.wav (VCSL CC0) |
| `witch-burst` ♪ | esplosione esadecimale: bicchiere colpito (PD) + gong schiaffo in chorus + piatto in crescendo + grancassa vera | 0.56 | -13.8 | -1.4 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); binging-glass.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); gong_smack_2.wav (VSCO-2 CE CC0); susCymb1_cresc_1.5s.wav (VCSL CC0) |
| `witch-vision` ♪ | Visione: raggio dalla gemma, vibrafono con l'archetto (Re) + bicchiere + violoncelli | 1.00 | -19.0 | -10.7 | Vibes_bowed_D4_rr1_Main.wav (VCSL CC0); glass4_D5_Fast_1_Main.wav (VCSL CC0); susvib_G3_v3_1.wav (VSCO-2 CE CC0) |

**kitchen** — 24 kB ogg · 31 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `kitchen-punch` | pugno: pancia (body percussion) + grancassa vera corta + clap (VCSL), secco | 0.30 | -14.0 | -1.4 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); Clap_rr5.wav (VCSL CC0); bellycenter_l_vl2_rr2.wav (body_percussion CC0); chestthump_l_vl2_rr2.wav (body_percussion CC0) |
| `kitchen-punch2` | gancio: fianco (body percussion) + tallone + grancassa vera | 0.30 | -14.5 | -1.1 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); bellyside_r_vl2_rr3.wav (body_percussion CC0); stomp_l_vl1_rr1.wav (body_percussion CC0) |
| `kitchen-club` | bastone di Daredevil: soffio vero corto + legno colpito (PD) + legnetti + bordo del tom | 0.26 | -16.2 | -1.2 | Claves1_Hit_v3_rr1_Mid.wav (VCSL CC0); TomH_rimS_v2_rr1_Mid.wav (VCSL CC0); hitting-wooden-pole.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); nps-jet.mp3 (pubblico dominio (NPS)); windy-breath.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `kitchen-siren` ♪ | sirena lontana: sirena a fischio (VCSL) filtrata, lontana nel vicolo | 1.60 | -19.0 | -10.4 | Main_SirenWhistle-009.wav (VCSL CC0) |
| `kitchen-snare` | rullante boom-bap lo-fi: rullante + clap (VCSL), crush leggero | 0.30 | -16.0 | -1.5 | Clap_rr6.wav (VCSL CC0); Snare2_HitNS_v4_rr1_Mid.wav (VCSL CC0) |
| `kitchen-crack` | osso che cede: ossa e legno che si spezzano (PD) + guiro colpito + legnetti gravi + schiocco | 0.25 | -14.9 | -1.1 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); Claves1_Hit_v2_rr1_Mid.wav (VCSL CC0); Guiro_Hit_rr1_Mid.wav (VCSL CC0); bones-breaking-wood-fire-ice-crackling.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); snap_l_rr2.wav (body_percussion CC0) |

**hydra** — 21 kB ogg · 28 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `hydra-march` | colpo di marcia: rullante militare (VCSL) + grancassa orchestrale + clap (VCSL) | 0.50 | -14.0 | -2.3 | Clap_rr1.wav (VCSL CC0); Snare2_HitNS_v5_rr2_Mid.wav (VCSL CC0); bdrum_ff_1.wav (VSCO-2 CE CC0) |
| `hydra-hiss` | sibilo di serpente: fumarola (NPS) + acqua che sfrigola sulle pietre calde (PD), filtrati e brevi | 0.42 | -19.0 | -6.4 | nps-fumarole.mp3 (pubblico dominio (gov. USA)); water-vaporizing-on-hot-stones.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `hydra-cock` | armi in pugno: meccanismi d'arma (PD) + cricchetto (VCSL) + tamburo di freno, scatto metallico | 0.30 | -16.0 | -1.1 | BrakeDrum2_Hammer1_v1_rr1_Mid.wav (VCSL CC0); Ratchet2_Crank_v1_rr2_Mid.wav (VCSL CC0); metal-legs-guns-and-gizmos.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `hydra-tank` | macchina da guerra: pressa (PD) + lava (USGS) e terremoto (NASA) gravi + grancassa | 1.00 | -14.0 | -3.6 | bdrum_muted_fff_2.wav (VSCO-2 CE CC0); nasa-terremoto-su-marte.wav (pubblico dominio (gov. USA)); stomping-machine.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); usgs-lago-di-lava-halemaumau.mp3 (pubblico dominio (gov. USA)) |
| `hydra-heads` ♪ | «ne crescono due»: due colpi di trombone tenore (VSCO-2) a tritono (Sol, Do#), saturi + grancassa vera | 0.50 | -14.0 | -1.3 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); tenortbn_sus_D2_v3_1.wav (VSCO-2 CE CC0) |

**shield** — 23 kB ogg · 28 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `shield-sonar` ♪ | sonar: vibrafono vero (Re) con eco + clic di capodoglio (NOAA) | 1.21 | -19.0 | -10.8 | Vibes_hard_D4_v3_rr1_Main.wav (VCSL CC0); noaa-capodoglio-click.mp3 (pubblico dominio (gov. USA)) |
| `shield-radio` ♪ | radio: due bip di glockenspiel a banda stretta + interruttore (PD), crush | 0.13 | -23.0 | -9.8 | clickick-switch.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); glock_soft_G4_01.wav (VCSL CC0) |
| `shield-shutter` | otturatore: interruttore vero (PD) + legnetti + cabasa | 0.14 | -22.8 | -1.5 | Cabasa1_Hit_rr2_Mid.wav (VCSL CC0); Claves1_Hit_v1_rr1_Mid.wav (VCSL CC0); clickick-switch.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `shield-silenced` | colpo silenziato: sparo di moschetto vero (NPS) soffocato + grancassa corta + schiaffo (body) | 0.30 | -15.9 | -1.4 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); cheek_lout_rr1.wav (body_percussion CC0); nps-moschetto.mp3 (pubblico dominio (NPS)) |
| `shield-jet` | Quinjet: passaggio di jet vero (NPS) + Juno (NASA) a nastro | 0.97 | -16.0 | -3.8 | nasa-juno-ganimede.wav (pubblico dominio (gov. USA)); nps-jet.mp3 (pubblico dominio (NPS)) |

**thunderbolts** — 21 kB ogg · 23 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `thunderbolts-zap` | scarica sporca: ronzio elettrico (PD) e clic di capodoglio (NOAA) distorti | 0.35 | -14.0 | -1.5 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); aggressive-electric-buzzing.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); noaa-capodoglio-click.mp3 (pubblico dominio (gov. USA)) |
| `thunderbolts-shock` ♪ | taser: ronzio di rete (≈ Sol, PD) un'ottava su, con tremolo 40 Hz e distorsione + ronzio elettrico | 0.49 | -16.0 | -3.9 | aggressive-electric-buzzing.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); mainsbrum50hz.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `thunderbolts-punch` | botta da strada: grancassa vera + rullante (VCSL) + pancia, distorti; Trillium corto sotto | 0.35 | -14.0 | -1.3 | BDrumNew_hit_v7_rr1_Sum.wav (VCSL CC0); Snare2_HitSN_v6_rr1_Mid.wav (VCSL CC0); bellycenter_r_vl2_rr1.wav (body_percussion CC0); kick_trillium_corto_Sol1.wav (Trillium (ok dell'autore)) |
| `thunderbolts-glitch` ♪ | glitch RGB: robottino (PD) e vibrafono a scatti distorti, in Sol | 0.32 | -16.0 | -6.7 | Vibes_hard_G3_v3_rr1_Main.wav (VCSL CC0); little-robot-buzzing.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)) |
| `thunderbolts-buzz` | arco elettrico: ronzio elettrico (PD) in salita + clic che crepitano (NOAA) | 0.53 | -16.0 | -3.3 | aggressive-electric-buzzing.ogg (pubblico dominio (Wikimedia Commons / PDsounds.org)); noaa-capodoglio-click.mp3 (pubblico dominio (gov. USA)) |
