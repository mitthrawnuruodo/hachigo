// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { VERSIONS } from "../src/data/versions";
import { dailyWords } from "../src/engine/daily";
import { gameKey, loadGame, saveGame, storageWorks, type GameRecord } from "../src/storage/local";

const DATE = "2026-12-01";
const KEY = gameKey("standard", DATE);
const words = dailyWords(DATE, "standard", VERSIONS);
const record: GameRecord = {
  schema: 1,
  mode: "standard",
  date: DATE,
  listVersion: 1,
  guesses: ["wheys", words[2]!],
  status: "playing",
  startedAt: "2026-12-01T08:00:00.000Z",
  finishedAt: null,
};

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

test("a saved game is loaded with the same state", () => {
  expect(KEY).toBe("hachigo:game:standard:2026-12-01");
  expect(saveGame(record)).toBe(true);
  const saved = loadGame("standard", DATE);
  expect(saved?.record).toEqual(record);
  expect(saved?.game.boards[2]?.solvedAt).toBe(2);
  expect(loadGame("sequence", DATE)).toBeNull();
});

test.each<[string, string]>([
  ["text that is not JSON", "{"],
  ["null", "null"],
  ["another schema", JSON.stringify({ ...record, schema: 2 })],
  ["another list version", JSON.stringify({ ...record, listVersion: 2 })],
  ["a mode that does not exist", JSON.stringify({ ...record, mode: "toString" })],
  ["a date that does not exist", JSON.stringify({ ...record, date: "2026-12-32" })],
  ["another date than the key", JSON.stringify({ ...record, date: "2026-12-02", guesses: ["wheys"] })],
  ["a word that is not allowed", JSON.stringify({ ...record, guesses: ["zzzzz"] })],
  ["the wrong status", JSON.stringify({ ...record, status: "won", finishedAt: record.startedAt })],
  ["a finish time while playing", JSON.stringify({ ...record, finishedAt: record.startedAt })],
  ["too many guesses", JSON.stringify({ ...record, guesses: Array(17).fill("wheys") })],
])("a record with %s is ignored but not deleted", (_name, text) => {
  localStorage.setItem(KEY, text);
  expect(loadGame("standard", DATE)).toBeNull();
  expect(localStorage.getItem(KEY)).toBe(text);
  // Playing the puzzle anyway moves the old record aside.
  saveGame(record);
  saveGame({ ...record, guesses: ["wheys"] });
  expect(loadGame("standard", DATE)?.record.guesses).toEqual(["wheys"]);
  expect(localStorage.getItem(`hachigo:unreadable:standard:${DATE}`)).toBe(text);
});

test("storage that throws is reported and does not break anything", () => {
  const fail = () => {
    throw new DOMException("denied", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(fail);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(fail);
  expect(loadGame("standard", DATE)).toBeNull();
  expect(saveGame(record)).toBe(false);
  expect(storageWorks()).toBe(false);
});
