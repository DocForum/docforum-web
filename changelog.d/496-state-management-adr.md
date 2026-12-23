Phase W7: added ADR 0002, "State management: React Query for server data,
Zustand for client state"
([issue #496](https://github.com/DocForum/docforum-web/issues/496)). Lists
every store in `src/store/` with what it holds, confirms none persists, and
records how `src/services/sign-out.ts` clears (or does not clear) each one.
States the rules for new code (server data in queries with profile-scoped
keys from `src/query-keys.ts`, Zustand only for shared non-derivable client
state, no personal data in browser storage) and flags four current mismatches
as follow-ups (`payout-block-store` and `toast-store` not cleared by sign-out,
`admin-closures` reading a token from `localStorage` and calling `fetch`
directly under #299, and `clearProfiles()` relying on `clearSession()` to
drop drafts). Linked from a new `docs/adr/README.md` index.
