# RocciaCards

Sito di RocciaCards.com: mazzi a tema costruiti con il set Marvel Super Heroes, a prezzo fisso e sigillati.
Concept di prodotto, non in vendita.

## Sviluppo

```bash
npm install
npm run dev
```

## Pubblicazione

`npm run build` genera il sito in `dist/`. A ogni push su `main` il workflow `.github/workflows/pages.yml` lo costruisce e lo pubblica su GitHub Pages (in Settings → Pages scegliere "GitHub Actions" come sorgente).

Un mazzo si apre con `?mazzo=<id>`, per esempio `?mazzo=thor`.
