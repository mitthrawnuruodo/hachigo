import { describe, expect, test } from "vitest";
import allowedList from "../src/data/allowed.json";
import { boardFeedback, newGame, playGuess, replay, type Game } from "../src/engine/game";
import type { Mode } from "../src/engine/modes";
import { boardPoints, outcome, scoreText, totalScore } from "../src/engine/score";

const allowed = new Set(allowedList);
const ANSWERS = ["train", "cloud", "bread", "fight", "jumpy", "vixen", "whole", "sorry"];
const MISS = "wheys"; // allowed, never an answer
const misses = (n: number) => Array<string>(n).fill(MISS);

function play(mode: Mode, guesses: string[]): Game {
  return guesses.reduce((game, guess) => {
    const result = playGuess(game, guess, allowed);
    if (!result.ok) throw new Error(`${guess} was refused: ${result.reason}`);
    return result.game;
  }, newGame(mode, ANSWERS));
}
const solvedAt = (game: Game) => game.boards.map((board) => board.solvedAt);
const openBoards = (game: Game) => game.boards.filter((board) => board.open).length;
const rows = (game: Game, board: number) => boardFeedback(game, game.boards[board]!).length;

describe("guesses", () => {
  test.each([
    ["trai", "too short"],
    ["", "too short"],
    ["zzzzz", "not in list"],
    ["TRAIN", "not in list"],
    ["trains", "not in list"],
  ])("%j is refused as %s and costs nothing", (guess, reason) => {
    const game = play("standard", [MISS]);
    expect(playGuess(game, guess, allowed)).toEqual({ ok: false, reason });
    expect(game.guesses).toEqual([MISS]);
  });

  test("repeating a guess is allowed and costs a guess", () => {
    const game = play("standard", ["train", "train", "cloud"]);
    expect(game.guesses).toHaveLength(3);
    expect(solvedAt(game)).toEqual([1, 3, null, null, null, null, null, null]);
  });

  test("playing a guess does not change the game it was given", () => {
    const before = play("sequence", [MISS]);
    const copy = structuredClone(before);
    playGuess(before, "train", allowed);
    expect(before).toEqual(copy);
  });
});

test("a game needs eight different answers", () => {
  expect(() => newGame("standard", ANSWERS.slice(1))).toThrow(RangeError);
  expect(() => newGame("standard", [...ANSWERS.slice(1), "cloud"])).toThrow(RangeError);
});

describe("par, overtime and the hard limit", () => {
  // Misses first, then the answers in order, one board per guess.
  test.each<[Mode, number, string]>([
    ["standard", 13, "clean win"],
    ["standard", 14, "overtime win"],
    ["standard", 16, "overtime win"],
    ["sequence", 15, "clean win"],
    ["sequence", 16, "overtime win"],
    ["sequence", 18, "overtime win"],
  ])("%s solved on guess %i is a %s", (mode, guesses, expected) => {
    const game = play(mode, [...misses(guesses - 8), ...ANSWERS]);
    expect(game.guesses).toHaveLength(guesses);
    expect(game.status).toBe("won");
    expect(outcome(game)).toBe(expected);
  });

  test.each<[Mode, number]>([
    ["standard", 16],
    ["sequence", 18],
  ])("%s is lost on guess %i with one board left", (mode, limit) => {
    const guesses = [...misses(limit - 7), ...ANSWERS.slice(0, 7)];
    expect(play(mode, guesses.slice(0, -1)).status).toBe("playing");
    const game = play(mode, guesses);
    expect(game.status).toBe("lost");
    expect(outcome(game)).toBe("loss");
    expect(totalScore(game)).toBe(0);
    expect(scoreText(game)).toBe("7 of 8 boards solved");
  });

  test.each<[Mode, number]>([
    ["standard", 16],
    ["sequence", 18],
  ])("%s has no early loss: it runs to guess %i with nothing solved", (mode, limit) => {
    const game = play(mode, misses(limit - 1));
    expect(game.status).toBe("playing");
    expect(outcome(game)).toBeNull();
    const lost = play(mode, misses(limit));
    expect(lost.status).toBe("lost");
    expect(totalScore(lost)).toBe(0);
    expect(scoreText(lost)).toBe("0 of 8 boards solved");
  });

  test("a finished game takes no more guesses", () => {
    for (const game of [play("standard", ANSWERS), play("standard", misses(16))]) {
      expect(playGuess(game, MISS, allowed)).toEqual({ ok: false, reason: "finished" });
    }
  });
});

