# Architecture decision records

One ADR per decision that future contributors would otherwise re-debate in
review. Follow the same format as the existing records: title, status, date,
issue, context, options considered, decision, consequences and references.

| ADR | Decision | Status |
| --- | --- | --- |
| [0001 — Routing strategy: HashRouter vs BrowserRouter](0001-routing-strategy.md) | Configurable router (`BrowserRouter` by default, `HashRouter` behind `VITE_USE_HASH_ROUTER=true`). | Decided |
| [0002 — State management: React Query and Zustand](0002-state-management.md) | Server data lives in React Query with typed keys; Zustand stores hold client-only state; `signOut()` clears every session store. | Decided |
