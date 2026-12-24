import { version } from "../../package.json";
import { listVersionOn } from "../data/versions";
import { osloDate, puzzleNumber } from "../date";
import { MODES, type Mode } from "../engine/modes";
import { changeSettings, loadSettings } from "../storage/settings";
import { exportResults, importResults, type ImportCounts } from "../storage/transfer";
import { el } from "./dom";
import { applySettings } from "./theme";

const games = (count: number) => `${String(count)} ${count === 1 ? "game" : "games"}`;

export function importText(counts: ImportCounts | null): string {
  if (counts === null) return "This is not a file with Hachigo results. Nothing was imported.";
  const { added, updated, unchanged, rejected, unsaved } = counts;
  const parts = [`Imported ${games(added + updated)}: ${String(added)} new and ${String(updated)} updated.`];
  if (unchanged > 0) parts.push(`${games(unchanged)} already here.`);
  if (rejected > 0) parts.push(`${games(rejected)} could not be read.`);
  if (unsaved > 0) parts.push(`${games(unsaved)} could not be saved: this browser does not allow it, or is out of space.`);
  return parts.join(" ");
}

/** A checkbox for a setting that is on or off, with a line of explanation. */
function createSwitch(name: "highContrast" | "reducedMotion", label: string, hint: string) {
  const input = el("input", "");
  input.type = "checkbox";
  input.addEventListener("change", () => {
    changeSettings({ [name]: input.checked });
    applySettings();
  });
  const note = el("p", "hint", hint);
  note.id = `${name}-hint`;
  input.setAttribute("aria-describedby", note.id);
  const element = el("div", "", el("label", "check", input, label), note);
  return {
    element,
    update() {
      input.checked = loadSettings()[name];
    },
  };
}

function link(text: string, href: string) {
  const element = el("a", "", text);
  element.href = href;
  return element;
}

const NEW_ISSUE = "https://github.com/mitthrawnuruodo/hachigo/issues/new";

/** The address of a new issue on GitHub with a text to fill in. The player can change all of it before sending. */
export function reportLink(mode: Mode, date: string): string {
  const body = [
    "What happened?\n\n",
    "What did you expect?\n\n",
    "Which phone or computer, and which browser?\n\n",
    "This page is public, so please do not give away today's answers.\n",
    `Hachigo ${version}, puzzle ${String(puzzleNumber(date))}, ${MODES[mode].name}`,
  ].join("\n");
  return `${NEW_ISSUE}?body=${encodeURIComponent(body)}`;
}

export function createSettings() {
  const switches = [
    createSwitch("highContrast", "High contrast", "Adds a shape to each colour, and stronger outlines."),
    createSwitch("reducedMotion", "Always reduce motion", "When this is off, the game follows your system."),
  ];
  const button = (text: string, onClick: () => void) => {
    const element = el("button", "button", text);
    element.type = "button";
    element.addEventListener("click", onClick);
    return element;
  };
  const versions = el("p", "");
  const report = link("Report a problem", NEW_ISSUE);
  report.target = "_blank";
  report.rel = "noopener";
  const status = el("p", "status");
  status.setAttribute("role", "status");
  const file = el("input", "");
  file.type = "file";
  file.accept = ".json,application/json";
  file.hidden = true;

  file.addEventListener("change", () => {
    const chosen = file.files?.[0];
    if (!chosen) return;
    void chosen
      .text()
      .then((text) => importText(importResults(text, osloDate(new Date()))))
      .catch(() => "The file could not be read.")
      .then((text) => {
        status.textContent = text;
        file.value = ""; // so that the same file can be chosen again
      });
  });

  function download() {
    const now = new Date();
    const { text, games: count } = exportResults(now.toISOString());
    if (count === 0) {
      status.textContent = "There are no results to export yet.";
      return;
    }
    const file = el("a", "");
    file.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    file.download = `hachigo-${osloDate(now)}.json`;
    file.click();
    // Not at once, because the browser may still be reading it.
    setTimeout(() => {
      URL.revokeObjectURL(file.href);
    }, 60_000);
    status.textContent = `Exported ${games(count)}.`;
  }

  const element = el(
    "div",
    "settings",
    el("h2", "", "Settings"),
    el("h3", "", "Display"),
    ...switches.map((item) => item.element),
    el("h3", "", "Results"),
    el(
      "p",
      "",
      "Your games are saved in this browser only. Export them to keep a copy, or to move them to another browser or address. An import adds to the games that are already here.",
    ),
    el(
      "div",
      "buttons",
      button("Export results", download),
      button("Import results", () => {
        file.click();
      }),
      file,
    ),
    status,
    el("h3", "", "About"),
    versions,
    el("p", "", report, " on GitHub. You need an account there, and reports are public."),
    el(
      "p",
      "",
      "The word lists are built from ",
      link("ENABLE", "https://github.com/dolph/dictionary"),
      ", ",
      link("YAWL", "https://github.com/elasticdog/yawl"),
      " and ",
      link("SCOWL", "http://wordlist.aspell.net/"),
      ". SCOWL is copyright Kevin Atkinson and others: see its ",
      link("copyright notice", "./scowl-copyright.txt"),
      ".",
    ),
    el(
      "p",
      "",
      "The fonts are ",
      link("Fraunces", "https://fonts.google.com/specimen/Fraunces"),
      " and ",
      link("Inter", "https://fonts.google.com/specimen/Inter"),
      ", from Google Fonts.",
    ),
  );

  /** The mode and date are those of the game that was open last. */
  function update(today: string, mode: Mode, date: string) {
    report.href = reportLink(mode, date);
    versions.textContent = `Hachigo ${version}, with word list ${String(listVersionOn(today))}.`;
    for (const item of switches) item.update();
    status.textContent = "";
  }
  return { element, update };
}
