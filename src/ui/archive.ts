import { addDays, EPOCH, isPlayable, longDate, monthName } from "../date";
import type { Mode } from "../engine/modes";
import { outcome } from "../engine/score";
import { gameHash } from "../route";
import { loadGame } from "../storage/local";
import { el } from "./dom";
import { createModeLinks } from "./modelinks";

interface Marker {
  readonly name: string;
  /** Written on the day, so that the marker does not depend on colour. */
  readonly short: string;
  readonly className: string;
}

const MARKERS = {
  "clean win": { name: "Clean win", short: "Clean", className: "correct" },
  "overtime win": { name: "Overtime win", short: "Over", className: "present" },
  loss: { name: "Loss", short: "Loss", className: "absent" },
  playing: { name: "In progress", short: "Open", className: "started" },
  none: { name: "Not played", short: "", className: "" },
} as const satisfies Record<string, Marker>;

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function markerOf(mode: Mode, date: string): Marker {
  const game = loadGame(mode, date)?.game;
  return MARKERS[game ? (outcome(game) ?? "playing") : "none"];
}

/** The dates of a month in weeks from Monday to Sunday, with null for the days outside it. */
export function weeksOf(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const offset = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => {
    const date = addDays(first, i - offset);
    return date.startsWith(month) ? date : null;
  });
  return Array.from({ length: 6 }, (_, week) => cells.slice(week * 7, week * 7 + 7)).filter((week) =>
    week.some((date) => date !== null),
  );
}

export function createArchive() {
  const modes = createModeLinks("Mode in the archive");
  const monthButton = (text: string, days: (month: string) => number) => {
    const button = el("button", "button", text);
    button.type = "button";
    button.addEventListener("click", () => {
      month = addDays(`${month}-01`, days(month)).slice(0, 7);
      draw();
    });
    return button;
  };
  const earlier = monthButton("Earlier", () => -1);
  const later = monthButton("Later", () => 31);
  const title = el("h3", "month");
  title.setAttribute("aria-live", "polite");
  const headings = WEEKDAYS.map((name) => {
    const cell = el("th", "", name.slice(0, 3));
    cell.scope = "col";
    cell.abbr = name;
    return cell;
  });
  const body = el("tbody", "");
  const legend = Object.values(MARKERS).map(({ name, className }) =>
    el("li", "", el("span", `swatch ${className}`), name),
  );
  const element = el(
    "div",
    "archive",
    el("h2", "", "Archive"),
    modes.element,
    el("div", "month-bar", earlier, title, later),
    el("table", "calendar", el("thead", "", el("tr", "", ...headings)), body),
    el("ul", "legend", ...legend),
  );

  let mode: Mode = "standard";
  let today = EPOCH;
  let month = "";

  function draw() {
    title.textContent = monthName(month);
    earlier.disabled = month <= EPOCH.slice(0, 7);
    later.disabled = month >= today.slice(0, 7);
    body.replaceChildren(
      ...weeksOf(month).map((week) => el("tr", "", ...week.map((date) => el("td", "", ...(date ? [day(date)] : []))))),
    );
  }

  function day(date: string): HTMLElement {
    const number = String(Number(date.slice(8)));
    if (!isPlayable(date, today)) return el("span", "day outside", number);
    const { name, short, className } = markerOf(mode, date);
    const marker = el("span", "day-marker", short);
    marker.setAttribute("aria-hidden", "true");
    // Read out as "24 December 2026, clean win", starting with the number that is seen.
    const rest = el("span", "visually-hidden", `${longDate(date).slice(number.length)}, ${name.toLowerCase()}`);
    const link = el("a", `day ${className}`, el("span", "day-number", number), rest, marker);
    link.href = gameHash(mode, date, today);
    if (date === today) link.setAttribute("aria-current", "date");
    return link;
  }

  /** Keeps the month that was shown last. */
  function update(newMode: Mode, newToday: string) {
    mode = newMode;
    today = newToday;
    if (month === "") month = today.slice(0, 7);
    modes.update(mode, (name) => `#/archive/${name}`);
    draw();
  }
  return { element, update };
}
