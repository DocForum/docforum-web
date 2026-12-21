---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---

### Audit against docforum-core's API (issue #525)

Every route in the "Known assumptions" sections above was checked against
docforum-core's `docs/api/README.md` and generated `backend/openapi.json` at
commit `584634c3343094aeac3cb793d734e695d7e0f10f` (2026-12-17). Each bullet
whose status changed now ends with a **Status (#525, core `584634c`)** note
marked one of three ways:

- **real** (matches, or the route is now in core) — the assumption is no
  longer one, or only the response shape is still assumed.
- **real but different** — core serves it at another path or with another
  shape. The note names the web issue that moves the client over: #411,
  #412, #413, #417, #424, #425, #483, #484, #498, #499 and #505 (and #408,
  #409 and #410 for the doctor-side reads).
- **still missing in core** — nothing in core's docs or OpenAPI yet:
  dependents edit and handover, health profile, order confirm/report,
  care threads, `GET /orders/mine` and `GET /orders/:id` with facility
  selection and partial routing, doctor queue and running delay, doctor
  messages and insights, facility members, invites and fulfilment queue,
  admin jobs, disputes, verification detail, specialty-verification
  routes, notification preferences, invite redemption by token, waitlist,
  cancellation policy, patient lab results and `GET /admin/users/:id`.

Bullets without a note were already marked real (sections from issues #257,
#259, #260, #266–#274 and #389) and still match. `ASSUMED` comments in
`src/services/` were updated to the same status; no code changed. To
re-check, run `npm run check:contract-drift` and compare its `drifted` list
with this register.
