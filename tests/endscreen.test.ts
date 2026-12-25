import { expect, test } from "vitest";
import { ALLOWED, VERSIONS } from "../src/data/versions";
import { dailyWords } from "../src/engine/daily";
import { replay } from "../src/engine/game";
import type { Mode } from "../src/engine/modes";
import { countdownText, gameAddress, shareText } from "../src/ui/endscreen";

const DATE = "2026-12-24";
const ADDRESS = "https://hachigo.vercel.app";
function share(mode: Mode, guesses: (words: string[]) => string[]) {
  const words = dailyWords(DATE, mode, VERSIONS);
  const game = replay(mode, words, guesses(words), ALLOWED);
  if (!game) throw new Error("the game does not replay");
  return shareText(game, DATE, ADDRESS);
}
const misses = (n: number) => Array<string>(n).fill("wheys");

test("the copied result is the example in the plan", () => {
  expect(share("standard", (words) => [...misses(4), ...words])).toBe(
    ["Hachigo 24 - Standard", "Clean win, score 68", " 5  6  7  8", " 9 10 11 12", ADDRESS].join("\n"),
  );
});

test("the copied result has an X for an unsolved board", () => {
  const text = share("sequence", (words) => [...misses(12), ...words.slice(0, 6)]);
  // 13 to 18 for the solved boards, and 19 for each of the others.
  expect(text).toBe(["Hachigo 24 - Sequence", "Loss, score 131", "13 14 15 16", "17 18  X  X", ADDRESS].join("\n"));
  expect(text).toMatch(/^[\x20-\x7e\n]+$/);
});

test.each([
  ["https://hachigo.vercel.app/", "https://hachigo.vercel.app"],
  ["https://hachigo.vercel.app/?a=1#/sequence/2026-12-02", "https://hachigo.vercel.app"],
  ["https://example.test/hachigo/index.html#/standard", "https://example.test/hachigo"],
])("the address of the game at %s is %s", (href, address) => {
  expect(gameAddress(href)).toBe(address);
});

test("an overtime win is named", () => {
  expect(share("standard", (words) => [...misses(8), ...words]).split("\n")[1]).toBe("Overtime win, score 100");
});

test.each([
  [86_400_000, "24:00:00"],
  [90_000_000, "25:00:00"],
  [3_661_000, "01:01:01"],
  [59_001, "00:01:00"],
  [1, "00:00:01"],
])("%i ms left is shown as %s", (ms, expected) => {
  expect(countdownText(ms)).toBe(expected);
});
