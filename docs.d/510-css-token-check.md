---
file: ROADMAP.md
section: Phase W7 — Platform quality: reliability, accessibility, performance, testing
---
- [x] CI check for CSS custom properties ([issue #510](https://github.com/DocForum/docforum-web/issues/510)): `scripts/check-css-tokens.mjs` reports every `var(--name)` in uses under `src/` that no stylesheet or inline style object defines; `scripts/css-tokens-baseline.json` records today's legacy unknown names, and `npm run check:css-tokens` runs in CI next to lint.
