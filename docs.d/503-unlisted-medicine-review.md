---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---
### Pharmacist review flag on fulfilment queue and verification payloads (issue #503)

`docforum-core` sets `flaggedForPharmacistReview` on prescription items issued
with free-text `drugName` instead of a catalogue `medicationId`. Both
`FulfillmentQueueItem` and `VerifiedOrderSummary` declare
`flaggedForPharmacistReview?: boolean` as optional because existing queue
listing and verification payloads may omit it until every endpoint projects
the flag. When absent, items render normally without the warning badge or
confirmation checkbox.
