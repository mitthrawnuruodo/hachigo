// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { VERSIONS } from "../src/data/versions";
import { dailyWords } from "../src/engine/daily";
import type { Mode } from "../src/engine/modes";
import { addDialogMethods } from "./dialog";
import { gameKey, saveGame, type GameRecord } from "../src/storage/local";
import { weeksOf } from "../src/ui/archive";
import { importText } from "../src/ui/settings";

const TODAY = "2026-12-24";
const misses = (n: number) => Array<string>(n).fill("wheys");
let listeners: [EventTarget, string, EventListenerOrEventListenerObject][] = [];

async function open(hash: string) {
  for (const [target, type, listener] of listeners) target.removeEventListener(type, listener);
  listeners = [];
  vi.resetModules();
  document.body.innerHTML = '<div id="app"></div>';
  history.replaceState(null, "", hash);
  await import("../src/main");
}
/** Follows a link, or goes to an address, as the browser would. */
function go(hash: string) {
  history.replaceState(null, "", hash);
  dispatchEvent(new HashChangeEvent("hashchange"));
}
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const one = (selector: string) => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`${selector} is not on the page`);
  return found;
};
const text = (selector: string) => one(selector).textContent;
const press = (key: string) =>
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
function guess(...guesses: string[]) {
  for (const word of guesses) [...word, "Enter"].forEach(press);
}
const button = (name: string) => {
  const found = all("button").find((element) => element.textContent === name);
  if (!found) throw new Error(`there is no button "${name}"`);
  return found;
};

function save(mode: Mode, date: string, kind: "clean" | "overtime" | "loss" | "playing", finishedOn = date): GameRecord {
  const words = dailyWords(date, mode, VERSIONS);
  const par = mode === "standard" ? 13 : 15;
  const record: GameRecord = {
    schema: 1,
    mode,
    date,
    listVersion: 1,
    guesses: { clean: words, overtime: [...misses(par - 7), ...words], loss: misses(par + 3), playing: misses(2) }[kind],
    status: kind === "playing" ? "playing" : kind === "loss" ? "lost" : "won",
    startedAt: `${finishedOn}T08:00:00.000Z`,
    finishedAt: kind === "playing" ? null : `${finishedOn}T09:00:00.000Z`,
  };
  saveGame(record);
  return record;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"], now: new Date(`${TODAY}T12:00:00Z`) });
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
  vi.unstubAllGlobals();
});

describe("end screen", () => {
  const finish = async (hash = "#/standard", date = TODAY) => {
    await open(hash);
    guess(...dailyWords(date, "standard", VERSIONS));
  };

  test("replaces the keyboard when the game ends, and shows the boards at full strength", async () => {
    await open("#/standard");
    expect([one(".end").hidden, one(".dock").hidden]).toEqual([true, false]);
    guess(...dailyWords(TODAY, "standard", VERSIONS));
    expect([one(".end").hidden, one(".dock").hidden]).toEqual([false, true]);
    expect(one(".boards").classList.contains("finished")).toBe(true);
    expect(all(".end-guess").map((cell) => cell.textContent)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8"]);
    expect(all(".end-answer")).toEqual([]);
    expect(text(".visually-hidden")).toBe("Guess 8 solved board 8. The game is over: clean win, score 100.");
  });

  test("links to the other mode, on the same date", async () => {
    await finish();
    expect(one(".end a.button").getAttribute("href")).toBe("#/sequence");
    await finish("#/standard/2026-12-03", "2026-12-03");
    expect(one(".end a.button").getAttribute("href")).toBe("#/sequence/2026-12-03");
  });

  test("copies the result", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await finish();
    button("Copy result").click();
    await vi.waitFor(() => {
      expect(text(".end-copied")).toBe("Copied");
    });
    expect(writeText).toHaveBeenCalledWith(
      `Hachigo 24 - Standard\nClean win, score 100\n 1  2  3  4\n 5  6  7  8\n${location.origin}`,
    );
    expect(one(".end-text").hidden).toBe(true);
  });

  test("shows the text when copying is not allowed", async () => {
    vi.stubGlobal("navigator", {});
    await finish();
    button("Copy result").click();
    await vi.waitFor(() => {
      expect(one(".end-text").hidden).toBe(false);
    });
    expect(text(".end-text")).toContain("Clean win, score 100");
  });

  test("counts down to midnight in Oslo, and then links to the new puzzle", async () => {
    await finish();
    expect(text(".end-next")).toBe("Next puzzle in 11:00:00");
    vi.advanceTimersByTime(1000);
    expect(text(".end-next")).toBe("Next puzzle in 10:59:59");
    vi.setSystemTime(new Date("2026-12-24T22:59:58Z"));
    vi.advanceTimersByTime(1000);
    expect(text(".end-next")).toBe("Next puzzle in 00:00:01");
    vi.advanceTimersByTime(1000);
    expect(text(".end-next")).toBe("Play the new puzzle");
    const link = one(".end-next a");
    vi.advanceTimersByTime(5000);
    expect(one(".end-next a")).toBe(link); // not replaced under the pointer or the focus
    // The link goes to the address that is already open, so the browser does not report a change.
    one(".end-next a").click();
    expect(text(".puzzle")).toBe("No. 25, 25 December 2026");
    expect([one(".end").hidden, text(".counter")]).toEqual([true, "0 / 13"]);
  });
});

