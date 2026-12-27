Phase W7: Find unused files and exports with a dead-code check ([issue #464](https://github.com/DocForum/docforum-web/issues/464)).

Added `knip` with a Vite/Vitest/Storybook/Playwright-aware config (`knip.json`) and a
`npm run check:unused` script. It runs in CI as a warn-only report alongside the
contract-drift report. Clearly unused leftovers with no dependents were deleted
(`AccessLogError`, `OrderProgress`, `Upload`, `LocaleSwitcher`, `OrderDetailDocument`,
`stellar.ts`, `stellar-address.ts`, mock handlers, `locale-store`, `states/index.ts`).
Intentional unused modules — admin closures pages/hooks (#217), `AdminMetricsPage`,
`DoctorAvailabilityPage`, `MedicationSchedulePage`, `PrescriptionSourceList`,
`useFulfillment` — are allowlisted with reasons for a maintainer to decide.
