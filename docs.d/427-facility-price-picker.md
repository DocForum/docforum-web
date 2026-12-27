---
file: ARCHITECTURE_ESSENTIALS.md
section: Phase W3 — Order issuance via the real `/orders/consultations` endpoints (issue #267)
---
### Phase W3 — Facility price picker (issue #427)

`GET /facilities/:facilityId/prices` is real and returns `{ prices: [...] }`
with every version, scheduled ones included. The picker reads three things into
it (`currentPriceOptions` in `src/features/consultation/pricing.ts`):

- **Assumed:** `catalogItemName` on each row. Core sends only
  `catalogItemCode`, so the code is shown when the name is missing.
- A version with amount `0` means the item is retired. Core writes exactly that
  when a facility retires an item, rejects `0` as a real price, and leaves its
  `retired` flag out of this response.
- Only XLM prices (asset `native` in core) can price an order. An item with no
  XLM price in force is "price on request", which is also core's answer
  (`422 PRICE_ON_REQUEST`).
