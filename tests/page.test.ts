import { expect, test } from "vitest";
import html from "../index.html?raw";

test("the page is not indexed before release", () => {
  expect(html).toContain('<meta name="robots" content="noindex">');
});

test("the page only refers to its own files by relative path", () => {
  const paths = [...html.matchAll(/(?:src|href)="([^"]*)"/g)].map((match) => match[1]);
  expect(paths.length).toBeGreaterThan(0);
  expect(paths.filter((path) => path?.startsWith("/"))).toEqual([]);
});