describe("views", () => {
  test("only one view is shown, and keys do not reach the game behind it", async () => {
    await open("#/standard");
    guess("wheys");
    press("t");
    for (const name of ["archive", "stats", "settings"]) {
      go(`#/${name}`);
      expect([one(".game").hidden, one(".page").hidden, one(".dock").hidden]).toEqual([true, false, true]);
      expect(text(".views [aria-current]").toLowerCase()).toBe(name);
      expect(one(".counter").hidden).toBe(true);
      guess("train");
    }
    go("#/standard");
    expect([one(".game").hidden, one(".page").hidden, one(".dock").hidden]).toEqual([false, true, false]);
    expect(text(".counter")).toBe("1 / 13");
    expect(text(".input")).toBe("T"); // what was typed is still there
  });

  test("the archive and the statistics open in the mode that was used last", async () => {
    await open("#/sequence");
    go("#/archive");
    expect(text(".page .modes [aria-current]")).toBe("Sequence");
    go("#/archive/standard");
    go("#/stats");
    expect(text(".page .modes [aria-current]")).toBe("Standard");
  });

  test("the mode switch goes to today's puzzle from the other views", async () => {
    await open("#/standard/2026-12-03");
    go("#/archive");
    expect(all(".header .modes a").map((link) => link.getAttribute("href"))).toEqual(["#/standard", "#/sequence"]);
    expect(all(".header .modes a").map((link) => link.textContent)).toEqual(["Play Standard", "Play Sequence"]);
    expect(all(".header .modes [aria-current]")).toEqual([]);
  });
});

describe("archive", () => {
  const day = (number: number) => all(".day").find((cell) => cell.querySelector(".day-number")?.textContent === String(number));

  /** What a screen reader says for a day. */
  const name = (number: number) =>
    [...(day(number)?.querySelectorAll(":not([aria-hidden])") ?? [])].map((part) => part.textContent).join("");

  test("marks each day of the month, per mode", async () => {
    save("standard", "2026-12-01", "clean");
    save("standard", "2026-12-02", "overtime");
    save("standard", "2026-12-03", "loss");
    save("standard", "2026-12-04", "playing");
    save("sequence", "2026-12-05", "clean");
    await open("#/archive/standard");
    expect(text(".month")).toBe("December 2026");
    expect([1, 2, 3, 4, 5].map(name)).toEqual([
      "1 December 2026, clean win",
      "2 December 2026, overtime win",
      "3 December 2026, loss",
      "4 December 2026, in progress",
      "5 December 2026, not played",
    ]);
    expect([1, 2, 3, 4, 5].map((number) => day(number)?.querySelector(".day-marker")?.textContent)).toEqual([
      "Clean",
      "Over",
      "Loss",
      "Open",
      "",
    ]);
    go("#/archive/sequence");
    expect(name(1)).toBe("1 December 2026, not played");
    expect(name(5)).toBe("5 December 2026, clean win");
  });

  test("links to the days up to today, and not to later ones", async () => {
    await open("#/archive/sequence");
    expect(all("a.day")).toHaveLength(24);
    expect(day(3)?.getAttribute("href")).toBe("#/sequence/2026-12-03");
    expect(day(24)?.getAttribute("href")).toBe("#/sequence");
    expect(day(24)?.getAttribute("aria-current")).toBe("date");
    expect(all(".day.outside").map((cell) => cell.textContent)).toEqual(["25", "26", "27", "28", "29", "30", "31"]);
  });

  test("goes through the months from the first puzzle to today", async () => {
    vi.setSystemTime(new Date("2027-02-10T12:00:00Z"));
    await open("#/archive/standard");
    const months = [text(".month")];
    expect(button("Later")).toHaveProperty("disabled", true);
    button("Earlier").click();
    months.push(text(".month"));
    button("Earlier").click();
    months.push(text(".month"));
    expect(months).toEqual(["February 2027", "January 2027", "December 2026"]);
    expect(button("Earlier")).toHaveProperty("disabled", true);
    go("#/standard/2026-12-05");
    go("#/archive"); // the month is still the same
    expect(text(".month")).toBe("December 2026");
    button("Later").click();
    button("Later").click();
    expect(text(".month")).toBe("February 2027");
    expect(all("a.day")).toHaveLength(10);
  });

  test("weeks start on Monday", () => {
    // 1 December 2026 is a Tuesday, and 1 February 2027 a Monday.
    expect(weeksOf("2026-12")[0]).toEqual([null, ...["01", "02", "03", "04", "05", "06"].map((d) => `2026-12-${d}`)]);
    expect(weeksOf("2026-12")).toHaveLength(5);
    expect(weeksOf("2027-02")).toHaveLength(4);
    expect(weeksOf("2027-08")).toHaveLength(6);
    expect(weeksOf("2028-02").flat().filter(Boolean)).toHaveLength(29);
  });
});

