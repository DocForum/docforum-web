---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---
### Appointment check-in window (issue #505)

`docforum-core` enforces `CHECK_IN_WINDOW_MINUTES` (default `30` minutes either
side of the appointment slot start) on `POST /appointments/:id/check-in` and
returns `409` outside it or when already checked in, but does not expose the
window value in `GET /appointments/:id/queue`. The web client assumes the
30-minute default (`CHECK_IN_WINDOW_MINUTES = 30` in
`src/features/appointments/queue.ts`) to derive the `not_open` /
`can_check_in` UI phases and show when check-in opens or closes, while still
handling a `409` response from the server as authoritative.
