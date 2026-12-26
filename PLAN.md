# Hachigo - build plan for Claude Code

Revised 24 December 2026. This file replaces all earlier versions.

## How to work with this plan

Instructions for Claude Code:

- Keep this file as `PLAN.md` in the repo root. It is the specification.
- Work through one build phase at a time. At the end of a phase, run its check, show the result, commit, and stop. Wait for a go-ahead before starting the next phase.
- When stopping, also tell Lasse how to begin the next phase: start a new session, the `/model` and `/effort` commands to type (see "Model and effort"), and the prompt to paste. Claude Code cannot be relied on to change these itself.
- At the start of a phase marked **High effort**, remind Lasse to run `/effort high` and wait for confirmation before writing code.
- Milestone 1 (phases 1 to 7) is a complete static game. Milestone 2 (phases 8 to 10) adds the web hotel, login and sync. Do not start, scaffold or stub milestone 2 until asked.
- If something here is ambiguous, contradictory or turns out not to work, ask. Do not invent a rule or quietly change one.
- Do not add features, dependencies or modes that are not listed.
- Steps marked **Lasse** need a person: an account, a DNS setting or a judgement. Say what is needed and stop.

## Summary

Hachigo is a personal daily word game: eight 5-letter boards solved with one shared stream of guesses, in two modes, with a new puzzle per mode every day. It remembers what has been played, with scores and streaks.

| Topic | Decision |
| --- | --- |
| Modes | Standard and Sequence |
| Guess limits | Standard: par 13, hard limit 16. Sequence: par 15, hard limit 18 |
| Daily puzzles | Computed from the date in the browser; no puzzle database, no scheduled job |
| Dictionary | About 2,000 answers and about 12,000 accepted guesses, built by a script from openly available lists |
| Frontend | Vite + TypeScript, no framework, plain CSS |
| Saves | `localStorage` first; synced to an account from milestone 2 |
| Backend (milestone 2) | Small PHP + PDO API on the geek.no web hotel |
| Address | Vercel or Netlify first, then hachigo.geek.no, later hachigo.no |
| Language | English interface, British spelling |

The name is Japanese: "hachi" (eight) and "go" (word). "Hachi" also means bee, hence the mascot.

Never use the names of other word games in the interface, page title, metadata, share text or repo name, and never copy their code, artwork or word lists.

## Game rules

Every guess must be in the allowed list. It is applied to every open board at once. The eight answers on a day are all different.

### The two modes

| | Standard | Sequence |
| --- | --- | --- |
| Open boards | All eight from the start | One at a time, in order 1 to 8 |
| Par | 13 guesses | 15 guesses |
| Overtime | 3 extra guesses | 3 extra guesses |
| Hard limit | 16 guesses | 18 guesses |
| Points for a perfect game | 100 | 116 |

### Outcomes

- **Clean win:** all eight boards solved within par.
- **Overtime win:** all eight solved, using one to three overtime guesses.
- **Loss:** the hard limit is reached with a board unsolved. Show the missing answers.

The game ends as soon as all eight boards are solved or the hard limit is used. There is no early loss, even when too few guesses remain to solve every board.

### Scoring

- The score is a whole number from 0 to 100. Higher is better.
- In a won game, each board gives points: the hard limit + 1, minus the guess number that solved it. Solving a board on guess 5 gives 12 points in Standard and 14 in Sequence.
- Score = 100 x the sum of the points / the points for a perfect game, rounded to the nearest whole number, minus the overtime penalty. A perfect game solves one board on each of the guesses 1 to 8.
- The overtime penalty is 4, 9 or 15 points for a win that uses one, two or three overtime guesses, in both modes. It is taken once per game, not once per board.
- A loss scores 0, however many boards were solved. A win never scores less than 1.
- Show the score as a plain number, without a percent sign or "out of 100".

### Feedback

