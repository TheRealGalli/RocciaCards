# RocciaCards

Sito di RocciaCards.com: mazzi a tema costruiti con il set Marvel Super Heroes, a prezzo fisso e sigillati.
Concept di prodotto, non in vendita.

## Com'è fatto il repository

- La **radice** è il sito già costruito (`index.html`, `assets/`, `img/`, `fonts/`): è quello che GitHub Pages pubblica dal ramo `main`.
- `sorgente/` è il progetto (Vite + React). `sorgente/public` punta alle cartelle `img/` e `fonts/` della radice.

## Modificare e pubblicare

```bash
cd sorgente && npm install && npm run dev
```

```bash
./pubblica.sh
```

`pubblica.sh` ricostruisce il sito e aggiorna la radice; poi basta un commit e un push.

Un mazzo si apre con `?mazzo=<id>`, per esempio `?mazzo=thor`.
