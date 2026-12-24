import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["dist/", "coverage/"]),
  js.configs.recommended,
  tseslint.configs.strict,
  // The generator in PLAN.md uses "!" on indexes that are known to be in range.
  { rules: { "@typescript-eslint/no-non-null-assertion": "off" } },
]);
