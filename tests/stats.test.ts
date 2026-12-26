import { describe, expect, test } from "vitest";
import { VERSIONS, ALLOWED } from "../src/data/versions";
import { osloDate } from "../src/date";
import { dailyWords } from "../src/engine/daily";
import { replay } from "../src/engine/game";
import type { Mode } from "../src/engine/modes";
import { computeStats, type Result } from "../src/engine/stats";

const TODAY = "2026-12-20";
const misses = (n: number) => Array<string>(n).fill("wheys");
type Kind = "clean" | "overtime" | "loss" | "playing";

/** A game on a December date. It is finished at noon in Oslo on the same day unless a time is given. */
function result(day: number, kind: Kind, finishedAt?: string, mode: Mode = "standard"): Result {
  const date = `2026-12-${String(day).padStart(2, "0")}`;
  const words = dailyWords(date, mode, VERSIONS);
  const par = mode === "standard" ? 13 : 15;
  const guesses = {
    clean: words,
    overtime: [...misses(par + 1 - 8), ...words],
    loss: misses(par + 3),
    playing: misses(3),
  }[kind];
  const game = replay(mode, words, guesses, ALLOWED);
  if (!game) throw new Error("the game does not replay");
  const finishedOn = kind === "playing" ? null : osloDate(new Date(finishedAt ?? `${date}T11:00:00Z`));
  return { date, finishedOn, game };
}
const stats = (results: Result[], onDayOnly = false) => computeStats("standard", results, TODAY, onDayOnly);
const wins = (results: Result[]) => stats(results).winStreak;
const cleans = (results: Result[]) => stats(results).cleanStreak;

describe("win streak", () => {
  test("is 0 without any games", () => {
    expect(wins([])).toEqual({ current: 0, longest: 0 });
  });

  test("counts clean and overtime wins on consecutive dates up to today", () => {
    expect(wins([result(18, "clean"), result(19, "overtime"), result(20, "clean")])).toEqual({ current: 3, longest: 3 });
  });

  test("does not depend on the order of the games", () => {
    expect(wins([result(20, "clean"), result(18, "clean"), result(19, "clean")])).toEqual({ current: 3, longest: 3 });
  });

  test.each<[string, Result[]]>([
    ["not started", []],
    ["unfinished", [result(20, "playing")]],
  ])("is neither extended nor ended by today when it is %s", (_name, today) => {
    expect(wins([result(18, "clean"), result(19, "clean"), ...today])).toEqual({ current: 2, longest: 2 });
  });

  test("ends with a loss today", () => {
    expect(wins([result(18, "clean"), result(19, "clean"), result(20, "loss")])).toEqual({ current: 0, longest: 2 });
  });

  test("ends with a loss earlier, and starts again after it", () => {
    const games = [result(15, "clean"), result(16, "clean"), result(17, "clean"), result(18, "loss"), result(19, "clean")];
    expect(wins(games)).toEqual({ current: 1, longest: 3 });
  });

  test("ends with a missed day", () => {
    expect(wins([result(16, "clean"), result(17, "clean"), result(19, "clean")])).toEqual({ current: 1, longest: 2 });
    expect(wins([result(17, "clean"), result(18, "clean")])).toEqual({ current: 0, longest: 2 });
  });

  test("ends with a day that was started but not finished", () => {
    expect(wins([result(18, "clean"), result(19, "playing"), result(20, "clean")])).toEqual({ current: 1, longest: 1 });
  });

  test("is not repaired by playing a missed day from the archive", () => {
    const archived = result(18, "clean", "2026-12-20T09:00:00Z");
    expect(wins([result(17, "clean"), archived, result(19, "clean"), result(20, "clean")])).toEqual({ current: 2, longest: 2 });
  });

  test("is not ended by losing an archive game", () => {
    const archived = result(10, "loss", "2026-12-20T09:00:00Z");
    expect(wins([archived, result(19, "clean"), result(20, "clean")])).toEqual({ current: 2, longest: 2 });
  });

  test("does not count a game finished after midnight in Oslo", () => {
    const inTime = result(19, "clean", "2026-12-19T22:59:59Z");
    const tooLate = result(19, "clean", "2026-12-19T23:00:00Z");
    expect(wins([result(18, "clean"), inTime, result(20, "clean")]).current).toBe(3);
    expect(wins([result(18, "clean"), tooLate, result(20, "clean")])).toEqual({ current: 1, longest: 1 });
  });

  test("runs over a change of month and year", () => {
    const games = [result(30, "clean"), result(31, "clean")];
    expect(computeStats("standard", games, "2027-01-01", false).winStreak).toEqual({ current: 2, longest: 2 });
    expect(computeStats("standard", games, "2027-01-02", false).winStreak).toEqual({ current: 0, longest: 2 });
  });
});

describe("clean streak", () => {
  test("is ended by an overtime win, which keeps the win streak", () => {
    const games = [result(17, "clean"), result(18, "clean"), result(19, "overtime"), result(20, "clean")];
    expect(cleans(games)).toEqual({ current: 1, longest: 2 });
    expect(wins(games)).toEqual({ current: 4, longest: 4 });
  });

  test("is ended by an overtime win today", () => {
    expect(cleans([result(19, "clean"), result(20, "overtime")])).toEqual({ current: 0, longest: 1 });
  });
});

describe("totals", () => {
  const games = [
    result(1, "clean", "2026-12-20T09:00:00Z"), // archive, score 100
    result(2, "loss", "2026-12-20T09:00:00Z"), // archive, score 0
    result(18, "clean"), // score 100
    result(19, "overtime"), // 7 to 14, score 136 - 84 - 4 = 48
    result(20, "playing"),
  ];

  test("count archive games but not unfinished ones", () => {
    const all = stats(games);
    expect(all).toMatchObject({ played: 4, cleanWins: 2, overtimeWins: 1, losses: 1, winRate: 0.75, bestScore: 100 });
    expect(all.averageScore).toBe((100 + 0 + 100 + 48) / 4);
  });

  test("can be limited to on-day games, without changing the streaks", () => {
    const onDay = stats(games, true);
    expect(onDay).toMatchObject({ played: 2, cleanWins: 1, overtimeWins: 1, losses: 0, winRate: 1, averageScore: 74 });
    expect(onDay.winStreak).toEqual(stats(games).winStreak);
  });

  test("are empty without games", () => {
    expect(stats([result(20, "playing")])).toMatchObject({ played: 0, winRate: null, averageScore: null, bestScore: null });
  });

  test("the distribution counts won games from 8 guesses to the hard limit", () => {
    const { distribution } = stats(games);
    expect(distribution.map(({ guesses }) => guesses)).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16]);
    expect(distribution.map(({ games: n }) => n)).toEqual([2, 0, 0, 0, 0, 0, 1, 0, 0]);
    const sequence = [result(3, "overtime", undefined, "sequence")];
    const lengths = computeStats("sequence", sequence, TODAY, false).distribution;
    expect(lengths.at(-1)?.guesses).toBe(18);
    expect(lengths.find(({ guesses }) => guesses === 16)?.games).toBe(1);
  });
});
