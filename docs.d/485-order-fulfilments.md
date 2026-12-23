---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---
### Order fulfilment records — where each item went (issue #485)

`GET /pharmacy-orders/orders/:orderId/fulfillments?orderType=prescription|lab_order`
returns `{ records }`. Assumed record fields beyond `records`: each record has
`id`, `facilityId`, `facilityName`, `routedAt` and `items` with
`{ orderItemId, name?, status }` (`status` is an item fulfilment status:
`pending`, `partially_dispensed`, `dispensed`, `dispensed_elsewhere` or
`rejected`). Display names are resolved from the order's own items; `name` is
only a fallback, and no catalog request is made per item.

The endpoint is ownership-checked for the signed-in patient session and is
not documented to accept an acting-profile parameter. Until core accepts
`patientProfileId`, the "Where your items are" section is hidden for
dependents; the rest of the order detail still renders.
