# ADR 0002 — State management: React Query for server data, Zustand for client state

**Status:** Decided  
**Date:** 2026-12-23  
**Issue:** [#496](https://github.com/DocForum/docforum-web/issues/496)

---

## Context

The app reads almost everything from `docforum-core`'s API, and a few pieces of
state genuinely belong to the client: the auth session, the selected locale,
the acting-for profile, in-progress PHI drafts, unsaved-form counts, toasts,
rate-limit and reachability notices.

Two libraries are installed: `@tanstack/react-query` for server state and
`zustand` for client-only state. The boundary between them has been followed
by convention and explained in review comments, but the only ADR is
`0001-routing-strategy.md`. Reviewers keep repeating the same rules:

- do not copy server data into a Zustand store;
- do not persist anything personal in browser storage;
- the sign-out helper must clear every piece of session state;
- profile-scoped caches must include the acting profile id.

This ADR records the current decision and lists what the code does today, so
the next contributor can check new code against it. It does not change code;
anything that does not match is listed under "Follow-ups".

---

## Options considered

### Option A — React Query only, component state for UI

Keep all server data in React Query and hold UI state in `useState` / URL
params, with no global client store.

**Pros:** One place for data; no stale copies; simplest to reason about.  
**Cons:** State shared across routes and the app shell (session, locale, acting
profile, toast queue, draft stores that must survive navigation between
screens) is awkward to pass through context or URL, and would be re-created on
every route change.

### Option B — Global Zustand stores for everything

Fetch data into Zustand, cache lists and detail records there, and write
mutations straight into the store.

**Pros:** One store API; easy to inspect in devtools.  
**Cons:** Rebuilds caching, deduplication, retries, cancellation and staleness
that React Query already provides; risks showing stale server data; makes PHI
or server-derived data easy to persist; every mutation needs hand-written
cache updates. Rejected.

### Option C — Hybrid: React Query for server state, Zustand for client-only state (this ADR's decision)

React Query owns everything fetched from `docforum-core` (queries, cache keys,
invalidations). Small Zustand stores under `src/store/` hold only state that is
not derivable from the server, props or the URL. Nothing uses Zustand's
persistence middleware.

**Pros:** Each library does what it is good at; queries stay fresh and
profile-scoped; session state is explicit and cleared by one helper.  
**Cons:** Two places to look when a screen is wrong; every new session-scoped
store must be wired into sign-out and tested; the boundary is still a
convention that reviewers must check.

---

## Decision

**Option C — hybrid.**

### Server state: React Query

- Every `useQuery` / `useMutation` hook lives in `src/features/**/hooks/` (or
  a page/component) and calls a service function in `src/services/`.
- Cache keys come from the typed factories in `src/query-keys.ts`. No hook
  invents an ad-hoc string array.
- Mutations declare their blast radius once in `src/invalidations.ts` as a
  `'<domain>.<action>'` entry and call `invalidateFor(queryClient, …)`.
  `setQueryData` patches stay in the hook.
- Keys for lists the API scopes to a patient profile carry the acting
  profile id (for example `healthKeys.section(profileId, section)`,
  `careThreadKeys.list(profileId)`, `followUpKeys.mine(status, patientProfileId)`,
  and the patient-referral keys in `usePatientReferrals.ts`). Switching profile
  in the acting-for switcher must never surface another profile's cached
  data. `dependentKeys.all` is deliberately not profile-scoped because
  `/patients/me` is keyed to the session, not a profile.

### Client state: Zustand stores in `src/store/`

All stores below are created with `create()` and are **in memory only**:
no `persist` middleware, no `localStorage`, `sessionStorage` or IndexedDB.

| Store | What it holds | Persisted? | Cleared by `src/services/sign-out.ts`? |
| --- | --- | --- | --- |
| `auth-store.ts` | `user`, `accessToken`, `csrfToken`, `status`, `signOutReason` | No (tokens stay in memory; `csrfToken` is also mirrored to the first-party `docforum_csrf` cookie by `csrf-storage.ts`; the refresh token stays in `docforum-core`'s httpOnly cookie) | Yes. `clearSession()` clears the CSRF cookie and PHI drafts; `signOutDueToIdle()` drops the session with the `idle-timeout` reason; `session-expired` sets `signOutReason`. |
| `profile-store.ts` | `profiles: ActingProfile[]`, `selectedProfileId` | No | Yes. `clearProfiles()` resets both to empty/null. Switching profile clears the intake and message draft stores. |
| `locale-store.ts` | `patientLocale`, `formattingLocale`, `manualOverride` | No (browser language is the fallback) | Yes. `resetToBrowserLocale()` returns to `navigator.language` and clears `manualOverride` so the next account's stored locale can apply. |
| `intake-draft-store.ts` | `drafts` keyed by availability slot id (PHI in progress) | No | Yes, indirectly: `auth-store`'s `clearSession()` / `signOutDueToIdle()` call `clearPhiDrafts()`, which calls `clearAll()`. Also cleared on acting-profile switch. |
| `message-draft-store.ts` | `drafts` keyed by thread id (message bodies, PHI) | No | Yes, same `clearPhiDrafts()` path and profile-switch clearing as intake drafts. |
| `unsaved-changes-store.ts` | `count` of mounted forms with unsaved input | No | Yes. `signOut()` calls `reset()`. |
| `api-reachability-store.ts` | `isApiReachable` boolean | No | No — global API health for the tab, not session data. |
| `payout-block-store.ts` | `detectedCode`, `detectedAt` from a payout rejection | No | No — **mismatch, see Follow-ups.** |
| `rate-limit-store.ts` | `retryAt`, `retryAfterSeconds` for a 429 notice | No | No — the wait is server-global and must not be shortened by a sign-out. |
| `toast-store.ts` | `toasts` queue of short UI messages (never PHI) | No | No — **mismatch, see Follow-ups.** |

`src/mocks/mock-store.ts` is tooling state for the mock API dev panel, not app
state, and is not part of this table.

### `src/services/sign-out.ts` is the single sign-out path

`signOut(reason, { queryClient? })` is called by logout, idle timeout, a failed
session refresh, account deletion and mock sign-out. In order, it:

1. clears the React Query cache (`(options.queryClient ?? registeredQueryClient).clear()`);
2. calls `useProfileStore.getState().clearProfiles()`;
3. calls `useUnsavedChangesStore.getState().reset()`;
4. calls `useLocaleStore.getState().resetToBrowserLocale()`;
5. clears the auth session — `signOutDueToIdle()` for `idle-timeout`, otherwise
   `clearSession()` (plus `setSignOutReason('session-expired')` when the
   refresh failed), which also drops the CSRF cookie and the PHI drafts;
6. awaits `clearCachedUserData()` to delete app-owned service-worker caches.

Queries are deliberately not cleared per feature: clearing the whole client
plus the list above is what prevents the next person on a shared tab from
seeing the previous user's data.

### Browser storage exceptions

The repo rule is "no `localStorage`/`sessionStorage` for anything
server-derived". The current exceptions are non-personal preferences:

- `localStorage['docforum-theme']` — light/dark/high-contrast (`src/utils/theme.ts`);
- `localStorage['docforum-time-zone']` — chosen IANA zone (`src/i18n/time-zone.ts`);
- the first-party `docforum_csrf` cookie — CSRF double-submit token, not usable
  without the httpOnly refresh cookie (`src/services/csrf-storage.ts`, see
  `ARCHITECTURE_ESSENTIALS.md` "CSRF token storage");
- app-owned service-worker caches, cleared by `clearCachedUserData()` on
  sign-out (the precache of static assets stays).

### Rules for new code

1. **Server data goes in React Query.** If the API returns it, it is a query
   with a key from `src/query-keys.ts`; never copy it into a Zustand store.
2. **Profile-scoped reads carry the acting profile id** in the query key and in
   the request when the API takes `patientProfileId`.
3. **Client state goes in Zustand only when it is shared and not derivable**
   from server data, props or the URL. Screen-local state stays in
   `useState`/`useReducer`.
4. **Nothing personal in browser storage.** No tokens, patient data, health
   data, drafts, selected profile or server responses in `localStorage`,
   `sessionStorage`, IndexedDB or non-httpOnly long-lived cookies. The only
   durable keys are the non-personal preferences listed above; new ones need
   an explicit decision and a privacy-page update.
5. **A new store that holds session data must be cleared in `signOut()`** and
   covered by `src/services/sign-out.test.ts`. Do not add per-feature sign-out
   cleanup elsewhere.
6. **Mutations refresh through `src/invalidations.ts`** (or invalidate the
   narrowest true key where the map has no entry yet) so screens never show
   stale server data.

---

## Consequences

- Reviews have a concrete checklist: query key factory, profile scoping,
  invalidation entry, store only for client state, sign-out coverage, no
  personal persistence.
- React Query remains the source of truth for server data; reloading a page
  refetches instead of trusting a stored copy.
- Two libraries still coexist, so a new contributor must know which one owns a
  value. The rules above resolve it by asking whether the API returned it.
- `signOut()` imports every store it clears. Stores that only call
  `getState()` inside a helper (or cross-clear another store) stay simple, but
  a new store added to `src/store/` is easy to forget — the sign-out test file
  is the guard.

### Follow-ups (mismatches found while writing this ADR — not fixed here)

- `payout-block-store` is session-derived (a payout rejection from this
  account's facility) and is **not** cleared by `signOut()`. It should be, or
  the boundary should be stated explicitly.
- `toast-store` is **not** cleared by `signOut()`; a toast visible at sign-out
  can linger on the login screen for up to its duration on a shared tab.
- `src/features/admin-closures/hooks/useClosures.ts` and its components read
  `localStorage.getItem('accessToken')` and call `fetch` directly. That is an
  existing violation of the no-tokens-in-storage and shared-client rules,
  tracked by issue #299 for removal; it is not Zustand state and is not
  cleared by `signOut()`.
- `profile-store.clearProfiles()` does not clear draft stores itself; sign-out
  is safe today only because `auth-store`'s `clearSession()` follows it and
  clears PHI drafts. A direct caller of `clearProfiles()` alone would leave
  drafts in memory.
- `src/features/referrals/hooks/usePatientReferrals.ts` still builds ad-hoc
  `['patient', 'referrals', …]` / `['patient', 'referral-detail', …]` keys
  instead of going through a `src/query-keys.ts` factory. The keys are
  profile-scoped, but the #122 migration missed this hook; move them into the
  key factory and add them to `src/query-keys.test.ts`.

---

## References

- `src/query-keys.ts`, `src/invalidations.ts`
- `src/services/sign-out.ts`, `src/services/sign-out.test.ts`
- `src/store/*`
- `ARCHITECTURE_ESSENTIALS.md` → "Query keys & cache invalidation",
  "Known assumptions — CSRF token storage"
- ADR 0001 — `docs/adr/0001-routing-strategy.md` (format reference)
