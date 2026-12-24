import { evaluate, type LetterState } from "./evaluate";
import { BOARD_COUNT, MODES, type Mode } from "./modes";

export interface Board {
  readonly answer: string;
  /** False only in Sequence, for boards that have not been reached. */
  readonly open: boolean;
  /** The guess number that solved the board, counted from 1. */
  readonly solvedAt: number | null;
}

export type Status = "playing" | "won" | "lost";

export interface Game {
  readonly mode: Mode;
  readonly guesses: readonly string[];
  readonly boards: readonly Board[];
  readonly status: Status;
}

export type Refusal = "too short" | "not in list" | "finished";

export type GuessResult =
  | { readonly ok: true; readonly game: Game }
  | { readonly ok: false; readonly reason: Refusal };

export function newGame(mode: Mode, answers: readonly string[]): Game {
  if (answers.length !== BOARD_COUNT || new Set(answers).size !== BOARD_COUNT) {
    throw new RangeError(`A game needs ${String(BOARD_COUNT)} different answers`);
  }
  const boards = answers.map((answer, i) => ({
    answer,
    open: MODES[mode].opening === "all" || i === 0,
    solvedAt: null,
  }));
  return { mode, guesses: [], boards, status: "playing" };
}

/** Plays one guess, in lower case. A refused guess costs nothing. The given game is not changed. */
export function playGuess(game: Game, guess: string, allowed: ReadonlySet<string>): GuessResult {
  if (game.status !== "playing") return { ok: false, reason: "finished" };
  if (guess.length < 5) return { ok: false, reason: "too short" };
  if (!allowed.has(guess)) return { ok: false, reason: "not in list" };

  const guesses = [...game.guesses, guess];
  const boards = updateBoards(game, guesses);
  const status = boards.every((board) => board.solvedAt !== null)
    ? "won"
    : guesses.length >= MODES[game.mode].hardLimit
      ? "lost"
      : "playing";
  return { ok: true, game: { mode: game.mode, guesses, boards, status } };
}

/**
 * An open board is solved when its answer is among the guesses. In Sequence that opens the next
 * board, which an earlier guess may solve in turn, so one guess can solve several in a chain.
 */
function updateBoards(game: Game, guesses: readonly string[]): Board[] {
  let previousSolved = false;
  return game.boards.map((board) => {
    const open = board.open || (MODES[game.mode].opening === "in order" && previousSolved);
    const solvedAt = board.solvedAt ?? (open && guesses.includes(board.answer) ? guesses.length : null);
    previousSolved = solvedAt !== null;
    return { answer: board.answer, open, solvedAt };
  });
}

/** Rebuilds a game from its saved guesses, or returns null if they break the rules. */
export function replay(
  mode: Mode,
  answers: readonly string[],
  guesses: readonly string[],
  allowed: ReadonlySet<string>,
): Game | null {
  let game = newGame(mode, answers);
  for (const guess of guesses) {
    const result = playGuess(game, guess, allowed);
    if (!result.ok) return null;
    game = result.game;
  }
  return game;
}

/** The feedback a board shows: none until it opens, and nothing after the guess that solved it. */
export function boardFeedback(game: Game, board: Board): LetterState[][] {
  if (!board.open) return [];
  return game.guesses.slice(0, board.solvedAt ?? undefined).map((guess) => evaluate(guess, board.answer));
}

/** The best state each guessed letter has reached on a board. */
export function letterStates(game: Game, board: Board): Map<string, LetterState> {
  const rank: Record<LetterState, number> = { absent: 0, present: 1, correct: 2 };
  const best = new Map<string, LetterState>();
  boardFeedback(game, board).forEach((row, r) => {
    row.forEach((state, i) => {
      const letter = game.guesses[r]?.[i] ?? "";
      const known = best.get(letter);
      if (known === undefined || rank[state] > rank[known]) best.set(letter, state);
    });
  });
  return best;
}