describe("scoring", () => {
  test.each<Mode>(["standard", "sequence"])("a perfect %s game scores 100", (mode) => {
    const game = play(mode, ANSWERS);
    expect(game.status).toBe("won");
    expect(totalScore(game)).toBe(100);
  });

  test("the example in the plan scores 68", () => {
    const game = play("standard", [...misses(4), ...ANSWERS]);
    expect(game.boards.map((board) => boardPoints(game, board))).toEqual([12, 11, 10, 9, 8, 7, 6, 5]);
    expect(totalScore(game)).toBe(68);
    expect(scoreText(game)).toBe("score 68");
    expect(outcome(game)).toBe("clean win");
  });

  test.each<[Mode, number, number]>([
    ["standard", 1, 92], // 2 to 9
    ["standard", 5, 60], // 6 to 13, the last clean win
    ["standard", 6, 48], // 52 - 4
    ["standard", 7, 35], // 44 - 9
    ["standard", 8, 21], // 36 - 15, the lowest win
    ["sequence", 1, 93], // 108 of 116 points
    ["sequence", 7, 52], // 60 of 116 points, the last clean win
    ["sequence", 8, 41], // 52 of 116 points, 45 - 4
    ["sequence", 9, 29], // 44 of 116 points, 38 - 9
    ["sequence", 10, 16], // 36 of 116 points, 31 - 15
  ])("%s with %i misses first scores %i", (mode, n, score) => {
    expect(totalScore(play(mode, [...misses(n), ...ANSWERS]))).toBe(score);
  });

  test("the overtime penalty is taken once, also with several boards solved in overtime", () => {
    const one = [...misses(3), ...ANSWERS.slice(0, 2), MISS, ...ANSWERS.slice(2, 7), MISS, MISS, ...ANSWERS.slice(7)];
    expect(solvedAt(play("standard", one))).toEqual([4, 5, 7, 8, 9, 10, 11, 14]);
    expect(totalScore(play("standard", one))).toBe(136 - 68 - 4);
    const two = [...misses(3), ...ANSWERS.slice(0, 6), ...misses(4), ...ANSWERS.slice(6)];
    expect(solvedAt(play("standard", two))).toEqual([4, 5, 6, 7, 8, 9, 14, 15]);
    expect(totalScore(play("standard", two))).toBe(136 - 68 - 9);
  });

  test("only a perfect game scores 100", () => {
    const guesses = [...ANSWERS.slice(0, 7), MISS, ...ANSWERS.slice(7)];
    expect(totalScore(play("standard", guesses))).toBe(99);
    expect(totalScore(play("sequence", guesses))).toBe(99);
  });
});

describe("Standard", () => {
  test("all boards are open and a guess can solve any of them", () => {
    const game = play("standard", ["sorry", "bread"]);
    expect(openBoards(game)).toBe(8);
    expect(solvedAt(game)).toEqual([null, null, 2, null, null, null, null, 1]);
  });

  test("a solved board freezes", () => {
    const game = play("standard", [MISS, "bread", "cloud", MISS]);
    expect(rows(game, 2)).toBe(2);
    expect(boardFeedback(game, game.boards[2]!).at(-1)).toEqual(Array(5).fill("correct"));
    expect(rows(game, 1)).toBe(3);
    expect(rows(game, 0)).toBe(4);
  });
});

describe("Sequence", () => {
  test("only the first board is open at the start, and later boards show nothing", () => {
    const game = play("sequence", ["cloud", MISS]);
    expect(openBoards(game)).toBe(1);
    expect(solvedAt(game)).toEqual(Array(8).fill(null));
    expect([rows(game, 0), rows(game, 1), rows(game, 7)]).toEqual([2, 0, 0]);
  });

  test("solving a board opens the next with feedback for all earlier guesses", () => {
    const game = play("sequence", [MISS, MISS, "train"]);
    expect(openBoards(game)).toBe(2);
    expect(solvedAt(game).slice(0, 2)).toEqual([3, null]);
    expect(rows(game, 1)).toBe(3);
  });

  test("a chain of already guessed words is solved by one guess, scoring that guess", () => {
    const game = play("sequence", ["bread", "cloud", MISS, "train"]);
    expect(solvedAt(game)).toEqual([4, 4, 4, null, null, null, null, null]);
    expect(openBoards(game)).toBe(4);
    expect(rows(game, 1)).toBe(4);
    expect(rows(game, 3)).toBe(4);
  });

  test("a chain stops at the first board that is not guessed yet", () => {
    const first = play("sequence", ["bread", "train"]);
    expect(solvedAt(first).slice(0, 3)).toEqual([2, null, null]);
    expect(openBoards(first)).toBe(2);
    const then = play("sequence", ["bread", "train", "cloud"]);
    expect(solvedAt(then).slice(0, 4)).toEqual([2, 3, 3, null]);
  });

  test("a chain through all eight boards wins", () => {
    const game = play("sequence", [...ANSWERS].reverse());
    expect(solvedAt(game)).toEqual(Array(8).fill(8));
    expect(outcome(game)).toBe("clean win");
    expect(totalScore(game)).toBe(76); // 88 of 116 points
  });

  test("a chain on the last allowed guess can win", () => {
    const game = play("sequence", [...ANSWERS.slice(1), ...misses(10), "train"]);
    expect(solvedAt(game)).toEqual(Array(8).fill(18));
    expect(outcome(game)).toBe("overtime win");
    expect(totalScore(game)).toBe(1); // 7 - 15, but a win is never less than 1
  });

  test("a chain that breaks on the last allowed guess is a loss", () => {
    const game = play("sequence", [...ANSWERS.slice(2), ...misses(11), "train"]);
    expect(solvedAt(game)).toEqual([18, ...Array<null>(7).fill(null)]);
    expect(outcome(game)).toBe("loss");
    expect(totalScore(game)).toBe(0);
  });
});

describe("replaying a saved game", () => {
  test.each<[Mode, string, string[]]>([
    ["standard", "new", []],
    ["standard", "unfinished", [MISS, "bread", "bread", "sorry"]],
    ["standard", "won", [...misses(8), ...ANSWERS]],
    ["standard", "lost", misses(16)],
    ["sequence", "unfinished, with a chain", ["cloud", "bread", MISS, "train"]],
    ["sequence", "won", [...ANSWERS].reverse()],
    ["sequence", "lost", misses(18)],
  ])("%s, %s: gives the same state", (mode, _name, guesses) => {
    expect(replay(mode, ANSWERS, guesses, allowed)).toEqual(play(mode, guesses));
  });

  test.each([
    ["a word that is not allowed", [MISS, "zzzzz"]],
    ["a word that is too short", ["trai"]],
    ["a guess after a win", [...ANSWERS, MISS]],
    ["a guess after the hard limit", misses(17)],
  ])("%s does not replay", (_name, guesses) => {
    expect(replay("standard", ANSWERS, guesses, allowed)).toBeNull();
  });
});
