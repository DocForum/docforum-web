Phase W7: reschedule-then-cancel patient journey
([issue #490](https://github.com/DocForum/docforum-web/issues/490)).
`e2e/journeys.spec.ts` now opens an appointment from `/patient/appointments`,
reschedules it through `RescheduleDialog`, checks the new time on the detail
page and list, cancels it through `CancelAppointmentDialog` and checks the
policy copy and cancelled row without a reload; a second case uses the
late-cancellation fixture. Focus returns to the Reschedule trigger after the
inline panel closes, and to the status pill after a cancellation removes the
Cancel trigger. The mock API now serves the assumed atomic reschedule endpoint.
