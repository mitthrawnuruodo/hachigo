export const THEMES = ["auto", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export interface Settings {
  /** Auto follows the system. */
  readonly theme: Theme;
}

export const SETTINGS_KEY = "hachigo:settings";

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null") as { theme?: unknown } | null;
    return { theme: THEMES.find((theme) => theme === saved?.theme) ?? "auto" };
  } catch {
    return { theme: "auto" };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // The choice then lasts until the page is closed.
  }
}
