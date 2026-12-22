---
file: ROADMAP.md
section: Phase W7 — Platform quality: reliability, accessibility, performance, testing
---
- [x] Preload a route's code on nav hover and focus. Tracked as [issue #469](https://github.com/DocForum/docforum-web/issues/469): memoised `preloadRoute()` in `src/routes/lazy.ts`, used by the header and drawer nav links and the highlighted command palette item. Code only, never loaders or data; skipped under Save-Data.
