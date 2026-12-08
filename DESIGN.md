# RocciaCards · Stark Tech — guida per chi scrive le sezioni

Pagina prodotto di un mazzo di Magic sigillato (Iron Man, set Marvel Super Heroes). Deve far venire voglia di comprarlo: qualità da sito di lancio, motion curato, zero aspetto "template". Testi in **italiano**, nomi delle carte in inglese. Il sito è un concept da mostrare a Wizards e Marvel: NON scrivere "in collaborazione con", "ufficiale", niente loghi Marvel/Magic.

## Stack
Vite + React 19 + TypeScript, CSS semplice (niente Tailwind). `gsap`, `@gsap/react`, `motion`, `three`, `ogl`, `@react-three/fiber`, `@react-three/drei` sono installati.
- `src/data.ts`: TUTTI i contenuti (lista, carte, testi). Usa quelli; non inventare dati, percentuali, prezzi o voti. Se ti serve un testo in più, scrivilo sobrio e vero.
- `src/styles/base.css`: token e classi condivise (`.wrap`, `.section`, `.eyebrow`, `.h2`, `.h3`, `.lead`, `.panel`, `.chip`, `.card-img`, colori `--red --gold --arc`, font `--display --body --mono`). Non modificarlo.
- `src/lib/zoom.tsx`: `const zoom = useZoom(); zoom(['slug'])` apre la carta ingrandita (per Tony: `['tony-stark','tony-stark-back']`). Ogni carta cliccabile deve usarlo.
- `src/reactbits/`: componenti React Bits originali già scaricati (TS-CSS). Leggi le props nel sorgente prima di usarli. Te ne serve un altro? `python3 -I ~/.claude/skills/react/scripts/rb.py index` / `show <Nome>` / `get <Nome> --variant TS-CSS --out src/reactbits` (non usare --force, non modificare quelli esistenti: se devi cambiarne uno, copialo in `src/sections/<Tuo>Custom.tsx`).
- Immagini: `public/img/<slug>.jpg` (carta, 488×680) e `public/img/art-<slug>.jpg` (illustrazione ~626px di larghezza, formato circa 4:3). Helpers `img()`, `art()`, `slug()` in data.ts. Logo: `LOGO`.

## Stile
- Scuro, cinematografico, "officina Stark": nero-blu `--bg`, rosso Iron Man `--red`, oro `--gold`, azzurro reattore `--arc` (è anche il colore del logo Roccia). L'azzurro è l'accento dell'interfaccia (etichette, linee, focus); rosso e oro per i momenti forti.
- Titoli in `--display` (Big Shoulders Display, maiuscolo, stretto, pesante). Testo in `--body` (Manrope). Etichette piccole e numeri in `--mono`, maiuscolo, spaziato: effetto HUD.
- Dettagli HUD con parsimonia: linee sottili, angoli a L, griglie puntinate, numeri di serie finti tipo `MK-III` vanno bene; niente emoji, niente gradienti arcobaleno, niente glassmorphism ovunque.
- Le carte sono le protagoniste: grandi, con ombra profonda, raggio `4.75%/3.5%`, mai deformate (rapporto 488/680).
- **Motion**: un effetto forte per schermata, il resto discreto. Ingressi allo scroll (sfumato + 20–30px, 0.6–0.9s, `cubic-bezier(.2,.8,.2,1)`), stagger 60–90ms, hover con inclinazione 3D/riflesso sulle carte. Rispetta `prefers-reduced-motion`. I canvas WebGL si fermano fuori schermo e hanno un ripiego statico.
- Niente `style=` enorme: CSS nel file `.css` della sezione, classi con prefisso della sezione (es. `.hero-…`).
- Mobile (375px) curato quanto il desktop: niente overflow orizzontale, carte grandi, tocco ≥ 44px.

## Regole di lavoro
- Scrivi SOLO i file che ti sono assegnati (`src/sections/<Nome>.tsx` e `<Nome>.css`, più eventuali `<Nome>*.tsx` di supporto). Non toccare `App.tsx`, `data.ts`, `base.css`, `zoom.tsx`, `package.json`, né i file di altre sezioni. Altri agenti lavorano in parallelo.
- Ogni sezione esporta `default function <Nome>()` e ha un `id` per la navigazione: `top` (Hero), `carte` (Showcase), `stark` (Lineage), `motore` (Machines), `gioca` (HowItPlays), `lista` (DeckList), `compra` (Product).
- Non avviare `vite`/dev server e non usare il browser (lo fa l'orchestratore). Verifica con `npx tsc --noEmit -p tsconfig.app.json` finché non ci sono errori nei TUOI file (errori in file altrui: ignorali).
- Accessibilità: bottoni veri, `alt` sensati (vuoto per immagini decorative), contrasto leggibile, focus visibile.
