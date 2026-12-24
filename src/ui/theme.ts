import { loadSettings, saveSettings, THEMES, type Theme } from "../storage/settings";
import { el } from "./dom";

const NAMES: Record<Theme, string> = { auto: "Auto", light: "Light", dark: "Dark" };

/** A button that goes from one theme to the next. */
export function createThemeButton() {
  let theme: Theme = "auto";
  const element = el("button", "theme");
  element.type = "button";

  /** Applies the saved theme. */
  function load() {
    show(loadSettings().theme);
  }

  function show(next: Theme) {
    theme = next;
    element.textContent = NAMES[theme];
    element.setAttribute("aria-label", `Theme: ${NAMES[theme]}`);
    element.title = `Theme: ${NAMES[theme]}`;
    if (theme === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  }

  element.addEventListener("click", () => {
    show(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length] ?? "auto");
    saveSettings({ ...loadSettings(), theme });
  });
  load();
  return { element, load };
}
