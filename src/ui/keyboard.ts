import { letterStates, type Game } from "../engine/game";
import type { State } from "../store";
import { el } from "./dom";

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

export interface KeyActions {
  readonly letter: (letter: string) => void;
  readonly delete: () => void;
  readonly submit: () => void;
}

/** The one board the keyboard shows, "all" for eight cells per key, or null for none. */
function shownBoard({ game, selected }: State): number | "all" | null {
  if (game.mode === "standard") return selected ?? "all";
  const current = game.boards.findIndex((board) => board.open && board.solvedAt === null);
  return current === -1 ? null : current;
}

export function createKeyboard(actions: KeyActions) {
  function key(name: string, label: string, className: string, onPress: () => void) {
    const button = el("button", className, el("span", "key-name", name));
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.addEventListener("click", onPress);
    return button;
  }

  const letters = new Map<string, { button: HTMLButtonElement; cells: HTMLElement[] }>();
  const rows = ROWS.map((row) =>
    [...row].map((letter) => {
      const cells = Array.from({ length: 8 }, () => el("span", "cell"));
      const button = key(letter.toUpperCase(), letter.toUpperCase(), "key", () => {
        actions.letter(letter);
      });
      const grid = el("span", "cells", ...cells);
      grid.setAttribute("aria-hidden", "true");
      button.append(grid);
      letters.set(letter, { button, cells });
      return button;
    }),
  );
  rows[2]?.unshift(key("Del", "Del, delete a letter", "key wide", actions.delete));
  rows[2]?.push(key("Enter", "Enter", "key wide", actions.submit));
  const element = el("div", "keyboard", ...rows.map((row) => el("div", "key-row", ...row)));
  element.setAttribute("role", "group");
  element.setAttribute("aria-label", "Keyboard");

  function update(state: State, previous: State | null) {
    if (state.game === previous?.game && state.selected === previous.selected) return;
    const shown = shownBoard(state);
    if (shown === "all") showAll(state.game);
    else showOne(state.game, shown);
  }

  function showAll(game: Game) {
    element.classList.remove("single");
    const states = game.boards.map((board) => (board.solvedAt === null ? letterStates(game, board) : null));
    for (const [letter, { button, cells }] of letters) {
      button.className = "key";
      button.setAttribute("aria-label", letter.toUpperCase());
      cells.forEach((cell, i) => {
        const board = states[i];
        cell.className = board ? `cell ${board.get(letter) ?? "untried"}` : "cell";
      });
    }
  }

  function showOne(game: Game, index: number | null) {
    element.classList.add("single");
    const board = index === null ? undefined : game.boards[index];
    const states = board && letterStates(game, board);
    for (const [letter, { button }] of letters) {
      const state = states?.get(letter);
      button.className = state ? `key ${state}` : "key";
      button.setAttribute("aria-label", state ? `${letter.toUpperCase()}, ${state}` : letter.toUpperCase());
    }
  }
  return { element, update };
}

/** Physical keys, while isActive says so. Enter on a link or button that the player reached with Tab still activates it. */
export function listenToKeys(actions: KeyActions, isActive: () => boolean) {
  const focused = () => {
    const active = document.activeElement;
    return active instanceof HTMLElement && active.matches("a, button") ? active : null;
  };

  document.addEventListener("keydown", (event) => {
    if (!isActive() || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (/^[a-z]$/i.test(event.key)) {
      // Typing means the player has left the element, so that Enter submits the word.
      focused()?.blur();
      actions.letter(event.key.toLowerCase());
    } else if (event.key === "Backspace") {
      event.preventDefault();
      actions.delete();
    } else if (event.key === "Enter" && !event.repeat && focused() === null) {
      event.preventDefault();
      actions.submit();
    }
  });

  // A click with a mouse or finger must not leave the element focused, or Enter would click it again.
  // Clicks made with the keyboard have detail 0 and keep the focus.
  document.addEventListener("click", (event) => {
    if (event.detail > 0) focused()?.blur();
  });
}
