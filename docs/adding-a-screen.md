# Adding a screen, from route to tests

A new page touches about ten places. This checklist walks through them using
the patient orders screen (`/patient/orders`) as the worked example. Every
path and command below exists on `main`.

Before you start, read `AGENTS.md` and `ARCHITECTURE_ESSENTIALS.md`. The hard
rules apply to every screen: all API calls go through the shared client, no
personal data goes to logs or analytics, and the UI is accessible by default.

## 1. Add the path to the route table

Every URL is defined once in `src/routes/paths.ts`. Add the path there and use
the entry everywhere else instead of writing a string literal.

```ts
// src/routes/paths.ts
export const patientSections = {
  // ...
  orders: 'orders',
  order: 'orders/:orderId',
} as const;

export const paths = {
  patient: {
    // ...
    orders: '/patient/orders',
    order: (orderId: string) => `/patient/orders/${orderId}`,
  },
} as const;
```

Nested patient screens also need their relative segment in `patientSections`
(`orders` and `orders/:orderId` above), because the patient hub joins it with
its `/patient/*` parent pattern.

## 2. Mount the route

Route modules live in `src/routes/` and are mounted under the app shell in
`src/routes/index.tsx`. Use `guardedSection` with the roles that may open the
screen, and load the page lazily with `lazyPage`:

```ts
// src/routes/patient.tsx
guardedSection('patient', ['patient'], [
  {
    path: 'patient/results',
    lazy: lazyPage(() => import('../pages/LabResultsPage'), 'LabResultsPage'),
  },
  // ...
]);
```

The patient hub (`/patient/*`) keeps its own nested routes inside
`src/pages/PatientDashboardPage.tsx`. Orders lives there:

```tsx
// src/pages/PatientDashboardPage.tsx
const OrdersPage = lazy(() => import('./OrdersPage').then((module) => ({ default: module.OrdersPage })));

<Route path="orders" element={<OrdersPage />} />
<Route path="orders/:orderId" element={<OrderDetailPage />} />
```

Add a route in `src/routes/*.tsx` for top-level areas (public, doctor,
facility, admin, patient deep links); add it in `PatientDashboardPage.tsx`
only when it belongs inside the patient hub. A `src/routes/*.tsx` entry is
picked up by the route coverage test in step 8.

## 3. Add the navigation entry

Role navigation lives in `src/navigation/`. Give the item a `messageId` so its
label is translated, and keep the English `label` as the fallback:

```ts
// src/navigation/patient.ts
export const patientNavItems: NavItem[] = [
  // ...
  { to: paths.patient.orders, label: 'My orders', roles: ['patient'], messageId: 'nav.orders' },
];
```

Orders is also linked from the patient hub's "Your record" list in
`src/pages/PatientDashboardPage.tsx`; add a link there when a patient screen
should be reachable from the care summary.

Do not add navigation items for roles that cannot open the route — the guard
and the nav must agree.

## 4. Register the breadcrumb and document title

`src/navigation/breadcrumbs.ts` is the single metadata table for breadcrumbs
and tab titles. Add a `pattern` that matches the router path (without a
leading slash), a generic `label` (never a patient name, medication or other
record detail), a `messageId`, and a `parent` when there is one:

```ts
// src/navigation/breadcrumbs.ts
{
  pattern: 'patient/orders',
  label: 'My orders',
  messageId: 'breadcrumb.orders',
  parent: 'patient',
  roles: ['patient'],
},
{
  pattern: 'patient/orders/:orderId',
  label: 'Order details',
  messageId: 'breadcrumb.orderDetails',
  parent: 'patient/orders',
  roles: ['patient'],
},
```

`src/components/Layout.tsx` resolves the current page title from this table
and passes it to `useDocumentTitle` (`src/hooks/useDocumentTitle.ts`), so the
tab reads `<page> · DocForum` and follows language changes automatically. A
page does not set `document.title` itself unless it is a prerendered public
page with its own `usePageMeta` (see `src/pages/public-routes.ts`).

## 5. Add the English and Spanish messages

User-facing copy goes through `useT` (`src/i18n/useT.ts`), with the English
text as the inline `defaultMessage`:

```tsx
const t = useT();
<h1>{t('orders.list.heading', 'Your orders')}</h1>
```

Add every new id to **both** catalogues:

- `src/i18n/messages/en.json` — the key must exist even when `defaultMessage`
  has the same text.
- `src/i18n/messages/es.json` — the Spanish text, for example
  `"orders.list.heading": "Tus pedidos"`.

Then run the catalogue check. It fails on a missing key, an unused English
key, a key present in one locale only, or invalid ICU syntax:

```bash
npm run check:i18n
```

## 6. Add mock handlers and fixtures

Every endpoint the screen calls needs a handler in `src/mocks/handlers/` and
seeded data in `src/mocks/fixtures.ts` (wired through `src/mocks/db.ts`). For
example `GET /orders/mine` lives in `src/mocks/handlers/orders.ts` and reads
`db.patientOrders` from the fixtures. The mock API is what `npm run dev:mock`,
the PR preview, the browser journeys and the axe scans all run against.

Add or extend a case in `src/mocks/handlers.test.ts` in the same PR. The
handler must sit on top of the real service layer (`src/services/`), and the
screen must call the API through `apiFetch` in `src/services/api-client.ts` —
never call `fetch` directly from a component.

## 7. Use the shared loading, empty and error components

New screens use `src/components/states/` instead of local spinners or error
paragraphs:

