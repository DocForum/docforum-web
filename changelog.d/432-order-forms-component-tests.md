Phase W7: component test suite for prescription and lab order issuance forms
([issue #432](https://github.com/DocForum/docforum-web/issues/432)).
`src/features/consultation/components/OrderForms.test.tsx` exercises
`PrescriptionForm`, `LabOrderForm` and `OrderErrorAlert` through
`renderWithProviders` and MSW: dynamic medication/test rows, validation
(including the 200-character limits), mutually exclusive `catalogItemCode` vs
BigInt `amountStroops` request bodies, `422 PRICE_ON_REQUEST`, `500` and `403`
unverified-doctor gate responses, plus `jest-axe` accessibility checks for
both forms.
