import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative asset paths, so the same build runs at any address.
  base: "./",
  test: { include: ["tests/**/*.test.ts"] },
});
