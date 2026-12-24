# Hachigo

A daily word game: eight five-letter words, solved at the same time with one shared stream of guesses.

**Play it at [hachigo.vercel.app](https://hachigo.vercel.app).**

![A Standard game after four guesses, with eight boards and an on-screen keyboard](docs/screenshot.jpg)

The name is Japanese: "hachi" is eight and "go" is word. "Hachi" also means bee.

## How to play

Type a five-letter word and press Enter. The guess counts on every open board, and each letter gets a colour:

- **Green:** the right letter in the right place
- **Yellow:** the letter is in the word, but in another place
- **Grey:** the letter is not in the word, or not that many times

There are two modes, each with a new puzzle every day at midnight in Oslo:

| | Standard | Sequence |
| --- | --- | --- |
| Open boards | All eight from the start | One at a time, in order |
| Par | 13 guesses | 15 guesses |
| Overtime | 3 more guesses | 3 more guesses |

Solve all eight within par for a clean win, or in overtime for an overtime win. The score is the sum of the guess numbers that solved each board, so lower is better. The best possible is 36.

In Standard, click a board to see only that board on the keyboard.

The button in the header switches between automatic, light and dark colours.

Games are saved in your browser, so you can close the page and carry on later. There are no accounts and no tracking code. To keep a copy of your results or move them to another browser, use Export results and Import results under Settings.

## Status

Both modes are playable, with an archive of earlier puzzles, statistics, and export and import of results. Still to come: more settings and help. [PLAN.md](PLAN.md) is the full specification and build plan.

## Development

Hachigo is a static site built with Vite and strict TypeScript, without a framework. It needs Node 24 or newer.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts a development server |
| `npm test` | Runs the unit tests |
| `npm run lint` | Runs ESLint |
| `npm run build` | Checks the types and builds to `dist/` |
| `npm run wordlists` | Rebuilds the word lists from their sources |

The code is in four parts:

- `src/engine/` holds the rules, the scoring, the statistics and the daily puzzle generator, with no access to the page or the clock
- `src/data/` holds the word lists
- `src/storage/` saves, restores, exports and imports games
- `src/ui/` draws the boards, the keyboard and the other views

Each puzzle is computed from its date in the browser, so there is no server or puzzle database. That is why the first version of the answer list is frozen: changing one word would reshuffle every puzzle.

## Credits

The word lists are built from [ENABLE](https://github.com/dolph/dictionary), [YAWL](https://github.com/elasticdog/yawl) and [SCOWL](http://wordlist.aspell.net/). ENABLE and YAWL are in the public domain. SCOWL is copyright Kevin Atkinson and others, and its [notice](public/scowl-copyright.txt) ships with the game. See [SOURCES.md](tools/raw/SOURCES.md) for details.

The fonts are [Fraunces](https://fonts.google.com/specimen/Fraunces) and [Inter](https://fonts.google.com/specimen/Inter), loaded from Google Fonts.
