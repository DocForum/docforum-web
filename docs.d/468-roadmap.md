---
file: ROADMAP.md
section: Phase W7 — Platform quality: reliability, accessibility, performance, testing
---
- [x] Load the Sentry SDK only when a DSN is set. Tracked as [issue #468](https://github.com/DocForum/docforum-web/issues/468): `src/observability/sentry.ts` is a lazy chunk fetched by `loadErrorMonitoring()`; builds without `VITE_SENTRY_DSN` never download it, and `performance-budget.json` lowers `firstLoadJsGzipKb` to match.
