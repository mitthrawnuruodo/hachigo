import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative asset paths, so the same build runs at any address.
  base: "./",
  test: {
    include: ["tests/**/*.test.ts"],
    // Without this the contrast test would read an empty file.
    css: { include: /colours\.css/ },
  },
});
