---
file: ROADMAP.md
section: Phase W2 — Patient core flow
---
- [x] Referral detail page with its outcome and booked visit. Tracked as [issue #527](https://github.com/DocForum/docforum-web/issues/527) — `src/pages/PatientReferralDetailPage.tsx` at `/patient/referrals/:referralId`, linked from every row of `PatientReferralList`. Shows who referred, to whom, when and the status, then what happened: expired (with its date and reason), withdrawn (with the doctor's reason, as plain text), accepted (with a link to the resulting appointment), declined, or still waiting. Read as the acting-for profile; `404` is a not-found state and `403 GUARDIANSHIP_INACTIVE` the handover notice. Uses docforum-core's `GET /referrals/:referralId` (core#307).
