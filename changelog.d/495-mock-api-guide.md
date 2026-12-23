Phase W7: added `src/mocks/README.md`, the Mock API guide
([issue #495](https://github.com/DocForum/docforum-web/issues/495)). Explains
the module layout (`db.ts`, `mock-store.ts`, `fixtures*.ts`, `helpers.ts`,
`handlers.ts`, `handlers/`, `roles.ts`, `setup.tsx`, `browser.ts`,
`DevPanel.tsx`), the request lifecycle through `respond`, how scenarios and
latency apply, how state resets, and how roles and personas work. Walks
through adding a GET and a mutating endpoint with a `handlers.test.ts` case,
and lists the rules: fake data only (`example.test`), no mock code in
production (`check:dist`), and mirroring core's error envelope and status
codes. Linked from `CONTRIBUTING.md` and `e2e/README.md`.
