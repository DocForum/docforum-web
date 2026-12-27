---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---

### Patient referrals against the real routes (issue #498)

`GET /referrals/mine`, `POST /referrals/:id/accept` and `POST
/referrals/:id/decline` are real in docforum-core. The web client sends
`patientProfileId` as a query param on the list and in the body on accept and
decline when a guardian acts for a dependent; accept requires
`{ availabilitySlotId }` and books the appointment with the target doctor in
the same transaction. The one assumed shape left is the entry type inside
`groupedByConsultation`: the client assumes each group is
`{ sourceConsultationId, referrals: PatientReferral[] }`
(`PatientReferralConsultationGroup` in `src/types/models/patient-referrals.ts`),
and falls back to grouping `referrals` by `sourceConsultationId` if the array
is absent or empty. `409` means the slot was taken (`SLOT_TAKEN`) or the
referral was already answered; `403 GUARDIANSHIP_INACTIVE` means the
guardianship has been handed over.
