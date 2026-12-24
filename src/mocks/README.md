# Mock API guide

`src/mocks/` is the MSW mock of every `docforum-core` endpoint the app calls.
It serves:

- **`npm run dev:mock`** — local dev without a backend (`VITE_ENABLE_MOCKS=true`,
  loaded by `src/main.tsx` only in a Vite dev build);
- **the public demo** — `src/demo/` boots the same handlers behind
  `VITE_DEMO_MODE=true` and `?demo=1`;
- **PR previews** — built with `VITE_PREVIEW_MOCKS=true` and a deliberately
  invalid API base URL;
- **Playwright** — `playwright.config.ts` starts `npm run dev:mock`;
- **Node tests** — `src/test/server.ts` creates one `setupServer(...handlers)`
  from the same `handlers` array.

The app still reaches mocks through the normal service layer
(`src/services/` → `src/services/api-client.ts` → `fetch` → MSW), so screens
behave as they do against the real API. **No application code imports
`src/mocks/` except the guarded bootstrap entries** (`main.tsx`,
`src/demo/bootstrap.tsx`, and test setup).

## Module layout

| File | Purpose |
| --- | --- |
| `fixtures.ts` | Seed data and `createSeedDb()` / `MockDb`, plus the shared persona constants (`PATIENT_USER`, `DOCTOR_USER`, `FACILITY_USER`, `ADMIN_USER`, `MOCK_ACCESS_TOKEN`, `MOCK_CSRF_TOKEN`, `PATIENT_PROFILE_ID`, `DEPENDENT_PROFILE_ID`, `DOCTOR_PROFILE_ID`, `FACILITY_ID`, `SPECIALTIES`, `SYMPTOM_VOCABULARY`). All fake: `(fake)` names and `example.test` emails. |
| `fixtures-admin.ts` | `createAdminSeed()` — admin audit events, flags, users, verification queue, system state. |
| `fixtures-facility.ts` | `createFacilityExtras()` — facility payout ledger, scan-to-verify tokens. |
| `db.ts` | `db` — the mutable in-memory database created by `createSeedDb()`, and `resetDb()` which replaces it with a fresh seed. Only `src/mocks/**` imports it. |
| `mock-store.ts` | `useMockStore` — dev-panel state: `scenario`, `latencyMs`, `activeRole`, `flagOverrides`, with `setScenario`, `setLatencyMs`, `setActiveRole`, `setFlagOverride`, `resetFlagOverrides`. Mock tooling only, not app state. |
| `helpers.ts` | Shared handler plumbing: `respond`, `notFound`, `conflict`, `badRequest`, `payoutBlocked`, `paramId`. |
| `handlers.ts` | Composes every `handlers/*.ts` array into the exported `handlers`. **Order matters** where paths overlap — literal routes before `:param` routes. |
| `handlers/` | One file per domain (`auth.ts`, `appointments.ts`, `consultation.ts`, `orders.ts`, `payments.ts`, …). |
| `handlers.test.ts` | Drives the **real** `src/services/` functions against the mock through `apiFetch` in the Node `fetch` interceptor. |
| `browser.ts` | `worker = setupWorker(appCodePassthrough, ...handlers, unmockedApiNotFound)`. `appCodePassthrough` lets Vite's `/src`, `/node_modules`, `/assets`, `@vite`, `@id`, `@fs`, `@react-refresh` requests reach the dev server; `unmockedApiNotFound` answers any unhandled API-origin request with a `404` instead of letting it hit a nonexistent backend. |
| `setup.tsx` | `startMockApi()`: awaits `worker.start()` (the worker path respects `BASE_URL`), activates the initial role (`consumePreviewRole()` or `useMockStore.activeRole`) unless the URL is a deep link, then mounts `DevPanel` into `#mock-dev-panel-root`. |
| `roles.ts` | `activateMockRole(role, { navigate? })`, `mockSignOut()`, `consumePreviewRole()`. |
| `navigation.ts` | `mockNavigate(path, { replace? })` (hash or history router), `isMockDeepLink()`, `usesHashRouter()`. |
| `DevPanel.tsx` / `.module.css` | The floating dev panel (role switcher, scenarios, flag overrides, latency, Reset data, Simulate a new notification, Sign out). |
| `roles.test.ts`, `navigation.test.tsx` | Unit tests for the mock bootstrap helpers. |

## Request lifecycle

1. A screen calls a service function in `src/services/` (for example
   `listMyAppointments(accessToken)`), which calls `apiFetch` in
   `src/services/api-client.ts`.
2. MSW matches the request in registration order across `handlers.ts`
   (browser worker or Node server) and calls the first matching
   `http.<method>('*/path', respond(...))` handler.
