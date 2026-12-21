---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---
### Follow-up status tabs (issue #486)

`useFollowUps(status)` passes `status=open|booked|expired` to
`GET /follow-ups/mine` and keys each cache entry by status and acting profile,
so Open, Booked and Expired never share cached rows. Booking from Open
invalidates every follow-up status query (including Booked) and appointments.

Assumed detail: the acting profile is sent as a `patientProfileId` query
parameter, matching the other patient hub lists; if core scopes the endpoint
only from the session and ignores the parameter, the acting-for switcher is
still respected by the cache key, and core should add explicit acting-profile
scoping.
