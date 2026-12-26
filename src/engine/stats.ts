import { daysBetween } from "./daily";
import type { Game } from "./game";
import { MODES, type Mode } from "./modes";
import { outcome, totalScore, type Outcome } from "./score";

/** One saved game of the mode in question. */
export interface Result {
  /** The puzzle date. */
  readonly date: string;
  /** The date in Oslo when the game was finished, or null while it is being played. */
  readonly finishedOn: string | null;
  readonly game: Game;
}

export interface Streak {
  readonly current: number;
  readonly longest: number;
}

export interface Stats {
  readonly played: number;
  readonly cleanWins: number;
  readonly overtimeWins: number;
  readonly losses: number;
  /** From 0 to 1, or null when nothing is played. */
  readonly winRate: number | null;
  /** Over all finished games. A loss counts as 0. */
  readonly averageScore: number | null;
  readonly bestScore: number | null;
  /** Won games by the number of guesses used, from 8 to the hard limit. */
  readonly distribution: readonly { readonly guesses: number; readonly games: number }[];
  readonly winStreak: Streak;
  readonly cleanStreak: Streak;
}

/** The streaks always use on-day games only. The rest does so when onDayOnly is set. */
export function computeStats(mode: Mode, results: readonly Result[], today: string, onDayOnly: boolean): Stats {
  const finished = results.filter((result) => result.game.status !== "playing");
  const onDay = finished.filter((result) => result.finishedOn === result.date);
  const games = (onDayOnly ? onDay : finished).map((result) => result.game);

  const count = (wanted: Outcome) => games.filter((game) => outcome(game) === wanted).length;
  const cleanWins = count("clean win");
  const overtimeWins = count("overtime win");
  const scores = games.map(totalScore);
  const played = games.length;
  const lengths = Array.from({ length: MODES[mode].hardLimit - 7 }, (_, i) => i + 8);

  return {
    played,
    cleanWins,
    overtimeWins,
    losses: count("loss"),
    winRate: played === 0 ? null : (cleanWins + overtimeWins) / played,
    averageScore: played === 0 ? null : scores.reduce((sum, score) => sum + score, 0) / played,
    bestScore: played === 0 ? null : Math.max(...scores),
    distribution: lengths.map((guesses) => ({
      guesses,
      games: games.filter((game) => game.status === "won" && game.guesses.length === guesses).length,
    })),
    winStreak: streak(onDay, today, (result) => result !== "loss"),
    cleanStreak: streak(onDay, today, (result) => result === "clean win"),
  };
}

/** Counts consecutive puzzle dates with an on-day result that counts. */
function streak(onDay: readonly Result[], today: string, counts: (result: Outcome | null) => boolean): Streak {
  const dates = onDay
    .filter(({ game }) => counts(outcome(game)))
    .map(({ date }) => date)
    .sort();
  let longest = 0;
  let run = 0;
  dates.forEach((date, i) => {
    const before = dates[i - 1];
    run = before !== undefined && daysBetween(before, date) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  // The last run is still going if it reaches today, or yesterday while today is not finished.
  const last = dates.at(-1);
  const daysAgo = last === undefined ? Infinity : daysBetween(last, today);
  const todayFinished = onDay.some(({ date }) => date === today);
  const going = daysAgo === 0 || (daysAgo === 1 && !todayFinished);
  return { current: going ? run : 0, longest };
}
