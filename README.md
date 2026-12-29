# Snowman chess review

Reviews your chess games in the browser with Stockfish 17. Enter your Chess.com
username, pick a game, and every move is rated and explained.

- **Chess.com games:** profile, ratings and all monthly games by username, with no password.
- **Any other game:** paste a PGN, or open one or several PGN files.
- **Game review:** move ratings from Brilliant to Blunder, accuracy per player and game phase, an evaluation graph and explanations.
- **Arrows:** best and second-best move, for the last move or the next one, and arrows that you draw yourself.
- **Explore:** move the pieces at any point to try your own ideas with live engine lines.
- **Coach:** finds the most common mistakes in your reviewed games and turns them into training positions, with hints.
- **Lessons:** 20 short lessons for intermediate players, from not losing pieces to endgames, each with moves to play, practice puzzles and a test.
- **Puzzles:** daily training near your level, topics to practise, and missed puzzles that come back later.
- **Stats:** rating graphs per time control, openings, habits, opponents and a year wrapped.
- **Profile:** ratings, records, day streak and milestones.
- **Saved on your device:** games and reviews stay in your browser.

Keyboard: arrow keys step through moves, Home and End jump, F flips the board.

## Run it

You need [Node.js](https://nodejs.org) 22 or later.

```sh
npm install
npm run dev
```

Then open the address it prints. `npm run build` creates a static site in `dist/`
that any web host can serve. `npm test` runs the tests.

`npm run build:artifact` creates a version for Claude artifacts in `dist-artifact/`.
Pages there can't contact Chess.com, so games come from PGN files. It shows a saved
profile if you add a `profile.json` with `profile`, `stats` and `archives` from the
Chess.com API, plus `avatar` and `savedAt`. When it runs there, Claude can explain moves.

## Put it online

Every push to `main` publishes the app with GitHub Pages. Switch it on once under
Settings > Pages > Source > GitHub Actions.

## Credits and license

The move rating code in `src/core`, the sounds and the packaged engine come from
[WintrChess](https://github.com/WintrCat/wintrchess) by WintrCat and contributors
(commit `d145b20`). The code in `src/core` has been trimmed to the parts used here.
The engine is [Stockfish 17](https://stockfishchess.org), built for browsers by
[stockfish.js](https://github.com/nmrugg/stockfish.js).

The puzzles in `public/puzzles.json` are a selection from the
[Lichess puzzle database](https://database.lichess.org/#puzzles) (CC0).

Everything is licensed under the [GNU GPL v3.0](LICENSE). Not affiliated with Chess.com.
