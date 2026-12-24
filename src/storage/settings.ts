export const THEMES = ["auto", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export interface Settings {
  /** Auto follows the system. */
  readonly theme: Theme;
  readonly highContrast: boolean;
  /** When false, this follows the system. */
  readonly reducedMotion: boolean;
  /** The help was shown on the first visit. */
  readonly helpSeen: boolean;
}

export const SETTINGS_KEY = "hachigo:settings";

/** The settings when the browser does not allow them to be saved. They last until the page is closed. */
let unsaved: Settings | null = null;

export function loadSettings(): Settings {
  if (unsaved) return unsaved;
  const saved = readSettings();
  return {
    theme: THEMES.find((theme) => theme === saved?.theme) ?? "auto",
    highContrast: saved?.highContrast === true,
    reducedMotion: saved?.reducedMotion === true,
    helpSeen: saved?.helpSeen === true,
  };
}

function readSettings(): Partial<Record<keyof Settings, unknown>> | null {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null") as ReturnType<typeof readSettings>;
  } catch {
    return null;
  }
}

export function changeSettings(changes: Partial<Settings>): void {
  const settings = { ...loadSettings(), ...changes };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    unsaved = null;
  } catch {
    unsaved = settings;
  }
}
