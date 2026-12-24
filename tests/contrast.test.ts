import { expect, test } from "vitest";
import css from "../src/styles/colours.css?raw";

type Theme = "light" | "dark";

function colour(name: string, theme: Theme): string {
  const match = new RegExp(`--${name}: light-dark\\((#[0-9A-F]{6}), (#[0-9A-F]{6})\\);`).exec(css);
  const value = match?.[theme === "light" ? 1 : 2];
  if (value === undefined) throw new Error(`--${name} is not defined`);
  return value;
}

/** Relative luminance and contrast as defined by WCAG 2. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const PAIRS: [string, string, number][] = [
  ["on-correct", "correct", 4.5],
  ["on-present", "present", 4.5],
  ["on-absent", "absent", 4.5],
  ["ink", "page", 4.5],
  ["ink", "surface", 4.5],
  ["muted", "page", 4.5],
  ["muted", "surface", 4.5],
  ["outline", "page", 3],
  ["outline", "surface", 3],
];

test("the contrast formula is right", () => {
  expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
  expect(contrast("#777777", "#FFFFFF")).toBeCloseTo(4.48, 2);
});

test.each(PAIRS.flatMap((pair) => (["light", "dark"] as const).map((theme) => [...pair, theme] as const)))(
  "--%s on --%s has a contrast of at least %f in the %s theme",
  (front, back, least, theme) => {
    expect(contrast(colour(front, theme), colour(back, theme))).toBeGreaterThanOrEqual(least);
  },
);
