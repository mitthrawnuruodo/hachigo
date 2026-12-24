import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import html from "../index.html?raw";
import manifestText from "../public/manifest.webmanifest?raw";
import colours from "../src/styles/colours.css?raw";

test("the page is not indexed before release", () => {
  expect(html).toContain('<meta name="robots" content="noindex">');
});

test("the page only refers to its own files by relative path", () => {
  const paths = [...html.matchAll(/(?:src|href)="([^"]*)"/g)].map((match) => match[1]);
  expect(paths.length).toBeGreaterThan(0);
  expect(paths.filter((path) => path?.startsWith("/"))).toEqual([]);
});

describe("web manifest", () => {
  const manifest = JSON.parse(manifestText) as {
    start_url: string;
    scope: string;
    background_color: string;
    icons: { src: string; sizes: string; purpose?: string }[];
  };
  /** Width and height from the header of a PNG file. */
  const sizeOf = (file: string) => {
    const data = readFileSync(`public/${file}`);
    return `${String(data.readUInt32BE(16))}x${String(data.readUInt32BE(20))}`;
  };

  test("is linked, and works at any address", () => {
    expect(html).toContain('<link rel="manifest" href="./manifest.webmanifest">');
    expect([manifest.start_url, manifest.scope]).toEqual(["./", "./"]);
    expect(manifest.icons.every((icon) => icon.src.startsWith("./"))).toBe(true);
  });

  test("has icons of the sizes it says", () => {
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual(["192x192", "512x512", "512x512"]);
    for (const icon of manifest.icons) expect(sizeOf(icon.src)).toBe(icon.sizes);
    expect(sizeOf("apple-touch-icon.png")).toBe("180x180");
  });

  test("starts with the colour of the page", () => {
    expect(colours).toContain(`--page: light-dark(${manifest.background_color},`);
  });
});
