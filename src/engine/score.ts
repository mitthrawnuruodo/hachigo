import type { Board, Game } from "./game";
import { MODES } from "./modes";

export type Outcome = "clean win" | "overtime win" | "loss";

/** Null while the game is being played. */
export function outcome(game: Game): Outcome | null {
  if (game.status === "playing") return null;
  if (game.status === "lost") return "loss";
  return game.guesses.length <= MODES[game.mode].par ? "clean win" : "overtime win";
}

/** The guess number that solved the board, or the hard limit + 1 for an unsolved one. */
export function boardScore(game: Game, board: Board): number {
  return board.solvedAt ?? MODES[game.mode].hardLimit + 1;
}

/** The score of a finished game. Lower is better. */
export function totalScore(game: Game): number {
  return game.boards.reduce((sum, board) => sum + boardScore(game, board), 0);
}