3. `respond(kind, resolve)` in `helpers.ts` wraps every resolver:
   - reads `scenario` and `latencyMs` from `useMockStore`;
   - waits `latencyMs` when non-zero;
   - returns `500 { message: 'Mock scenario: forced server error (dev panel)' }`
     for `scenario: 'error'`;
   - returns `HttpResponse.error()` once for `scenario: 'network-once'` and
     flips the scenario back to `'normal'`;
   - returns `[]` for `kind: 'list'` or `null` for `kind: 'nullable'` when
     `scenario: 'empty'`;
   - otherwise calls `resolve({ params, request })`.
4. If `resolve` returned an `HttpResponse` (for example `notFound(...)`,
   `conflict(...)`, `badRequest(...)`, `payoutBlocked(...)`, or a custom
   `HttpResponse.json({ code, message }, { status })`), it is returned as-is.
   Otherwise the value is JSON-serialized (or `null` for `kind: 'void'`).
5. `api-client.ts` parses the response and throws `ApiError` with the
   `{ message }` / `{ message, code }` envelope and status, so screens show the
   same error catalogue copy they show against `docforum-core`.

Handlers that do not go through `respond(...)` do **not** get scenario or
latency handling. A few object-shaped endpoints (`GET /doctors` with the real
query params, `GET /symptoms` search) check `useMockStore.getState().scenario
=== 'empty'` themselves. `wallet_missing` and `trustline_missing` are read by
the payment handlers (`handlers/payments.ts`) to return `payoutBlocked(...)`.

## Scenarios, latency and state reset

- **Scenarios** (`MockScenario` in `mock-store.ts`): `normal`, `empty`
  (list/nullable responses become empty; object endpoints opt in as above),
  `error` (forced 500), `network-once` (one network failure, then normal),
  `wallet_missing` and `trustline_missing` (payout-setup blockers).
  Changing a scenario in the dev panel invalidates the query cache so the
  current screen refetches.
- **Latency** (`latencyMs`, slider 0–3000 ms) is applied inside
  `respond` before the response is built.
- **State resets** on two paths:
  - **Reload** — the in-memory `db` is recreated by `createSeedDb()`;
  - **Reset data** in `DevPanel` — calls `resetDb()`, `resetMockSessions()`
    (from `handlers/auth.ts`) and invalidates the React Query cache.
  Tests call `resetDb()` and reset `useMockStore` in `beforeEach` (see
  `handlers.test.ts`).
- Nothing is persisted to browser storage.

## Roles and personas

`useMockStore.activeRole` starts as `patient`. `activateMockRole(role)`:

- stores the role in `useMockStore`;
- signs the matching persona in through the app's real auth store
  (`personaForRole(role)` from `handlers/auth.ts`, with `MOCK_ACCESS_TOKEN`
  and `MOCK_CSRF_TOKEN`);
- fills `useProfileStore` for patients with the self profile
  (`PATIENT_PROFILE_ID`) and the dependent (`DEPENDENT_PROFILE_ID`), and an
  empty profile list for other roles;
- navigates to the role's home path unless `{ navigate: false }`.

The dev panel's role switcher calls `activateMockRole` and invalidates queries.
Logging in through the real login form also works: auth handlers accept the
fixture personas by email (`personaByEmail`) and any email as the current role.
`mockSignOut()` goes through the app's `signOut('mock')` so the query cache and
acting-for profiles are cleared like a real sign-out.

`?previewRole=patient|doctor|facility|admin` is read only by
`consumePreviewRole()` in mock/preview builds and stripped from the URL; a
normal production build never imports it.

## Adding an endpoint

Every PR that adds a service call to a new endpoint adds a handler, fixtures
where needed, and a `handlers.test.ts` case **in the same PR**.

### Walkthrough — a GET endpoint

Suppose the app needs `GET /patients/me/widgets` returning `{ items: Widget[] }`.

1. **Type** the core shape in `src/types/models/` (re-exported from
   `src/types/models.ts`). Mirror `docforum-core`, do not invent a parallel
   UI shape.
2. **Service**: add the call in `src/services/` through `apiFetch` (or the
   typed `api` client) — never raw `fetch`.
3. **Fixture**: add `widgets: Widget[]` to `MockDb` in `src/mocks/fixtures.ts`
   and seed obviously fake rows in `createSeedDb()` (use `example.test` emails
   and `(fake)` names).
4. **Handler**: add `src/mocks/handlers/widgets.ts`:

   ```ts
   import { http } from 'msw';
   import { db } from '../db';
   import { notFound, paramId, respond } from '../helpers';

   export const widgetHandlers = [
     http.get(
       '*/patients/me/widgets',
       respond('json', () => ({ items: db.widgets })),
     ),
     http.get(
       '*/widgets/:widgetId',
       respond('json', ({ params }) => {
         const widget = db.widgets.find((item) => item.id === paramId(params, 'widgetId'));
         return widget ?? notFound('widget');
       }),
     ),
   ];
   ```

   Use `respond('list', …)` when the response body is a bare array (so the
   "empty" scenario can return `[]`); use `'json'` for objects, `'nullable'`
   for an optional singleton and `'void'` for a body-less 2xx.
