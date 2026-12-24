import { loadAllGames, loadGame, restore, saveGame, type GameRecord } from "./local";

interface ResultsFile {
  readonly app: "hachigo";
  readonly schema: 1;
  readonly exportedAt: string;
  readonly games: readonly GameRecord[];
}

/** The merge rules: which of two records for the same mode and date to keep. */
export function mergeRecords(local: GameRecord, other: GameRecord): GameRecord {
  if (local.finishedAt !== null && other.finishedAt !== null) {
    return Date.parse(other.finishedAt) < Date.parse(local.finishedAt) ? other : local;
  }
  if (local.finishedAt !== null) return local;
  if (other.finishedAt !== null) return other;
  return other.guesses.length > local.guesses.length ? other : local;
}

/** All saved games as the text of a results file. */
export function exportResults(now: string): { readonly text: string; readonly games: number } {
  const games = loadAllGames().map(({ record }) => record);
  const file: ResultsFile = { app: "hachigo", schema: 1, exportedAt: now, games };
  return { text: `${JSON.stringify(file, null, 2)}\n`, games: games.length };
}

export interface ImportCounts {
  readonly added: number;
  readonly updated: number;
  readonly unchanged: number;
  /** Records that are malformed, do not replay or have a date in the future. */
  readonly rejected: number;
  /** Records that the browser did not allow to be saved. */
  readonly unsaved: number;
}

/** Merges a results file into the saved games. Returns null if the text is not a results file. */
export function importResults(text: string, today: string): ImportCounts | null {
  const games = readFile(text);
  if (games === null) return null;
  const counts = { added: 0, updated: 0, unchanged: 0, rejected: 0, unsaved: 0 };
  for (const value of games) {
    const record = restore(value)?.record;
    if (!record || record.date > today) {
      counts.rejected++;
      continue;
    }
    const local = loadGame(record.mode, record.date)?.record;
    if (local && mergeRecords(local, record) === local) counts.unchanged++;
    else if (!saveGame(record)) counts.unsaved++;
    else if (local) counts.updated++;
    else counts.added++;
  }
  return counts;
}

function readFile(text: string): readonly unknown[] | null {
  try {
    const file = JSON.parse(text) as Partial<Record<keyof ResultsFile, unknown>> | null;
    return file?.app === "hachigo" && file.schema === 1 && Array.isArray(file.games) ? file.games : null;
  } catch {
    return null;
  }
}
