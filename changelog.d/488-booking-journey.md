Phase W7: browser journey for patient booking and 409 recovery
([issue #488](https://github.com/DocForum/docforum-web/issues/488)).
`e2e/journeys.spec.ts` now drives symptom search → doctor profile → slot →
intake → booked appointment in "My appointments", and a second test forces the
first `POST /appointments` to return 409 and books a different slot. The mock
API gained `POST /intake` and `POST /appointments` handlers, and the symptom
search result card now links to the doctor profile. `e2e/README.md` no longer
says booking has no screens.
