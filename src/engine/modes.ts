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
/** What a win loses from its score, by the number of overtime guesses used. */
export const OVERTIME_PENALTIES: readonly number[] = [4, 9, 15];
export const OVERTIME = OVERTIME_PENALTIES.length;

export const MODES: Readonly<Record<Mode, ModeRules>> = {
  standard: { name: "Standard", par: 13, hardLimit: 13 + OVERTIME, opening: "all" },
  sequence: { name: "Sequence", par: 15, hardLimit: 15 + OVERTIME, opening: "in order" },
};
