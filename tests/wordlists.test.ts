import { describe, expect, test } from "vitest";
import allowed from "../src/data/allowed.json";
import answers from "../src/data/answers-v1.json";
import variants from "../src/data/variants-v1.json";
import excludeText from "../tools/answers-exclude.txt?raw";
import blockText from "../tools/blocklist.txt?raw";

const words = (text: string) => text.split("\n").filter((line) => line !== "" && !line.startsWith("#"));
const allowedSet = new Set(allowed);
const answerSet = new Set(answers);

describe.each([
  ["answers", answers],
  ["allowed", allowed],
])("%s", (_name, list) => {
  test("holds only five-letter words in lower case", () => {
    expect(list.filter((word) => !/^[a-z]{5}$/.test(word))).toEqual([]);
  });

  test("is sorted by plain character order without duplicates", () => {
    expect(list).toEqual([...new Set(list)].sort());
  });
});

test("the lists have the expected sizes", () => {
  expect(answers.length).toBeGreaterThanOrEqual(1900);
  expect(answers.length).toBeLessThanOrEqual(2200);
  expect(allowed.length).toBeGreaterThanOrEqual(11500);
  expect(allowed.length).toBeLessThanOrEqual(12200);
});

test("every answer is an allowed guess", () => {
  expect(answers.filter((word) => !allowedSet.has(word))).toEqual([]);
});

test.each(["train", "cloud", "creed", "bleed", "focus", "chaos", "jeans", "means", "pants", "shoes"])(
  "%s is an answer",
  (word) => {
    expect(answerSet.has(word)).toBe(true);
  },
);

test.each(["wheys", "coted", "geese"])("%s is allowed but never an answer", (word) => {
  expect(allowedSet.has(word)).toBe(true);
  expect(answerSet.has(word)).toBe(false);
});

test("blocked words are in neither list", () => {
  const blocked = words(blockText);
  expect(blocked.length).toBeGreaterThan(0);
  expect(blocked.filter((word) => allowedSet.has(word) || answerSet.has(word))).toEqual([]);
});

test("excluded words can be guessed but are never answers", () => {
  const excluded = words(excludeText);
  expect(excluded.length).toBeGreaterThan(0);
  expect(excluded.filter((word) => !allowedSet.has(word) || answerSet.has(word))).toEqual([]);
});

test("variant groups hold allowed words, each in one group only", () => {
  const flat = variants.flat();
  expect(variants.every((group) => group.length >= 2)).toBe(true);
  expect(flat.filter((word) => !allowedSet.has(word))).toEqual([]);
  expect(new Set(flat).size).toBe(flat.length);
});
