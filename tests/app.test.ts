// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { VERSIONS } from "../src/data/versions";
import { dailyWords } from "../src/engine/daily";
import type { Mode } from "../src/engine/modes";
import { addDialogMethods } from "./dialog";
import { gameKey } from "../src/storage/local";

const DATE = "2026-12-02";
const words = (mode: Mode) => dailyWords(DATE, mode, VERSIONS);
const MISS = "wheys";
let listeners: [EventTarget, string, EventListenerOrEventListenerObject][] = [];

/** Loads the page as if it were opened or reloaded. */
async function open(hash: string) {
  for (const [target, type, listener] of listeners) target.removeEventListener(type, listener);
  listeners = [];
  vi.resetModules();
  document.body.innerHTML = '<div id="app"></div>';
  history.replaceState(null, "", hash);
  await import("../src/main");
}

const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const one = (selector: string) => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`${selector} is not on the page`);
  return found;
};
const text = (selector: string) => one(selector).textContent;
function press(key: string, options: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...options });
  (document.activeElement ?? document.body).dispatchEvent(event);
  return event;
}
/** A click with a mouse, which also moves the focus, as in a browser. */
function mouse(element: HTMLElement) {
  element.closest<HTMLElement>("a, button")?.focus();
  element.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
}
function guess(...guesses: string[]) {
  for (const word of guesses) {
    [...word].forEach((letter) => press(letter));
    press("Enter");
  }
}
const typed = () => all(".board:not(.unopened) .input:not([hidden])")[0]?.textContent;
const key = (letter: string) => one(`.key[aria-label^="${letter}"]:not(.wide)`);

