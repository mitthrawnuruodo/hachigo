import { boardFeedback, type Game } from "../engine/game";
import type { LetterState } from "../engine/evaluate";
import type { State } from "../store";
import { el } from "./dom";

function tile(letter: string, state: LetterState | "typed" | "empty"): HTMLElement {
  const element = el("div", `tile ${state}`, letter.toUpperCase());
  element.setAttribute("role", "img");
  element.setAttribute("aria-label", state === "empty" ? "empty" : `${letter.toUpperCase()}, ${state}`);
  return element;
}

function createBoard(index: number, onSelect: (board: number) => void) {
  const number = String(index + 1);
  const button = el("button", "board-number", number);
  button.type = "button";
  const solved = el("span", "solved-at");
  const rows = el("div", "rows");
  const input = el("div", "row input");
  const element = el("section", "board", el("div", "board-head", button, solved), rows, input);
  // The button is inside, so a click on it or on any other part of the board arrives here once.
  element.addEventListener("click", () => {
    onSelect(index);
  });

  function updateRows(game: Game) {
    const board = game.boards[index]!;
    const playing = game.status === "playing" && board.solvedAt === null;
    const selectable = playing && game.mode === "standard";
    element.setAttribute("aria-label", board.open ? `Board ${number}` : `Board ${number}, not open yet`);
    element.classList.toggle("unopened", !board.open);
    element.classList.toggle("solved", board.solvedAt !== null);
    element.classList.toggle("selectable", selectable);
    button.disabled = !selectable;
    button.setAttribute("aria-label", selectable ? `Show only board ${number} on the keyboard` : `Board ${number}`);
    solved.textContent = board.solvedAt === null ? "" : `Solved: ${String(board.solvedAt)}`;
    rows.replaceChildren(
      ...boardFeedback(game, board).map((states, r) =>
        el("div", "row", ...states.map((state, i) => tile(game.guesses[r]?.[i] ?? "", state))),
      ),
    );
    input.hidden = !playing || !board.open;
  }

  function updateInput(typing: string) {
    if (input.hidden) return;
    input.replaceChildren(
      ...Array.from({ length: 5 }, (_, i) => {
        const letter = typing[i];
        return letter === undefined ? tile("", "empty") : tile(letter, "typed");
      }),
    );
  }

  function updateSelected(selected: boolean) {
    element.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  }

  return { element, input, updateRows, updateInput, updateSelected };
}

export function createBoards(onSelect: (board: number) => void) {
  const boards = Array.from({ length: 8 }, (_, i) => createBoard(i, onSelect));
  const element = el("div", "boards", ...boards.map((board) => board.element));

  function update(state: State, previous: State | null) {
    const newGame = state.game !== previous?.game;
    boards.forEach((board, i) => {
      if (newGame) board.updateRows(state.game);
      if (newGame || state.typing !== previous.typing) board.updateInput(state.typing);
      board.updateSelected(state.selected === i);
    });
    element.classList.toggle("finished", state.game.status !== "playing");
    if (previous !== null && state.refusals > previous.refusals) shake();
    const typed = previous !== null && state.typing.length > previous.typing.length;
    const nextBoard = newGame && state.game.mode === "sequence" && state.game.guesses.length > 0 && state.game.status === "playing";
    if (typed || nextBoard) showInput(state.selected);
  }

  /** Scrolls the nearest input row, or that of the selected board, into view if it is not there already. */
  function showInput(selected: number | null) {
    const distance = (input: HTMLElement) => Math.abs(input.getBoundingClientRect().top - innerHeight / 2);
    const inputs = boards.map((board) => board.input).filter((input) => !input.hidden);
    const nearest = inputs.sort((a, b) => distance(a) - distance(b))[0];
    (selected === null ? nearest : boards[selected]?.input)?.scrollIntoView({ block: "nearest" });
  }

  function shake() {
    for (const { input } of boards) {
      input.classList.remove("shake");
      void input.offsetWidth; // restarts the animation
      input.classList.add("shake");
    }
  }
  return { element, update };
}