- Three states: correct (right letter, right place), present (in the word, wrong place), absent.
- Duplicate letters use two passes. First mark exact matches. Then, left to right, mark "present" only while unmatched copies of that letter remain in the answer.
- There is no hard mode. Repeating an earlier guess is allowed and costs a guess.
- A solved board freezes and takes no more guesses.

### Sequence rules

- Only the current board shows feedback. Later boards are hidden.
- When a board is solved, the next one opens and shows feedback for all earlier guesses.
- If an earlier guess already equals the newly opened answer, that board is solved at once, and the current guess number counts as the one that solved it. The next board then opens by the same rule, so one guess can solve several boards in a chain. This also applies on the last allowed guess.

## Daily puzzles

### Date rules

- The puzzle day is the calendar date in Europe/Oslo for every player, rolling over at Oslo midnight. Get it with `Intl.DateTimeFormat` and `timeZone: "Europe/Oslo"`, never from the device's local date.
- Handle dates as `YYYY-MM-DD` strings and do day arithmetic in UTC, so daylight saving cannot shift a puzzle.
- `EPOCH` is `2026-12-01`: puzzle number 1 in both modes. It sits before the first release on purpose, so there is an archive to test with from the start. Never change it after release. Release means the end of phase 7.
- Any date from `EPOCH` to today can be played. Future dates cannot.
- A game belongs to the date it was opened for. If midnight passes during play, it can still be finished, but it then counts as an archive game.

### Generator

Use this code as `src/engine/daily.ts`. It has been run under strict TypeScript and tested over four full cycles in both modes: always eight distinct words, no repeats within a cycle, and never two spellings of one word on the same day.

```ts
import type { Mode } from "./modes";

export interface ListVersion {
  version: number;
  from: string; // first puzzle date using this list, YYYY-MM-DD
  answers: readonly string[]; // sorted, frozen
  groupOf: ReadonlyMap<string, string>; // spelling variant -> group key, frozen
}

const SALT = "hachigo";
const DAY_MS = 86_400_000;

/** Whole days between two YYYY-MM-DD dates. UTC maths, so DST cannot interfere. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** 32-bit FNV-1a. Input is always ASCII. */
export function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(words: readonly string[], random: () => number): string[] {
  const out = [...words];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Moves words so that no day holds two spellings of one word. */
function separateVariants(words: string[], days: number, groupOf: ReadonlyMap<string, string>): void {
  const key = (i: number) => groupOf.get(words[i]!) ?? words[i]!;
  const clashes = (i: number) => {
    const start = i - (i % 8);
    for (let k = start; k < start + 8; k++) if (k !== i && key(k) === key(i)) return true;
    return false;
  };
  const size = days * 8;
  for (let i = 0; i < size; i++) {
    if (!clashes(i)) continue;
    for (let step = 1; step < days; step++) {
      const j = (i + step * 8) % size;
      [words[i], words[j]] = [words[j]!, words[i]!];
      if (!clashes(i) && !clashes(j)) break;
      [words[i], words[j]] = [words[j]!, words[i]!];
    }
  }
}

export function dailyWords(
  date: string,
  mode: Mode,
  versions: readonly ListVersion[], // ascending by from
): string[] {
  const list = [...versions].reverse().find((v) => v.from <= date);
  if (!list) throw new RangeError(`No puzzle for ${date}`);
  const days = Math.floor(list.answers.length / 8);
  const index = daysBetween(list.from, date);
  const cycle = Math.floor(index / days);
  const seed = hash32(`${SALT}:${list.version}:${mode}:${cycle}`);
  const words = shuffled(list.answers, mulberry32(seed));
  separateVariants(words, days, list.groupOf);
  const start = (index % days) * 8;
  return words.slice(start, start + 8);
}
```

Notes:

- A cycle is `floor(answers / 8)` days, about 250 days with 2,000 answers. No word repeats within a cycle in the same mode. A word may return shortly after a cycle changes.
- The two modes are independent. On roughly 3 days in 100 they share a word, which is accepted.
- Reference values for unit tests: `hash32("hachigo:1:standard:0")` is `1299814820`, and the first two results of `mulberry32(1)` are `0.6270739405881613` and `0.002735721180215478`.

