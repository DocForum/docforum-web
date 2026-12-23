---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---
### Editing the patient's own profile (issue #416)

Checked against `docforum-core` `5219fc0`. `GET /patients/me` returns the
profile with a strong `ETag: "<version>"`; `PATCH /patients/me` takes
`{ fullName?, dateOfBirth? }` and must echo that ETag in `If-Match`
(`428 IF_MATCH_REQUIRED` without it, `412 VERSION_CONFLICT` when it is stale).

- **`ETag` is not readable cross-origin yet.** Core's CORS setup lists no
  `exposedHeaders`, so a browser on another origin sees no `ETag`. Until core
  exposes it, `src/services/patients-service.ts` builds the same value from the
  body's `version`, which core derives the ETag from.
- **Age rule.** Core refuses a future date of birth but does not check that a
  guardian stays an adult. The web client refuses that itself, with the same
  age of majority as the dependents form.
