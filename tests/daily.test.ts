import { describe, expect, test } from "vitest";
import answers from "../src/data/answers-v1.json";
import variants from "../src/data/variants-v1.json";
import { VERSIONS } from "../src/data/versions";
import { addDays, EPOCH } from "../src/date";
import { dailyWords, daysBetween, hash32, mulberry32, type ListVersion } from "../src/engine/daily";
import type { Mode } from "../src/engine/modes";
import firstWeek from "./fixtures/first-week.json";

const MODES: Mode[] = ["standard", "sequence"];
const CYCLE = Math.floor(answers.length / 8);
const days = (count: number, from = EPOCH) => Array.from({ length: count }, (_, i) => addDays(from, i));

/** Days on which two words are the same, or spellings of the same word. */
function clashes(mode: Mode, version: ListVersion, count: number): string[] {
  return days(count).filter((date) => {
    const words = dailyWords(date, mode, [version]);
    return new Set(words.map((word) => version.groupOf.get(word) ?? word)).size !== 8;
  });
}

test("the hash and the random numbers match the reference values", () => {
  expect(hash32("hachigo:1:standard:0")).toBe(1299814820);
  const random = mulberry32(1);
  expect([random(), random()]).toEqual([0.6270739405881613, 0.002735721180215478]);
});

// Catches a change to any word, also one that does not reach the first week. Do not update the numbers.
test("list version 1 is frozen", () => {
  expect(hash32(answers.join(","))).toBe(2039009345);
  expect(hash32(variants.map((group) => group.join(",")).join(";"))).toBe(3728031055);
});

describe.each(MODES)("%s", (mode) => {
  // If this fails, the puzzles have changed. After release that must never happen: do not update the fixture.
  test("the first week has not changed", () => {
    const week = Object.fromEntries(days(7).map((date) => [date, dailyWords(date, mode, VERSIONS)]));
    expect(week).toEqual(firstWeek[mode]);
  });

  test("two full cycles have no repeats within a cycle", () => {
    const list = new Set(answers);
    for (const start of [0, CYCLE]) {
      const words = days(CYCLE, addDays(EPOCH, start)).flatMap((date) => dailyWords(date, mode, VERSIONS));
      expect(words).toHaveLength(CYCLE * 8);
      expect(new Set(words).size).toBe(CYCLE * 8);
      expect(words.filter((word) => !list.has(word))).toEqual([]);
    }
  });

  test("the second cycle has another order than the first", () => {
    expect(dailyWords(addDays(EPOCH, CYCLE), mode, VERSIONS)).not.toEqual(dailyWords(EPOCH, mode, VERSIONS));
  });

  test("two spellings of a word are never on the same day", () => {
    expect(clashes(mode, VERSIONS[0]!, CYCLE * 2)).toEqual([]);
  });

  test("spellings are kept apart also in short lists with many of them", () => {
    // Ten days of puzzles where every word has four spellings, in 200 different orders.
    const short = answers.slice(0, 80);
    const groupOf = new Map(short.map((word, i) => [word, `group ${String(i >> 2)}`]));
    let unseparated = 0;
    for (let version = 1; version <= 200; version++) {
      const list = { version, from: EPOCH, answers: short, groupOf };
      expect(clashes(mode, list, 10)).toEqual([]);
      unseparated += days(10).filter((date) => {
        const words = dailyWords(date, mode, [{ ...list, groupOf: new Map() }]);
        return new Set(words.map((word) => groupOf.get(word))).size !== 8;
      }).length;
    }
    expect(unseparated).toBeGreaterThan(200); // so the separation did have work to do
  });
});

test("the two modes have different puzzles", () => {
  const same = days(CYCLE).filter(
    (date) => dailyWords(date, "standard", VERSIONS).join() === dailyWords(date, "sequence", VERSIONS).join(),
  );
  expect(same).toEqual([]);
});

describe("a new list version", () => {
  const from = addDays(EPOCH, 100);
  const next: ListVersion = {
    version: 2,
    from,
    answers: answers.filter((_, i) => i % 5 !== 0),
    groupOf: new Map([["train", "x"], ["cloud", "x"]]),
  };
  const both = [...VERSIONS, next];

  test.each(MODES)("leaves earlier %s dates untouched", (mode) => {
    for (const date of days(100)) {
      expect(dailyWords(date, mode, both)).toEqual(dailyWords(date, mode, VERSIONS));
    }
  });

  test.each(MODES)("takes over %s from its first date", (mode) => {
    expect(dailyWords(from, mode, both)).toEqual(dailyWords(from, mode, [next]));
    expect(dailyWords(from, mode, both)).not.toEqual(dailyWords(from, mode, VERSIONS));
  });
});

test("there is no puzzle before the first version", () => {
  expect(() => dailyWords(addDays(EPOCH, -1), "standard", VERSIONS)).toThrow(RangeError);
});

test("days are counted across daylight-saving changes and leap days", () => {
  expect(daysBetween("2027-03-27", "2027-03-29")).toBe(2);
  expect(daysBetween("2027-10-30", "2027-11-01")).toBe(2);
  expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
});
