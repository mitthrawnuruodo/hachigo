export type LetterState = "correct" | "present" | "absent";

/** Feedback for one guess against one answer. Both are lower case and equally long. */
export function evaluate(guess: string, answer: string): LetterState[] {
  const unmatched: (string | null)[] = [...answer];
  const result: LetterState[] = [...guess].map((letter, i) => {
    if (letter !== answer[i]) return "absent";
    unmatched[i] = null;
    return "correct";
  });
  // Left to right, each remaining letter uses up one unmatched copy in the answer.
  [...guess].forEach((letter, i) => {
    if (result[i] === "correct") return;
    const copy = unmatched.indexOf(letter);
    if (copy === -1) return;
    unmatched[copy] = null;
    result[i] = "present";
  });
  return result;
}
