# Arena · effetti registrati (one-shot)

Libreria di one-shot rese offline, a strati, da materiale registrato o campionato (niente oscillatori del motore): kit
SUPERPERSONA hardtekk v2, kick Trillium, percussioni VCSL / VSCO-2 / body_percussion (CC0) e registrazioni cinematiche di
pubblico dominio (NOAA, PMEL, NPS, USGS, NASA). Stile: cinema + hard techno, colpi corti e secchi, intonati in **Sol**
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

## Officina

Ricette e attrezzi: `Beat Superpersona/strumenti/sfx-arena/` (`build.py` una funzione per suono, `dsp.py`, `check.py`,
`encode.sh`, `manifest.py`, `table.py`); WAV resi e `meta.json` in `Beat Superpersona/resa/arena-sfx/wav/`.

```sh
cd ~/Desktop/Beat\ Superpersona
.venv/bin/python -I strumenti/sfx-arena/build.py [id …]   # WAV 48 kHz + misura/normalizza
.venv/bin/python -I strumenti/sfx-arena/check.py          # code acute, intonazione
zsh strumenti/sfx-arena/encode.sh                          # ogg + m4a in public/audio/arena/sfx/
.venv/bin/python -I strumenti/sfx-arena/manifest.py        # sfx.json
```

## Licenze

Tutto ciò che è pubblicato è CC0, pubblico dominio o materiale dell'autore: nessun credito dovuto.
- Kit SP-hardtekk-v2 (`drumkit/`): sintesi propria dell'autore. Surge (`campioni/surge/`): note rese dall'autore.
- Kick e pium Trillium (`campioni/pium-trillium/`): licenza d'origine non nota, uso **autorizzato esplicitamente dall'autore**.
- VCSL, VSCO-2 CE, body_percussion: CC0 1.0 (`campioni/LICENZE.md`).
- NOAA / PMEL (calving A53, bloop, capodoglio, foca), NPS (bisonti, alligatore, fumarola), USGS (lago di lava),
  NASA (terremoto su Marte, Juno-Ganimede): pubblico dominio, opere del governo USA (`suoni/sorgenti/provenienza.json`).
- **Esclusi**: Salamander (CC BY), AWI e coro gregoriano (CC BY), risposte OpenAIR (CC BY) e Voxengo, SampleRadar
  (vietato ridistribuire): nessuno di questi entra nei file. Nessun download nuovo.

## Elenco (♪ = intonato in Sol, trasposto alla tonica del mazzo)

