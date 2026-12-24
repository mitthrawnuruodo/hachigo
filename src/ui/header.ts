import { puzzleNumber } from "../date";
import type { Mode } from "../engine/modes";
import { routeTo } from "../route";
import { counterText, type State } from "../store";
import { el } from "./dom";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
const MODE_NAMES: [Mode, string][] = [
  ["standard", "Standard"],
  ["sequence", "Sequence"],
];

export function createHeader(themeButton: HTMLElement) {
  const links = MODE_NAMES.map(([mode, name]) => ({ mode, link: el("a", "", name) }));
  const nav = el("nav", "modes", ...links.map(({ link }) => link));
  nav.setAttribute("aria-label", "Mode");
  const puzzle = el("p", "puzzle");
  const counter = el("p", "counter");
  const element = el(
    "header",
    "header",
    el("h1", "wordmark", "Hachigo"),
    nav,
    themeButton,
    el("div", "puzzle-line", puzzle, counter),
  );

  function update({ game, date }: State, today: string) {
    for (const { mode, link } of links) {
      link.href = routeTo(mode, date, today);
      if (mode === game.mode) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    puzzle.textContent = `No. ${String(puzzleNumber(date))}, ${dateFormat.format(new Date(`${date}T00:00:00Z`))}`;
    const { text, overtime } = counterText(game);
    counter.textContent = text;
    counter.classList.toggle("overtime", overtime);
  }
  return { element, update };
}
