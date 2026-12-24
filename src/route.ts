import { isPlayable } from "./date";
import { MODES, type Mode } from "./engine/modes";

export type Route =
  | { readonly view: "game"; readonly mode: Mode; readonly date: string }
  /** Without a mode in the address, the mode that was used last is shown. */
  | { readonly view: "archive" | "stats"; readonly mode: Mode | null }
  | { readonly view: "settings" };

/**
 * Reads "#/standard", "#/sequence/2026-12-24", "#/archive", "#/stats/sequence" or "#/settings".
 * Anything else is today's Standard puzzle.
 */
export function parseRoute(hash: string, today: string): Route {
  const [, name = "", rest = ""] = hash.split("/");
  if (name === "settings") return { view: name };
  if (name === "archive" || name === "stats") return { view: name, mode: isMode(rest) ? rest : null };
  return { view: "game", mode: isMode(name) ? name : "standard", date: isPlayable(rest, today) ? rest : today };
}

export function gameHash(mode: Mode, date: string, today: string): string {
  return date === today ? `#/${mode}` : `#/${mode}/${date}`;
}

const isMode = (name: string): name is Mode => Object.hasOwn(MODES, name);
