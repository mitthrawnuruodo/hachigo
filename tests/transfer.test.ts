// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { VERSIONS } from "../src/data/versions";
import { dailyWords } from "../src/engine/daily";
import type { Mode } from "../src/engine/modes";
import { gameKey, loadGame, saveGame, type GameRecord } from "../src/storage/local";
import { exportResults, importResults, mergeRecords } from "../src/storage/transfer";

const TODAY = "2026-12-24";
const DATE = "2026-12-03";
const START = "2026-12-03T08:00:00.000Z";
const words = (mode: Mode, date: string) => dailyWords(date, mode, VERSIONS);

const playing = (guesses: number, date = DATE, mode: Mode = "standard"): GameRecord => ({
  schema: 1,
  mode,
  date,
  listVersion: 1,
  guesses: Array<string>(guesses).fill("wheys"),
  status: "playing",
  startedAt: START,
  finishedAt: null,
});
const won = (finishedAt: string, misses = 0, date = DATE, mode: Mode = "standard"): GameRecord => ({
  ...playing(misses, date, mode),
  guesses: [...Array<string>(misses).fill("wheys"), ...words(mode, date)],
  status: "won",
  finishedAt,
});
const lost = (finishedAt: string): GameRecord => ({ ...playing(16), status: "lost", finishedAt });
const file = (...games: unknown[]) => JSON.stringify({ app: "hachigo", schema: 1, exportedAt: START, games });
const stored = () => Object.fromEntries(Object.entries({ ...localStorage }).sort());
const counts = (some: object) => ({ added: 0, updated: 0, unchanged: 0, rejected: 0, unsaved: 0, ...some });

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

const EARLY = "2026-12-03T10:00:00.000Z";
const LATE = "2026-12-03T11:00:00.000Z";

describe("merge rules", () => {
  test.each<[string, GameRecord, GameRecord, "local" | "other"]>([
    ["a finished game beats an unfinished one", won(LATE), playing(12), "local"],
    ["also when it is the other one", playing(12), won(LATE), "other"],
    ["also when it is a loss", playing(12), lost(LATE), "other"],
    ["of two finished games the earliest wins", won(LATE), won(EARLY, 3), "other"],
    ["also when it is the local one", won(EARLY, 3), won(LATE), "local"],
    ["also when it is a loss against a win", won(LATE), lost(EARLY), "other"],
    ["two finished at the same time: local", won(EARLY), won(EARLY, 2), "local"],
    ["the time decides, not its spelling", won("2026-12-03T10:00:00.500Z"), won("2026-12-03T10:00:00Z"), "other"],
    ["of two unfinished games the longest wins", playing(3), playing(4), "other"],
    ["also when it is the local one", playing(4), playing(3), "local"],
    ["two unfinished with as many guesses: local", playing(4), { ...playing(4), startedAt: EARLY }, "local"],
  ])("%s", (_name, local, other, expected) => {
    expect(mergeRecords(local, other)).toBe(expected === "local" ? local : other);
    // An import follows the same rules.
    saveGame(local);
    const result = importResults(file(other), TODAY);
    expect(result).toEqual(counts(expected === "local" ? { unchanged: 1 } : { updated: 1 }));
    expect(loadGame("standard", DATE)?.record).toEqual(expected === "local" ? local : other);
  });
});

test("exporting, clearing the storage and importing restores everything", () => {
  const games = [
    won(EARLY),
    playing(5, "2026-12-04"),
    won("2026-12-24T09:00:00.000Z", 5, "2026-12-05", "sequence"),
    { ...playing(16, "2026-12-06"), status: "lost" as const, finishedAt: LATE },
  ];
  games.forEach(saveGame);
  const before = stored();
  const { text, games: exported } = exportResults(START);
  expect(exported).toBe(4);
  localStorage.clear();
  expect(importResults(text, TODAY)).toEqual(counts({ added: 4 }));
  expect(stored()).toEqual(before);
  // Importing the same file again changes nothing.
  expect(importResults(text, TODAY)).toEqual(counts({ unchanged: 4 }));
  expect(stored()).toEqual(before);
});

test("an export leaves out settings and records that cannot be read", () => {
  saveGame(playing(2));
  localStorage.setItem("hachigo:settings", '{"theme":"dark"}');
  localStorage.setItem(gameKey("standard", "2026-12-04"), "{");
  localStorage.setItem("hachigo:game:nonsense", "{}");
  localStorage.setItem("another-app", "{}");
  expect(exportResults(START).games).toBe(1);
  expect(JSON.parse(exportResults(START).text)).toEqual({ app: "hachigo", schema: 1, exportedAt: START, games: [playing(2)] });
});

test.each(["", "{", "null", "[]", "7", '"hachigo"', '{"app":"hachigo","schema":1}', '{"app":"hachigo","schema":2,"games":[]}', '{"schema":1,"games":[]}'])(
  "%j is not a results file",
  (text) => {
    expect(importResults(text, TODAY)).toBeNull();
    expect(stored()).toEqual({});
  },
);

test("records that are not valid are rejected, and the others are still imported", () => {
  const bad: unknown[] = [
    null,
    "text",
    {},
    { ...playing(2), date: "2026-12-25" }, // in the future
    { ...playing(2), date: "2026-11-30" },
    { ...playing(2), date: "../../x" },
    { ...playing(2), mode: "constructor" },
    { ...playing(2), listVersion: 2 },
    { ...playing(2), guesses: ["zzzzz"] },
    { ...playing(2), guesses: "wheys" },
    { ...playing(16) }, // a loss that claims to be unfinished
    { ...won(EARLY), status: "lost" },
    { ...won(EARLY), finishedAt: null },
    { ...won(EARLY), finishedAt: "yesterday" },
    { ...won(EARLY), finishedAt: "2026" },
  ];
  expect(importResults(file(...bad, playing(1, "2026-12-07")), TODAY)).toEqual(counts({ added: 1, rejected: bad.length }));
  expect(Object.keys(stored())).toEqual([gameKey("standard", "2026-12-07")]);
});

test("only the known fields of a record are saved", () => {
  importResults(file({ ...playing(1), extra: "x" }), TODAY);
  expect(JSON.parse(localStorage.getItem(gameKey("standard", DATE)) ?? "")).toEqual(playing(1));
});

test("a record that cannot be read gives way to an imported one, and is kept aside", () => {
  localStorage.setItem(gameKey("standard", DATE), "{");
  expect(importResults(file(playing(1)), TODAY)).toEqual(counts({ added: 1 }));
  expect(localStorage.getItem(`hachigo:unreadable:standard:${DATE}`)).toBe("{");
});

test("an import reports games that could not be saved", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("full", "QuotaExceededError");
  });
  expect(importResults(file(playing(1)), TODAY)).toEqual(counts({ unsaved: 1 }));
});
