Phase W7: a Playwright check that the key screens survive 200 % text size
([issue #453](https://github.com/DocForum/docforum-web/issues/453), WCAG
1.4.4). `e2e/accessibility.spec.ts` now sets
`document.documentElement.style.fontSize = '200%'` before load, on a 1280 px
viewport, and fails when header controls overlap each other or a button, field
label or table cell hides text it cannot fit. It covers login, patient home,
booking (`/patient/search`, the doctor search that starts a booking), the doctor
dashboard, the facility queue and the admin dashboard — this repo has no
`/admin/users` screen, so the admin dashboard stands in for it.

The check runs in the `a11y-light` project only (the `a11y-reduced` run skips
it) so the duplicate does not double CI time. No screen needed a layout fix:
all six pass at 200 %. A route with a known, tracked problem can be added to
`TEXT_SIZE_ALLOWLIST` with the selector and a link in the commit message; the
list is empty today. Visually hidden labels, deliberate `text-overflow:
ellipsis` previews and small clip rectangles are ignored so the check reports
only clipped copy.
