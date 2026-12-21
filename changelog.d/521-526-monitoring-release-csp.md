Phase W7: error reports are tagged with the build's commit SHA (`release`)
and a deploy environment (`production`, `preview`, `development`), and the
error screen shows the short SHA under the support reference
([issue #521](https://github.com/DocForum/docforum-web/issues/521)).
Content-Security-Policy violations are now recorded in error monitoring as
scrubbed summaries (directive, disposition, blocked scheme and host only),
once per directive and host per page load
([issue #526](https://github.com/DocForum/docforum-web/issues/526)). Both are
off unless `VITE_SENTRY_DSN` is set; see `src/utils/monitoring.ts`.
