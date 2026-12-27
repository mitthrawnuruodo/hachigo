# Hachigo

- `PLAN.md` is the specification. One phase at a time; stop after each check.
- Vanilla TypeScript, strict mode, no UI framework, no new runtime dependencies without asking.
- British English in all interface text and documentation.
- ASCII only in source files and text. No em dashes, curly quotes, icons or emoji. The one exception is the name in `LICENSE`.
- `src/engine/` never imports from `ui/` or `storage/`, and never reads the clock.
- Colours only through CSS custom properties.
- Relative paths only.
- `answers-v1.json` and `variants-v1.json` are frozen. Never change them; see "Answer-list versions" in `PLAN.md`.
- `EPOCH` is locked since version 1.0.0. Never change it.
- Raise the version with every change to the game: a fix is 1.0.1, a new feature is 1.1.0. A major rework is 2.0.0; ask Lasse first. Changes to documentation, tests or tooling alone do not raise it. Update `package.json`, `package-lock.json` and the status line in `README.md`.
- TypeScript stays on 6.0 until `typescript-eslint` supports a newer version.

## Commands

- `npm run dev`: development server
- `npm run build`: type check, then build to `dist/`
- `npm test`: unit tests
- `npm run lint`: ESLint
- `npm run wordlists`: rebuild the word lists; commit the output
