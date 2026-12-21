---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---
### Catalog console on real specialty and symptom routes (issue #483)

Specialties and symptoms use docforum-core's real admin routes:
`GET/POST /admin/specialties`, `PATCH /admin/specialties/:id`,
`POST /admin/specialties/:id/retire`, `GET/POST /admin/symptoms`,
`PATCH /admin/symptoms/:id` and `PUT /admin/symptoms/:id/specialties`.
Medications and lab tests stay on the assumed generic
`/admin/catalogs/:kind` contract.

Assumed details to reconcile against core:

- `PATCH /admin/symptoms/:id` accepts `{ name?, slug?, active? }`; `active: false`
  retires a symptom and `active: true` unretires it. Specialty slugs are never
  sent on PATCH because core keeps them immutable.
- The current mappings read (`GET /admin/symptoms/:id/specialties`, returning
  `AdminSymptomSpecialtyMapping[]`) is a frontend assumption: the issue names
  only the real `PUT` route. Saving always sends the full replacement set
  `{ mappings: [{ specialtyId, weight }] }`, with integer weights 1–5, so any
  row left out of the request is removed.
- Duplicate name/slug responses are mapped from `409` codes/messages
  (`DUPLICATE_NAME`, `DUPLICATE_SLUG`, or the response text) to the matching
  form field.
