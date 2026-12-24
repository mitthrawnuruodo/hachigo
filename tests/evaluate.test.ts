import { expect, test } from "vitest";
import allowed from "../src/data/allowed.json";
import answers from "../src/data/answers-v1.json";
import { evaluate } from "../src/engine/evaluate";

/** C = correct, P = present, - = absent. */
const marks = (guess: string, answer: string) =>
  evaluate(guess, answer)
    .map((state) => ({ correct: "C", present: "P", absent: "-" })[state])
    .join("");

test.each([
  ["train", "train", "CCCCC", "every letter right"],
  ["cloud", "train", "-----", "no letter in the word"],
  ["least", "steal", "PPPPP", "same letters, none in place"],
  // Duplicates in the guess
  ["eerie", "bread", "P-P--", "one E in the answer: only the first E is present"],
  ["geese", "these", "--CCC", "an exact match uses up a copy before an earlier E can"],
  ["allay", "banal", "PP-C-", "two As in both, two Ls but only one in the answer"],
  ["mamma", "music", "C----", "the exact M leaves none for the others"],
  ["speed", "abide", "--P-P", "one E in the answer, neither in place"],
  // Duplicates in the answer
  ["cloud", "colic", "CPP--", "one C in the guess, two in the answer"],
  ["erase", "speed", "P--PP", "two Es in both, none in place"],
  // Duplicates in both
  ["sleep", "steel", "CPCC-", "both Es in place"],
  ["llama", "small", "PPCP-", "two Ls, the second A has no copy left"],
])("%s against %s gives %s: %s", (guess, answer, expected) => {
  expect(marks(guess, answer)).toBe(expected);
});

test("each letter is marked as often as the guess and the answer share it", () => {
  const count = (word: string, letter: string) => word.split(letter).length - 1;
  const wrong: string[] = [];
  for (let i = 0; i < 20_000; i++) {
    const guess = allowed[(i * 7919) % allowed.length] ?? "";
    const answer = answers[(i * 104_729) % answers.length] ?? "";
    const states = evaluate(guess, answer);
    for (const letter of new Set(guess)) {
      const marked = states.filter((state, k) => guess[k] === letter && state !== "absent").length;
      if (marked !== Math.min(count(guess, letter), count(answer, letter))) wrong.push(`${guess}/${answer}`);
    }
    if (states.some((state, k) => (state === "correct") !== (guess[k] === answer[k]))) wrong.push(`${guess}/${answer}`);
  }
  expect(wrong).toEqual([]);
});
