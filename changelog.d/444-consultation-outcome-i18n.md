Phase W3: the consultation outcome panel and order issuance forms now render in
Spanish ([issue #444](https://github.com/DocForum/docforum-web/issues/444)).
Every visible string in `ConsultationOutcomePanel.tsx` and `OrderForms.tsx`
goes through `t()`, including accessible names, validation errors, status
labels and ICU plurals for medication, test and referral rows. Doctor-entered
notes and medication names are never translated. Adds
`ConsultationOutcomePanel.es.test.tsx` and full `es` catalogue entries.