### Answer-list versions

The order of puzzles depends on the exact answer list, so any change to it reshuffles everything. Therefore:

- Version 1 was approved by Lasse on 24 December 2026 and is frozen: `answers-v1.json` and `variants-v1.json` must not change.
- After release, changing answers means adding new files (`answers-v2.json` and `variants-v2.json`) with a `from` date in the future. Old versions stay in the bundle so that old dates never change.
- The allowed list is different: new allowed words can be added at any time.
- The spelling variants take part in the generator, so each answer-list version has its own variants file, frozen together with it. A later version can then add variants without changing old puzzles.

The answers ship in the bundle and can be found with developer tools. That is accepted for a personal game.

## Dictionary

| File | Expected size | Content |
| --- | --- | --- |
| `answers-v1.json` | 1,900-2,200 | Everyday words; no plurals, third-person verbs or regular past tenses |
| `allowed.json` | 11,500-12,200 | Everything accepted as a guess, including plurals, verb forms and rare words |

Every answer must also be in the allowed list. These sizes were measured on 23 December 2026 with the sources and rules below: 2,086 answers and 12,092 allowed words, before the exclusion lists.

### Sources

| Source | Where | Five-letter words | Terms |
| --- | --- | --- | --- |
| ENABLE | https://raw.githubusercontent.com/dolph/dictionary/master/enable1.txt | 8,636 | Public domain |
| SCOWL, sizes 10 to 70 | npm package `wordlist-english` 1.2.1 (dev dependency), which holds one JSON file per size and dialect | 6,510 | Permissive; the copyright and permission notice must be kept. Ship the package's `Copyright` file and credit SCOWL in the settings view |
| YAWL | https://raw.githubusercontent.com/elasticdog/yawl/master/yawl-0.3.2.03/word.list | 12,036 | Released into the public domain by its author |

Commit the raw ENABLE and YAWL files under `tools/raw/`, with a `tools/raw/SOURCES.md` that gives the URL, date and terms for each source. Do not use any list copied from another word game.

### Build script

`tools/build-wordlists.ts` is run by hand with `npm run wordlists`. Its output is committed.

1. Read all sources and keep only entries that match `^[a-z]{5}$` as written. Do not lower-case first: a capital letter marks a name.
2. Allowed = the union of all sources, minus `blocklist.txt`.
3. Answer candidates = SCOWL sizes 10, 20 and 35, from the `english`, `american` and `british` files only.
4. Remove inflected forms. A word is inflected when any of these holds, looking up the shorter word at any length in ENABLE or SCOWL:
   - it ends in S but not SS, and the word without S exists
   - it ends in ES, and the word without ES exists
   - it ends in IES, and the word with Y instead of IES exists
   - it ends in ED but not EED, and the word without ED, or without D, exists
   - it ends in IED, and the word with Y instead of IED exists
5. Remove everything in `answers-exclude.txt` and `blocklist.txt`.
6. Add everything in `answers-extra.txt`, for words the rules remove by mistake. Start it with: chaos, jeans, means, pants, shoes.
7. Write both lists sorted by plain character order, and `tools/wordlist-report.md` with the counts, the words removed by each rule, and the full answer list in columns for review.

The hand-kept files:

- `blocklist.txt`: slurs, blocked both as answers and as guesses. The sources do contain some. Claude Code proposes the list; Lasse approves it.
- `answers-exclude.txt`: words that are fine to guess but unpleasant or dull as an answer, for example fetus, feces and penis. Also irregular plurals, which rule 4 does not catch, for example geese, women and teeth. Claude Code proposes the list; Lasse reviews it with the answer list.
- `variants-v1.json`: groups of spellings of the same word. Both spellings may be answers, but never on the same day. Start with fibre/fiber, litre/liter, metre/meter, sabre/saber, flyer/flier, drily/dryly and slyer/slier, and add others found in the review.