- `Skeleton` — loading placeholder that stops animating under reduced motion.
- `EmptyState` — an empty screen always offers a next action; the `action`
  prop is required.
- `InlineError` — a failed section inside an otherwise working screen, with an
  optional retry.
- `PageError` — the route's primary query failed, with a retry and a way out.
- `QueryState` — picks skeleton / inline error / page error / empty / content
  from a React Query result, so screens do not repeat that decision.

```tsx
<EmptyState
  title={t('orders.list.emptyTitle', 'No prescriptions or lab orders yet')}
  description={t('orders.list.emptyDescription', 'Orders issued after a consultation appear here, newest first.')}
  action={{ label: t('orders.list.backToHub', 'Back to your care hub'), to: '/patient' }}
/>
```

`src/features/referrals/components/ReferralDetailPage.tsx` shows a full
`QueryState` with `errorLayout="page"`, a custom `errorMessage`, a `fallback`
link and a render-function child.

Error boundaries already exist in `src/routes/index.tsx`: the root boundary
(`level="app"`) owns a shell failure, and the `Layout` boundary
(`level="route"`) wraps every page so a render error keeps the header and
navigation alive. Wrap an independent dashboard panel in
`<ErrorBoundary level="section">` (see `src/pages/FacilityDashboardPage.tsx`)
so one panel's failure does not blank the others. A page does not create its
own app or route boundary.

## 8. Cover the route in the browser route list

Add a concrete URL to `e2e/routes.ts` with its role and a heading fragment.
Dynamic routes use a committed fixture id and set `template` to the router
pattern; a second URL for the same screen uses `aliasOf`:

```ts
{ path: '/patient/orders', role: 'patient', heading: 'Orders' },
{
  path: '/patient/orders/ord-demo-rx-1',
  role: 'patient',
  heading: 'Order',
  template: '/patient/orders/:orderId',
},
```

`src/routes/e2e-route-coverage.test.ts` reads the route definitions and fails
when a router pattern has no entry here. The accessibility and landscape
suites (`e2e/accessibility.spec.ts`, `e2e/landscape.spec.ts`) read the same
list.

## 9. Add unit and Spanish tests

Test the screen through the shared utilities in `src/test/`:

- `renderWithProviders(ui, { route, role, session })` from
  `src/test/render.tsx` gives the providers the app uses.
- `src/test/factories.ts` builds typed models (`makePrescriptionOrder`, …).

Add a Spanish test next to the feature or page, named `*.es.test.tsx`. Render
with `locale: 'es'` and assert on strings from `src/i18n/messages/es.json`,
never on English fallbacks. `src/features/orders/components/OrdersList.es.test.tsx`
is the reference:

```tsx
renderWithProviders(<OrdersList />, { locale: 'es', role: 'patient' });
expect(await screen.findByRole('heading', { name: 'Tus pedidos' })).toBeInTheDocument();
```

Add browser coverage in `e2e/journeys.spec.ts` when the screen is part of a
user flow. `journeys.spec.ts` runs in Chromium, WebKit and Firefox, so avoid
Chromium-only assumptions.

## 10. Acting-for profile rule for patient screens

A patient screen that reads record data must scope it to the acting-for
profile. Read `selectedProfileId` from `src/store/profile-store.ts`; pass the
profile id when the selected profile is a dependent (`isSelf === false`) and
send no id when it is the patient's own profile. Put the profile in the React
Query key so switching profiles never shows stale data. The reference hooks are
`useMyOrders` in `src/features/orders/hooks/useOrders.ts` and
`usePatientReferral` in `src/features/referrals/hooks/usePatientReferrals.ts`:

```ts
const selectedProfileId = useProfileStore((state) => state.selectedProfileId);
const actingForOther = useProfileStore(
  (state) => state.profiles.find((profile) => profile.id === state.selectedProfileId)?.isSelf === false,
);
const patientProfileId = actingForOther ? (selectedProfileId ?? undefined) : undefined;
```

`ActingForBanner` (`src/features/dependents/components/ActingForBanner.tsx`)
shows which profile is active on the patient hub, and the header
`ProfileSwitcher` changes it. Test both cases: a dependent's data when acting
for them, and no profile id (or the patient's own data) for the patient's own
record.

## 11. Screenshots (key screens)

Only key screens are screenshot-tested. If the new screen belongs in the
visual baseline set, add it to the `screens` list in `e2e/visual.spec.ts`:

```ts
{ name: 'patient-orders', path: '/patient/orders', role: 'patient', ready: 'Your orders' },
```

Baselines live in `e2e/__screenshots__/<project>/`. On a PR a screenshot diff
is report-only and a maintainer refreshes baselines after merge (see
`e2e/README.md`); you do not need to update PNGs yourself.

## 12. Changelog fragment and verification

Add a plain-text entry under `changelog.d/<issue-number>-<short-slug>.md`
(see `changelog.d/README.md`). If the screen assumes an API shape that
`docforum-core` has not shipped yet, add a `docs.d/` fragment starting with its
own `###` heading (see `docs.d/README.md`). Never add lines directly to
`ROADMAP.md`, `ARCHITECTURE_ESSENTIALS.md` or `README.md`.

Run the same checks CI runs, at least the ones for the parts you touched:

```bash
npm run check:i18n
npm run typecheck
npx eslint <files you changed>
npx vitest run <test files for the screen>
npm run build
```

For browser changes, start the mock app with `npm run dev:mock` and open the
new route with `?previewRole=patient#/patient/orders`, or run a single journey:

```bash
npx playwright test --project=journeys e2e/journeys.spec.ts
```
