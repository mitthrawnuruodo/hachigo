import { isPlayable } from "./date";
import { MODES, type Mode } from "./engine/modes";

export interface GameRoute {
  readonly mode: Mode;
  readonly date: string;
}

/** Reads "#/standard" or "#/sequence/2026-12-24". Anything else is today's Standard puzzle. */
export function parseRoute(hash: string, today: string): GameRoute {
  const [, name = "", date = ""] = hash.split("/");
  const mode: Mode = Object.hasOwn(MODES, name) ? (name as Mode) : "standard";
  return { mode, date: isPlayable(date, today) ? date : today };
}

export function routeTo(mode: Mode, date: string, today: string): string {
  return date === today ? `#/${mode}` : `#/${mode}/${date}`;
}
