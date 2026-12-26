import type { Board, Game } from "./game";
import { MODES, OVERTIME_PENALTIES } from "./modes";

export type Outcome = "clean win" | "overtime win" | "loss";

/** Null while the game is being played. */
export function outcome(game: Game): Outcome | null {
  if (game.status === "playing") return null;
  if (game.status === "lost") return "loss";
  return game.guesses.length <= MODES[game.mode].par ? "clean win" : "overtime win";
}

/** The earlier a board is solved, the more points it gives. An unsolved one gives none. */
export function boardPoints(game: Game, board: Board): number {
  return board.solvedAt === null ? 0 : pointsAt(game, board.solvedAt);
}

/** The score of a finished game. Higher is better: a loss is always 0, and a win is from 1 to 100. */
export function totalScore(game: Game): number {
  if (game.status === "lost") return 0;
  const points = game.boards.reduce((sum, board) => sum + boardPoints(game, board), 0);
  // A perfect game solves one board on each guess from the first.
  const perfect = game.boards.reduce((sum, _board, i) => sum + pointsAt(game, i + 1), 0);
  const overtime = game.guesses.length - MODES[game.mode].par;
  const penalty = OVERTIME_PENALTIES[overtime - 1] ?? 0;
  return Math.max(1, Math.round((100 * points) / perfect) - penalty);
}

/** The score of a won game in words, or the number of solved boards after a loss. */
export function scoreText(game: Game): string {
  if (game.status !== "lost") return `score ${String(totalScore(game))}`;
  const solved = game.boards.filter((board) => board.solvedAt !== null).length;
  return `${String(solved)} of ${String(game.boards.length)} boards solved`;
}

function pointsAt(game: Game, guess: number): number {
  return MODES[game.mode].hardLimit + 1 - guess;
}