Test words: TRAIN and CLOUD are in both lists. WHEYS, COTED and GEESE are allowed but never answers. CREED, BLEED and FOCUS must survive rule 4.

## Architecture

| Layer | Choice | Notes |
| --- | --- | --- |
| Frontend | Vite + TypeScript strict, no framework, plain CSS | Small DOM modules and one store with a reducer |
| Engine | Pure TypeScript, no DOM, no clock, no storage | Dates and lists are passed in, so everything can be unit tested |
| Tests | Vitest | Engine first, then storage and a few DOM tests |
| Tooling | Current Node LTS, npm, ESLint | Commit the lockfile |
| Hosting, milestone 1 | Vercel or Netlify, static | Build command `npm run build`, output folder `dist` |
| Hosting, milestone 2 | A folder on the geek.no web hotel | Apache and PHP; the exact setup is checked in phase 8 |

### Build rules that keep the game movable

- Vite `base: "./"`, so the same build runs at any address.
- Views use the URL hash (`#/standard`, `#/sequence/2026-12-24`, `#/archive`, `#/stats`, `#/settings`). No server rewrites are needed, and relative asset paths keep working.
- No host-specific code or serverless functions.
- No database, login or environment variables in milestone 1. Vercel and Netlify only serve the static files.
- The PHP source lives in `server/`, not in a root folder called `api/`. Vercel treats a root `api/` folder as serverless functions.
- Until release (the end of phase 7), include `<meta name="robots" content="noindex">`.

### Repo layout

```
hachigo/
  PLAN.md
  CLAUDE.md
  index.html
  src/
    engine/      evaluate.ts, game.ts, modes.ts, score.ts, daily.ts, stats.ts
    data/        answers-v1.json, allowed.json, variants-v1.json, versions.ts
    ui/          boards.ts, keyboard.ts, endscreen.ts, stats.ts, archive.ts, settings.ts, help.ts, ...
    storage/     local.ts, transfer.ts
    styles/
    date.ts      Oslo date and countdown
    main.ts
  public/        favicon and mascot placeholders
  tests/
  tools/         build-wordlists.ts, raw/ (with SOURCES.md), blocklist.txt, answers-exclude.txt, answers-extra.txt, wordlist-report.md
  .github/workflows/ci.yml
```

Milestone 2 adds `server/`, `src/storage/api.ts`, `src/storage/sync.ts`, `src/ui/account.ts` and `deploy.yml`.

### CLAUDE.md

Create it in phase 1. Keep it short:

- `PLAN.md` is the specification. One phase at a time; stop after each check.
- Vanilla TypeScript, strict mode, no UI framework, no new runtime dependencies without asking.
- British English in all interface text and documentation.
- ASCII only in source files and text. No em dashes, curly quotes, icons or emoji.
- `src/engine/` never imports from `ui/` or `storage/`, and never reads the clock.
- Colours only through CSS custom properties.
- Relative paths only.
- The commands for dev, build, test, lint and word lists.

## Saves, streaks and statistics

### What is stored

One record per mode and date, saved after every guess:

| Field | Content |
| --- | --- |
| `schema` | Record format version, starting at 1 |
| `mode`, `date` | Together they identify the game |
| `listVersion` | Answer-list version used |
| `guesses` | The guessed words in order |
| `status` | `playing`, `won` or `lost` |
| `startedAt`, `finishedAt` | ISO timestamps in UTC; `finishedAt` is null while playing |

Everything else (board state, score, clean or overtime, on-day or archive) is derived by replaying the guesses. Do not store it, so it can never disagree.

- Key: `hachigo:game:<mode>:<date>`. Settings have their own key.
- Wrap all reads and writes in try/catch. If storage is unavailable the game still works, with a short notice that progress is not saved.
- Ignore a record that is malformed or does not replay, without deleting it. A record whose `listVersion` differs from the version its date gives counts as one that does not replay.
- Reload the current game on the browser's `storage` event, so two open tabs do not overwrite each other.

### Export and import

