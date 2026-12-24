import type { Mode } from "./modes";

export interface ListVersion {
  version: number;
  from: string; // first puzzle date using this list, YYYY-MM-DD
  answers: readonly string[]; // sorted, frozen
  groupOf: ReadonlyMap<string, string>; // spelling variant -> group key, frozen
}

const SALT = "hachigo";
const DAY_MS = 86_400_000;

/** Whole days between two YYYY-MM-DD dates. UTC maths, so DST cannot interfere. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** 32-bit FNV-1a. Input is always ASCII. */
export function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(words: readonly string[], random: () => number): string[] {
  const out = [...words];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Moves words so that no day holds two spellings of one word. */
function separateVariants(words: string[], days: number, groupOf: ReadonlyMap<string, string>): void {
  const key = (i: number) => groupOf.get(words[i]!) ?? words[i]!;
  const clashes = (i: number) => {
    const start = i - (i % 8);
    for (let k = start; k < start + 8; k++) if (k !== i && key(k) === key(i)) return true;
    return false;
  };
  const size = days * 8;
  for (let i = 0; i < size; i++) {
    if (!clashes(i)) continue;
    for (let step = 1; step < days; step++) {
      const j = (i + step * 8) % size;
      [words[i], words[j]] = [words[j]!, words[i]!];
      if (!clashes(i) && !clashes(j)) break;
      [words[i], words[j]] = [words[j]!, words[i]!];
    }
  }
}

export function dailyWords(
  date: string,
  mode: Mode,
  versions: readonly ListVersion[], // ascending by from
): string[] {
  const list = [...versions].reverse().find((v) => v.from <= date);
  if (!list) throw new RangeError(`No puzzle for ${date}`);
  const days = Math.floor(list.answers.length / 8);
  const index = daysBetween(list.from, date);
  const cycle = Math.floor(index / days);
  const seed = hash32(`${SALT}:${list.version}:${mode}:${cycle}`);
  const words = shuffled(list.answers, mulberry32(seed));
  separateVariants(words, days, list.groupOf);
  const start = (index % days) * 8;
  return words.slice(start, start + 8);
}
