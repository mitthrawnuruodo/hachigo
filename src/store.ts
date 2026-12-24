import { ALLOWED, listVersionOn, VERSIONS } from "./data/versions";
import { dailyWords } from "./engine/daily";
import { newGame, playGuess, type Game, type Refusal } from "./engine/game";
import { MODES, type Mode } from "./engine/modes";
import { outcome, totalScore } from "./engine/score";
import type { GameRecord, SavedGame } from "./storage/local";

export interface State {
  readonly date: string;
  readonly game: Game;
  readonly startedAt: string | null;
  readonly finishedAt: string | null;
  /** The letters typed so far, in lower case. */
  readonly typing: string;
  /** The board the keyboard shows in Standard, or null for all of them. */
  readonly selected: number | null;
  /** Shown above the keyboard. */
  readonly message: string;
  /** Read out by screen readers only. */
  readonly announcement: string;
  /** Goes up by one for each refused guess, so the view knows when to shake. */
  readonly refusals: number;
}

export type Action =
  | { readonly type: "open"; readonly mode: Mode; readonly date: string; readonly saved: SavedGame | null }
  | { readonly type: "reload"; readonly saved: SavedGame | null }
  | { readonly type: "letter"; readonly letter: string }
  | { readonly type: "delete" }
  | { readonly type: "submit"; readonly now: string }
  | { readonly type: "select"; readonly board: number };

const REFUSALS: Record<Refusal, string> = {
  "too short": "Too short",
  "not in list": "Not in the word list",
  finished: "",
};

export function openGame(mode: Mode, date: string, saved: SavedGame | null): State {
  const game = saved?.game ?? newGame(mode, dailyWords(date, mode, VERSIONS));
  return {
    date,
    game,
    startedAt: saved?.record.startedAt ?? null,
    finishedAt: saved?.record.finishedAt ?? null,
    typing: "",
    selected: null,
    message: resultText(game),
    announcement: "",
    refusals: 0,
  };
}

export function reduce(state: State, action: Action): State {
  const { game } = state;
  if (action.type === "open") return openGame(action.mode, action.date, action.saved);
  if (action.type === "reload") {
    const next = openGame(game.mode, state.date, action.saved);
    if (next.game.status !== "playing") return next;
    return { ...next, typing: state.typing, selected: stillOpen(next.game, state.selected) };
  }
  if (game.status !== "playing") return state;
  switch (action.type) {
    case "letter":
      if (state.typing.length >= 5) return state;
      return { ...state, typing: state.typing + action.letter, message: "" };
    case "delete":
      return { ...state, typing: state.typing.slice(0, -1), message: "" };
    case "select": {
      const board = game.boards[action.board];
      if (game.mode !== "standard" || !board || board.solvedAt !== null) return state;
      return { ...state, selected: state.selected === action.board ? null : action.board };
    }
    case "submit": {
      const result = playGuess(game, state.typing, ALLOWED);
      if (!result.ok) {
        return { ...state, message: REFUSALS[result.reason], refusals: state.refusals + 1 };
      }
      return {
        ...state,
        game: result.game,
        startedAt: state.startedAt ?? action.now,
        finishedAt: result.game.status === "playing" ? null : action.now,
        typing: "",
        selected: stillOpen(result.game, state.selected),
        message: resultText(result.game),
        announcement: guessText(result.game),
      };
    }
  }
}

/** A solved board has nothing more to show on the keyboard, so selecting it ends when it is solved. */
function stillOpen(game: Game, selected: number | null): number | null {
  if (selected === null || game.status !== "playing") return null;
  return game.boards[selected]?.solvedAt === null ? selected : null;
}

function resultText(game: Game): string {
  const result = outcome(game);
  if (result === null) return "";
  const missing = game.boards.filter((board) => board.solvedAt === null).map((board) => board.answer.toUpperCase());
  const text = `${result.charAt(0).toUpperCase()}${result.slice(1)}, score ${String(totalScore(game))}`;
  return missing.length === 0 ? text : `${text}. Not solved: ${missing.join(", ")}`;
}

function guessText(game: Game): string {
  const number = game.guesses.length;
  const solved = game.boards.flatMap((board, i) => (board.solvedAt === number ? [String(i + 1)] : []));
  const boards = solved.length === 0 ? "no board" : `board ${solved.join(", ")}`;
  return `Guess ${String(number)} solved ${boards}.`;
}

/** The guess counter in the header. */
export function counterText(game: Game): { readonly text: string; readonly overtime: boolean } {
  const { par, hardLimit } = MODES[game.mode];
  const used = game.guesses.length;
  if (used <= par) return { text: `${String(used)} / ${String(par)}`, overtime: false };
  return { text: `Overtime ${String(used - par)} / ${String(hardLimit - par)}`, overtime: true };
}

/** What to save, or null before the first guess. */
export function toRecord(state: State): GameRecord | null {
  const listVersion = listVersionOn(state.date);
  if (state.startedAt === null || listVersion === undefined) return null;
  return {
    schema: 1,
    mode: state.game.mode,
    date: state.date,
    listVersion,
    guesses: state.game.guesses,
    status: state.game.status,
    startedAt: state.startedAt,
    finishedAt: state.finishedAt,
  };
}

export interface Store {
  readonly state: () => State;
  readonly dispatch: (action: Action) => void;
}

/** Calls onChange after every action that changed the state. */
export function createStore(initial: State, onChange: (state: State, previous: State) => void): Store {
  let state = initial;
  return {
    state: () => state,
    dispatch(action) {
      const previous = state;
      state = reduce(state, action);
      if (state !== previous) onChange(state, previous);
    },
  };
}