The settings view has "Export results", which downloads all records as one JSON file, and "Import results", which validates and merges such a file. Phase 6 builds a minimal settings view with only these two; phase 7 adds the other settings. This belongs in milestone 1, for two reasons:

- Browser storage is tied to the address. Moving from Vercel or Netlify to hachigo.geek.no, and later to hachigo.no, starts with an empty history unless it is imported.
- Safari may delete a site's stored data after seven days of browser use without a visit to that site.

### Merge rules

Used by import now and by sync later, for two records with the same mode and date:

1. A finished game beats an unfinished one.
2. If both are finished, the one with the earliest `finishedAt` wins.
3. If neither is finished, the one with more guesses wins. On a tie, keep the local one.

### Statistics, per mode

- An **on-day** game is one whose `finishedAt`, as a date in Europe/Oslo, equals its puzzle date.
- Played, clean wins, overtime wins, losses and win rate. Archive games count here, with a filter for on-day games only.
- Current and longest win streak: consecutive puzzle dates with an on-day win, clean or overtime. A loss or a missed day ends it. Today, if not finished, neither extends nor ends it.
- Current and longest clean streak: the same, but only clean wins count.
- Average and best score over all finished games, where a loss counts as 0. The best is the highest. The average is taken from the rounded scores and shown with one decimal.
- The distribution of guesses used in won games (8 up to the hard limit).

## Interface

One screen per mode: a header, eight boards and an on-screen keyboard.

### Header

- Mode switch, puzzle number, date, and the guess counter.
- A button that switches the theme between Auto (follows the system), Light and Dark. The choice is saved.
- The counter shows guesses used against par, for example "9 / 13". After par it shows "Overtime 2 / 3" in a distinct style.

### Boards

- Wide screens: four columns by two rows. Phones: two columns by four rows, scrolling, with the keyboard fixed at the bottom.
- A board shows its guesses so far plus one input row. It does not show all 16 or 18 empty rows.
- Tile size comes from one CSS custom property that adapts to the screen width. It must not change during a game or when the web fonts load.
- Solved boards dim while the game is being played, and show the guess number that solved them.
- In Standard, selecting a board makes the keyboard show that board only. Selecting it again returns to all boards.
- In Sequence, unopened boards are placeholders with their number.

### Keyboard

- Physical and on-screen keys both work. Letters A to Z, Enter to submit, Backspace to delete. On screen, Enter is at the right end of the bottom row and Del at the left. Ignore keys pressed with Ctrl, Cmd or Alt.
- After an on-screen key or a board is clicked, a physical Enter must submit the guess, not click that element again. If the player reached the element with Tab, Enter activates it as usual.
- In Standard, each key carries eight small cells laid out like the boards on screen (4 x 2 or 2 x 4), showing the letter's best state per board. Solved boards are blank.
- In Sequence, or with a board selected, the whole key takes that board's colour.
- On phones, the typed word is also shown just above the keyboard, because the input rows can be scrolled out of sight. A message takes its place until the next key.
- A word that is too short or not in the list shakes the input row and shows a short message. It does not cost a guess.

### End screen

- Outcome, score, the guess number for each board, and the answers to any unsolved boards.
- After a loss, the number of solved boards takes the place of the score, for example "Loss, 7 of 8 boards solved". The same goes for the copied result.
- "Copy result" copies plain ASCII text without spoilers. X marks an unsolved board. The last line is the address the game is running at:

```
Hachigo 24 - Standard
Clean win, score 68
 5  6  7  8
 9 10 11 12
https://hachigo.vercel.app
```

- A countdown to the next puzzle at Oslo midnight, and a link to the other mode.

### Other views

- **Archive:** a month calendar per mode, with a marker for not played, in progress, clean win, overtime win and loss. Selecting a day opens that puzzle.
- **Statistics:** as defined above.
- **Settings:** high contrast, reduced motion (system, on), export and import, app and word-list version, credits, and a "Report a problem" link that opens a prefilled issue on GitHub. The game itself sends nothing.
- **Help:** the rules in a few lines, including that a higher score is better and that solving boards early gives more points and that overtime costs points, shown on the first visit and from the header.