5. **Wire it**: import `widgetHandlers` in `src/mocks/handlers.ts` and spread
   it into `handlers`, before any generic route it could collide with.
6. **Test** in `src/mocks/handlers.test.ts` using the real service:

   ```ts
   import * as widgetsService from '../services/widgets-service';

   describe('widgets', () => {
     it('lists and reads one widget', async () => {
       const list = await widgetsService.listMyWidgets(MOCK_ACCESS_TOKEN);
       expect(list.items.length).toBeGreaterThan(0);
       const one = await widgetsService.getWidget(list.items[0].id, MOCK_ACCESS_TOKEN);
       expect(one.id).toBe(list.items[0].id);
     });
   });
   ```

   The file runs in the Node environment (`// @vitest-environment node`) and
   imports services, not handlers, so it proves the whole transport path.

### Walkthrough — a mutating endpoint

Say `POST /widgets/:widgetId/archive` accepts `{ reason?: string }` and returns
the updated `Widget`, with `409` when it was already archived.

1. Add the service call (`method: 'POST'`, `body`) in `src/services/`.
2. In the handler file, mutate `db` and validate like the real route:

   ```ts
   http.post(
     '*/widgets/:widgetId/archive',
     respond('json', async ({ params, request }) => {
       const widget = db.widgets.find((item) => item.id === paramId(params, 'widgetId'));
       if (!widget) return notFound('widget');
       const body = (await request.json().catch(() => ({}))) as { reason?: string };
       if (body.reason !== undefined && body.reason.length > 200) {
         return badRequest('reason is limited to 200 characters', 'VALIDATION_ERROR');
       }
       if (widget.archivedAt) return conflict('widget is already archived');
       widget.archivedAt = new Date().toISOString();
       widget.archiveReason = body.reason ?? null;
       widget.updatedAt = widget.archivedAt;
       return widget;
     }),
   );
   ```

   Mirror `docforum-core`'s status codes and error envelope: `notFound()` →
   `404 { message }`, `conflict()` → `409 { message }`, `badRequest(message,
   code?)` → `400 { message, code? }`. For a code the UI branches on, pass
   `code` (e.g. `SLOT_TAKEN`, `GUARDIANSHIP_INACTIVE`) or return
   `HttpResponse.json({ message, code }, { status })` yourself.
3. Add a `handlers.test.ts` case that calls the service, asserts the returned
   state and the list/detail refetch, and asserts the failure path:

   ```ts
   it('archives a widget once and refuses a second archive with 409', async () => {
     const archived = await widgetsService.archiveWidget('wdg-1', { reason: 'no longer needed' }, MOCK_ACCESS_TOKEN);
     expect(archived.archivedAt).toEqual(expect.any(String));
     await expect(
       widgetsService.archiveWidget('wdg-1', {}, MOCK_ACCESS_TOKEN),
     ).rejects.toMatchObject({ status: 409 });
   });
   ```

4. If a screen renders the result, check it in `npm run dev:mock` (or add a
   component test with the service mocked).

## Rules

- **Fake data only.** Every name is `Example`/`Placeholder`/`Demo`/`(fake)`
  or similar, and every email uses the RFC 2606 reserved `example.test`
  domain. Never copy real patient or doctor data into fixtures or tests.
- **No mock code in production.** `main.tsx` loads mocks only behind the dev
  guard (`VITE_ENABLE_MOCKS` in DEV) or the explicit preview flag
  (`VITE_PREVIEW_MOCKS`); the demo is behind `VITE_DEMO_MODE`. CI runs
  `npm run check:dist` (`scripts/check-dist-no-mocks.mjs`), which fails if mock
  markers (`mock-access-token`, `Mock scenario: forced server error`, `MOCK
  API`, `setupWorker`, …) appear in `dist/`. Do not import `src/mocks/` from
  application code.
- **Mirror core's contract.** Same paths, query params, request body fields,
  status codes and `{ message, code }` error envelope as `docforum-core`;
  document any assumed shape in a `docs.d/` fragment for
  `ARCHITECTURE_ESSENTIALS.md` "Known assumptions".
- **Use the helpers.** Do not hand-roll `HttpResponse.json` for 400/404/409 or
  re-implement latency/scenario handling in a resolver; `respond` applies
  them for you.
- **Route order.** Register literal paths before parametrised ones in the same
  domain file, and put domain files in `handlers.ts` so specific prefixes
  (for example `*/patients/me/…`) are matched before generic ones
  (`*/patients/:profileId/…`).
- **No personal data in logs or analytics.** Do not `console.log` request
  bodies or fixture rows; nothing in `src/mocks/` sends data anywhere else.
- **Keep the dev panel honest.** A new scenario or flag override belongs in
  `useMockStore` and `DevPanel`; a new endpoint should be reachable from both
  `dev:mock` and the demo without extra wiring.