**comune** — 111 kB ogg · 140 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `c-impact-heavy` | colpo pesante: boom del kit + grancassa orchestrale + piatto scuro + crepa di ghiaccio | 1.20 | -11.9 | -1.4 | SP2_Impact_boom_Sol1.wav (kit SP (sintesi propria)); SP2_Kick_hard_Sol1.wav (kit SP (sintesi propria)); bdrum_fff_1.wav (VSCO-2 CE CC0); cymbal_crash1_ff2.wav (VCSL CC0); kick_trillium_Sol1.wav (Trillium (ok dell'autore)); pmel-calving-A53-x3.wav (pubblico dominio (gov. USA)) |
| `c-impact` | colpo medio: cassa dura + rullante secco + petto (body percussion) | 0.50 | -14.0 | -1.4 | SP2_Clap_tekk.wav (kit SP (sintesi propria)); SP2_Kick_hard_Sol1.wav (kit SP (sintesi propria)); SP2_Snare_secco.wav (kit SP (sintesi propria)); chestthump_l_vl2_rr1.wav (body_percussion CC0); kick_trillium_corto_Sol1.wav (Trillium (ok dell'autore)) |
| `c-whoosh` | fendente d'aria (soffio del kit) tagliato sul culmine | 0.36 | -16.0 | -5.2 | SP_FX_whoosh.wav (kit SP (sintesi propria)) |
| `c-flight` | volo della carta: soffio che arriva a terra dopo 0,6 s, tonfo morbido | 0.97 | -19.0 | -6.6 | SP2_Perc_tok.wav (kit SP (sintesi propria)); SP_FX_whoosh.wav (kit SP (sintesi propria)); chestthump_l_vl1_rr1.wav (body_percussion CC0) |
| `c-land` | terra: tamburo a cornice smorzato + passo (body) + sassi di lava | 0.45 | -16.1 | -1.2 | HDrumL_HitMuted_v3_rr1_Sum.wav (VCSL CC0); SP2_Kick_corto_Sol1.wav (kit SP (sintesi propria)); stomp_l_vl1_rr1.wav (body_percussion CC0); usgs-lago-di-lava-halemaumau.mp3 (pubblico dominio (gov. USA)) |
| `c-card` | carta che schiocca: cabasa + clap di dita, passa-alto | 0.16 | -23.0 | -4.2 | Cabasa1_Hit_rr1_Mid.wav (VCSL CC0); fingerclap_vl1_rr1.wav (body_percussion CC0) |
| `c-tick` | pulsante: click del kit + legnetti | 0.09 | -23.0 | -8.8 | Claves1_Hit_v1_rr1_Mid.wav (VCSL CC0); SP2_Perc_click.wav (kit SP (sintesi propria)) |
| `c-pick` ♪ | prendi la carta: tok del kit intonato in alto | 0.08 | -23.0 | -8.4 | SP2_Perc_tok.wav (kit SP (sintesi propria)) |
| `c-drop` | posa: petto (body) + tok | 0.18 | -23.0 | -3.7 | SP2_Perc_tok.wav (kit SP (sintesi propria)); chestthump_l_vl1_rr2.wav (body_percussion CC0) |
| `c-deny` | rifiuto: due tok gravi | 0.24 | -23.0 | -9.9 | SP2_Kick_corto_Sol1.wav (kit SP (sintesi propria)); SP2_Perc_tok.wav (kit SP (sintesi propria)) |
| `c-cast` ♪ | lancio: riverbero rovescio del kit (Sol minore) che sale + campana FM | 1.10 | -16.0 | -1.4 | SP_Campana_fm_G4.wav (kit SP (sintesi propria)); SP_FX_reverse_1bar_130bpm_Gm.wav (kit SP (sintesi propria)) |
| `c-resolve` ♪ | risolve: campane del kit Sol-Re-Sol in arpeggio, aria | 0.89 | -19.0 | -6.8 | SP_Campana_fm_G4.wav (kit SP (sintesi propria)); SP_Campana_vetro_D5.wav (kit SP (sintesi propria)) |
| `c-countered` | neutralizzata: discesa (downlifter) che si strozza + gong soffocato + cassa | 0.53 | -14.3 | -1.0 | SP2_Kick_corto_Sol1.wav (kit SP (sintesi propria)); SP_FX_downlifter_2bar_130bpm.wav (kit SP (sintesi propria)); SP_Pium_morso_D5.wav (kit SP (sintesi propria)); gong_smack_1.wav (VSCO-2 CE CC0) |
| `c-die` | muore: subdrop accorciato + guiro che si sbriciola + rombo di crollo | 0.95 | -16.0 | -1.4 | Guiro_Fast_rr1_Mid.wav (VCSL CC0); SP2_Impact_subdrop_Sol1-Sol0.wav (kit SP (sintesi propria)); Timpani1_Hit_v1_rr1_Sum.wav (VSCO-2 CE CC0); pmel-calving-A53-x3.wav (pubblico dominio (gov. USA)) |
| `c-exile` ♪ | esilio: soffio rovesciato che risucchia + pium che sale + campana di vetro | 1.18 | -16.0 | -5.9 | SP_Campana_vetro_D5.wav (kit SP (sintesi propria)); SP_FX_whoosh.wav (kit SP (sintesi propria)); SP_Pium_tondo_G4.wav (kit SP (sintesi propria)) |
| `c-lifegain` ♪ | vita: campane Sol-Re-Sol-Re in salita, cielo | 1.03 | -19.0 | -8.0 | SP_Campana_fm_G4.wav (kit SP (sintesi propria)); SP_Pad_drone_G3.wav (kit SP (sintesi propria)) |
| `c-lifeloss` ♪ | vita persa: 808 in Sol con tremolo + timpano | 0.58 | -16.0 | -1.3 | SP2_Bass_808_Sol1.wav (kit SP (sintesi propria)); Timpani2_Hit_v3_rr1_Sum.wav (VSCO-2 CE CC0); chestthump_l_vl2_rr2.wav (body_percussion CC0) |
| `c-reveal` ♪ | rivela: il pad del kit che si apre + campana di vetro | 1.23 | -19.0 | -7.0 | SP_Campana_vetro_D5.wav (kit SP (sintesi propria)); SP_Pad_drone_G3.wav (kit SP (sintesi propria)) |
| `c-token` ♪ | pedina: pium tondo + schiocco | 0.37 | -23.0 | -9.9 | SP_Pium_tondo_G4.wav (kit SP (sintesi propria)); snap_l_rr1.wav (body_percussion CC0) |
| `c-counter` ♪ | segnalino: pium morso breve | 0.14 | -23.0 | -7.8 | SP2_Perc_click.wav (kit SP (sintesi propria)); SP_Pium_morso_D5.wav (kit SP (sintesi propria)) |
| `c-block` | blocco: incudine + tamburo di freno + cassa corta + petto | 0.45 | -14.2 | -1.0 | Anvil_Hit1_v3_rr1_Mid.wav (VCSL CC0); BrakeDrum1_Hammer_v3_rr1_Mid.wav (VCSL CC0); SP2_Kick_corto_Sol1.wav (kit SP (sintesi propria)); chestthump_l_vl2_rr3.wav (body_percussion CC0) |
| `c-lethal` | colpo letale: kick Trillium + subdrop + crollo di ghiaccio, saturo (danno >= 0,9) | 1.30 | -12.0 | -1.8 | SP2_Impact_subdrop_Sol1-Sol0.wav (kit SP (sintesi propria)); bdrum_fff_1.wav (VSCO-2 CE CC0); kick_trillium_Sol1.wav (Trillium (ok dell'autore)); kick_trillium_corto_Sol1.wav (Trillium (ok dell'autore)); pmel-calving-A53-x3.wav (pubblico dominio (gov. USA)) |

**stark** — 26 kB ogg · 31 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `stark-charge` ♪ | repulsore che si carica: fischio di sirena (VCSL) accelerato in salita + stab | 0.70 | -19.0 | -8.2 | Main_SirenWhistle-005.wav (VCSL CC0); SP_Laserone_stab_G4.wav (kit SP (sintesi propria)) |
| `stark-repulsor` ♪ | colpo di repulsore: laserone duro in caduta + pium + soffio + cassa, saturo | 0.45 | -14.0 | -4.3 | SP2_Kick_hard_Sol1.wav (kit SP (sintesi propria)); SP_FX_whoosh.wav (kit SP (sintesi propria)); SP_Laserone_stab-duro_G4.wav (kit SP (sintesi propria)); SP_Pium_morso_D5.wav (kit SP (sintesi propria)) |
| `stark-servo` | servomotore dell'armatura: cricchetto (VCSL) accelerato e filtrato + scatto | 0.45 | -19.0 | -2.8 | BrakeDrum1_Hammer_v1_rr1_Mid.wav (VCSL CC0); Ratchet1_Slow_rr1_Mid.wav (VCSL CC0); SP2_Perc_click.wav (kit SP (sintesi propria)) |
| `stark-hud` ♪ | HUD: doppio bip di campana di vetro | 0.17 | -23.0 | -11.1 | SP_Campana_vetro_D5.wav (kit SP (sintesi propria)) |
| `stark-shield` ♪ | scudo d'energia: pad del kit con sfarfallio a 32 Hz + tamburo di freno strofinato | 0.70 | -16.0 | -5.4 | BrakeDrum2_Bowed_rr1_Mid.wav (VCSL CC0); SP2_Perc_tok.wav (kit SP (sintesi propria)); SP_Pad_drone_G3.wav (kit SP (sintesi propria)) |
| `stark-armor` ♪ | l'armatura incassa: incudine e tamburo di freno intonati + cassa | 0.50 | -13.8 | -1.4 | Anvil_Hit2_v3_rr1_Mid.wav (VCSL CC0); BrakeDrum2_Hammer3_v3_rr1_Mid.wav (VCSL CC0); SP2_Kick_hard_Sol1.wav (kit SP (sintesi propria)) |

**hulk** — 41 kB ogg · 48 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `hulk-smash` | HULK SPACCA: grancassa + timpano + boom + crollo di ghiaccio (NOAA) + piatto, saturo | 1.40 | -12.0 | -1.5 | SP2_Impact_boom_Sol1.wav (kit SP (sintesi propria)); SP2_Kick_hard_Sol1.wav (kit SP (sintesi propria)); Timpani5_Hit_v4_rr1_Sum.wav (VSCO-2 CE CC0); bdrum_fff_2.wav (VSCO-2 CE CC0); cymbal_crash1_ff3.wav (VCSL CC0); kick_trillium_Sol1.wav (Trillium (ok dell'autore)); pmel-bloop-x16.wav (pubblico dominio (gov. USA)); pmel-calving-A53-x3.wav (pubblico dominio (gov. USA)) |
| `hulk-roar` | ruggito: bisonte in calore (NPS) + foca (NOAA) + alligatore (NPS) più gravi, saturi | 1.25 | -14.0 | -5.3 | noaa-foca-comune-ruggito.wav (pubblico dominio (gov. USA)); nps-alligatore.mp3 (pubblico dominio (gov. USA)); nps-bisonti-in-calore.mp3 (pubblico dominio (gov. USA)) |
| `hulk-stomp` | passo che fa tremare: piede (body) + grancassa smorzata + terremoto su Marte (NASA) accelerato | 0.80 | -14.0 | -1.9 | SP2_Impact_subdrop_Sol1-Sol0.wav (kit SP (sintesi propria)); bdrum_muted_fff_1.wav (VSCO-2 CE CC0); nasa-terremoto-su-marte.wav (pubblico dominio (gov. USA)); stomp_l_vl1_rr2.wav (body_percussion CC0) |
| `hulk-rubble` | macerie: crollo di ghiaccio (NOAA) + sassi di lava (USGS) | 1.00 | -16.0 | -9.0 | bdrum_ff_1.wav (VSCO-2 CE CC0); pmel-calving-A53-x3.wav (pubblico dominio (gov. USA)); usgs-lago-di-lava-halemaumau.mp3 (pubblico dominio (gov. USA)) |
| `hulk-grunt` | sbuffo: bisonte (NPS) breve e grave | 0.60 | -16.0 | -6.4 | nps-bisonti-in-calore.mp3 (pubblico dominio (gov. USA)) |

**thor** — 35 kB ogg · 40 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `thor-thunder` | tuono: crollo di ghiaccio accelerato (NOAA) + piatto + boom + bloop, saturo | 1.60 | -12.0 | -4.7 | SP2_Impact_boom_Sol1.wav (kit SP (sintesi propria)); SP2_Snare_secco.wav (kit SP (sintesi propria)); cymbal_crash1_ff3.wav (VCSL CC0); pmel-bloop-x16.wav (pubblico dominio (gov. USA)); pmel-calving-A53-x3.wav (pubblico dominio (gov. USA)) |
| `thor-lightning` | fulmine: crepitio di clic di capodoglio (NOAA) accelerato + schiocco di rullante e clap | 0.34 | -13.9 | -1.1 | SP2_Clap_tekk.wav (kit SP (sintesi propria)); SP2_Kick_corto_Sol1.wav (kit SP (sintesi propria)); SP2_Snare_secco.wav (kit SP (sintesi propria)); noaa-capodoglio-click.mp3 (pubblico dominio (gov. USA)) |
| `thor-hammer` ♪ | Mjolnir: incudine intonata + timpano + boom + cassa dura | 0.90 | -11.9 | -1.5 | Anvil_Hit3_v3_rr1_Mid.wav (VCSL CC0); SP2_Impact_boom_Sol1.wav (kit SP (sintesi propria)); Timpani4_Hit_v4_rr1_Sum.wav (VSCO-2 CE CC0); kick_trillium_Sol1.wav (Trillium (ok dell'autore)) |
| `thor-crackle` | carica elettrica: clic di capodoglio (NOAA) fitti, banda media | 0.39 | -19.0 | -14.6 | noaa-capodoglio-click.mp3 (pubblico dominio (gov. USA)) |
| `thor-throw` | lancio del martello: soffio grave con passaggio (doppler a nastro) | 0.89 | -16.0 | -7.4 | SP2_Perc_tok.wav (kit SP (sintesi propria)); SP_FX_whoosh.wav (kit SP (sintesi propria)) |

**doom** — 39 kB ogg · 49 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `doom-gong` ♪ | gong (VSCO-2) intonato + pedale d'organo (VSCO-2) | 1.60 | -16.0 | -5.0 | Rode_Pedal_07.wav (VSCO-2 CE CC0); gong_hit_ff.wav (VSCO-2 CE CC0) |
| `doom-organ` ♪ | accordo d'organo frigio (Sol-La bem.-Re) dal pedale VSCO-2, che si gonfia | 1.27 | -16.0 | -4.5 | Rode_Pedal_07.wav (VSCO-2 CE CC0) |
| `doom-armor` | armatura di ferro: incudine grave + tamburo di freno + cricchetto + cassa | 0.50 | -14.0 | -1.7 | Anvil_Hit2_v3_rr1_Mid.wav (VCSL CC0); BrakeDrum1_Hammer_v3_rr1_Mid.wav (VCSL CC0); Ratchet2_Crank_v1_rr1_Mid.wav (VCSL CC0); SP2_Kick_hard_Sol1.wav (kit SP (sintesi propria)) |
| `doom-hex` ♪ | magia nera: gong strisciato rovesciato + Juno-Ganimede (NASA) grave + organo | 1.40 | -16.0 | -4.9 | Rode_Pedal_07.wav (VSCO-2 CE CC0); gong_scrape_2.wav (VSCO-2 CE CC0); nasa-juno-ganimede.wav (pubblico dominio (gov. USA)) |
| `doom-blast` ♪ | raggio verde: laserone duro un'ottava sotto, saturo + gong schiaffo + boom | 0.52 | -14.0 | -5.0 | SP_Laserone_stab-duro_G4.wav (kit SP (sintesi propria)); gong_smack_low_1.wav (VSCO-2 CE CC0); kick_trillium_Sol1.wav (Trillium (ok dell'autore)) |

**thanos** — 39 kB ogg · 50 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `thanos-snap` ♪ | lo schiocco: due schiocchi di dita (body percussion) + silenzio + subdrop + campane di gemma | 1.50 | -13.9 | -1.3 | SP2_Impact_subdrop_Sol1-Sol0.wav (kit SP (sintesi propria)); SP_Campana_fm_G4.wav (kit SP (sintesi propria)); SP_Campana_vetro_D5.wav (kit SP (sintesi propria)); snap_l_rr1.wav (body_percussion CC0); snap_l_rr2.wav (body_percussion CC0) |
| `thanos-gem` ♪ | gemma dell'infinito: grappolo di campane (kit) in Sol con vibrazione + Juno (NASA) | 1.15 | -19.0 | -4.0 | SP_Campana_fm_G4.wav (kit SP (sintesi propria)); SP_Campana_vetro_D5.wav (kit SP (sintesi propria)); nasa-juno-ganimede.wav (pubblico dominio (gov. USA)) |
| `thanos-sub` | il Titano: subdrop + terremoto su Marte (NASA) + grancassa | 1.20 | -14.0 | -1.1 | SP2_Impact_subdrop_Sol1-Sol0.wav (kit SP (sintesi propria)); bdrum_fff_1.wav (VSCO-2 CE CC0); nasa-terremoto-su-marte.wav (pubblico dominio (gov. USA)) |
| `thanos-dust` | polvere: cabasa strofinata + guiro lento, scuro (cenere) | 0.72 | -19.0 | -3.6 | Cabasa1_Rub_v1_rr1_Mid.wav (VCSL CC0); Guiro_Slow_rr2_Mid.wav (VCSL CC0) |
| `thanos-punch` | pugno del Titano: petto (body) + grancassa + boom | 0.80 | -11.9 | -1.4 | SP2_Impact_boom_Sol1.wav (kit SP (sintesi propria)); bdrum_fff_2.wav (VSCO-2 CE CC0); chestthump_l_vl2_rr1.wav (body_percussion CC0); kick_trillium_Sol1.wav (Trillium (ok dell'autore)) |

**ultron** — 19 kB ogg · 24 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `ultron-metal` ♪ | metallo: tamburo di freno sospeso + incudine, intonati, schiacciati | 0.50 | -14.6 | -1.2 | Anvil_Hit1_v2_rr1_Mid.wav (VCSL CC0); BrakeDrum2_Susp_v2_rr1_Mid.wav (VCSL CC0); SP2_Kick_corto_Sol1.wav (kit SP (sintesi propria)) |
| `ultron-glitch` ♪ | glitch: laserone a scatti, bitcrush e sample-and-hold | 0.23 | -16.0 | -4.8 | SP_Laserone_stab-duro_G4.wav (kit SP (sintesi propria)) |
| `ultron-data` ♪ | raffica di dati: pium morso in trentaduesimi, scale a nastro, crush | 0.26 | -19.0 | -8.4 | SP_Pium_morso_D5.wav (kit SP (sintesi propria)) |
| `ultron-drone` ♪ | drone che si accende: pad del kit + cricchetto a velocità che sale, crush | 0.84 | -16.0 | -8.2 | Ratchet1_Fast_rr1_Mid.wav (VCSL CC0); SP_Pad_drone_G3.wav (kit SP (sintesi propria)) |
| `ultron-hit` | colpo di macchina: cassa dura + incudine + clap schiacciati | 0.45 | -13.8 | -1.0 | Anvil_Hit3_v2_rr1_Mid.wav (VCSL CC0); SP2_Clap_tekk.wav (kit SP (sintesi propria)); SP2_Kick_hard_Sol1.wav (kit SP (sintesi propria)) |

**cap** — 26 kB ogg · 33 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `cap-shield` ♪ | lo scudo che canta: tamburo di freno sospeso + agogo + campanaccio (VCSL) intonati Sol/Re | 0.83 | -17.0 | -1.0 | Agogo_Low_v2_rr1_Mid.wav (VCSL CC0); BrakeDrum1_Susp_v3_rr1_Mid.wav (VCSL CC0); Cowbell1_Hit_v3_rr1_Mid.wav (VCSL CC0) |
| `cap-throw` ♪ | lancio dello scudo: soffio a passaggio + anello breve all'arrivo | 0.70 | -15.8 | -1.2 | Agogo_Low_v2_rr1_Mid.wav (VCSL CC0); BrakeDrum1_Susp_v3_rr1_Mid.wav (VCSL CC0); Cowbell1_Hit_v3_rr1_Mid.wav (VCSL CC0); SP_FX_whoosh.wav (kit SP (sintesi propria)) |
| `cap-snare` | rullante da parata (VCSL) con rullo breve | 0.39 | -16.0 | -1.7 | Snare2_HitNS_v5_rr1_Mid.wav (VCSL CC0) |
| `cap-block` ♪ | lo scudo para: anello + incudine + piatto corto + cassa | 0.72 | -14.2 | -1.2 | Agogo_Low_v2_rr1_Mid.wav (VCSL CC0); Anvil_Hit1_v3_rr1_Mid.wav (VCSL CC0); BrakeDrum1_Susp_v3_rr1_Mid.wav (VCSL CC0); Cowbell1_Hit_v3_rr1_Mid.wav (VCSL CC0); SP2_Kick_corto_Sol1.wav (kit SP (sintesi propria)); cymbal_crash1_mf2.wav (VCSL CC0) |
| `cap-wings` | ali (Falcon): soffio grave e largo | 0.73 | -19.0 | -8.7 | SP_FX_whoosh.wav (kit SP (sintesi propria)) |

**wakanda** — 29 kB ogg · 39 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `wakanda-vibranium` ♪ | vibranio: gong leggero rovesciato (assorbe) e rilasciato + conga + boom | 1.21 | -13.9 | -1.4 | Conga_HitFM_v2_rr1_Sum.wav (VCSL CC0); SP2_Impact_boom_Sol1.wav (kit SP (sintesi propria)); hit_light2.mp3 (VCSL CC0) |
| `wakanda-drum` | tamburo parlante: conga con la pelle che sale (varispeed) + tamburo a cornice | 0.50 | -15.9 | -1.5 | Conga_HitN_v2_rr1_Sum.wav (VCSL CC0); HDrumL_Hit_v2_rr1_Sum.wav (VCSL CC0) |
| `wakanda-marimba` ♪ | marimba di legno: legnetti e bongo intonati Sol-Re (VCSL) | 0.55 | -18.9 | -1.6 | BongoH_Hit1_v2_rr1_Mid.wav (VCSL CC0); Claves2_Hit_v2_rr1_Mid.wav (VCSL CC0) |
| `wakanda-claw` | artigli: soffio corto + guiro veloce acuto + schiocco | 1.00 | -16.0 | -1.0 | Guiro_Fast_rr1_Mid.wav (VCSL CC0); SP_FX_whoosh.wav (kit SP (sintesi propria)); snap_l_rr2.wav (body_percussion CC0) |
| `wakanda-roar` | pantera: alligatore (NPS) e foca (NOAA) più acuti, ringhio | 0.89 | -14.0 | -7.6 | noaa-foca-comune-ruggito.wav (pubblico dominio (gov. USA)); nps-alligatore.mp3 (pubblico dominio (gov. USA)) |

**quantum** — 22 kB ogg · 28 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `quantum-shrink` ♪ | rimpicciolisce: pium e soffio a nastro che accelerano ×4 | 0.34 | -16.0 | -6.0 | SP_FX_whoosh.wav (kit SP (sintesi propria)); SP_Pium_tondo_G4.wav (kit SP (sintesi propria)) |
| `quantum-grow` ♪ | ingrandisce: pium e soffio che rallentano fino al grave + boom | 0.57 | -14.0 | -3.3 | SP2_Impact_boom_Sol1.wav (kit SP (sintesi propria)); SP_FX_whoosh.wav (kit SP (sintesi propria)); SP_Pium_tondo_G4.wav (kit SP (sintesi propria)) |
| `quantum-bubble` ♪ | bolle quantiche: tre pium tondi in salita, brevi | 0.27 | -23.0 | -9.6 | SP_Pium_tondo_G4.wav (kit SP (sintesi propria)) |
| `quantum-ants` | le formiche: guiro e cricchetto velocissimi, acuti | 0.35 | -19.0 | -3.5 | Guiro_Fast_rr1_Mid.wav (VCSL CC0); Ratchet1_Fast_rr1_Mid.wav (VCSL CC0) |
| `quantum-realm` ♪ | regno quantico: Juno-Ganimede (NASA) + soffio rovesciato + campana | 1.19 | -19.0 | -6.8 | SP_Campana_vetro_D5.wav (kit SP (sintesi propria)); SP_FX_whoosh.wav (kit SP (sintesi propria)); nasa-juno-ganimede.wav (pubblico dominio (gov. USA)) |

**witch** — 34 kB ogg · 39 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `witch-chaos` ♪ | magia del caos: flessatono (VCSL) + campane stonate in chorus + Juno (NASA) | 1.36 | -16.0 | -3.1 | SP_Campana_fm_G4.wav (kit SP (sintesi propria)); SP_Campana_vetro_D5.wav (kit SP (sintesi propria)); flexatone_fast.wav (VCSL CC0); nasa-juno-ganimede.wav (pubblico dominio (gov. USA)) |
| `witch-hex` ♪ | maleficio: campane rovesciate che salgono + flessatono rapido | 1.24 | -19.0 | -10.8 | SP_Campana_fm_G4.wav (kit SP (sintesi propria)); SP_Campana_vetro_D5.wav (kit SP (sintesi propria)); flexatone1.wav (VCSL CC0) |
| `witch-burst` ♪ | esplosione esadecimale: laserone in chorus saturo + soffio + cassa | 0.55 | -14.0 | -3.6 | SP2_Kick_hard_Sol1.wav (kit SP (sintesi propria)); SP_FX_whoosh.wav (kit SP (sintesi propria)); SP_Laserone_stab_G4.wav (kit SP (sintesi propria)) |
| `witch-vision` ♪ | Visione: raggio dalla gemma, screech (Surge) filtrato e pad del kit | 1.00 | -19.0 | -10.6 | SP_Pad_drone_G3.wav (kit SP (sintesi propria)); z04_screech_G5.wav (Surge resi dall'autore) |

**kitchen** — 24 kB ogg · 32 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `kitchen-punch` | pugno: pancia (body percussion) + cassa corta + clap, secco | 0.30 | -14.7 | -1.2 | SP2_Clap_tekk.wav (kit SP (sintesi propria)); SP2_Kick_corto_Sol1.wav (kit SP (sintesi propria)); bellycenter_l_vl2_rr2.wav (body_percussion CC0); chestthump_l_vl2_rr2.wav (body_percussion CC0) |
| `kitchen-punch2` | gancio: fianco (body percussion) + tallone + cassa | 0.30 | -14.3 | -1.0 | SP2_Kick_corto_Sol1.wav (kit SP (sintesi propria)); bellyside_r_vl2_rr3.wav (body_percussion CC0); stomp_l_vl1_rr1.wav (body_percussion CC0) |
| `kitchen-club` | bastone di Daredevil: soffio corto + legnetti + bordo del tom | 0.29 | -16.3 | -1.1 | Claves1_Hit_v3_rr1_Mid.wav (VCSL CC0); SP_FX_whoosh.wav (kit SP (sintesi propria)); TomH_rimS_v2_rr1_Mid.wav (VCSL CC0) |
| `kitchen-siren` ♪ | sirena lontana: sirena a fischio (VCSL) filtrata, lontana nel vicolo | 1.60 | -19.0 | -10.4 | Main_SirenWhistle-009.wav (VCSL CC0) |
| `kitchen-snare` | rullante boom-bap lo-fi: rullante VCSL + clap, crush leggero | 0.30 | -16.0 | -1.9 | SP2_Clap_tekk.wav (kit SP (sintesi propria)); Snare2_HitNS_v4_rr1_Mid.wav (VCSL CC0) |
| `kitchen-crack` | osso che cede: guiro colpito + legnetti gravi + schiocco | 0.25 | -16.8 | -1.2 | Claves1_Hit_v2_rr1_Mid.wav (VCSL CC0); Guiro_Hit_rr1_Mid.wav (VCSL CC0); SP2_Kick_corto_Sol1.wav (kit SP (sintesi propria)); snap_l_rr2.wav (body_percussion CC0) |

**hydra** — 21 kB ogg · 28 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `hydra-march` | colpo di marcia: rullante militare (VCSL) + grancassa orchestrale + clap | 0.50 | -14.0 | -2.7 | SP2_Clap_tekk.wav (kit SP (sintesi propria)); Snare2_HitNS_v5_rr2_Mid.wav (VCSL CC0); bdrum_ff_1.wav (VSCO-2 CE CC0) |
| `hydra-hiss` | sibilo di serpente: fumarola (NPS) filtrata e breve | 0.42 | -19.0 | -6.5 | nps-fumarole.mp3 (pubblico dominio (gov. USA)) |
| `hydra-cock` | armi in pugno: cricchetto (VCSL) + tamburo di freno, scatto metallico | 0.30 | -15.8 | -1.0 | BrakeDrum2_Hammer1_v1_rr1_Mid.wav (VCSL CC0); Ratchet2_Crank_v1_rr2_Mid.wav (VCSL CC0); SP2_Perc_click.wav (kit SP (sintesi propria)) |
| `hydra-tank` | macchina da guerra: lava (USGS) e terremoto (NASA) gravi + grancassa | 1.00 | -14.0 | -3.7 | bdrum_muted_fff_2.wav (VSCO-2 CE CC0); nasa-terremoto-su-marte.wav (pubblico dominio (gov. USA)); usgs-lago-di-lava-halemaumau.mp3 (pubblico dominio (gov. USA)) |
| `hydra-heads` ♪ | «ne crescono due»: due stab di laserone a tritono (Sol, Do#) + cassa | 0.50 | -14.0 | -1.9 | SP2_Kick_corto_Sol1.wav (kit SP (sintesi propria)); SP2_Kick_hard_Sol1.wav (kit SP (sintesi propria)); SP_Laserone_stab-duro_G4.wav (kit SP (sintesi propria)) |

**shield** — 23 kB ogg · 27 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `shield-sonar` ♪ | sonar: campana di vetro con eco + clic di capodoglio (NOAA) | 1.07 | -19.0 | -6.7 | SP_Campana_vetro_D5.wav (kit SP (sintesi propria)); noaa-capodoglio-click.mp3 (pubblico dominio (gov. USA)) |
| `shield-radio` ♪ | radio: pium morso a banda stretta, crush | 0.13 | -23.0 | -6.2 | SP_Pium_morso_D5.wav (kit SP (sintesi propria)) |
| `shield-shutter` | otturatore: legnetti + cabasa + click | 0.14 | -23.0 | -10.2 | Cabasa1_Hit_rr2_Mid.wav (VCSL CC0); Claves1_Hit_v1_rr1_Mid.wav (VCSL CC0); SP2_Perc_click.wav (kit SP (sintesi propria)) |
| `shield-silenced` | colpo silenziato: cassa corta + clap scuro + schiaffo (body) | 0.30 | -15.9 | -1.5 | SP2_Clap_tekk.wav (kit SP (sintesi propria)); SP2_Kick_corto_Sol1.wav (kit SP (sintesi propria)); cheek_lout_rr1.wav (body_percussion CC0) |
| `shield-jet` | Quinjet: soffio grave + Juno (NASA) a nastro | 0.97 | -16.0 | -7.2 | SP_FX_whoosh.wav (kit SP (sintesi propria)); nasa-juno-ganimede.wav (pubblico dominio (gov. USA)) |

**thunderbolts** — 20 kB ogg · 23 kB m4a

| id | cosa | s | M max LUFS | dBTP | fonti |
|---|---|---|---|---|---|
| `thunderbolts-zap` | scarica sporca: clic di capodoglio (NOAA) distorti + growl (Surge) | 0.35 | -14.0 | -3.3 | growl_D2.wav (Surge resi dall'autore); noaa-capodoglio-click.mp3 (pubblico dominio (gov. USA)) |
| `thunderbolts-shock` ♪ | taser: growl (Surge) in Sol con tremolo 40 Hz e distorsione | 0.50 | -16.0 | -6.6 | growl_Gs2.wav (Surge resi dall'autore) |
| `thunderbolts-punch` | botta da strada: cassa dura + rullante + pancia, distorti | 0.35 | -14.0 | -1.2 | SP2_Kick_hard_Sol1.wav (kit SP (sintesi propria)); SP2_Snare_secco.wav (kit SP (sintesi propria)); bellycenter_r_vl2_rr1.wav (body_percussion CC0); kick_trillium_corto_Sol1.wav (Trillium (ok dell'autore)) |
| `thunderbolts-glitch` ♪ | glitch RGB: stab (Surge) a scatti distorti | 0.34 | -16.0 | -7.2 | z04_stab_Fs4.wav (Surge resi dall'autore) |
| `thunderbolts-buzz` | arco elettrico: growl (Surge) e clic che crepitano, in salita | 0.53 | -16.0 | -8.2 | growl_C2.wav (Surge resi dall'autore); noaa-capodoglio-click.mp3 (pubblico dominio (gov. USA)) |
