---
file: ARCHITECTURE_ESSENTIALS.md
section: Error monitoring (issue #100)
---
- **Lazy SDK (issue #468):** `@sentry/react` is imported at runtime only by `src/observability/sentry.ts`. `loadErrorMonitoring()` in `src/observability/load.ts` fetches that chunk with a dynamic `import()` only when `VITE_SENTRY_DSN` is set, so a build without a DSN never downloads the SDK (`phi-scrubber.ts` and `monitoring.ts` import its types only). Boot doesn't wait for the chunk. **Trade-off:** an error thrown before the chunk has loaded and `init()` has run is not captured; errors after that are captured and scrubbed as before. If the chunk fails to load, monitoring stays off and the app runs normally.