### Accessibility

- Every tile has a text alternative with its letter and state. A live region announces the result of each guess briefly, such as which boards were solved, and not all eight boards in full.
- The high-contrast setting adds a shape or pattern per state, so state never depends on colour alone.
- Everything is reachable by keyboard, with visible focus.
- Respect `prefers-reduced-motion` and `prefers-color-scheme`.

## Design

Honey yellow, moss green and warm near-black on an off-white page.

### Colours

Define each colour once on `:root`. Dark values apply under `prefers-color-scheme: dark` unless the user has chosen light, and always when the user has chosen dark (`data-theme`).

| Role | Custom property | Light | Dark |
| --- | --- | --- | --- |
| Page | `--page` | #FAF7F0 | #16140F |
| Surface (empty tiles, cards) | `--surface` | #FFFFFF | #211E18 |
| Text | `--ink` | #1C1A17 | #F4EFE4 |
| Muted text | `--muted` | #6F6A60 | #A39C8D |
| Divider (decoration only) | `--border` | #DDD6C8 | #4A453A |
| Outline of empty tiles and controls | `--outline` | #8F8777 | #777060 |
| Correct tile | `--correct` | #4C7733 | #4C7733 |
| Letter on correct | `--on-correct` | #FFFFFF | #FFFFFF |
| Present tile | `--present` | #DDAE3A | #E3B748 |
| Letter on present | `--on-present` | #1C1A17 | #16140F |
| Absent tile | `--absent` | #D9D2C3 | #3A362D |
| Letter on absent | `--on-absent` | #4F4A42 | #B5AE9F |

- Empty tiles have an `--outline` border. Tiles with a typed letter have an `--ink` border.
- Honey is only used as a fill with dark text on it, never as text on a light page.
- Absent tiles are meant to recede into the page.

Add a unit test that reads the values from the CSS and checks WCAG contrast: at least 4.5 for each letter on its tile and for `--ink` and `--muted` on both `--page` and `--surface`, and at least 3 for `--outline` on `--page` and `--surface`. The values above pass.

### Typography

- Fraunces 600 for the wordmark and headings: `"Fraunces", Georgia, "Times New Roman", serif`.
- Inter 400, 500 and 700 for everything else: `"Inter", Helvetica, Arial, sans-serif`. Tiles use 700 and capitals.
- Load both from Google Fonts with one stylesheet link, `display=swap` and `preconnect`. Request only these weights.
- Counters and scores use `font-variant-numeric: tabular-nums`. If the digits still do not line up, give them a fixed width.

### Mascot and logo

A bee and a figure 8 built from hexagons are being designed separately. Until they arrive, set the wordmark as text and use a plain honey-coloured hexagon as the favicon. Keep these files in `public/` so they can be swapped without code changes. Do not draw a bee.

## Milestone 2: web hotel, login and sync

For later. Do not build any of this during milestone 1.

### Addresses

| Step | Address | What happens to the others |
| --- | --- | --- |
| A | A Vercel or Netlify address | - |
| B | hachigo.geek.no | geek.no/hachigo redirects here; the Vercel address becomes a "moved" page |
| C | hachigo.no | geek.no/hachigo redirects here; hachigo.geek.no and the Vercel address are "moved" pages that point here |

- Step B can be skipped. Going straight to hachigo.no is better if it is ready, because every move costs the players an export and an import.
- Only one address serves the game at a time. Browsers treat each address as a separate site with its own saves and login.
- An address that has served the game must not redirect, because the saved games there would be out of reach. It becomes a "moved" page instead; see below.
- geek.no/hachigo must only ever redirect. It shares an origin with the WordPress blog, so anything running there could read the game's data.
- Use temporary redirects (302) in step B and permanent ones (301) only in step C. Browsers cache permanent redirects.
- Step C needs the web hotel to accept hachigo.no as an extra domain with its own certificate. If it can only be forwarded, stay at step B and let hachigo.no forward to it. Do not use masked or framed forwarding.
- After sync exists, players who have logged in only need to log in at the new address. The "moved" page is still needed for the others.

