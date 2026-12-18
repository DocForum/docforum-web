---
file: ARCHITECTURE_ESSENTIALS.md
section: Privacy and platform guarantees
---
### Error monitoring: release, environment and CSP violations (issues #521, #526)

Both apply only when `VITE_SENTRY_DSN` is set; without it `startMonitoring()` in `src/utils/monitoring.ts` does nothing at all.

- **Release (#521):** every event carries the build's commit SHA as `release`. `vite.config.ts` sets `VITE_APP_RELEASE` from `GITHUB_SHA` in CI or `git rev-parse HEAD` locally (an explicit `VITE_APP_RELEASE` wins). Only a 7–40 character hex SHA is accepted, never a branch name or author data; anything else leaves `release` unset. The error screen shows the first seven characters as "Build: …" under the support reference.
- **Environment (#521):** `VITE_DEPLOY_ENV` is `production` in `deploy-pages.yml` and `preview` in `pr-preview-build.yml`. Unset, a `vite` dev server reports `development` and any other build `production`.
- **CSP violations (#526):** the production CSP is a `<meta http-equiv>` tag, which cannot use `report-uri` or `report-to`, so a blocked origin would otherwise fail silently in users' browsers. A `securitypolicyviolation` listener records each violation as a Sentry `warning` message with tags `csp_directive` (`effectiveDirective`), `csp_disposition` and `csp_blocked`, through the same `phiScrubber`. `csp_blocked` is the blocked URI reduced to scheme and host, or a keyword such as `inline`, `eval`, `data` or `blob`. The event's `sample`, `sourceFile`, document URL and the blocked URL's path and query are never read. Each directive and blocked origin is recorded at most once per page load.
