import { ALLOWED, listVersionOn, VERSIONS } from "../data/versions";
import { isPlayable } from "../date";
import { dailyWords } from "../engine/daily";
import { replay, type Game, type Status } from "../engine/game";
import { MODES, type Mode } from "../engine/modes";

/** One saved game. Everything else is derived by replaying the guesses. */
export interface GameRecord {
  readonly schema: 1;
  readonly mode: Mode;
  readonly date: string;
  readonly listVersion: number;
  readonly guesses: readonly string[];
  readonly status: Status;
  readonly startedAt: string;
  readonly finishedAt: string | null;
}

export interface SavedGame {
  readonly record: GameRecord;
  readonly game: Game;
}

export const gameKey = (mode: Mode, date: string) => `hachigo:game:${mode}:${date}`;

const isTime = (value: unknown) => typeof value === "string" && !Number.isNaN(Date.parse(value));

function isRecord(value: unknown): value is GameRecord {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    r.schema === 1 &&
    typeof r.mode === "string" &&
    Object.hasOwn(MODES, r.mode) &&
    typeof r.date === "string" &&
    isPlayable(r.date, "9999-12-31") &&
    typeof r.listVersion === "number" &&
    Array.isArray(r.guesses) &&
    r.guesses.every((guess) => typeof guess === "string") &&
    (r.status === "playing" || r.status === "won" || r.status === "lost") &&
    isTime(r.startedAt) &&
    (r.status === "playing" ? r.finishedAt === null : isTime(r.finishedAt))
  );
}

/** Rebuilds the game in a record, or returns null if the record is malformed or does not replay. */
export function restore(value: unknown): SavedGame | null {
  if (!isRecord(value) || value.listVersion !== listVersionOn(value.date)) return null;
  const game = replay(value.mode, dailyWords(value.date, value.mode, VERSIONS), value.guesses, ALLOWED);
  return game?.status === value.status ? { record: value, game } : null;
}

export function loadGame(mode: Mode, date: string): SavedGame | null {
  try {
    const text = localStorage.getItem(gameKey(mode, date));
    const saved = text === null ? null : restore(JSON.parse(text));
    return saved?.record.mode === mode && saved.record.date === date ? saved : null;
  } catch {
    return null;
  }
}

/** Returns false if the game could not be saved. */
export function saveGame(record: GameRecord): boolean {
  try {
    const key = gameKey(record.mode, record.date);
    // A record that cannot be read is never deleted, so move it aside before its place is taken.
    const old = localStorage.getItem(key);
    if (old !== null && loadGame(record.mode, record.date) === null) {
      localStorage.setItem(`hachigo:unreadable:${record.mode}:${record.date}`, old);
    }
    localStorage.setItem(key, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function storageWorks(): boolean {
  try {
    localStorage.setItem("hachigo:test", "1");
    localStorage.removeItem("hachigo:test");
    return true;
  } catch {
    return false;
  }
}
