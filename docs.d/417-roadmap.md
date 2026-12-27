---
file: ROADMAP.md
section: Phase W3 — Doctor core flow
---
- [x] Specialty claims through `PUT /doctors/me/specialties`. Tracked as [issue #417](https://github.com/DocForum/docforum-web/issues/417) — `SpecialtyClaimPicker` always sends the full set.
- [x] Upcoming appointments by day. Tracked as [issue #418](https://github.com/DocForum/docforum-web/issues/418) — `src/features/doctor-today/components/UpcomingAppointments.tsx`, against core's real `GET /appointments/doctor`.
- [x] Past consultations. Tracked as [issue #419](https://github.com/DocForum/docforum-web/issues/419) — `/doctor/consultations`, against core's real `GET /consultations/doctor`.
