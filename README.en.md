<p align="center">
  <img src="assets/favicon.svg" width="72" alt="">
</p>

<h1 align="center">De Peón a Rey</h1>

<p align="center">
  <em>From Pawn to King</em>: a free, ad-free chess trainer in Spanish.<br>
  Learn from zero, train tactics level by level and review your games with Stockfish, all in the browser.
</p>

<p align="center">
  <a href="https://jorgepizanosaucedo-crypto.github.io/de-peon-a-rey/"><strong>Open the app</strong></a>
</p>

<p align="center">
  <a href="README.md">Leer en español</a>
</p>

<p align="center">
  <img src="screenshots/recorrido.gif" alt="Opening a level from the home tab, solving a defense puzzle and starting a game against Karen">
</p>

I play chess at around 600 Elo and want to reach 1500. I built this app to train exactly what I am missing. I use it a lot, and that is where new features come from. The app itself is in Spanish.

## What it does

- **Learn:** 56 interactive lessons, from how the pieces move to openings, endgames and middlegame plans, taught by Karen, the mascot.
- **Train:** 138 levels and 1950 engine-checked puzzles, with spaced repetition for the ones you miss.
- **Play:** full games against 8 levels of Karen, from beginner to roughly 1750 Elo.
- **Review:** import games from Chess.com, Lichess or PGN. Stockfish grades each move and Karen explains it.
- **Diagnose:** goes through your whole game history and shows recurring mistakes, weak phases, opening results and month-by-month progress. Each mistake becomes a puzzle.

<p align="center">
  <img src="screenshots/analisis-en-vivo.gif" alt="Live Stockfish review of Morphy's Opera Game, with a brilliant move and the final checkmate">
</p>

<p align="center"><em>Live review of the Opera Game (Morphy, Paris, 1858).</em></p>

## How it is built

Plain HTML, CSS and JavaScript with no frameworks, bundled by a Python script into a static page on GitHub Pages. Stockfish 17.1 runs as WebAssembly in a Web Worker. The board, animations and audio engine are my own code. It works offline, can be installed, and accounts (Firebase) are optional.

## Engineering challenges

- **Detecting brilliant moves.** Being the best move is not enough, it has to give something up. The app compares which pieces are in danger before and after the move, resolving exchanges with legal moves only, and scores the played move with its own engine search.
- **Reviewing hundreds of games with no server.** The work runs in the user's browser. It tracks the newest and oldest games already reviewed and moves outward from both ends, so it can be paused or closed and resume without gaps or repeats.
- **Merging progress from two devices.** "Latest copy wins" let a nearly empty phone erase months of practice. Now the copy with more progress wins, and anything that can only go up (stars, lessons, achievements) is recovered from the other one.
- **A page that only runs its own code.** The Content Security Policy carries a hash of the script, computed at build time.
- **Puzzles with a single right answer.** All 1950 are generated and verified with Stockfish.
- **Fitting every screen.** A test opens each section at 12 sizes, from 360 to 2560 px wide, and fails if anything overlaps or overflows.

More than 200 end-to-end checks run with Playwright on every push.

## Run it locally

```bash
git clone https://github.com/jorgepizanosaucedo-crypto/de-peon-a-rey.git
cd de-peon-a-rey
python tools/build.py
python -m http.server 8000 --directory docs
```

Then open http://localhost:8000.

## Credits

Made by **Jorge Luis Pizano Saucedo** ([@jorgepizanosaucedo-crypto](https://github.com/jorgepizanosaucedo-crypto)), engineering student at Universidad de Colima, Mexico.

Karen, the mascot, was illustrated by **Karen**. Her character and artwork are all rights reserved and not covered by the GPL ([license](assets/mascota/LICENSE.txt)).

The code is GPLv3. Third-party credits are listed in the [Spanish README](README.md#créditos-y-licencias).
