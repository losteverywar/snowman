# Snowman chess review

Reviews your chess games in the browser with Stockfish 17. Enter your Chess.com
username, pick a game, and every move is rated and explained.

- **Chess.com games:** profile, ratings and monthly games by username, with no password. Search and filter by time control, result and colour.
- **Any other game:** paste a PGN or open a PGN file.
- **Game review:** move ratings from Brilliant to Blunder, accuracy per player and game phase, evaluation graph, and the better move with a short explanation.
- **Explore:** move the pieces at any point to try your own ideas with live engine lines.
- **Retry mistakes:** go back to each mistake and find a better move, with hints.
- **Saved reviews:** kept in your browser, on your device.

Keyboard: arrow keys step through moves, Home and End jump, F flips the board.

## Run it

You need [Node.js](https://nodejs.org) 22 or later.

```sh
npm install
npm run dev
```

Then open the address it prints. `npm run build` creates a static site in `dist/`
that any web host can serve. `npm test` runs the tests.

## Put it online

Every push to `main` publishes the app with GitHub Pages. Switch it on once under
Settings > Pages > Source > GitHub Actions.

## Credits and license

The move rating code in `src/core`, the sounds and the packaged engine come from
[WintrChess](https://github.com/WintrCat/wintrchess) by WintrCat and contributors
(commit `d145b20`). The code in `src/core` has been trimmed to the parts used here.
The engine is [Stockfish 17](https://stockfishchess.org), built for browsers by
[stockfish.js](https://github.com/nmrugg/stockfish.js).

Everything is licensed under the [GNU GPL v3.0](LICENSE). Not affiliated with Chess.com.