### The "moved" page

Replaces the game at an old address, on every route:

- No game can be played there. It says that Hachigo has moved, and to where.
- "Export results" downloads the same file as in the settings view, including unfinished games. It never changes or deletes what is saved.
- A link opens the settings view at the new address, where "Import results" is, with a line on what to do there.
- It says that a home screen icon opens the old address and can have saved games of its own: export from the icon, then add the new address to the home screen and import there.
- It says that settings are not part of the export.
- Open the new address and check that an import works there before the old one is closed.
- Keep the page up for as long as the old address is available.

### Accounts

- **Now:** one user, no registration page or endpoint. The tables support several users from the start.
- **Next:** registration with an invite code, an email address per user, and password reset by emailed link (random single-use token, stored hashed, valid for one hour).
- **Far future:** open registration, with email verification, stricter rate limits and a privacy notice. Reconsider loading fonts from Google at that point.

### Backend rules

- PHP 8 with PDO, served under `api/` next to the game, so everything is same-origin.
- Database: MySQL if the web hotel only offers a control panel, because users and passwords can then be managed there. SQLite if there is shell access. Use only SQL that works in both, and do the upsert as select-then-write in a transaction.
- With SQLite, the file lives outside the web root, or in a folder that denies all web access.
- Passwords use `password_hash`. The session cookie is HttpOnly, Secure and SameSite=Lax with no `Domain` attribute, and its ID is regenerated at login.
- Requests that change data must be JSON and carry a custom header, as CSRF protection.
- Limit failed logins per username and per IP address.
- `server/tools/create-user.php` runs locally on the command line and is never uploaded. It asks for a username and password and prints the SQL to create the user or reset the password.
- Secrets live in a config file on the server that is not in the repo. Commit only `config.example.php`.

### Tables

| Table | Columns |
| --- | --- |
| `users` | id, username (unique), password_hash, created_at |
| `results` | id, user_id, mode, puzzle_date, list_version, guesses (JSON text), status, started_at, finished_at, updated_at; unique on (user_id, mode, puzzle_date) |
| `login_attempts` | id, username, ip, attempted_at |

### API

| Request | Purpose |
| --- | --- |
| POST `api/login`, POST `api/logout` | Start and end a session |
| GET `api/me` | The current user, or 401 |
| GET `api/results` | All results for the user |
| PUT `api/results/{mode}/{date}` | Save one game; the server applies the merge rules and returns the record that won |

The server checks format, mode, date and guess count, but does not replay games. It trusts the player's own `finishedAt`, which is acceptable for a personal game. Statistics are computed in the browser, so there is no statistics endpoint.

### Sync

- The game always saves locally first and never waits for the network.
- When logged in, send the record after each guess. If that fails, mark it as unsent and retry on the next guess, on page load and when the browser comes back online.
- At login and on page load, fetch all results, merge, and send back anything the server lacks. This also uploads games played while logged out.
- An expired login leaves the local game untouched and asks for a new login in the account view.
- Logging out keeps the local results and says so.

## Build phases

### Milestone 1: the static game

1. **Scaffold.** Vite, TypeScript strict, ESLint, Vitest, `CLAUDE.md`, `.gitignore`, and a CI workflow that runs lint, tests and build.
   - Check: lint, tests and build pass from a clean clone, and `dist` works when served from a subfolder.
   - **Lasse:** connect the repo to Vercel or Netlify. After that, every push deploys.
2. **Word lists.** The build script, both lists, the hand-kept files, `SOURCES.md` and the report.
   - Check: tests for format, subset, size and the test words listed above.
   - **Lasse:** read through the answer list and approve the blocklist. Then version 1 is frozen. Do not continue without this approval.
