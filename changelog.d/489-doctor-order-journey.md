Phase W7: doctor order-issuance journey
([issue #489](https://github.com/DocForum/docforum-web/issues/489)).
`e2e/journeys.spec.ts` now closes a completed visit, issues a two-medication
prescription with a manual price and one catalog-priced lab order, asserts one
POST per write with exactly one price field, then switches to the patient role
through the mock panel and checks both orders in the patient's orders list. The
mock API now maps issued orders into the existing patient-orders shape (and
serves `GET /appointments/:id` for the consultation screen).