describe("statistics", () => {
  const numbers = () =>
    Object.fromEntries(all(".numbers > div").map((item) => [...item.children].map((child) => child.textContent)));

  test("shows the numbers per mode, and can leave out archive games", async () => {
    save("standard", "2026-12-20", "loss", TODAY); // from the archive
    save("standard", "2026-12-22", "clean");
    save("standard", "2026-12-23", "overtime");
    save("standard", "2026-12-24", "clean");
    save("sequence", "2026-12-24", "playing");
    await open("#/stats/standard");
    expect(numbers()).toEqual({
      "Win streak": "3",
      "Longest win streak": "3",
      "Clean streak": "1",
      "Longest clean streak": "1",
      Played: "4",
      "Win rate": "75%",
      "Clean wins": "2",
      "Overtime wins": "1",
      Losses: "1",
      "Average score": "62.0", // (0 + 100 + 48 + 100) / 4
      "Best score": "100",
    });
    expect(all(".bars li").map((row) => row.getAttribute("aria-label"))).toContain("14 guesses: 1");
    expect(all(".bars li")).toHaveLength(9);
    one(".check input").click();
    expect(numbers()).toMatchObject({ Played: "3", "Win rate": "100%", "Win streak": "3", "Average score": "82.7" });
    go("#/stats/sequence");
    expect(text(".stats")).toContain("No finished games yet.");
  });

  test("follow a game that is finished in another tab", async () => {
    await open("#/stats/standard");
    expect(text(".stats")).toContain("No finished games yet.");
    save("standard", TODAY, "clean");
    dispatchEvent(new StorageEvent("storage", { key: gameKey("standard", TODAY) }));
    expect(numbers()).toMatchObject({ Played: "1" });
  });
});