/** Everything that can be seen or read out, apart from the announcement of the last guess. */
function look(element: Element): unknown {
  if (element.matches("[hidden], .visually-hidden")) return null;
  const attributes = [...element.attributes].map(({ name, value }) => `${name}=${value}`).sort();
  const children = [...element.children].map(look);
  return [element.tagName, attributes, children.length > 0 ? children : element.textContent];
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T12:00:00Z") });
  Element.prototype.scrollIntoView = () => undefined;
  window.scrollTo = () => undefined;
  localStorage.clear();
  localStorage.setItem("hachigo:settings", '{"helpSeen":true}');
  addDialogMethods();
  for (const target of [window, document] as EventTarget[]) {
    const add = target.addEventListener.bind(target);
    vi.spyOn(target, "addEventListener").mockImplementation((type, listener, options) => {
      if (listener) listeners.push([target, type, listener]);
      add(type, listener, options);
    });
  }
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("header", () => {
  test("shows today's puzzle in Standard when nothing is asked for", async () => {
    await open("#");
    expect(text(".puzzle")).toBe("No. 24, 24 December 2026");
    expect(text(".counter")).toBe("0 / 13");
    expect(text("[aria-current]")).toBe("Standard");
  });

  test("opens an earlier date, and the mode switch keeps it", async () => {
    await open(`#/sequence/${DATE}`);
    expect(text(".puzzle")).toBe("No. 2, 2 December 2026");
    expect(all(".modes a").map((a) => a.getAttribute("href"))).toEqual([`#/standard/${DATE}`, `#/sequence/${DATE}`]);
  });

  test("a future date opens today's puzzle", async () => {
    await open("#/sequence/2026-12-25");
    expect(text(".puzzle")).toBe("No. 24, 24 December 2026");
  });

  test("the counter goes into overtime after par", async () => {
    await open(`#/standard/${DATE}`);
    guess(...Array<string>(13).fill(MISS));
    expect(text(".counter")).toBe("13 / 13");
    guess(MISS);
    expect(text(".counter")).toBe("Overtime 1 / 3");
    expect(one(".counter").classList.contains("overtime")).toBe(true);
  });
});

describe("typing", () => {
  test("physical keys type, delete and submit", async () => {
    await open(`#/standard/${DATE}`);
    ["W", "h", "x"].forEach((letter) => press(letter));
    press("Backspace");
    expect(typed()).toBe("WH");
    ["e", "y", "s", "s"].forEach((letter) => press(letter));
    expect(typed()).toBe("WHEYS");
    press("Enter");
    expect(text(".counter")).toBe("1 / 13");
    expect(typed()).toBe("");
  });

  test("keys with Ctrl, Cmd or Alt, and other keys, are left alone", async () => {
    await open(`#/standard/${DATE}`);
    for (const options of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      expect(press("a", options).defaultPrevented).toBe(false);
    }
    ["Tab", "1", "F5", " "].forEach((name) => press(name));
    expect(typed()).toBe("");
  });

  test("a refused word costs nothing, stays and shows a message", async () => {
    await open(`#/standard/${DATE}`);
    guess("zzzzz");
    expect(text(".message")).toBe("Not in the word list");
    expect(all(".input.shake")).toHaveLength(8);
    expect(typed()).toBe("ZZZZZ");
    press("Backspace");
    expect(text(".message")).toBe("");
    press("Enter");
    expect(text(".message")).toBe("Too short");
    expect(text(".counter")).toBe("0 / 13");
  });

  test("Enter submits after a click on a key or a board", async () => {
    await open(`#/standard/${DATE}`);
    [..."WHEYS"].forEach((letter) => {
      mouse(key(letter));
    });
    expect(typed()).toBe("WHEYS");
    expect(press("Enter").defaultPrevented).toBe(true);
    expect(text(".counter")).toBe("1 / 13");
    [...MISS].forEach((letter) => press(letter));
    mouse(all(".board-number")[3]!);
    press("Enter");
    expect(text(".counter")).toBe("2 / 13");
    expect(all(".board.selected")).toHaveLength(1);
  });

  test("Enter activates an element reached with Tab, until the player types", async () => {
    await open(`#/standard/${DATE}`);
    key("W").focus();
    expect(press("Enter").defaultPrevented).toBe(false); // so the browser clicks the key
    expect(text(".message")).toBe("");
    guess(MISS);
    expect(text(".counter")).toBe("1 / 13");
  });
});

describe("Standard", () => {
  test("each key has a cell per board, blank for solved boards", async () => {
    const answers = words("standard");
    await open(`#/standard/${DATE}`);
    guess(answers[2]!);
    const cells = [...key(answers[2]!.charAt(0).toUpperCase()).querySelectorAll(".cell")];
    expect(cells).toHaveLength(8);
    expect(cells[2]?.className).toBe("cell");
    expect(cells.filter((cell) => cell.className === "cell")).toHaveLength(1);
    expect(text(".board.solved .solved-at")).toBe("Solved: 1");
  });

  test("selecting a board shows only that board on the keyboard, and again shows all", async () => {
    const answers = words("standard");
    await open(`#/standard/${DATE}`);
    mouse(one(".board:nth-child(3) .rows"));
    expect(one(".keyboard").classList.contains("single")).toBe(true);
    mouse(one(".board:nth-child(3) .board-number"));
    expect(one(".keyboard").classList.contains("single")).toBe(false);
    mouse(one(".board:nth-child(3)"));
    guess(answers[2]!); // solving the selected board also goes back to all
    expect(one(".keyboard").classList.contains("single")).toBe(false);
    mouse(one(".board:nth-child(3)"));
    expect(all(".board.selected")).toEqual([]);
  });
});

describe("Sequence", () => {
  test("later boards are placeholders, and keys take the colour of the current board", async () => {
    const answers = words("sequence");
    await open(`#/sequence/${DATE}`);
    expect(all(".board.unopened")).toHaveLength(7);
    expect(all(".board.unopened .tile, .board.unopened .input:not([hidden])")).toEqual([]);
    guess(answers[0]!);
    expect(all(".board.unopened")).toHaveLength(6);
    expect(all(".board:nth-child(2) .rows .row")).toHaveLength(1);
    const first = answers[0]!.charAt(0);
    const expected = answers[1]![0] === first ? "correct" : answers[1]!.includes(first) ? "present" : "absent";
    expect(key(first.toUpperCase()).classList.contains(expected)).toBe(true);
  });
});

describe.each<Mode>(["standard", "sequence"])("a whole %s game", (mode) => {
  test("can be reloaded after every guess and won", async () => {
    await open(`#/${mode}/${DATE}`);
    for (const word of [MISS, ...words(mode)]) {
      guess(word);
      const before = look(one("#app"));
      await open(`#/${mode}/${DATE}`);
      expect(look(one("#app"))).toEqual(before);
    }
    expect([text(".end h2"), text(".end-score")]).toEqual(["Clean win", mode === "standard" ? "Score 92" : "Score 93"]);
    expect(one(".dock").hidden).toBe(true);
    const saved = JSON.parse(localStorage.getItem(gameKey(mode, DATE)) ?? "") as Record<string, unknown>;
    expect(saved).toEqual({
      schema: 1,
      mode,
      date: DATE,
      listVersion: 1,
      guesses: [MISS, ...words(mode)],
      status: "won",
      startedAt: "2026-12-24T12:00:00.000Z",
      finishedAt: "2026-12-24T12:00:00.000Z",
    });
    guess(MISS);
    expect(all(".board:first-child .rows .row")).toHaveLength(2);
  });

  test("can be lost, and shows the missing answers", async () => {
    const limit = mode === "standard" ? 16 : 18;
    await open(`#/${mode}/${DATE}`);
    guess(words(mode)[0]!, ...Array<string>(limit - 1).fill(MISS));
    expect([text(".end h2"), text(".end-score")]).toEqual(["Loss", "1 of 8 boards solved"]);
    expect(all(".end-answer").map((answer) => answer.textContent.toLowerCase())).toEqual(words(mode).slice(1));
    expect(all(".end-guess").map((cell) => cell.textContent)).toEqual(["1", ...Array<string>(7).fill("X")]);
    expect(text(".counter")).toBe("Overtime 3 / 3");
  });
});

test("a guess in another tab is taken over, and the letters typed here are kept", async () => {
  await open(`#/standard/${DATE}`);
  guess(MISS);
  press("t");
  const saved = JSON.parse(localStorage.getItem(gameKey("standard", DATE)) ?? "") as { guesses: string[] };
  saved.guesses.push("train");
  localStorage.setItem(gameKey("standard", DATE), JSON.stringify(saved));
  dispatchEvent(new StorageEvent("storage", { key: gameKey("standard", DATE) }));
  expect(text(".counter")).toBe("2 / 13");
  expect(typed()).toBe("T");
});

test("a game that is open at midnight stays on its own date", async () => {
  await open("#/standard");
  guess(MISS);
  vi.setSystemTime(new Date("2026-12-24T23:30:00Z"));
  guess(MISS);
  expect(text(".puzzle")).toBe("No. 24, 24 December 2026");
  expect(text(".counter")).toBe("2 / 13");
  expect(localStorage.getItem(gameKey("standard", "2026-12-25"))).toBeNull();
});

describe("theme", () => {
  const theme = () => document.documentElement.dataset.theme;

  test("follows the system until the button is used, and is remembered", async () => {
    await open("#/standard");
    expect([text(".theme"), theme()]).toEqual(["Auto", undefined]);
    mouse(one(".theme"));
    expect([text(".theme"), theme()]).toEqual(["Light", "light"]);
    mouse(one(".theme"));
    expect([text(".theme"), theme()]).toEqual(["Dark", "dark"]);
    await open("#/sequence");
    expect([text(".theme"), theme()]).toEqual(["Dark", "dark"]);
    mouse(one(".theme"));
    expect([text(".theme"), theme()]).toEqual(["Auto", undefined]);
  });

  test("Enter still submits after a click on the button", async () => {
    await open(`#/standard/${DATE}`);
    [...MISS].forEach((letter) => press(letter));
    mouse(one(".theme"));
    press("Enter");
    expect(text(".counter")).toBe("1 / 13");
  });

  test.each(["{", "null", "7", '{"theme":"pink"}'])("the unusable setting %s means Auto", async (saved) => {
    localStorage.setItem("hachigo:settings", saved);
    await open("#/standard");
    expect([text(".theme"), theme()]).toEqual(["Auto", undefined]);
  });

  test("a change in another tab is taken over", async () => {
    await open("#/standard");
    localStorage.setItem("hachigo:settings", '{"theme":"dark"}');
    dispatchEvent(new StorageEvent("storage", { key: "hachigo:settings" }));
    expect([text(".theme"), theme()]).toEqual(["Dark", "dark"]);
  });
});

test("without storage the game works and says that it is not saved", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
  await open(`#/standard/${DATE}`);
  expect(one(".notice").hidden).toBe(false);
  guess(MISS);
  expect(text(".counter")).toBe("1 / 13");
  expect(one(".notice").hidden).toBe(false);
});
