export type Mode = "standard" | "sequence";

export interface ModeRules {
  readonly name: string;
  /** The most guesses a clean win can use. */
  readonly par: number;
  /** The game ends when this many guesses are used: par plus overtime. */
  readonly hardLimit: number;
  /** Whether all boards are open from the start, or one opens when the one before it is solved. */
  readonly opening: "all" | "in order";
}

export const BOARD_COUNT = 8;
export const OVERTIME = 3;

export const MODES: Readonly<Record<Mode, ModeRules>> = {
  standard: { name: "Standard", par: 13, hardLimit: 13 + OVERTIME, opening: "all" },
  sequence: { name: "Sequence", par: 15, hardLimit: 15 + OVERTIME, opening: "in order" },
};
