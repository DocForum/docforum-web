Phase W2: a patient can open one referral to see what happened to it
([issue #527](https://github.com/DocForum/docforum-web/issues/527)):
`/patient/referrals/:referralId` shows who referred, to whom, when and the
status, then the outcome. That is the expiry date and reason, the doctor's
withdrawal reason, or a link to the appointment it became. Every row of the
referrals list links to it. The mock API now serves the patient's referrals
(`GET /patients/me/referrals`) with one seeded referral per outcome, and
`GET /referrals/:referralId`.
