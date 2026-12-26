Phase W7: run Storybook play functions and accessibility checks in CI
([issue #461](https://github.com/DocForum/docforum-web/issues/461)). Added
`@storybook/addon-vitest` with Vitest 4 browser mode (Playwright Chromium),
because the repo already uses Vite, Storybook 10 and Vitest 4 and this avoids
the test runner's extra Storybook server and Jest setup. `npm run
test:storybook` runs all stories in a separate `storybook` Vitest project, and
a parallel CI job runs it in the Playwright container. The a11y addon fails
tests on violations (`test: 'error'`), with documented per-story opt-outs that
must give a reason. Fixed the failures it found: nested `MemoryRouter`s in the
DataTable and states stories, a nested `<main>` in the Layout shell story, and
the partially-filled badge contrast. Unit tests and coverage still run only
the `unit` project. No assumed API shape was introduced, so no `docs.d/`
fragment is needed.
