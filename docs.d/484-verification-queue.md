---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---
### Verification queues on the real admin queue (issue #484)

Both admin verification consoles read
`GET /admin/doctors/verification-queue?kind=profile|specialty&specialty=&limit=&cursor=`
(oldest first; the console trusts core's order and never re-sorts across
pages). Each queue item carries `queueAgeSeconds` and `isDeactivated`;
deactivated doctors stay listed but approve is disabled. The specialty filter
is sent as `specialty=`.

Specialty decisions use the real
`PATCH /doctors/:doctorProfileId/specialties/:specialtyId/verification` with
`{ status: 'verified' | 'rejected', rejectionReason? }`; a rejection requires
a reason of at most 200 characters. Assumed detail: specialty queue rows are
projected into the existing `SpecialtyClaim` shape (doctor summary, specialty,
credential metadata, `createdAt`/`updatedAt`) so the console can group them by
doctor — reconcile the row fields against core's docs if they differ.

Credential download remains on its assumed route
`GET /admin/specialty-verifications/:claimId/credential`.