3. **Engine.** **High effort.** Feedback, modes, game state and scoring.
   - Check: tests for duplicate letters in guess and answer, par and overtime boundaries, winning and losing on the last guess, Sequence opening with a chain of already guessed words, repeated guesses, and replaying a saved game.
4. **Daily generator and dates.** The code above, `versions.ts` and `date.ts`.
   - Check: tests for the reference values, two full cycles without repeats, variants kept apart, a version change that leaves earlier dates untouched, both daylight-saving changes, and a device in another time zone. Also store the first week of real puzzles as a fixture, so that any accidental change fails a test.
5. **Playable game.** Boards, keyboard, counter, both modes, colours, fonts, saving and resuming.
   - Check: play both modes to a win and to a loss in a browser at phone and desktop width. Reload in the middle of a game and get the same state. The contrast test passes.
6. **End screen, archive, statistics, export and import.** **High effort.** Includes a minimal settings view that holds only export and import.
   - Check: tests for streaks (missed day, loss, unfinished today, archive games, a game finished after midnight) and for all merge rules. Exporting, clearing storage and importing restores everything.
7. **Finish.** Help, the remaining settings, high contrast, reduced motion, accessibility, and a web manifest with icons so the game can be added to a phone's home screen. No service worker. Last, remove the `noindex` tag and its test: this is the release, and `EPOCH` is locked from here on.
   - Check: Lighthouse accessibility has no failed audits, a full game can be played by keyboard alone, and the deployed site works on a real phone (**Lasse**).

### Milestone 2: web hotel, login and sync

8. **Move to the web hotel.** Find out the PHP version, database options, shell access, upload method (SFTP or FTPS) and certificate for hachigo.geek.no. Then set up a deploy workflow with its credentials in GitHub secrets, long caching for hashed assets, `no-cache` for `index.html`, the redirect from geek.no/hachigo, and the "moved" page for the Vercel address.
   - Check: hachigo.geek.no serves the game over https, geek.no/hachigo redirects to it, and a history exported from the "moved" page at the Vercel address imports correctly, also from a home screen icon on an iPhone.
9. **Backend.** Tables, endpoints, sessions, rate limiting, the user script, and a dated database backup.
   - Check: endpoint tests against a local PHP server, 401 without a login, and no access over the web to the database, config or tools.
10. **Sync.** **High effort.** Account view, sending, fetching and merging.
    - Check: start a game in one browser and finish it in another. Play offline, reconnect and see it arrive. Conflicts follow the merge rules.

Moving on to hachigo.no (step C) is a change of configuration, not a build phase.

## Model and effort

Opus 5.6 at medium effort is the default, in one new session per phase. Do not use subagents. `PLAN.md`, `CLAUDE.md` and the commits carry everything the next session needs.

| Phase | Effort | If the Pro limits become a problem |
| --- | --- | --- |
| 1 Scaffold | Medium | Sonnet |
| 2 Word lists | Medium | Sonnet |
| 3 Engine | **High** | Stay on Opus; wait for the limit to reset |
| 4 Daily generator and dates | Medium | Stay on Opus |
| 5 Playable game | Medium | Stay on Opus |
| 6 End screen, archive, statistics, transfer | **High** | Stay on Opus; wait for the limit to reset |
| 7 Finish | Medium | Sonnet |
| 8 Move to the web hotel | Medium | Stay on Opus |
| 9 Backend | Medium | Stay on Opus |
| 10 Sync | **High** | Stay on Opus; wait for the limit to reset |

Phases 3, 6 and 10 hold the game rules, streaks and merging, where mistakes are easy to make and hard to see.

Commands: `/model opus`, `/model sonnet`, `/effort high`, `/effort medium`. The effort level can carry over to later sessions, so set it back to medium after a high-effort phase.

Prompt for each new session, with the right number:

```
Read PLAN.md and CLAUDE.md. Do phase N only. Run its check, show me the result, commit and stop.
```

## Not included

Free play, hard mode, leaderboards, other languages, offline support through a service worker, and server-side checking of guesses. Keep the mode rules in one module, so a mode can be added later.
