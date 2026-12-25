import { msToNextPuzzle, osloDate, puzzleNumber } from "../date";
import type { Game } from "../engine/game";
import { MODES, type Mode } from "../engine/modes";
import { outcome, totalScore } from "../engine/score";
import { gameHash } from "../route";
import type { State } from "../store";
import { el } from "./dom";

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The address of the game itself: no page name, query, route or final slash. */
export function gameAddress(href: string): string {
  return new URL(".", href).href.replace(/\/$/, "");
}

/** The result as plain text without spoilers. X marks an unsolved board. */
export function shareText(game: Game, date: string, address: string): string {
  const cells = game.boards.map((board) => String(board.solvedAt ?? "X").padStart(2));
  return [
    `Hachigo ${String(puzzleNumber(date))} - ${MODES[game.mode].name}`,
    `${capital(outcome(game) ?? "")}, score ${String(totalScore(game))}`,
    cells.slice(0, 4).join(" "),
    cells.slice(4).join(" "),
    address,
  ].join("\n");
}

/** Hours, minutes and seconds, such as 05:12:33. */
export function countdownText(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

export function createEndScreen() {
  const title = el("h2", "");
  title.id = "end-title";
  const score = el("p", "end-score");
  const boards = el("ol", "end-boards");
  const copy = el("button", "button", "Copy result");
  copy.type = "button";
  const copied = el("p", "end-copied");
  copied.setAttribute("role", "status");
  const fallback = el("pre", "end-text");
  const otherMode = el("a", "button");
  const next = el("p", "end-next");
  const element = el(
    "section",
    "end",
    title,
    score,
    boards,
    el("div", "buttons", copy, otherMode),
    copied,
    fallback,
    next,
  );
  element.setAttribute("aria-labelledby", title.id);
  element.hidden = true;

  let text = "";
  let timer: ReturnType<typeof setInterval> | undefined;

  copy.addEventListener("click", () => {
    void copyText(text).then((done) => {
      copied.textContent = done ? "Copied" : "Copying is not allowed here. Select the text instead:";
      fallback.textContent = done ? "" : text;
      fallback.hidden = done;
    });
  });

  /** Shows the end screen for a finished game, and hides it when given null. */
  function update(state: State | null, today: string) {
    clearInterval(timer);
    element.hidden = state === null;
    if (state === null) return;
    const { game, date } = state;
    const other: Mode = game.mode === "standard" ? "sequence" : "standard";
    text = shareText(game, date, gameAddress(location.href));
    title.textContent = capital(outcome(game) ?? "");
    score.textContent = `Score ${String(totalScore(game))}`;
    boards.replaceChildren(...game.boards.map(boardResult));
    otherMode.textContent = `Play ${MODES[other].name}`;
    otherMode.href = gameHash(other, date, today);
    copied.textContent = "";
    fallback.hidden = true;
    tick(game.mode, today);
    timer = setInterval(() => {
      tick(game.mode, today);
    }, 1000);
  }

  function tick(mode: Mode, today: string) {
    const now = new Date();
    if (osloDate(now) === today) {
      next.textContent = `Next puzzle in ${countdownText(msToNextPuzzle(now))}`;
      return;
    }
    // Midnight has passed while the end screen was open.
    clearInterval(timer);
    const link = el("a", "", "Play the new puzzle");
    link.href = `#/${mode}`;
    next.replaceChildren(link);
  }
  return { element, update };
}

function boardResult(board: Game["boards"][number], index: number): HTMLElement {
  const number = String(index + 1);
  const item = el("li", "", el("span", "end-number", number), el("span", "end-guess", String(board.solvedAt ?? "X")));
  if (board.solvedAt === null) item.append(el("span", "end-answer", board.answer.toUpperCase()));
  item.setAttribute(
    "aria-label",
    board.solvedAt === null
      ? `Board ${number}: not solved, ${board.answer.toUpperCase()}`
      : `Board ${number}: solved with guess ${String(board.solvedAt)}`,
  );
  return item;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