describe("settings", () => {
  test("exported results can be imported again after the storage was cleared", async () => {
    save("standard", TODAY, "playing");
    save("sequence", "2026-12-02", "loss");
    let blob: Blob | undefined;
    vi.stubGlobal(
      "URL",
      Object.assign(URL, {
        createObjectURL: (made: Blob) => {
          blob = made;
          return "blob:test";
        },
        revokeObjectURL: () => undefined,
      }),
    );
    let name = "";
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download;
    });
    await open("#/settings");
    button("Export results").click();
    expect(text(".status")).toBe("Exported 2 games.");
    expect(name).toBe("hachigo-2026-12-24.json");

    const games = () => Object.entries({ ...localStorage }).filter(([name]) => name.startsWith("hachigo:game:")).sort();
    const before = games();
    expect(before).toHaveLength(2);
    localStorage.clear();
    dispatchEvent(new StorageEvent("storage", { key: null }));
    go("#/standard");
    expect(text(".counter")).toBe("0 / 13");

    go("#/settings");
    const input = one("input[type=file]") as HTMLInputElement;
    const content = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve(reader.result as string);
      };
      reader.readAsText(blob!);
    });
    Object.defineProperty(input, "files", { value: [{ text: () => Promise.resolve(content) }] });
    input.dispatchEvent(new Event("change"));
    await vi.waitFor(() => {
      expect(text(".status")).toBe("Imported 2 games: 2 new and 0 updated.");
    });
    expect(games()).toEqual(before);
    go("#/standard"); // the open game is the imported one
    expect(text(".counter")).toBe("2 / 13");
  });

  test.each([
    ["High contrast", "data-high-contrast"],
    ["Always reduce motion", "data-reduced-motion"],
  ])("%s can be switched on and off, and is remembered", async (label, attribute) => {
    const root = document.documentElement;
    const input = () => all(".check").find((item) => item.textContent === label)?.querySelector("input");
    await open("#/settings");
    expect([root.hasAttribute(attribute), input()?.checked]).toEqual([false, false]);
    input()?.click();
    one(".theme").click(); // does not undo the other setting
    expect(root.hasAttribute(attribute)).toBe(true);
    root.removeAttribute(attribute);
    await open("#/settings");
    expect([root.hasAttribute(attribute), input()?.checked]).toEqual([true, true]);
    input()?.click();
    expect(root.hasAttribute(attribute)).toBe(false);
  });

  test("settings last until the page is closed when they cannot be saved", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    await open("#/settings");
    one(".check input").click();
    one(".theme").click();
    expect(document.documentElement.hasAttribute("data-high-contrast")).toBe(true);
    expect(text(".theme")).toBe("Light");
  });

  test("shows the versions and the credits", async () => {
    await open("#/settings");
    expect(text(".settings")).toMatch(/Hachigo \d+\.\d+\.\d+, with word list 1\./);
    expect(all(".settings a").map((link) => link.textContent)).toEqual([
      "Report a problem",
      "ENABLE",
      "YAWL",
      "SCOWL",
      "copyright notice",
      "Fraunces",
      "Inter",
    ]);
  });

  test("a report names the version and the game that was open last", async () => {
    await open("#/sequence/2026-12-03");
    go("#/settings");
    const link = one(".settings a") as HTMLAnchorElement;
    const { origin, pathname, searchParams } = new URL(link.href);
    expect(origin + pathname).toBe("https://github.com/mitthrawnuruodo/hachigo/issues/new");
    expect([...searchParams.keys()]).toEqual(["body"]);
    expect(searchParams.get("body")).toMatch(/^What happened\?\n[^]*\nHachigo \d+\.\d+\.\d+, puzzle 3, Sequence$/);
  });

  test("says so when there is nothing to export", async () => {
    await open("#/settings");
    button("Export results").click();
    expect(text(".status")).toBe("There are no results to export yet.");
  });

  test("describes what an import did", () => {
    const none = { added: 0, updated: 0, unchanged: 0, rejected: 0, unsaved: 0 };
    expect(importText(null)).toContain("Nothing was imported");
    expect(importText({ ...none, added: 1 })).toBe("Imported 1 game: 1 new and 0 updated.");
    expect(importText({ added: 2, updated: 1, unchanged: 1, rejected: 3, unsaved: 1 })).toBe(
      "Imported 3 games: 2 new and 1 updated. 1 game already here. 3 games could not be read. " +
        "1 game could not be saved: this browser does not allow it, or is out of space.",
    );
  });
});

describe("help", () => {
  const help = () => one("dialog") as HTMLDialogElement;

  test("is shown on the first visit only", async () => {
    localStorage.clear();
    await open("#/standard");
    expect(help().open).toBe(true);
    await open("#/standard");
    expect(help().open).toBe(false);
  });

  test("is not shown to a player who has saved games", async () => {
    localStorage.clear();
    save("standard", "2026-12-20", "playing");
    await open("#/standard");
    expect(help().open).toBe(false);
  });

  test("opens from the header, and keys do not reach the game behind it", async () => {
    await open("#/standard");
    press("t");
    one(".help-button").click();
    expect(help().open).toBe(true);
    ["r", "Backspace", "Enter"].forEach(press);
    expect([text(".input"), text(".message")]).toEqual(["T", ""]);
    button("Close").click();
    expect(help().open).toBe(false);
    press("r");
    expect(text(".input")).toBe("TR");
  });
});

test("the page title names the view", async () => {
  await open("#/standard");
  const titles = [document.title];
  for (const hash of ["#/archive", "#/stats", "#/settings", "#/sequence"]) {
    go(hash);
    titles.push(document.title);
  }
  expect(titles).toEqual(["Hachigo", "Archive - Hachigo", "Statistics - Hachigo", "Settings - Hachigo", "Hachigo"]);
});

test.each([
  [["flint"], "Guess 1 solved board 1."],
  [["woken", "flint"], "Guess 2 solved boards 1 and 2."],
  [["woken", "regal", "flint"], "Guess 3 solved boards 1, 2 and 3."],
  [["wheys"], "Guess 1 solved no board."],
])("the guesses %j are announced as %j", async (guesses, expected) => {
  await open("#/sequence/2026-12-02");
  guess(...guesses);
  expect(text(".visually-hidden")).toBe(expected);
});

test("the typed word is also shown above the keyboard, except while there is a message", async () => {
  await open("#/standard");
  const strip = () => [text(".typed-word"), text(".message")];
  [..."whe"].forEach(press);
  expect(strip()).toEqual(["WHE", ""]);
  press("Enter");
  expect(strip()).toEqual(["", "Too short"]);
  press("Backspace");
  expect(strip()).toEqual(["WH", ""]);
  [..."eys"].forEach(press);
  expect(strip()).toEqual(["WHEYS", ""]);
  press("Enter");
  expect(strip()).toEqual(["", ""]);
});
