import { osloDate } from "../date";
import { exportResults, importResults, type ImportCounts } from "../storage/transfer";
import { el } from "./dom";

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

export function createSettings() {
  const button = (text: string, onClick: () => void) => {
    const element = el("button", "button", text);
    element.type = "button";
    element.addEventListener("click", onClick);
    return element;
  };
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
    const link = el("a", "");
    link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    link.download = `hachigo-${osloDate(now)}.json`;
    link.click();
    // Not at once, because the browser may still be reading it.
    setTimeout(() => {
      URL.revokeObjectURL(link.href);
    }, 60_000);
    status.textContent = `Exported ${games(count)}.`;
  }

  const element = el(
    "div",
    "settings",
    el("h2", "", "Settings"),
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
  );

  function update() {
    status.textContent = "";
  }
  return { element, update };
}
