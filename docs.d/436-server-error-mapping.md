---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---
### Server validation error mapping (issue #436)

`mapServerErrors` in `src/utils/form.ts` accepts the assumed docforum-core
`VALIDATION_FAILED` shapes `{ details: [{ field, message }] }`,
`{ errors: [{ field, message }] }`, or a bare array of `{ field, message }`
entries. Entries without both a truthy `field` and `message` are ignored;
unknown bodies map to an empty record. This shape still needs reconciling
against docforum-core's published validation-error contract when it lands.
