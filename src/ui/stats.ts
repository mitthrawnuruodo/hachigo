import { osloDate } from "../date";
import type { Mode } from "../engine/modes";
import { computeStats, type Result, type Stats } from "../engine/stats";
import { loadAllGames, type SavedGame } from "../storage/local";
import { el } from "./dom";
import { createModeLinks } from "./modelinks";

function toResult({ record, game }: SavedGame): Result {
  const finishedOn = record.finishedAt === null ? null : osloDate(new Date(record.finishedAt));
  return { date: record.date, finishedOn, game };
}

function numbers(items: [string, string][]): HTMLElement {
  return el("dl", "numbers", ...items.map(([name, value]) => el("div", "", el("dt", "", name), el("dd", "", value))));
}

/** One bar for each number of guesses. The count is written on every bar, so it can be read without the chart. */
function chart(distribution: Stats["distribution"]): HTMLElement {
  const most = Math.max(1, ...distribution.map(({ games }) => games));
  const rows = distribution.map(({ guesses, games }) => {
    const bar = el("span", "bar");
    bar.style.setProperty("--share", String(games / most));
    const row = el("li", "", el("span", "bar-name", String(guesses)), bar, el("span", "bar-value", String(games)));
    row.setAttribute("aria-label", `${String(guesses)} guesses: ${String(games)}`);
    return row;
  });
  return el("ol", "bars", ...rows);
}

export function createStats() {
  const modes = createModeLinks("Mode in the statistics");
  const filter = el("input", "");
  filter.type = "checkbox";
  const totals = el("div", "");
  const streaks = el("div", "");
  const element = el(
    "div",
    "stats",
    el("h2", "", "Statistics"),
    modes.element,
    el("h3", "", "Streaks"),
    streaks,
    el("p", "hint", "Streaks count only puzzles finished on their own day."),
    el("h3", "", "Results"),
    el("label", "filter", filter, "Only puzzles finished on their own day"),
    totals,
  );

  let mode: Mode = "standard";
  let today = "";

  function draw() {
    const results = loadAllGames()
      .filter(({ record }) => record.mode === mode)
      .map(toResult);
    const stats = computeStats(mode, results, today, filter.checked);
    streaks.replaceChildren(
      numbers([
        ["Win streak", String(stats.winStreak.current)],
        ["Longest win streak", String(stats.winStreak.longest)],
        ["Clean streak", String(stats.cleanStreak.current)],
        ["Longest clean streak", String(stats.cleanStreak.longest)],
      ]),
    );
    if (stats.winRate === null || stats.averageScore === null) {
      totals.replaceChildren(el("p", "", "No finished games yet."));
      return;
    }
    totals.replaceChildren(
      numbers([
        ["Played", String(stats.played)],
        ["Win rate", `${String(Math.round(stats.winRate * 100))}%`],
        ["Clean wins", String(stats.cleanWins)],
        ["Overtime wins", String(stats.overtimeWins)],
        ["Losses", String(stats.losses)],
        ["Average score", stats.averageScore.toFixed(1)],
        ["Best score", String(stats.bestScore)],
      ]),
      el("h3", "", "Guesses used in won games"),
      chart(stats.distribution),
    );
  }
  filter.addEventListener("change", draw);

  function update(newMode: Mode, newToday: string) {
    mode = newMode;
    today = newToday;
    modes.update(mode, (name) => `#/stats/${name}`);
    draw();
  }
  return { element, update };
}
