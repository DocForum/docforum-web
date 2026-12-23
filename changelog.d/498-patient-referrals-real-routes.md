Phase W2: patient referrals now use docforum-core's real routes
([issue #498](https://github.com/DocForum/docforum-web/issues/498)). The list
reads `GET /referrals/mine` and renders `groupedByConsultation` as one group
per visit. Accepting opens the shared `SlotPicker` against
`GET /availability/doctors/:id/slots` for the target doctor, then posts
`{ availabilitySlotId }` to `POST /referrals/:id/accept`, which books that slot
in the same transaction. Guardians pass `patientProfileId` on list, accept and
decline. Handles `409` (slot taken / already answered) and `403
GUARDIANSHIP_INACTIVE`; a specialty-only referral with no target doctor yet
says a specialist is being found instead of showing an empty picker. Mock
handlers, fixtures and tests updated.
