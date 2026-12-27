---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---

### `api_error` analytics route patterns (issue #473)

The `api_error` event's `route` property is the matched route pattern, produced
by the client-side table in `src/utils/analytics.ts` (`ROUTE_PATTERNS`), never
the concrete path. Parametric routes are listed with their parameter names
(for example `/patient/orders/:orderId`); a path that matches no known route is
sent as `/unknown`. New routes must be added to that table (or they are counted
as `/unknown`). The event is disabled by the existing endpoint, DNT and GPC
gates, and carries only `code` (restricted to `error-catalogue.ts`, else
`UNKNOWN`), `status` and `route`.
