Phase W7: the Sentry SDK is no longer in the first-load bundle
([issue #468](https://github.com/DocForum/docforum-web/issues/468)). It is
fetched as its own chunk only when `VITE_SENTRY_DSN` is set, so builds
without monitoring never download it: first-load JavaScript drops from
211.5 kB to 180.4 kB gzip, and the budget in `performance-budget.json` is
lowered from 215 kB to 185 kB. Every event still passes through the
PHI scrubber. Errors thrown before the chunk loads are not captured.
