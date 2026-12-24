import { changeSettings, loadSettings, THEMES, type Theme } from "../storage/settings";
import { el } from "./dom";

const NAMES: Record<Theme, string> = { auto: "Auto", light: "Light", dark: "Dark" };

/** Puts the settings that change the look on the root element, for the style sheet. */
export function applySettings() {
  const { theme, highContrast, reducedMotion } = loadSettings();
  const root = document.documentElement;
  if (theme === "auto") delete root.dataset.theme;
  else root.dataset.theme = theme;
  root.toggleAttribute("data-high-contrast", highContrast);
  root.toggleAttribute("data-reduced-motion", reducedMotion);
}

/** A button that goes from one theme to the next. */
export function createThemeButton() {
  const element = el("button", "theme");
  element.type = "button";

  /** Shows the saved theme. */
  function update() {
    const name = NAMES[loadSettings().theme];
    element.textContent = name;
    element.setAttribute("aria-label", `Theme: ${name}`);
    element.title = `Theme: ${name}`;
  }

  element.addEventListener("click", () => {
    const next = THEMES.indexOf(loadSettings().theme) + 1;
    changeSettings({ theme: THEMES[next % THEMES.length] ?? "auto" });
    applySettings();
    update();
  });
  return { element, update };
}
