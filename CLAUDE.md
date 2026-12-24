# Hachigo

- `PLAN.md` is the specification. One phase at a time; stop after each check.
- Vanilla TypeScript, strict mode, no UI framework, no new runtime dependencies without asking.
- British English in all interface text and documentation.
- ASCII only in source files and text. No em dashes, curly quotes, icons or emoji.
- `src/engine/` never imports from `ui/` or `storage/`, and never reads the clock.
- Colours only through CSS custom properties.
- Relative paths only.
- TypeScript stays on 6.0 until `typescript-eslint` supports a newer version.

## Commands

- `npm run dev`: development server
- `npm run build`: type check, then build to `dist/`
- `npm test`: unit tests
- `npm run lint`: ESLint
- `npm run wordlists`: rebuild the word lists (added in phase 2)
