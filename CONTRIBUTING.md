# Contributing to docforum-web

This is the frontend of a 3-repo org (`docforum-core`, `docforum-web`,
`docforum-escrow`). This guide is for humans picking up a scoped issue —
if you're an AI coding agent, read `AGENTS.md` instead (and, one level
up, `docforum-core`'s `AGENTS.md`/`PRD.md`/`ARCHITECTURE.md` for the
product context this repo builds on).

## 1. Set up locally

```bash
git clone https://github.com/DocForum/docforum-web.git
cd docforum-web
nvm use            # installs/uses the Node major pinned in .nvmrc
npm install
npm run dev        # → http://localhost:5173
```

Node 22 is the supported runtime. The same `.nvmrc` is used by contributors
and every GitHub Actions workflow; npm warns on other Node majors (engines `>=22`), so CI is the source of truth.

No backend required to start the dev server, but most screens need one
to actually do anything: run `docforum-core`'s backend yourself (see its
`CONTRIBUTING.md`), or point `VITE_API_BASE_URL` at a hosted instance.
`npm run dev` defaults to `http://localhost:4000`.

Both `npm run dev` and `npm run dev:mock` load
[@tanstack/react-query-devtools](https://tanstack.com/query/latest/docs/framework/react/devtools)
through a dynamic import that only runs when `import.meta.env.DEV` is true.
Use its toggle (bottom-right; the mock DevPanel is bottom-left) to inspect the
React Query cache and see which keys a screen reads. It is not installed in
production or PR preview builds — `npm run check:dist` and `npm run check:preview`
fail if devtools code ever appears in the build output.

### Run with no backend at all: the mock API

`npm run dev:mock` starts the same Vite dev server with an
[MSW](https://mswjs.io)-backed mock of every endpoint the app calls —
no `docforum-core` needed:

- **Role switcher** — jump straight into the patient, doctor, facility or
  admin experience (seeded personas with obviously fake data, all
  `@example.test` emails). Logging in through the real login screen works
  too; any email logs you in as the selected role.
- **Scenarios** — toggle empty datasets and forced 500s to see empty and
  error states without hand-crafting backend conditions.
- **Latency** — delay every response (0–3 s) to check loading states.
- **Reset data** — restore the fixture database after in-session
  mutations (nothing is persisted; fixtures reset on reload).

Mock handlers live in `src/mocks/` and sit on top of the fixtures in
`src/mocks/fixtures.ts`. The app still reaches them through the normal
service layer (`src/services/`), so screens behave exactly as they do
against the real API. Mock code is excluded from production builds, and
CI fails if it ever leaks (`npm run check:dist`).

**When you add a service call to a new endpoint**, add a handler and
fixtures in `src/mocks/` in the same PR, and cover it in
`src/mocks/handlers.test.ts` — that's what keeps `dev:mock` honest as the
API grows. See [`src/mocks/README.md`](src/mocks/README.md) for the module
layout, helpers, scenarios, roles and a walkthrough for GET and mutating
endpoints.

### Public demo mode

A build made with `VITE_DEMO_MODE=true` also offers a demo anyone can open
without an account: “Try the demo” on the landing page (or append `?demo=1`). It runs the same
mock API in the browser, starts with a patient/doctor/facility/admin role
picker, refuses to talk to the real backend at all, and keeps a “Demo — no
real data” banner on screen with a role switcher and an exit link.

The demo lives in `src/demo/` and is compiled in only when the build sets
`VITE_DEMO_MODE=true`; production builds leave the flag unset, so they
contain no demo or mock code at all (`npm run check:dist` enforces that).
Try it locally with `VITE_DEMO_MODE=true npm run dev` and open `/?demo=1`. Because it shares `src/mocks/` with `dev:mock`, a new endpoint
handler automatically makes the new screen explorable in the demo too.
See `ARCHITECTURE_ESSENTIALS.md` “Known assumptions” and
`docs.d/127-demo-mode.md` for how the blocking and role storage work.

When you add or change a shared component in `src/components/`, add or
update a Storybook story alongside it so its loading, error, disabled and
interactive states can be reviewed in isolation. Run `npm run storybook`
to view stories locally; the deployment includes them at `/storybook/`.
Every PR also builds Storybook in CI (`npm run build-storybook`), so a broken
story fails the PR before it can block the Pages deploy.

Every PR also runs every story as a test with `npm run test:storybook`
(Storybook's Vitest addon in Chromium): the story renders, its play function
runs, and axe accessibility violations fail the PR. The a11y addon uses
`test: 'error'` globally in `.storybook/preview.tsx`. If a story must opt out,
set `parameters: { a11y: { test: 'todo' } }` (keeps the warning visible) or
`'off'` (skips it) on that story and add a comment that gives the reason.
Story tests are a separate Vitest project and are not part of the unit-test
coverage gate.

## 2. Find something to work on

Open issues are scoped, real, and tagged with a complexity/point value
(Trivial/100, Medium/150, High/200) in the issue body — see the
[issue list](https://github.com/DocForum/docforum-web/issues). Several
current issues are explicitly built against a **documented assumed API
contract**, because the `docforum-core` endpoint they'll eventually call
doesn't exist yet — this is stated plainly in the issue, not hidden.
Comment on an issue to claim it before starting, and check it's still
open.

`ROADMAP.md` shows the bigger picture: which phase (W1-W5) an issue
belongs to, what depends on what, and what's deliberately not yet
scoped (and why).

## 3. Before you open a PR

- Use the `frontend-design` skill's guidance (or just its principles, if
  you're not using Claude Code) for any new UI — see this repo's
  `AGENTS.md`. Avoid generic-AI-design tells: gradient-highlighted
  headline words, ALL-CAPS eyebrows, decorative monospace, a card grid
  for content that's actually a sequence.
- If your issue is built against an assumed API contract, document the
  exact assumed shape in `ARCHITECTURE_ESSENTIALS.md` "Known
  assumptions" as part of your PR, as a `docs.d/` fragment (start it with
  your own `### …` heading) — that's how the next person (or the
  `docforum-core` contributor eventually building the real endpoint)
  knows what to match or revise.
- If your change starts, completes, or blocks a roadmap-tracked item,
  tick or update that item's line in `ROADMAP.md` and add a changelog
  entry as a new file in `changelog.d/`, in the same PR. Don't append to
  the end of `ROADMAP.md`; that is what made every PR conflict. See
  `changelog.d/README.md`.
- Don't add new lines to `ROADMAP.md`, `ARCHITECTURE_ESSENTIALS.md` or
  `README.md`. Put new items, rows, paragraphs and
  sections in a fragment under `docs.d/` that names the doc and the heading
  (or line) they go under; a maintainer folds them in. Editing existing
  lines in place is fine. CI enforces this. See `docs.d/README.md`.
- Keep doc edits to your own lines: new lines go in `docs.d/`, and don't
  rewrite other people's paragraphs. See `AGENTS.md` → "Shared docs".
- Run `npm run typecheck && npm run test && npm run build` locally —
  this is exactly what CI checks. To add a new screen, follow
  [docs/adding-a-screen.md](docs/adding-a-screen.md) from route to tests.
- Run `npm run check:css-tokens` if you add or change styles. It fails when a
  stylesheet or inline style uses a `var(--name)` that no stylesheet defines.
  Colour and spacing tokens live in `src/styles/global.css` (define a colour
  token in all three themes: light, dark and high-contrast). Do not add new
  names to `scripts/css-tokens-baseline.json`: that file records only legacy
  unknown names waiting for the token-name cleanup issue.

## 4. Opening the PR

- Branch off `main`.
- Reference the issue you're closing (`Closes #N`).
- State what changed, why, and which `ROADMAP.md` item it maps to.
- For a UI change, add screenshots at desktop and mobile widths.
- Paste the relevant output of `npm run typecheck`, `npm test` and
  `npm run build`.
- The [pull request template](.github/PULL_REQUEST_TEMPLATE.md) has a
  section for each of these.
- CI (typecheck, tests, build) must pass before merge — it runs
  automatically on your PR. CI also runs the repository checks:
  `npm run check:no-backups`, `npm run check:api-client`, `npm run check:i18n`,
  `npm run check:stellar-boundary`, `npm run lint` (which includes
  `eslint-plugin-jsx-a11y` recommended rules on `src/**/*.tsx`), `npm run test:coverage`,
  `npm run check:dist`, `npm run check:csp`, `npm run check:bundle` and the
  warn-only `npm run check:contract-drift`. `check:stellar-boundary` fails if
  anything in `src/` imports the Stellar SDK, builds a Horizon client or
  hard-codes a Horizon/Soroban/RPC URL (ARCHITECTURE_ESSENTIALS.md hard rule
  1); block-explorer links such as `src/features/payments/explorer.ts` remain
  allowed.

## 5. Preview builds for every pull request

Every PR gets a preview **artifact**, built in **mock-API mode**, so reviewers
can walk through a change without checking it out:

- `pr-preview-build.yml` builds the PR on `pull_request` (read-only token, no
  secrets), runs the tests, checks that the bundle is mock-only, and uploads
  `dist/` as a downloadable artifact.
- `pr-preview-comment.yml` runs on `workflow_run` and comments a link to the
  artifact. It resolves the PR from the build run itself, so it also works for
  fork PRs (GitHub leaves `workflow_run.pull_requests` empty for those).
- The comment also includes a small **bundle size** table: first-load JavaScript
  and the largest lazy chunk, gzip, for the PR's production build next to the
  latest `main` baseline from `ci.yml`. `scripts/check-bundle-budget.mjs --json
  <file>` writes the two byte counts; the preview build includes that file in
  the artifact, and the comment job reads only those two finite numbers from
  it. If the baseline is missing, the table shows the PR's numbers alone.
- The artifact is **never published** to GitHub Pages or any other shared
  origin. A PR controls its own build, so serving it from `docforum.github.io`
  would put contributor JavaScript on the real app's origin. Artifacts are
  private to the repository and expire after 14 days.
- Download the artifact, unzip it, and serve the folder locally, for example
  `npx serve <folder>`.

The preview runs against the MSW mock API only (`npm run dev:mock`'s handlers
and fixtures), seeded with obviously fake `@example.test` data. It is built
with a reserved-invalid API URL, so it cannot reach the real backend even if a
request escapes the mocks. `npm run check:preview` fails the build if either
guarantee is missing; since the PR controls that script, treat it as a quality
gate rather than a security boundary — the security property is that the build
is never served from a shared origin.

Fork code therefore never runs in a job that holds a write token or a secret,
and the privileged comment job never checks out or executes anything the PR
produced. Keep it that way: if a preview needs a secret, it belongs in the
build job's *public* config, never a token.

`npm run dev:mock` is still the fastest way to review locally; preview builds
are for "there is a runnable bundle attached to the PR".

`?previewRole=patient|doctor|facility|admin` is a mock/preview-build
convenience for jumping straight into a seeded role. It is read only when the
mock API is enabled, so a production/Pages build ignores it and stays signed
out; the parameter is stripped from the URL after use.

## 6. Shared test utilities and the coverage gate

- `src/test/render.tsx` — `renderWithProviders(ui, { route, role, session })`
gives a component the providers the app actually uses (fresh React Query
client, router, optional signed-in role). `render` remains the plain entry
point.
- `src/test/factories.ts` — typed factories for every model
(`makePrescriptionOrder`, `makeNotification`, …). State only the fields the
test asserts on; do not hand-write model objects.
- `src/test/server.ts` — one MSW server for the run. Tests that exercise the
real `src/services/` layer hit the same handlers as `npm run dev:mock`.
- `npm run test:coverage` enforces thresholds on `src/features/` and
`src/services/` (configured in `vite.config.ts`) and runs in CI. Thresholds
are a floor at the level measured when they were set: raise them when you add
coverage, never lower them to make a PR pass.

## 6b. Translating UI copy

Read [`docs/i18n.md`](docs/i18n.md) before adding or changing a translatable
string: message id naming, ICU plurals/selects/dates, the shared formatters
(`useFormat`, `ZonedTime`), what never gets translated, what
`npm run check:i18n` enforces, and how to add a locale or review a
translation.

## 7. Loading, empty and error states

New screens use the shared components from `src/components/states/` instead
of inventing local spinners and error paragraphs:

- `Skeleton` — loading placeholder; animation stops under
  `prefers-reduced-motion`.
- `EmptyState` — an empty screen always offers the next action (the prop is
  required).
- `InlineError` — a failed section inside an otherwise working screen, with
  an optional retry.
- `PageError` — a route whose primary query failed, with retry and a way out.
- `QueryState` — picks skeleton / error / empty / content from a React Query
  result, so a screen never reimplements that decision.

## 8. Dependency update PRs

Dependabot (`.github/dependabot.yml`) opens npm update PRs every week, at most
five at a time:

- **`production`**: minor and patch updates to `dependencies`, in one PR.
- **`dev-tooling`**: minor and patch updates to `devDependencies` (Vite,
  Vitest, ESLint, Storybook, MSW and the rest), in one PR.
- **Majors**: one PR per package, never grouped, so each breaking change
  is reviewed on its own.

Maintainers handle them like any other PR:

- They run the same CI, including the malware scan and the bundle budget.
  Don't merge one that fails; fix the code in the same PR, or close it and
  open an issue.
- They don't need a `changelog.d/` fragment or a `ROADMAP.md` change.
- They don't update the visual baselines. If the visual job reports a diff,
  refresh the baselines with the existing workflow after merging.
- `@playwright/test` is ignored by Dependabot, because it has to match the
  Playwright image pinned in `.github/workflows/ci.yml` and
  `.github/workflows/visual-baselines.yml`
  (`mcr.microsoft.com/playwright:vX.Y.Z-noble`). Bump it by hand: change the
  version in `package.json` and both image tags to the same `X.Y.Z` in one
  PR, run `npm install`, then refresh the visual baselines after merging.

## Found a bug instead?

Use the [bug report template](.github/ISSUE_TEMPLATE/bug_report.md), not
a comment on an unrelated issue — keeps scope and Wave points honest.
