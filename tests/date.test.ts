import { afterEach, describe, expect, test, vi } from "vitest";
import { addDays, isPlayable, msToNextPuzzle, osloDate, puzzleNumber } from "../src/date";

const HOUR = 3_600_000;
const at = (iso: string) => new Date(iso);

// Moments in UTC, and the date in Oslo.
const MOMENTS: [string, string, string][] = [
  ["winter, just before midnight", "2026-12-24T22:59:59Z", "2026-12-24"],
  ["winter, midnight", "2026-12-24T23:00:00Z", "2026-12-25"],
  ["summer, just before midnight", "2027-07-01T21:59:59Z", "2027-07-01"],
  ["summer, midnight", "2027-07-01T22:00:00Z", "2027-07-02"],
  ["new year", "2026-12-31T23:00:00Z", "2027-01-01"],
  ["midnight before the clocks go forward", "2027-03-27T23:00:00Z", "2027-03-28"],
  ["just before the midnight after it", "2027-03-28T21:59:59Z", "2027-03-28"],
  ["the midnight after it", "2027-03-28T22:00:00Z", "2027-03-29"],
  ["midnight before the clocks go back", "2027-10-30T22:00:00Z", "2027-10-31"],
  ["just before the midnight after it", "2027-10-31T22:59:59Z", "2027-10-31"],
  ["the midnight after it", "2027-10-31T23:00:00Z", "2027-11-01"],
];

describe.each([
  ["Pacific/Kiritimati", -14 * 60],
  ["America/Los_Angeles", 8 * 60],
  ["Asia/Kolkata", -330],
  ["Europe/Oslo", -60],
])("on a device in %s", (zone, winterOffset) => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("the puzzle date and the countdown follow Oslo", async () => {
    vi.stubEnv("TZ", zone);
    vi.resetModules(); // load the module again, as a device in this zone would
    const { addDays, msToNextPuzzle, osloDate, puzzleNumber } = await import("../src/date");
    expect(new Date(2027, 0, 1).getTimezoneOffset()).toBe(winterOffset); // the zone did change
    for (const [name, moment, date] of MOMENTS) expect([name, osloDate(at(moment))]).toEqual([name, date]);
    expect(msToNextPuzzle(at("2026-12-24T22:00:00Z"))).toBe(HOUR);
    expect(msToNextPuzzle(at("2027-07-01T21:00:00Z"))).toBe(HOUR);
    expect(addDays("2027-03-27", 2)).toBe("2027-03-29");
    expect(puzzleNumber("2026-12-24")).toBe(24);
  });
});

describe("daylight saving", () => {
  test("the day is 23 hours in March and 25 hours in October", () => {
    expect(msToNextPuzzle(at("2027-03-27T23:00:00Z"))).toBe(23 * HOUR);
    expect(msToNextPuzzle(at("2027-10-30T22:00:00Z"))).toBe(25 * HOUR);
    expect(msToNextPuzzle(at("2027-03-26T23:00:00Z"))).toBe(24 * HOUR);
  });

  test("every hour of a year has the right puzzle: the number goes up by one at each midnight", () => {
    const wrong: string[] = [];
    let previous = osloDate(at("2026-12-31T23:00:00Z"));
    for (let hour = 1; hour <= 366 * 24; hour++) {
      const now = new Date(Date.parse("2026-12-31T23:00:00Z") + hour * HOUR);
      const date = osloDate(now);
      const step = puzzleNumber(date) - puzzleNumber(previous);
      const left = msToNextPuzzle(now);
      if (step !== 0 && step !== 1) wrong.push(now.toISOString());
      if (left <= 0 || left > 25 * HOUR) wrong.push(now.toISOString());
      if (osloDate(new Date(now.getTime() + left)) !== addDays(date, 1)) wrong.push(now.toISOString());
      if (osloDate(new Date(now.getTime() + left - 1)) !== date) wrong.push(now.toISOString());
      previous = date;
    }
    expect(wrong).toEqual([]);
  });
});

test("puzzle number 1 is on 1 December 2026", () => {
  expect(puzzleNumber("2026-12-01")).toBe(1);
  expect(puzzleNumber("2027-12-01")).toBe(366);
});

test.each([
  ["2026-12-01", true],
  ["2026-12-24", true],
  ["2026-11-30", false],
  ["2026-12-25", false],
  ["2026-12-1", false],
  ["2026-02-31", false],
  ["2026-12-00", false],
  ["2026-13-01", false],
  ["today", false],
  ["", false],
])("on 24 December 2026, %j is playable: %s", (date, expected) => {
  expect(isPlayable(date, "2026-12-24")).toBe(expected);
});

test("a date that does not exist is not playable even when it falls in the range", () => {
  expect(isPlayable("2027-02-29", "2027-06-01")).toBe(false);
  expect(isPlayable("2027-02-28", "2027-06-01")).toBe(true);
});
