import { MODES, OVERTIME } from "../engine/modes";
import type { LetterState } from "../engine/evaluate";
import { el } from "./dom";

const STATES: [LetterState, string, string][] = [
  ["correct", "A", "The right letter in the right place."],
  ["present", "B", "In the word, but in another place."],
  ["absent", "C", "Not in the word, or not that many times."],
];

/** The rules, in a dialog over the current view. */
export function createHelp() {
  const title = el("h2", "", "How to play");
  title.id = "help-title";
  // Without this the button at the end gets the focus, and small screens start at the bottom.
  title.tabIndex = -1;
  title.autofocus = true;
  const close = el("button", "button", "Close");
  close.type = "button";
  const states = STATES.map(([state, letter, meaning]) => {
    const tile = el("span", `tile ${state}`, letter);
    tile.setAttribute("aria-hidden", "true");
    const name = el("strong", "", `${state.charAt(0).toUpperCase()}${state.slice(1)}: `);
    return el("li", "", tile, el("span", "", name, meaning));
  });
  const rules = [
    "In Standard, all eight boards are open. Select a board to see only that board on the keyboard.",
    "In Sequence, the boards open one at a time. A new board shows your earlier guesses.",
    `Par is ${String(MODES.standard.par)} guesses in Standard and ${String(MODES.sequence.par)} in Sequence. Solve all eight within par for a clean win. After that you have ${String(OVERTIME)} overtime guesses.`,
    "A higher score is better. The earlier you solve each board, the more points it gives. Overtime guesses cost extra points.",
    "Both modes get a new puzzle at midnight in Oslo (Central European Time). Earlier puzzles are in the archive.",
  ];
  const element = el(
    "dialog",
    "help",
    title,
    el("p", "", "Find eight five-letter words. Each guess counts on every open board, and each letter gets a colour:"),
    el("ul", "help-states", ...states),
    el("ul", "help-rules", ...rules.map((rule) => el("li", "", rule))),
    close,
  );
  element.setAttribute("aria-labelledby", title.id);
  // A click outside closes it, where the browser supports that.
  element.setAttribute("closedby", "any");
  close.addEventListener("click", () => {
    element.close();
  });

  const button = el("button", "help-button", "?");
  button.type = "button";
  button.title = "Help";
  button.setAttribute("aria-label", "Help");
  button.addEventListener("click", (event) => {
    // The focus goes back to this button at the end. After a mouse click, Enter should submit the word instead.
    if (event.detail > 0) button.blur();
    open();
  });

  function open() {
    element.showModal();
  }
  return { element, button, open };
}
