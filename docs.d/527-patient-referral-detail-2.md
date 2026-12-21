---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---
### Patient referral detail (issue #527)

`getReferral(referralId, accessToken, patientProfileId?)` in `src/services/patient-referrals-service.ts` calls docforum-core's real `GET /referrals/:referralId` (core#307), adding `?patientProfileId=` only when a guardian is acting for a dependent. The route and its `status`, `expiredAt`, `expiredReason`, `cancelledReason` and `resultingAppointmentId` fields are core's. **Assumed:** the patient's response carries the same expansions as each item of `GET /patients/me/referrals` (`targetSpecialty`, `referringDoctor`, `targetDoctor`, `appointment`, `referralNote`), typed as `PatientReferral`. A `cancelled` referral is one the referring doctor withdrew. If core returns ids only, the page needs those expansions added or fetched separately.
