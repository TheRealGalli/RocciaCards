<p align="center">
  <img src=".github/header.svg" alt="RocciaCards: themed sealed decks at one fixed price, by Roccia Industries" width="100%">
</p>

<h3 align="center">🃏 Open the box. Shuffle. Play.</h3>

<p align="center">
  <a href="https://rocciacards.com"><img src="https://img.shields.io/badge/rocciacards.com-47BCF6?style=for-the-badge&logo=googlechrome&logoColor=white" alt="rocciacards.com"></a>
  <a href="https://rocciacards.com/?arena"><img src="https://img.shields.io/badge/play%20the%20Arena-47BCF6?style=for-the-badge" alt="Play the Arena"></a>
  <a href="https://github.com/TheRealGalli"><img src="https://img.shields.io/badge/part%20of-Roccia%20Industries-111111?style=for-the-badge&logo=github&logoColor=white" alt="Part of Roccia Industries"></a>
</p>

---

**RocciaCards** builds themed, ready-to-play decks for Magic: The Gathering's Standard format, every one of them
built around the *Marvel Super Heroes* set. Each deck is a complete 75: the 60-card main deck plus the 15-card
sideboard, new cards, sealed in a RocciaCards box, at **one fixed price**, the same for everyone.

No hunting for singles. No missing pieces. You open it and you play.

> *Mazzi a tema, sigillati, a prezzo fisso.*

### 🗡️ The decks

Fourteen themes, each with its own page, colours and effects:

| | | |
|---|---|---|
| Stark Tech | Doom Reigns | Wings & Shield |
| Thunderbolts | Gamma Rage | Quantum Realm |
| Street Justice | HYDRA | Thor |
| Wakanda Throne | Scarlet Witch & Vision | Ultron Unbound |
| S.H.I.E.L.D. | Mad Titan | |

Open one directly: [`rocciacards.com/?mazzo=thor`](https://rocciacards.com/?mazzo=thor).

### 📦 What's in the box

- **75 cards**: the exact list on the page, main deck and sideboard.
- **New and sealed**: fresh cards, never played, closed in the RocciaCards box.
- **One fixed price** per deck, English or Italian cards. Built for the January 2027 Standard rotation.
- Boxes are **coming soon**: the site shows each deck's price and full list today.

### ⚔️ The Arena

Don't trust the list? Test it. The **Arena** lets you pick a deck and play a full game against a bot, right in your
browser: [`rocciacards.com/?arena`](https://rocciacards.com/?arena).

### 🪨 Why "Roccia"

Roccia means *rock*. The sword in the stone is the family mark: things built to stay. A deck that's complete the
day you open it fits right in.

### 🏰 The Roccia family

[RocciaMusic](https://github.com/TheRealGalli/RocciaMusic) ·
[RocciaGames](https://github.com/TheRealGalli/RocciaGames) ·
**RocciaCards** ·
[RocciaKarats](https://github.com/TheRealGalli/RocciaKarats) ·
[RocciaElixir](https://github.com/TheRealGalli/RocciaElixir) ·
[RocciaTech](https://github.com/TheRealGalli/RocciaTech) ·
[Roccia Music MCP](https://github.com/TheRealGalli/rocciamusic-mcp)

<sub>RocciaCards is an independent project, not affiliated with or endorsed by Wizards of the Coast or Marvel.
Magic: The Gathering, Marvel and all card and character names are trademarks of their respective owners.</sub>

<details>
<summary><b>For developers</b></summary>

#### How the repo is built

- The **root** is the built site (`index.html`, `assets/`, `audio/`, `img/`, `fonts/`): GitHub Pages publishes it
  from the `main` branch, with the custom domain in `CNAME`.
- `sorgente/` is the source project (Vite + React 19 + TypeScript, with three.js, GSAP and Motion).
  `sorgente/public` points to the root's `img/` and `fonts/` folders.
- Decks live one per file in `sorgente/src/decks/`; shared content is in `sorgente/src/data.ts`.
  The Arena (game engine, bot, UI) is in `sorgente/src/arena/` and loads separately on `?arena`.

#### Edit and publish

```bash
cd sorgente && npm install && npm run dev
```

```bash
./pubblica.sh
```

`pubblica.sh` rebuilds the site and refreshes the root (`index.html`, `assets/`, `audio/`); then commit and push.

A deck opens with `?mazzo=<id>`, for example `?mazzo=thor`. The Arena opens with `?arena`.

</details>

<p align="center"><sub>🃏 built to last, like the rock 🪨</sub></p>
