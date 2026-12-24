import { longDate, puzzleNumber } from "../date";
import { gameHash, type Route } from "../route";
import { counterText, type State } from "../store";
import { el } from "./dom";
import { createModeLinks } from "./modelinks";

const VIEWS: [Route["view"], string][] = [
  ["archive", "Archive"],
  ["stats", "Stats"],
  ["settings", "Settings"],
];

export function createHeader(themeButton: HTMLElement) {
  const home = el("a", "", "Hachigo");
  home.href = "#/standard";
  const views = VIEWS.map(([view, name]) => {
    const link = el("a", "", name);
    link.href = `#/${view}`;
    return { view, link };
  });
  const viewLinks = el("nav", "views", ...views.map(({ link }) => link));
  viewLinks.setAttribute("aria-label", "Views");
  const modes = createModeLinks("Mode");
  const puzzle = el("p", "puzzle");
  const counter = el("p", "counter");
  const element = el(
    "header",
    "header",
    el("div", "top-bar", el("h1", "wordmark", home), viewLinks, themeButton),
    el("div", "game-bar", modes.element, puzzle, counter),
  );

  function update({ game, date }: State, route: Route, today: string) {
    const playing = route.view === "game";
    if (playing) modes.update(game.mode, (mode) => gameHash(mode, date, today));
    else modes.update(null, (mode) => gameHash(mode, today, today), "Play ");
    for (const { view, link } of views) {
      if (view === route.view) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    puzzle.hidden = counter.hidden = !playing;
    puzzle.textContent = `No. ${String(puzzleNumber(date))}, ${longDate(date)}`;
    const { text, overtime } = counterText(game);
    counter.textContent = text;
    counter.classList.toggle("overtime", overtime);
  }
  return { element, update };
}
