# ROADMAP.md — docforum-web

> Update this file on every contribution that starts/completes/blocks an
> item below — same rule as the rest of the org, see `AGENTS.md`.

**Status: Phase W1 complete and connected to a live backend.** The deployed
Pages preview (https://docforum.github.io/docforum-web/) points at
`docforum-core`'s Render deployment; signup/login/reload/logout work
end-to-end. See `ARCHITECTURE_ESSENTIALS.md` "Known gaps against the real
API" for the one documented local-dev cookie caveat.

## Phase W1 — Shell & auth
- [x] Vite app wired up — real `main.tsx`/`App.tsx`, React Router, React
  Query, Zustand. `npm run dev`/`build`/`test` all work (verified).
- [x] API client service layer pointing at `docforum-core`
  (`src/services/api-client.ts`, `auth-service.ts`) — **contract is a
  documented assumption, not confirmed**, since `docforum-core` has no
  implemented routes yet. See `ARCHITECTURE_ESSENTIALS.md` "Known
  assumptions."
- [x] Signup/login screens, corrected to **patient/doctor only** for
  self-serve signup — facility accounts are admin-invited (PRD OQ-2), so
  there is deliberately no facility option in the signup UI. Login works
  for all three roles (facility users just don't self-register). 14 tests
  passing (`npm test`), including one that asserts facility is never
  offered at signup.
- [x] Invite landing + redemption for admins and facility staff. Tracked
  as [issue #81](https://github.com/DocForum/docforum-web/issues/81)
  (High, 200 pts) — `InvitePage` at `/invite?token=` +
  `src/features/invite/`. Validates the token, shows the inviting
  organisation, role and inviter, and creates the account with the
  invite's role (never a form field, never in the request payload) or
  lets an already-signed-in user accept with one click (existing users
  are routed through `/login` and back to the invite via router state).
  Clear expired / revoked / already-used / not-found states. The token
  is read from the URL once and immediately stripped. **Built against
  assumed shapes:** docforum-core#39 (admin invites) and #75 (facility
  staff invites) haven't landed — see `ARCHITECTURE_ESSENTIALS.md`
  "Known assumptions".
- [x] Idle timeout & automatic sign-out for shared devices. Tracked as
  [issue #82](https://github.com/DocForum/docforum-web/issues/82)
  (High, 200 pts) — `src/hooks/idle-timeout.ts` (pure timestamp logic) +
  `src/hooks/useIdleTimeout.ts`, `SessionTimeoutWarning` /
  `SessionTimeoutController` mounted in `Layout`. Timestamp-based
  activity tracking (input, focus, visibility — never
  interval-counting, so throttled background tabs stay correct), a
  warning modal with "Stay signed in", cross-tab `BroadcastChannel`
  coordination, and role-based defaults (patient 30 min, doctor/facility
  15 min, admin 10 min) with a backend value taking precedence when
  served. On timeout: API logout, ALL client state cleared, then
  `/login?reason=idle-timeout` with an explanation. Unsaved form data is
  flagged in the modal via `useUnsavedChangesWarning`. **Built against
  assumed shape:** `GET /auth/session-timeout` (not in docforum-core) —
  see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions".
- [ ] Restore session on reload via `POST /auth/refresh` (single-flight refresh, one retry on `401`, `RequireAuth` waits for boot refresh). Tracked as [issue #9](https://github.com/DocForum/docforum-web/issues/9) (Medium, 150 pts).
- [ ] Not done: any integration test against a real `docforum-core`
  instance. Tracked as [issue #12](https://github.com/DocForum/docforum-web/issues/12) (High, 200 pts) — an end-to-end smoke test against a throwaway `docforum-core` backend.
- [x] ESLint + lint step in CI. Tracked as [issue #11](https://github.com/DocForum/docforum-web/issues/11) (Trivial, 100 pts).
- [x] Deployed as a UI preview to GitHub Pages on every push to `main`
  (`.github/workflows/deploy-pages.yml`) — see `ARCHITECTURE_ESSENTIALS.md`
  "Deployment". Not a production deploy decision for the org; scoped to
  this repo's static frontend only.

## Phase W2 — Patient core flow
**Fully scoped into issues #1–#5, #14, #18–#23, #26–#29, plus the follow-on patient issues #32–#34 and #37.**
- [x] Doctor search (specialty + availability filter). Tracked as [issue #1](https://github.com/DocForum/docforum-web/issues/1) (Medium, 150 pts) — standalone specialty browsing at `/patient/doctors` (`src/features/doctor-search/`) against docforum-core's real `GET /specialties`, `GET /doctors?specialty=` and `GET /availability/doctors/:id/slots`, showing each doctor's next open time and linked from patient navigation. The symptom-driven page (`/patient/search`, `src/features/search/`, issue #30) remains the complementary path.
- [x] Symptom-based doctor search with accessible autocomplete. Tracked as [issue #30](https://github.com/DocForum/docforum-web/issues/30) (High, 200 pts) — WAI-ARIA combobox against `docforum-core`'s controlled symptom vocabulary (docforum-core#60), debounced with in-flight requests cancelled on new keystrokes, "Showing doctors in X and Y" mapping line, availability filter combined with the symptom and kept in the URL, and a no-match state that always offers a way forward.
- [x] Booking + intake form. Tracked as [issue #2](https://github.com/DocForum/docforum-web/issues/2) (High, 200 pts) — `src/features/booking/`, `/patient/book?slotId=&doctorId=`: structured symptom rows (`symptom`/`duration`/`severity`) written to the real `POST /intake`, then the real `POST /appointments`. A `409` is its own state ("that time was just taken", with a link to choose another time), never the generic error path.
- [x] My appointments list. Tracked as [issue #3](https://github.com/DocForum/docforum-web/issues/3) (Trivial, 100 pts) — `/patient/appointments` (`src/features/appointments/components/AppointmentList.tsx`) calls docforum-core's real `GET /appointments/mine`, resolving clinician names from the real public directory; upcoming visits first, with doctor, time, status and an empty state, linked from patient navigation.
- [x] Appointment detail page with an atomic reschedule flow. Tracked as [issue #14](https://github.com/DocForum/docforum-web/issues/14) (High, 200 pts) — `/appointments/:id` plus a same-doctor slot picker; the reschedule write is an assumed contract against `docforum-core` issue #55 (open), the reads are real.
- [x] Referral accept/decline screen. Tracked as [issue #4](https://github.com/DocForum/docforum-web/issues/4) (Medium, 150 pts) — `src/features/referrals/components/PatientReferralList.tsx`, `PatientReferralsPage` at `/patient/referrals`. Pending referrals are listed before already-answered ones; accepting asks for confirmation, then reports the appointment docforum-core created (with a link to any remaining intake) instead of a bare status flip, and declining says the referring doctor will be told. `409`/`404` are shown as "someone already answered this referral". Now uses the real `GET /referrals/mine` (grouped by visit), `POST /referrals/:id/accept` with a chosen slot (`{availabilitySlotId}`) and `POST /referrals/:id/decline`, including guardian `patientProfileId` and `409`/`403 GUARDIANSHIP_INACTIVE` handling ([issue #498](https://github.com/DocForum/docforum-web/issues/498)); the `groupedByConsultation` entry shape is still assumed — see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions".
- [x] Orders list + facility-selection screen. Tracked as [issue #5](https://github.com/DocForum/docforum-web/issues/5) (Medium, 150 pts) — `src/features/orders/`, `OrdersPage` at `/patient/orders`. Lists every current prescription/lab order with superseded-version history derived from the supersedes chain (never "first record wins"), and lets the patient choose a fulfilling facility from only the capability-matched options docforum-core returns. Built against an assumed contract; see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W2".
- [x] Order detail with verifiable QR code and print-friendly view. Tracked as [issue #25](https://github.com/DocForum/docforum-web/issues/25) (High, 200 pts) — **implemented**: `src/features/orders/`, `src/pages/OrderDetailPage.tsx`, routed at `/patient/orders/:orderId`. Built against an assumed `GET /orders/:id` + `GET /orders/mine` contract (docforum-core issue #71). See `ARCHITECTURE_ESSENTIALS.md` "Known assumptions".
- [x] Health profile editor: allergies, conditions and current medications. Tracked as [issue #18](https://github.com/DocForum/docforum-web/issues/18) (High, 200 pts) — assumed contract against `docforum-core` issue #59.
- [x] Dependents management for guardians. Tracked as [issue #19](https://github.com/DocForum/docforum-web/issues/19) (High, 200 pts) — assumed contract against `docforum-core` issue #42.
- [x] Acting-for profile switcher: book and view records on behalf of a dependent. Tracked as [issue #20](https://github.com/DocForum/docforum-web/issues/20) (High, 200 pts) — client-only UI state (Zustand), threads `patientProfileId` through API calls and query keys.
- [x] Guardian consent and age-of-majority handover screens. Tracked as [issue #21](https://github.com/DocForum/docforum-web/issues/21) (High, 200 pts) — assumed contract against `docforum-core` issue #42.
- [x] Message attachments: upload with progress, preview and secure download. Tracked as [issue #23](https://github.com/DocForum/docforum-web/issues/23) (High, 200 pts) — assumed contract against `docforum-core` issues #61/#62. Includes a minimal shared thread shell (`MessageThread`) so the attachment composer/preview have a real home; the full thread UX (optimistic send, live updates, pagination states) remains [issue #22](https://github.com/DocForum/docforum-web/issues/22).
- [x] Download my data: request, track and fetch a data export. Tracked as [issue #26](https://github.com/DocForum/docforum-web/issues/26) (High, 200 pts) — calls `docforum-core`'s real `POST/GET /patients/me/export` endpoints ([#259](https://github.com/DocForum/docforum-web/issues/259)).
- [x] Account deletion flow with clear retention explanation. Tracked as [issue #27](https://github.com/DocForum/docforum-web/issues/27) (High, 200 pts) — calls `docforum-core`'s real `DELETE /patients/me` (`204`), with wrong-password field errors ([#260](https://github.com/DocForum/docforum-web/issues/260)).
- [x] Care thread timeline: one view from booking to results. Tracked as [issue #28](https://github.com/DocForum/docforum-web/issues/28) (High, 200 pts).
- [x] Facility finder with a map and distance-sorted results. Tracked as [issue #29](https://github.com/DocForum/docforum-web/issues/29) (High, 200 pts) — assumed contract against `docforum-core` issue #74.


- [x] Patient home as a care hub: action-first dashboard ranking what needs
  attention now. Tracked as [issue #33](https://github.com/DocForum/docforum-web/issues/33) (High, 200 pts) — no new backend contract; aggregates the
  dependents and health-profile endpoints above. Its "Coming up" section is fed
  by the appointment cards below, which read `docforum-core`'s real
  `GET /appointments/mine`; a dedicated appointments list screen
  ([issue #3](https://github.com/DocForum/docforum-web/issues/3)) is still open.
- [x] Check-in and live queue position on appointment day. Tracked as [issue #32](https://github.com/DocForum/docforum-web/issues/32) (High, 200 pts) — the visit itself comes from `docforum-core`'s real `GET /appointments/mine`; the queue, check-in and its window are an assumed contract against `docforum-core` issue #129, which has not landed.
- [x] 'Who viewed my records' access log. Tracked as [issue #34](https://github.com/DocForum/docforum-web/issues/34) (High, 200 pts) — assumed contract against `docforum-core` issue #45 (PHI read-access log), which has not landed.
- [x] Payment history and receipts for patients. Tracked as [issue #37](https://github.com/DocForum/docforum-web/issues/37) (High, 200 pts) — `PaymentIntent` mirrors `docforum-core`'s real Phase 5.5 shape (`amountStroops`/`escrowId` arrive as strings and are formatted with BigInt, never through `Number`). Payment detail issue #272 uses real `GET /payments/intents/:id`, seeds from history cache, and maps 404 to "payment not found"; the list contract remains scoped to issue #90.
- [x] Confirm receipt or report a problem with a fulfilled order. Tracked as [issue #35](https://github.com/DocForum/docforum-web/issues/35) (High, 200 pts) — `src/features/orders/components/OrderConfirmPanel.tsx` with confirm and dispute flows, deadline display, and window-expired state. Shows on fulfilled orders and in the dashboard "Action needed" section. Built against assumed API contracts (see ARCHITECTURE_ESSENTIALS.md "Known assumptions").
- [x] Structured intake with an in-memory autosaved draft. Tracked as [issue #36](https://github.com/DocForum/docforum-web/issues/36) — `src/features/booking/`, `/patient/appointments/:appointmentId/intake`. Answers autosave per slot for the tab session (never browser storage), survive route changes and failed submits, and are cleared only on success. Leaving with unsent answers is guarded, and a slot that expired mid-typing (`409`/`404`) keeps the draft and explains what happened.
- [x] Waitlist with time-boxed slot offers. Tracked as [issue #16](https://github.com/DocForum/docforum-web/issues/16) — `src/features/waitlist/`, `/patient/waitlist` plus a "Join waitlist" action on every doctor search result and on the no-match state. Offers are shown in a banner on the patient dashboard and accept or decline against the server's clock (not the device's); the preferred window can be edited with `expectedUpdatedAt` conflict handling, and leaving asks for confirmation. Built against an assumed contract; see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions".
- [x] Full consultation thread: optimistic send, live updates and pagination. Tracked as [issue #22](https://github.com/DocForum/docforum-web/issues/22) — `MessageThread` appends a sent message immediately with sending/failed states, retry and discard; refreshes on `message.created` server events with a 30-second poll fallback; loads older pages without disturbing visible history; renders message text with safe links and never as HTML; keeps a per-thread in-memory draft; and keeps a closed thread readable while explaining why the composer is gone.
- [x] Doctor profile page with a week-view availability calendar. Tracked as
  [issue #13](https://github.com/DocForum/docforum-web/issues/13) (High,
  200 pts) — `/doctors/:doctorId` (`src/features/doctor-search/`) shows the
  doctor's name, verified specialties and a keyboard-navigable week grid of
  open slots with previous/next-week navigation. Selecting a slot hands off to
  `/patient/book` with that slot preselected. Times render in the patient's
  zone; the doctor's zone is labelled when the API supplies it. Empty weeks
  name the next available time.
- [x] Appointment cancellation flow with policy-aware messaging. Tracked as [issue #15](https://github.com/DocForum/docforum-web/issues/15) (High, 200 pts) — `src/features/appointments/cancellation.ts` and `CancelAppointmentDialog` on `/appointments/:id`. The dialog reads the per-appointment policy from the API, so the copy before and after the cutoff is the backend's own: whether the slot is released, whether it counts as a late cancellation, and what happens to the referral behind a referral-origin visit. Cancelling stays available after the cutoff rather than failing with a generic error. Accessible dialog (focus trap, Escape, labelled), reason required, double-submit guard, and the detail plus every appointment list refresh on success; a `409`/`422` is explained without pretending the appointment changed. **Built against assumed shapes:** docforum-core#56 hasn't landed — see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions".
- [x] Lab results viewer with abnormal-value highlighting. Tracked as [issue #24](https://github.com/DocForum/docforum-web/issues/24) (High, 200 pts) — `src/features/results/lab/`, `/patient/results` and `/patient/results/:resultId`. The list shows test, facility, date, status and flag; the detail adds the plain-language summary, a flag explanation, an accessible values table with flagged rows marked, and what happens next for abnormal/critical results (doctor notified, acknowledgement state) instead of alarming raw text. Pending results have no file; held results withhold both values and file until a doctor reviews them, as the backend decides. PDFs and images open in a lazy in-app viewer fetched as an authenticated blob (no third-party viewer, no token in a URL) and can be downloaded. **Built against assumed shapes:** docforum-core#72 hasn't landed — see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions".
- [x] Follow-up requests: see and book follow-ups your doctor asked for. Tracked as [issue #31](https://github.com/DocForum/docforum-web/issues/31): patient dashboard cards show the doctor's note and suggested window; booking offers only that doctor's slots inside the window, uses the follow-up booking endpoint, and explains that the existing intake is carried over. Expired requests remain visible with a path to find another appointment.

## Phase W3 — Doctor core flow
**Fully scoped into issues #6–#7, with #45–#49 added as doctor core-flow features.**
- [x] Today's appointments / intake view. Tracked as [issue #6](https://github.com/DocForum/docforum-web/issues/6) (Medium, 150 pts) — `src/features/doctor-today/`, `TodayAppointments` on the doctor dashboard. Lists today's appointments in start-time order and expands each row to the patient's structured intake (lazy-loaded per appointment, with a "no intake submitted" state and doctor-scoped privacy note). Built against an assumed intake contract; see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W3".
- [x] Consultation screen (notes, outcome, referral/order issuance). Tracked as [issue #7](https://github.com/DocForum/docforum-web/issues/7) (High, 200 pts) — `src/features/consultation/` now includes `ConsultationOutcomePanel` under the note editor: outcome (`resolved`/`referred`/`follow_up_needed`), conditional referral targets or follow-up days, and an optional prescription/lab order issued in the same submission. Closing the visit uses `POST /orders/consultations` (#267); multi-target referrals (#266) use `POST /consultations/:consultationId/referrals`, show resolved doctors, and prevent self-referral and atomic duplicate/loop failures, while orders go through the real `/orders/consultations/:id/...` endpoints with partial-success handling.
- [x] Doctor live queue: start and complete visits, running delay with manual override and undo window. Tracked as [issue #49](https://github.com/DocForum/docforum-web/issues/49) (High, 200 pts) — `src/features/queue/`, `QueuePanel`, optimistic start/complete with a 4s undo toast; appointment reads and visit mutations use docforum-core's `GET /appointments/doctor/today` and `PATCH /appointments/:appointmentId/{start,complete}` contract, with conflicts rolling back and refreshing.
- [x] Doctor messages inbox across all patient threads. Tracked as [issue #47](https://github.com/DocForum/docforum-web/issues/47) (High, 200 pts) — `src/features/messaging/`, `DoctorInbox`, `UnreadBadge`, unread counts, truncated PHI previews, oldest-unanswered-first sorting, filters, pagination.
- [x] Doctor command palette and keyboard shortcuts. Tracked as [issue #46](https://github.com/DocForum/docforum-web/issues/46) (High, 200 pts) — `src/components/CommandPalette.tsx`, `src/hooks/useKeyboardShortcuts.ts`, shortcuts help dialog, input suppression.
- [x] Doctor practice insights: utilisation, no-shows and turnaround. Tracked as [issue #50](https://github.com/DocForum/docforum-web/issues/50) (High, 200 pts) — `src/features/insights/`, `DoctorPracticeInsightsPage`, slot utilisation by week, no-show/late-cancel rates, referral turnaround, message response time; charts with accessible table alternatives; date range selector; small-sample caveats; doctor-only data (no peer comparisons).
- [x] Mark a visit as no-show or cancel it from the doctor's day. Tracked as [issue #264](https://github.com/DocForum/docforum-web/issues/264) (High, 200 pts) — `src/features/doctor-today/`, `TodayAppointments` on the dashboard plus a "Still expected" section in `QueuePanel`. Both actions confirm in an accessible dialog that names the patient, explain the linked referral's fate (back to pending, or expired after repeated no-shows), call `PATCH /appointments/:id/status`, and refresh today's list, the live queue and insights. No-show is withheld until the appointment's start time; `409` says the visit is no longer scheduled and refreshes the list.
- [x] "Referrals I've sent" for doctors, including expired and loop-flagged
  ones. Tracked as [issue #265](https://github.com/DocForum/docforum-web/issues/265):
  `src/features/referrals/`, `DoctorReferralsPage` at `/doctor/referrals`
  (Received/Sent tabs). Reads `GET /referrals/created`, shows target
  doctor/specialty, status, age, expired-after-no-shows and loop-flagged
  badges, newest needing attention first, and links to the existing referral
  detail. Assumed target-name expansions are recorded in
  `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W3".
- [x] Issue prescriptions and lab orders through the real `/orders/consultations/:id` endpoints. Tracked as [issue #267](https://github.com/DocForum/docforum-web/issues/267) (High, 200 pts) — `src/features/consultation/`, `ConsultationOutcomePanel` on `/doctor/consultation/:appointmentId`. Closing the visit creates the consultation (`POST /orders/consultations`), then a Prescription tab issues one or more medications (dose, frequency, duration) and a Lab order tab issues one or more tests (urgency, optional clinical instructions), each priced from a facility catalog code or a manual XLM amount converted to stroops and sent to a `GET /facilities/eligible` facility of the right type. Issued orders show their payment intent and full detail inline with an append-only notice. The verified-profile gate is shown up front and explained on `403` with a link to `/doctor/verification`.

## Phase W4 — Facility core flow
**Fully scoped into issues #8, #51, #52, #53, and #54.**
- [x] Facility staff accounts: invite, list and remove. Tracked as [issue #51](https://github.com/DocForum/docforum-web/issues/51) (High, 200 pts) — `src/features/facility-team/`, `FacilityTeamPage`, owner staff invite by email with fixed roles, pending invites with resend/revoke, member removal with backend session revocation and last-owner protection, read-only staff view, and fulfillment queue action attribution (PRD §7).
- [x] Scan-to-verify orders with the device camera. Tracked as [issue #52](https://github.com/DocForum/docforum-web/issues/52) (High, 200 pts) — `src/features/order-verify/`, `OrderVerifyPage` (`/facility/verify`), camera QR scanning via BarcodeDetector API with JS fallback, verified order states (`valid`, `superseded`, `expired`, `fulfilled`, `not_eligible`), instant jump into fulfillment queue, manual token entry fallback, camera permission and stream teardown, and 429 rate limit error handling.
- [x] Facility payout ledger with per-order escrow status and terms. Tracked as [issue #53](https://github.com/DocForum/docforum-web/issues/53) (High, 200 pts) — `src/features/payments/`, `FacilityPaymentsPage` (`/facility/payments`), the real `GET /payments/facility/ledger` (`#271`) with server-side status/date filters, cursor pagination and lifecycle totals, BigInt-safe amount formatting for Stellar stroops across assets (XLM vs USDC), refund deadlines with approaching warnings (< 48h), and Stellar Expert testnet transaction explorer links. No patient names or client-side totals.
- [x] API keys and webhooks management for facility system integrations. Tracked as [issue #55](https://github.com/DocForum/docforum-web/issues/55) (High, 200 pts) — `src/features/integrations/`, `FacilityIntegrationsPage` (`/facility/integrations`). API keys list/prefix/created/last-used, create with a one-time secret (copy + warning, dropped from the mutation cache and DOM on close), revoke; webhook endpoints with URL/events, one-time HMAC signing secret, send-test and recent deliveries with status/redelivery; owner-only. Built against assumed contracts for `docforum-core`#125/#126 — see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W4".
- [x] Fulfillment queue. Tracked as [issue #8](https://github.com/DocForum/docforum-web/issues/8) (Medium, 150 pts) — `src/features/facility-queue/`, `FacilityQueuePanel` on `/facility`. Live queue with all/needs-action/done filters, status transitions (`pending` → `in_progress` → `fulfilled`/`rejected`), terminal-item protection, and staff attribution retained from #51.
- [x] Mark fulfilled/rejected, attach lab result. Folded into issue #8 above — real record/item PATCH calls to `PATCH /pharmacy-orders/fulfillments/...` (`#269`; `fulfilled` is server-derived and never sent), and raw-body upload for lab orders (PDF/JPEG/PNG, 10 MB max) through issue #268's create-once `POST /orders/lab-orders/:id/result` path, with magic-byte validation, upload progress, and code-specific 413/415/409/503 handling; no URL field and no provider-specific storage fields. Assumed queue-listing and upload caveats recorded in `ARCHITECTURE_ESSENTIALS.md`.
- [x] Partial fulfilment: dispense some items and route the rest elsewhere. Tracked as [issue #54](https://github.com/DocForum/docforum-web/issues/54) (High, 200 pts) — `src/features/fulfillment/` and `src/features/orders/`, item-level quantities on the facility queue with per-item dispense/reject, derived `partially_fulfilled` order badges, patient order list (`/patient/orders`) and detail (`/patient/orders/:orderId`), "Get remaining items elsewhere" routing with eligible-facility picker, dispensed-elsewhere items clearly blocked/disabled, issue #263's `POST /pharmacy-orders/fulfillments` for full and partial routing with 400/409 handling and fresh-order recovery, and backend-supplied payment-release rules shown verbatim (no client-side release calculation; pending docforum-core#73).

## Phase W5 — Payments UI
**Built — `docforum-core` Phase 5.5 shipped for real (custodial v1, its docs/adr/0004), so the two-layer blocker (escrow-escrow SDK → docforum-core → here) cleared.** Every call from this repo goes through `docforum-core`'s real API — hard rule 1 (no direct Stellar calls here) held throughout.
- [x] Wallet link screen (calls `docforum-core` API only, per
  `ARCHITECTURE_ESSENTIALS.md` hard rule 1 — no direct Stellar calls
  here). `src/features/payments/components/WalletLinkForm.tsx`, wired
  into `FacilityDashboardPage` — a facility links the Stellar address
  `docforum-core` pays out to.
- [ ] Patient wallet connection with SEP-10 verification and privacy notice.
  Tracked as [issue #58](https://github.com/DocForum/docforum-web/issues/58),
  blocked until `docforum-core` delivers the SEP-10 and verified wallet-link
  contracts in [#77](https://github.com/DocForum/docforum-core/issues/77) and
  [#78](https://github.com/DocForum/docforum-core/issues/78). No frontend
  endpoint or wallet-verification shape is assumed before those dependencies
  are implemented.
- [x] Payment/escrow status display — not literally "on orders" (Phase
  4's `Prescription`/`LabOrder` don't exist yet, same reason
  `docforum-core`'s `PaymentIntent.orderId` stays opaque), but a real,
  functioning admin console instead: `AdminDashboardPage` at `/admin`
  (new route, `admin`-role-gated) lets an admin create a `PaymentIntent`
  and drive it through fund → release/refund, showing live status,
  on-chain escrow id, and transaction hash — every click a real API
  call to `docforum-core`, which makes a real Stellar testnet
  transaction underneath. Admin accounts are seeded/invited, not
  self-serve (PRD OQ-2, same as facility) — this page is real once such
  a session exists, same caveat as the facility dashboard already had.
- [x] Payment status panel on patient orders (custodial mode). Tracked as [issue #61](https://github.com/DocForum/docforum-web/issues/61) (High, 200 pts) — patient order detail page `/patient/orders/:orderId` (`src/pages/OrderDetailPage.tsx`, linked from #5's orders list) with a payment panel (`src/features/payments/components/OrderPaymentPanel.tsx`) showing the intent's status in plain language with a timeline for all five states (created/not funded, escrowed/held, released, refunded, failed → contact support). The panel hides entirely when the order has no payment intent; a failed payment lookup degrades to a quiet note instead of breaking the page. Reuses issue #5's `PatientOrder` shape and the shared patient-payment helpers — `status.ts` copy, `stroops.ts` BigInt-safe amounts, `explorer.ts` links — so the wording matches the payment history screens; admin/console-only fields (facilityId, patientProfileId, escrowId, sorobanContractId) are never rendered. **Built against assumed contracts** (order detail + order→intent lookup) pending docforum-core#85 — see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Patient order detail & payment panel".
- [x] Pay with wallet: prepare → sign → submit, including the expired-transaction case. Tracked as [issue #59](https://github.com/DocForum/docforum-web/issues/59) (High, 200 pts): `src/features/payments/` (`wallet.ts`, `wallet-pay.ts`, `hooks/usePayWithWallet.ts`, `components/PayWithWallet.tsx` + `OrderWalletPayPanel.tsx` on the order card — named apart from #61's `OrderPaymentPanel`, and reusing #61's order→intent lookup so both panels share one assumed contract). Stepper UI with preparing / waiting-for-your-wallet / submitting / confirming / confirmed states; an expired prepared transaction is a normal branch that re-prepares in one tap without leaving the panel, and a wallet refusal returns to the start with no error styling. The browser only relays XDR: docforum-core prepares it, the patient's wallet signs it, docforum-core submits it (hard rule 1 — no SDK imports, no network URLs, boundary check green). Feature-flagged **off by default** (`VITE_PAY_WITH_WALLET`, ADR 0005 "an option, not the default"). **Built against assumed shapes:** docforum-core#80 (prepare) and #81 (submit) haven't landed; the wallet bridge detects an injected extension instead of a wallet kit (issue #58 is parked on core#77/#78). See `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W5".
- [ ] Link transaction hashes/escrows to the Stellar testnet explorer. Tracked as [issue #10](https://github.com/DocForum/docforum-web/issues/10) (Trivial, 100 pts). The helper this needs now exists — `src/features/payments/explorer.ts`, used by the patient receipt built for [issue #37](https://github.com/DocForum/docforum-web/issues/37) under Phase W2 and by the order payment panel (#61) — but the admin console does not link out yet, so this stays open.
- [x] Filter patient payment history by status and date range with in-memory CSV export. Tracked as [issue #277](https://github.com/DocForum/docforum-web/issues/277): `src/pages/PaymentHistoryPage.tsx`, `src/features/payments/csv.ts`, `src/services/payment-history-service.ts`. Filters (`status`, `from`, `to`) sync to the URL via `useTableUrlState` and reset pagination on change; multi-page in-memory CSV export pages through filtered results with progress reporting, BigInt stroop amount formatting without float conversion, formula injection prevention, and explorer links.
- [x] Warn facilities when payouts are blocked by a missing wallet or
  trustline. Tracked as [issue #279](https://github.com/DocForum/docforum-web/issues/279):
  persistent, actionable banner on the facility dashboard and payouts page,
  derived from the wallet-link query plus docforum-core's
  `FACILITY_WALLET_NOT_LINKED` / `PAYEE_TRUSTLINE_MISSING` responses, with
  trustline guidance for non-technical staff. Clears once the link is
  confirmed; no Stellar calls from the browser (hard rule 1).

## Phase W6 — Admin console
Admin-only screens beyond payments. Everything goes through `docforum-core`'s admin API; admin accounts stay seeded/invited (PRD OQ-2).
- [x] Audit and access log viewer. Tracked as [issue #71](https://github.com/DocForum/docforum-web/issues/71) (High, 200 pts) — `src/features/admin-audit/`, `AdminAuditPage` at `/admin/audit`. Two tabs: state-change events against `docforum-core`'s real `GET /admin/audit-events` (docforum-core#43), and PHI access logs against an assumed `GET /admin/access-logs` (docforum-core#45, still open — the tab says so on a `404`). Entity type/id, actor, action and date-range filters plus the page cursor all live in the URL; one 50-row page per request; entity links where an admin view exists (payment intents → `/admin?intent=`); client-side CSV export of the page on screen. The action filter is client-side within the loaded page, because the backend rejects an `action` parameter — a `docforum-core` API gap, see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W6".
- [x] Stuck referrals console: reassign or cancel with a reason. Tracked as [issue #72](https://github.com/DocForum/docforum-web/issues/72) (High, 200 pts): `src/features/admin-referrals/`, `AdminReferralsPage` at `/admin/referrals`. Pending referrals past a 1/2/3/7-day threshold are listed oldest first with age, target specialty and stuck reason (no doctor, doctor inactive, loop flagged); loop-flagged referrals show their chain with the returning hop marked. Reassign offers only verified doctors in the target specialty (re-checked client-side, excluding the current and referring doctor) with 7-day availability; cancel tells the admin docforum-core notifies the patient. Both require a reason and send `expectedUpdatedAt`, so concurrent actions come back as conflicts and the queue refreshes. **Built against assumed shapes:** docforum-core#68 (admin referral operations) and #65 (loop chain) haven't landed. See `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W6".
- [x] System health page: readiness, background jobs and recent failures. Tracked as [issue #73](https://github.com/DocForum/docforum-web/issues/73) (High, 200 pts): `src/features/admin-system/`, `AdminSystemPage` at `/admin/system`. Overview tiles answer "is it broken?" at a glance (API readiness, background jobs, outbox dead letters), backed by a readiness-check list (required vs optional, so a Stellar RPC outage shows as degraded, not down), one card per job with last success, last failure, next run and an overdue flag for stalled jobs, and a recent-failures list with error messages. "Run now" asks for confirmation (Cancel focused) and shows docforum-core's result in the dialog: finished with item count, failed with the error, still running, already running elsewhere (`409`), or unconfirmed after a network failure. Everything refreshes every 30 s while the tab is visible and catches up when it's shown again; each source fails on its own, a failed poll never leaves a stale "Ready" on screen, and slow readiness answers are flagged as likely cold starts. Readiness and jobs remain assumed; the outbox tile uses `GET /admin/outbox/dead-letters` and lists recent dead letters. See `ARCHITECTURE_ESSENTIALS.md` "Phase W6 — System health".
- [x] Feature flags console. Tracked as [issue #74](https://github.com/DocForum/docforum-web/issues/74) (High, 200 pts): `src/features/admin-flags/`, `AdminFlagsPage` at `/admin/flags`. Lists every flag with its state (on, rolling out, off), type, rollout percentage, role targeting and allowlist size, a plain-language "who it reaches" line, and who changed it last and when, taken from the audit trail. Search (key and description), state and type filters live in the URL. The switch and the edit dialog both go through a review step that shows each changed field before and after, the audience before and after, and the last change; turning a flag off is called out. Percentages must be whole numbers from 0 to 100, and allowlist entries must be user ids. Saves are optimistic. A failed save rolls back only that flag, never another save in flight, and the list refetches. `expectedUpdatedAt` turns concurrent edits into conflicts, and the dialog notices when the flag changes under it. **Built against assumed shapes:** docforum-core#132 hasn't landed. See `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W6".
- [x] Closure calendar management. Tracked as new issue (High, 200 pts): `src/features/admin-closures/`, admin closures page at `/admin/closures`. Admins can create and edit closures with a preview of affected booked appointments before saving. After saving, an affected-appointments report shows links to contact patients inside the closure period. All-day closures respect the correct time zone. Deleting a closure explains that removed slots are not recreated.
- [x] Fulfilment disputes queue for admins. Tracked as [issue #76](https://github.com/DocForum/docforum-web/issues/76) (High, 200 pts): `src/features/admin-disputes/`, `AdminDisputesPage` at `/admin/disputes` and `AdminDisputeDetailPage` at `/admin/disputes/:id`. Open disputes are listed oldest first with order, facility, patient, age and the escrow amount blocked, across cursor pages. The detail shows the patient's report, the facility's proof and reference, a display-only timeline, and the held payment. Attachments are opened only through a signed URL minted per click (never cached or stored); a missing proof is called out before the admin can rule for the facility. Resolving asks for notes (10–500 chars) and an explicit final-confirmation checkbox, shows the exact payment consequence first (release/refund the held amount, or "no money moves" if escrow already settled), sends `expectedUpdatedAt`, and handles `409`/`404` conflicts by closing and reloading, `422` by staying open with the server's message, and network failures as unconfirmed so a final action is never blindly retried. Admin nav and dashboard link to it. **Built against assumed shapes:** docforum-core#76 hasn't landed. See `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W6".
- [x] Catalog management. Tracked as [issue #67](https://github.com/DocForum/docforum-web/issues/67) (High, 200 pts): `/admin/catalogs` provides searchable, paginated specialties, symptoms, medications and lab-test tables with create, edit and soft-retire actions, plus a symptom-to-specialty weight editor. Retirement checks and displays usage before confirmation and explains that existing records retain snapshots; slug edits warn that links may break. **Built against provisional API shapes** pending docforum-core #23, #60, #69 and #70; see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Catalog management". Added per-tab catalog query coverage.
- [x] Per-specialty verification review: specialty claims queue. Tracked as [issue #65](https://github.com/DocForum/docforum-web/issues/65) (High, 200 pts): `src/features/admin-verification/`, `AdminVerificationPage` at `/admin/verification` (admin-guarded — distinct from the doctor verification queue above, which decides a doctor account; this one decides each claimed doctor↔specialty pair, PRD §8.1.5). Pending doctor↔specialty claims are grouped by doctor, each shown with its supporting credential (file name, type, size, upload date, viewed via blob URL so no bearer token lands in a link href) or flagged loudly when no document was attached. Approve/reject per claim in one dialog — a rejection **requires** a 10–500 character reason written for the doctor ("what to fix or resubmit"), an approval takes an optional audit note; no bulk actions, per the issue. Specialty and claim-age filters are server-side and synced to the URL. `expectedUpdatedAt` turns concurrent reviews into conflicts (`409`/`404` close and refresh, `400`/`422` keep the dialog open), retries after network failure are safe, and decisions link to the claim's audit trail. Admin nav ("Specialty claims") and the dashboard link to it; dev-mock fixtures/handlers cover the queue, filters, decisions and credential bytes. **Built against assumed shapes:** docforum-core#51 hasn't landed (plus docforum-core#23's specialty catalog for the dropdown). See `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W6".
- [x] Doctor verification review queue. Tracked as [issue #64](https://github.com/DocForum/docforum-web/issues/64) (High, 200 pts): `src/features/admin-verification/`, `AdminVerificationsPage` at `/admin/verifications` and `AdminVerificationDetailPage` at `/admin/verifications/:doctorProfileId` (both admin-guarded). Pending doctors are listed oldest first with submitted date, age badge (3-day/week escalation) and document count; the detail shows the profile, credential documents opened only through a per-click short-lived signed URL, and the decision history projected from docforum-core's **real** audit trail (`doctor.verification_status_changed` events, core#43). Approve/reject both require a 10–500 character reason, send `expectedUpdatedAt`, and handle `409`/`404` (another admin decided) by closing and reloading the record, `400`/`422` by staying open with the server's message; a decided doctor drops out of the pending queue on refresh. The decision goes through the **real** `PATCH /doctors/:id/verification`. Admin nav and dashboard link to it; dev-mock fixtures/handlers cover the queue, detail, documents and decisions. **Built against assumed shapes:** the queue/detail/signed-url endpoints (credential storage is core#52) — see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W6".
- [x] Clear a user's login lockout after repeated failed sign-ins. Tracked as
  [issue #275](https://github.com/DocForum/docforum-web/issues/275):
  `src/features/admin-system/components/LoginLockoutsPanel.tsx` on
  `/admin/system`, email validation and confirmation before sending the real
  `POST /auth/login-attempts/clear`; reports only the number of throttle
  buckets cleared, never whether an account exists.
- [x] Admin operations overview dashboard. Tracked as [issue #68](https://github.com/DocForum/docforum-web/issues/68) (High, 200 pts) — `/admin` is now a "what needs attention" board (`src/features/admin-overview/`): one card per queue (verifications, stuck referrals, unrouted orders, stuck payments, failed jobs, disputes) with the count, the age of the oldest item and a drill-down link. A section the backend reports as unavailable renders muted with its reason, never an error page; the whole endpoint missing (`404`/`501`) keeps the individual console links and says so. Refreshes every minute while the tab is visible and catches up on focus. The payments console moved unchanged to `/admin/payments/console`, and audit/dispute links that used `/admin?intent=` were updated. **Built against assumed shape:** docforum-core#123 hasn't landed — see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions".
- [x] Success metrics dashboard (PRD §10). Tracked as [issue #69](https://github.com/DocForum/docforum-web/issues/69): `/admin/metrics` shows the two currently available aggregate metrics with accessible chart and table views, definitions, local-time date boundaries and small-cell suppression. Metrics without approved instrumentation are explicitly marked not yet available.
- [x] Admin user management: search, deactivate, reactivate and invite admins. Tracked as [issue #70](https://github.com/DocForum/docforum-web/issues/70) (High, 200 pts) — `src/features/admin-users/`, `AdminUsersPage` at `/admin/users`. Search by email or name, role and status filters and pagination live in the URL; invalid link values are dropped with a notice. The detail dialog shows role, status, live session count and timestamps, and deactivation requires a 10–500 character reason (written for the audit trail) with an explicit second confirmation. The **last-active-admin** conflict is its own explanation ("invite or reactivate another admin first"), not a generic error. Pending admin invites can be sent, listed and revoked, with an inline confirm before revoking. Lists show only the details needed to identify an account. **Built against assumed shapes:** docforum-core#39 hasn't landed — see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions".

## Phase W7 — Platform quality: reliability, accessibility, performance, testing
- [x] Search across a user's loaded appointments, orders, results and message threads (issue #126): `src/features/search-records/` builds an in-memory index from only the active acting-for profile's care-thread cache or the signed-in doctor's appointment/message caches. The header search groups keyboard-navigable results and links to the corresponding record views; logout clears React Query data and profile changes discard the active query/index. `createRecordIndex` is the replacement seam for a future authenticated backend search service; no new API contract is assumed.
- [x] **PR malware scan** — `.github/workflows/pr-malware-scan.yml` + `.github/scripts/pr-malware-scan.cjs`, on every PR push. Flags editor/devcontainer autorun tasks, npm install hooks, typosquatted packages and Actions, non-registry dependency sources, payloads disguised as fonts/images, base64/whitespace obfuscation, exfiltration endpoints, reverse shells and miners. HIGH findings fail the `Malware scan` check, label the PR `security-review` and @mention the author; one comment per PR, updated in place. Reads the PR as data only (never checks out or runs it). Added 2026-10-20 after a VS Code autorun payload (escrow #163) and a typosquatted action (escrow #176). Manual backfill (Actions → PR malware scan → Run workflow, `prs: all`) scans PRs opened before the scanner and records a `Malware scan` commit status, which satisfies the required check.
- [x] Automated accessibility checks in CI (axe + Playwright). Tracked as [issue #91](https://github.com/DocForum/docforum-web/issues/91). Every concrete route is scanned in light and reduced-motion modes. Shared heading, labeling and contrast defects found by the first scan were fixed, leaving an empty exact-match, issue-linked allowlist. CI uploads the HTML report.
- [x] Visual regression testing with Playwright screenshots. Tracked as [issue #92](https://github.com/DocForum/docforum-web/issues/92). Eight key screens have committed desktop/mobile baselines, deterministic fake data and local fonts; CI runs in a pinned Playwright Noble container and uploads diffs. `e2e/README.md` documents updates.
- [ ] Patient journeys with mocked API. Tracked as [issue #93](https://github.com/DocForum/docforum-web/issues/93). Care history, facility discovery, a one-time network failure with retry, forced errors, cold-start latency, booking with 409 recovery, and reschedule-then-cancel with the late-cancellation policy are covered.
- [ ] Doctor, facility and admin journeys with mocked API. Tracked as [issue #94](https://github.com/DocForum/docforum-web/issues/94). Queue start, consultation sign-off, fulfillment attribution, role guards, exact payment mutation counts and doctor order issuance (outcome, prescription, lab order, patient orders list) are covered.
- [x] Mock API for local development (MSW). Tracked as [issue #95](https://github.com/DocForum/docforum-web/issues/95) (High, 200 pts) — `npm run dev:mock` serves every endpoint the app uses through the normal service layer via `src/mocks/`: seeded obviously-fake fixtures, a dev-panel role switcher (patient/doctor/facility/admin), scenario toggles (empty states, forced errors), a latency slider, and a fixture reset. 26 handler tests drive the real `src/services/` layer against MSW; CI fails if mock code ever enters a production bundle (`npm run check:dist`). Documented in `CONTRIBUTING.md`.
- [ ] Generate MSW handlers and fixtures from the backend OpenAPI spec. Tracked as [issue #96](https://github.com/DocForum/docforum-web/issues/96) (High, 200 pts) — **blocked**: depends on [docforum-core#112](https://github.com/DocForum/docforum-core/issues/112) (OpenAPI 3.1 spec generated from the Zod schemas), which is still open — there is no authoritative `openapi.json` to generate from yet. Do not fabricate one; see that issue.
- [x] Storybook component library with interaction and accessibility tests. Tracked as [issue #97](https://github.com/DocForum/docforum-web/issues/97) (High, 200 pts) — `.storybook/` configures the React/Vite preview and accessibility addon; shared controls have CSF stories and interaction play functions, and `npm run build-storybook` builds the catalogue.
- [x] Performance budget: route-level code splitting, lazy GSAP, and Lighthouse CI. Tracked as [issue #99](https://github.com/DocForum/docforum-web/issues/99) (High, 200 pts) — every page is a lazy route chunk, including nested patient pages which load only when matched; GSAP is skipped for reduced-motion users, `npm run check:bundle` enforces `performance-budget.json`, Lighthouse CI (`.lighthouserc.json`) gates LCP/CLS/TBT, `npm run analyze` writes the bundle treemap.
- [x] Public information pages with prerendering for search engines. Tracked as [issue #120](https://github.com/DocForum/docforum-web/issues/120) (High, 200 pts) — six new logged-out pages (`/how-it-works`, `/for-doctors`, `/for-facilities`, `/privacy`, `/accessibility`, `/faq`) plus the landing page, all registered once in `src/pages/public-routes.ts` (path, title, description, heading) and rendered through a shared `PublicPage` shell. Every public route is prerendered to static HTML at build time by `src/prerender/` (SSR entry rendering the real `<App/>` with an empty auth store) and `scripts/prerender.mjs` (file I/O + validation), with no new dependencies; `npm run build`/`build:pages` run it, so CI exercises the whole pipeline. Output per route: `<title>`/description/canonical/Open Graph/twitter tags, real crawlable cross-links between public pages (`/faq/` etc.), app-only routes rewritten to hash links that boot the SPA, plus `sitemap.xml` and `robots.txt` (public routes only). Prerendering must never execute authenticated code paths — the validator fails the build if `Log out` or the loading shell leaks into output. The app shell renders no `PageHeader`, auth actions or second `<h1>` on these routes. The landing page's GSAP animations are now progressive (try/catch + style cleanup, so content stays visible if GSAP fails). Privacy/Accessibility statements are PRD-sourced only and marked "Draft — pending legal review"; facility accounts are described as admin-invited (PRD OQ-2) and payouts as Stellar testnet. Path-based URLs restore into the `HashRouter` on load (`restorePublicPathIntoHash`).
- [x] React Query key factory and cache invalidation conventions. Tracked as [issue #122](https://github.com/DocForum/docforum-web/issues/122) (High, 200 pts) — `src/query-keys.ts` (typed factory per resource, profile-scoped keys where the API scopes by profile, one invalidation root each) and `src/invalidations.ts` (the mutation → keys map, refreshed through `invalidateFor`); every query and mutation hook migrated off hand-written key arrays. Payment actions now refresh the affected intent and the facility ledgers, a confirmed visit action refreshes the dashboard appointment list and queue (the stand-in for booking until #2/#3 land and consume `appointmentKeys.list(profileId)`), and health writes stay scoped to the acting profile's one section. New tests: `query-keys.test.ts`, `invalidations.test.ts`, plus a hook-level invalidation case in `useQueue.test.tsx`. Conventions documented in `ARCHITECTURE_ESSENTIALS.md` "Query keys & cache invalidation".
- [x] API client: request cancellation, de-duplication, timeouts and retry policy. Tracked as [issue #123](https://github.com/DocForum/docforum-web/issues/123) (High, 200 pts) — `src/services/api-client.ts` now owns the whole HTTP lifecycle: every request has a timeout (`DEFAULT_TIMEOUT_MS` 60 s, deliberately longer than a cold start so the `useSlowRequestHint` explanation isn't turned into a fake failure; slow endpoints — data-export create/download, admin job run — pass `SLOW_REQUEST_TIMEOUT_MS` 120 s) failing with a typed `ApiTimeoutError` that is distinct from `ApiError` and from an abort; identical concurrent GETs share one network request and one parsed result (keyed by URL, bearer token and timeout), with **independent cancellation per caller** — one caller walking away never fails the others, and the shared request is aborted only when its last caller does; mutations are never de-duplicated. Every service function used by a query takes an optional `AbortSignal` and every `queryFn` passes React Query's signal through, so navigating away actually stops the request; catch-all fallbacks rethrow aborts/timeouts instead of caching placeholder data (`useCareThreads`, `useFacilityLedger`). The shared `QueryClient`'s retry policy retries transient failures once and never retries a cancellation (`isAbortError`).
- [x] Shared form system: react-hook-form with schema validation. Tracked as [issue #102](https://github.com/DocForum/docforum-web/issues/102) (High, 200 pts) — `react-hook-form` + `zod` schema validation layer (`src/components/form/FormField.tsx`, `src/hooks/useZodForm.ts`, `src/utils/form.ts`) with consistent, accessible errors (`aria-describedby`/`aria-invalid`), focus-to-first-error on submit, and server-side validation-error mapping onto fields. Migrated login, signup, wallet link and create payment intent forms. Documented in `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Shared form system".
- [x] DataTable component with cursor pagination, sorting and URL-synced filters. Tracked as [issue #116](https://github.com/DocForum/docforum-web/issues/116) (High, 200 pts) — `src/components/DataTable.tsx` + `useTableUrlState`. Generic `<DataTable<T>>` with typed column definitions, text/select filter inputs, server-side sort via `aria-sort`, cursor pagination (Newer/Older — no page-number jump). Filters, sort and cursor sync to the URL. Responsive card layout under 600px via CSS. CSF 3 stories. 15 component + 7 hook tests.
- [x] Print and PDF framework for orders, receipts and records. Tracked as [issue #117](https://github.com/DocForum/docforum-web/issues/117) (High, 200 pts) — `src/components/PrintLayout.tsx` (inline logo, title, generated date, no nav chrome). `usePrint` hook (window.print + lazy `jspdf`/`html2canvas` PDF export, never in main bundle). Applied to `PaymentReceiptDocument`, `OrderDetailDocument`, `DataExportSummaryDocument`. `@media print` page-break rules.
- [x] Privacy-preserving product analytics (no PHI, no third-party tracking). Tracked as [issue #118](https://github.com/DocForum/docforum-web/issues/118) (High, 200 pts) — `src/utils/analytics.ts`: cookieless, self-hostable, disabled unless `VITE_ANALYTICS_ENDPOINT` is set. Explicit `ALLOWED_EVENTS` allowlist with no PHI. `scrubUrl` strips query strings and ids. DNT/GPC respected. `useAnalyticsPageview` hook. `/privacy` page. Env vars in `.env.example`.
- [x] ADR + migration: configurable router (BrowserRouter / HashRouter). Tracked as [issue #119](https://github.com/DocForum/docforum-web/issues/119) (High, 200 pts) — `docs/adr/0001-routing-strategy.md` compares hosting options. `main.tsx` selects `BrowserRouter` by default, `HashRouter` when `VITE_USE_HASH_ROUTER=true`. `deploy-pages.yml` sets that flag for GitHub Pages. `HashRedirectShim` converts old `#/path` links to clean paths transparently.
- [x] Preview builds for every pull request. Tracked as [issue #104](https://github.com/DocForum/docforum-web/issues/104) (High, 200 pts) — `pr-preview-build.yml` builds each PR in mock-API mode on `pull_request` (read-only, no secrets) and uploads a downloadable artifact; `pr-preview-comment.yml` comments the artifact link from `workflow_run` (resolving fork PRs from the head SHA/branch) and never publishes to Pages. Artifacts are private, expire after 14 days, and are built against a reserved-invalid API URL checked by `npm run check:preview`. `deploy-pages.yml` is unchanged. Documented in `CONTRIBUTING.md`.
- [x] Test utilities and coverage gating. Tracked as [issue #105](https://github.com/DocForum/docforum-web/issues/105) (High, 200 pts) — `renderWithProviders` (fresh QueryClient, router, role/session), typed factories, one shared MSW server, and a v8 coverage gate on `src/features/` + `src/services/` run by CI (`npm run test:coverage`). Two existing tests refactored onto the utilities.
- [x] Consistent loading, empty and error states across the app. Tracked as [issue #106](https://github.com/DocForum/docforum-web/issues/106) (High, 200 pts) — `Skeleton` (reduced-motion aware), `EmptyState` (next action required), `InlineError`, `PageError` and the `QueryState` helper in `src/components/states/`, applied across the route-level and query-driven views; stories written in CSF for #97.
- [x] Notification centre: in-app inbox, unread badge and live updates. Tracked as [issue #107](https://github.com/DocForum/docforum-web/issues/107) (High, 200 pts) — header bell with server-backed unread count, dropdown + `/notifications` cursor-paginated inbox, mark-one/mark-all read, kind → role-aware deep link mapping with generic rendering for unknown kinds, SSE via a single-use stream ticket (never the access token) plus a cross-tab BroadcastChannel, and mock fixtures/handlers. Built against the assumed contract recorded in `ARCHITECTURE_ESSENTIALS.md`.
- [x] **PR conflict notifier** — `.github/workflows/pr-conflict-notifier.yml` + `.github/scripts/pr-conflict-notifier.cjs`. On every push to `main` (and every 3h) it labels open PRs that conflict with `main` as `needs-rebase` and @mentions the author once per push with rebase steps; the label clears itself when the conflict is resolved. Runs from `main` only and never checks out PR code.
- [x] Notification preferences and quiet hours. Tracked as [issue #108](https://github.com/DocForum/docforum-web/issues/108) (High, 200 pts) — `src/features/notifications/`, `NotificationSettingsPage` at `/settings/notifications`. One toggle per notification type × channel (email/SMS/in-app), role-appropriate defaults, safety-critical lab/security rows locked on in both UI and mock API, and quiet hours with an explicit IANA zone. Optimistic saves roll back to the previous snapshot on failure; invalid same-start/end windows are refused before sending. **Built against an assumed shape:** docforum-core#99 hasn't landed. See `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W7".
- [x] Shared SSE client for real-time updates. Tracked as [issue #109](https://github.com/DocForum/docforum-web/issues/109) (High, 200 pts) — `src/services/event-stream-service.ts`, `src/hooks/useServerEvents.ts`, `src/hooks/useRealtimeCacheSync.ts`. One fetch-based connection per tab (Authorization header + `Last-Event-ID`, which `EventSource` can't send), typed subscriptions, incremental parser, bounded exponential backoff, one auth-refresh retry on `401`/`auth.expired`, pause after 60 s hidden and reconnect on return, and React Query invalidation for notification/queue/message/admin events. The replay cursor is cleared when the account changes. **Built against an assumed shape:** docforum-core#97 hasn't landed. See `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W7".
- [x] App-wide time-zone-correct date/time display. Tracked as [issue #110](https://github.com/DocForum/docforum-web/issues/110) (High, 200 pts) — `src/i18n/time-zone.ts`, `TimeZoneProvider`, `ZonedTime`/`DualZoneTime`, and a settings picker under Account settings. All date/time renderers now take an explicit IANA zone; storage is `localStorage['docforum-time-zone']`, with the browser zone as fallback. Tests cover DST gaps/overlaps and cross-midnight zone differences. `CareTimeline` shows the doctor's zone alongside the viewer's when they differ (from step metadata); the booking/appointment screens named in the issue don't exist in this repo yet, so dual-zone display could not be wired into them. No API dependency; see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W7".
- [x] Typed feature-flag client. Tracked as [issue #111](https://github.com/DocForum/docforum-web/issues/111) (High, 200 pts) — `src/services/my-flags-service.ts`, `src/features/feature-flags/`, `useFlag`/`useFlagsStatus`, `Flag` and `RequireFlag`. Flags are evaluated server-side and read from `/me/flags`; unknown/missing/failed flags are safely off, loading gates render no protected UI until the answer arrives, the notification route and nav item are gated by `notification_preferences`, and realtime SSE is gated by `realtime_updates`. The mock dev panel can override flags. **Built against an assumed shape:** docforum-core#132 hasn't landed. See `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W7".
- [x] [Issue #83](https://github.com/DocForum/docforum-web/issues/83): adopt the generated `@docforum/api-client`, re-export generated model types, route every service through the typed client, preserve BigInt amounts as strings, and add a warn-only spec-version check in CI.
- [x] [Issue #84](https://github.com/DocForum/docforum-web/issues/84): map machine-readable error codes to localized recovery copy, keep raw server messages out of the UI, and contain render failures with app, route, and feature-section error boundaries.
- [x] [Issue #86](https://github.com/DocForum/docforum-web/issues/86): add an installable HashRouter-compatible PWA with static app-shell precaching, no API runtime cache, logout cache hygiene, and an explicit update prompt.
- [x] [Issue #87](https://github.com/DocForum/docforum-web/issues/87): add lazy ICU locale bundles, a language preference switcher, extracted message catalogues, and a CI check for missing, unused, and invalid ICU messages.
- [x] Route-metadata breadcrumbs. Tracked as [issue #234](https://github.com/DocForum/docforum-web/issues/234): `src/navigation/breadcrumbs.ts` maps path patterns to a translated label and parent, so crumbs never link to a path without a route and never render raw ids.
- [x] Complete role navigation. Tracked as [issue #231](https://github.com/DocForum/docforum-web/issues/231): patient orders and payments, facility insights and settings; grouped secondary entries keep the desktop bar on one line at 1280px and the drawer reuses the same list.
- [x] One sign-out helper for every path. Tracked as [issue #227](https://github.com/DocForum/docforum-web/issues/227): `src/services/sign-out.ts` clears the auth session, CSRF token, query cache, profile store, unsaved-changes store and app caches.
- [x] Landscape orientation for the installed app. Tracked as [issue #240](https://github.com/DocForum/docforum-web/issues/240): no PWA orientation lock, compact drawer navigation below 900px, and a landscape Playwright project at 740x360.
- [x] Migrate to React Router data routers with loaders and route-level error elements. Tracked as [issue #112](https://github.com/DocForum/docforum-web/issues/112) (High, 200 pts) — `src/routes/` route objects with lazy pages, loader guards (`guards.ts`, waits for #9's session restore) + `RoleGate`, `errorElement` per section, `ensureQueryData` prefetch in loaders.
- [x] Mutation feedback framework: toasts, optimistic updates, and undo. Tracked as [issue #113](https://github.com/DocForum/docforum-web/issues/113) (High, 200 pts) — `Toast.tsx`, `useOptimisticMutation`, `useUndoableAction`; notification mark-read (optimistic) and mark-all-read (undoable) as the examples; payments excluded by a CI-enforced policy test.
- [x] Accessible date and time picker component. Tracked as [issue #114](https://github.com/DocForum/docforum-web/issues/114) (High, 200 pts) — `DatePicker` (WAI-ARIA dialog pattern) and `TimePicker` (combobox), typed entry, min/max, disabled days, locale formats, explicit zone; every native date/time input replaced.
- [x] DataTable and admin/facility record tables reflow at 320 CSS px (WCAG 1.4.10), tracked as [issue #244](https://github.com/DocForum/docforum-web/issues/244): stacked labelled cards below the breakpoint, sort controls preserved, and Playwright no-horizontal-scroll checks. Insights data grids are an intentional exception.
- [x] Translate facility insights, integrations, settings, order verification and fulfillment, tracked as [issue #251](https://github.com/DocForum/docforum-web/issues/251): all UI copy via `t()`, ICU counts/statuses, full `es` coverage and a Spanish-render test per feature.
- [x] Translate doctor availability, referrals, results, today's appointments, patient chart and verification, tracked as [issue #252](https://github.com/DocForum/docforum-web/issues/252): all UI copy via `t()`, ICU counts/statuses, Intl weekday/month names, full `es` coverage and a Spanish-render test per feature.
- [x] Translate notifications, search, care timeline/hub, health profile, medications and the app shell, tracked as [issue #253](https://github.com/DocForum/docforum-web/issues/253): all UI copy via `t()`, ICU counts/statuses, full `es` coverage and a Spanish-render test per feature.
- [x] Shared file upload control with progress, cancellation and mobile camera capture. Tracked as [issue #115](https://github.com/DocForum/docforum-web/issues/115) (High, 200 pts) — `src/components/Upload.tsx`, `src/components/upload-utils.ts`, and an XHR `apiUpload` in `src/services/api-client.ts`. Signature-based image/PDF validation, a 10 MB default, client-side image downscaling, drag-and-drop plus keyboard picker, per-file progress/cancel/retry, and file contents kept in component-local state.

### Footer link reliability (issue #221)

Footer links previously used raw `<a href="/privacy">` which navigated outside the SPA under GitHub Pages `/docforum-web/` base path, causing a 404 and dropping the in-memory session. Both the Privacy & analytics and Admin closures "Back" links have been changed to `<Link to="...">` from `react-router-dom`, using the shared `styles.navLink` class. This ensures all in-app footer navigation stays within the router, preserves the active session, and avoids full page reloads. Labels are translated via the `useT` hook where applicable.

- [x] Mobile navigation drawer is a modal dialog, closed drawer is inert. Tracked as [issue #239](https://github.com/DocForum/docforum-web/issues/239): the closed drawer carries `inert` (no tabbable descendants, no `aria-hidden-focus` violation), the open drawer is a `role="dialog"` labelled "Mobile navigation menu" around the labelled nav, uses the shared `useFocusTrap` (focus re-computed per keypress), closes on Escape, returns focus to the toggle and marks the page behind it `inert`.
- [x] Spanish localization for patient orders and payments ([issue #250](https://github.com/DocForum/docforum-web/issues/250)) and the admin audit, disputes and feature-flag consoles ([issue #248](https://github.com/DocForum/docforum-web/issues/248)).
- [x] Axe coverage for the admin consoles and keyboard/focus-restoration tests for resolution, flag-change, referral-reassignment and verification-decision dialogs. Tracked as [issue #247](https://github.com/DocForum/docforum-web/issues/247); `e2e/axe-allowlist.json` remains empty.
- [x] Align live-queue appointment reads and visit mutations with docforum-core (`GET /appointments/doctor/today`, `PATCH /appointments/:appointmentId/start`, `PATCH /appointments/:appointmentId/complete`), preserving the four-second undo window and conflict rollback. Tracked as [issue #236](https://github.com/DocForum/docforum-web/issues/236). Queue-position and running-delay endpoints remain documented assumptions.

## Changelog

> New entries go in `changelog.d/`, one file per PR — see
> `changelog.d/README.md`. Maintainers fold them in here with
> `node scripts/fold-changelog.mjs`. Please don't append to this section
> directly.

- 2026-09-09 — Roadmap created, carved out of docforum-core Phase 7 as part
  of the 3-repo org split.
- 2026-09-14 — Phase W1 implemented: Vite/React Router/React Query/Zustand
  wired up for real, auth service layer + login/signup screens + role-based
  route guards, 14 tests passing, `npm run build` verified. Corrected
  signup to patient/doctor only (facility is admin-invited per PRD OQ-2) —
  see `ARCHITECTURE_ESSENTIALS.md` "Known assumptions" for the provisional
  API contract this is built against.
- 2026-09-14 — Deployed as a UI preview to GitHub Pages
  (https://docforum.github.io/docforum-web/), auto-deploying on every push
  to `main`. Switched `BrowserRouter` → `HashRouter` for this (no
  server-side rewrite on Pages). Preview only — login/signup will fail
  since `docforum-core` has no live API.
- 2026-09-14 — Connected to `docforum-core`'s new Render preview
  deployment: `deploy-pages.yml` now builds with `VITE_API_BASE_URL`
  pointed at it, and `api-client.ts` sends `credentials: 'include'`
  (required for the cross-site refresh cookie). Signup/login verified
  working end-to-end against the live Pages URL.
- 2026-09-14 — Visual design refactor (no functional/phase change):
  full design-token rewrite in `global.css` (typography, color, spacing,
  radius, shadow scales), Space Grotesk/Inter, a hexagon-plus-pulse-line
  logo mark, and matching CSS Module updates across `Button`/`TextField`/
  `FormError`/`RoleSelect`/`Layout`. `HomePage` rewritten as a real landing
  page. **Not visually verified in a browser this session** — no browser
  tool was available (see chat). Typecheck/tests/build all pass; confirm
  the rendered result at the live Pages URL.
- 2026-09-14 — Installed Anthropic's real official `frontend-design` skill
  (`~/.claude/skills/frontend-design/`, verified byte-identical against
  both `github.com/anthropics/claude-code` and
  `github.com/anthropics/claude-plugins-official` — an unofficial
  third-party site the user also linked pointed at a `frontend-design-2`
  skill name that doesn't actually exist in either repo, disregarded).
  Read its critique checklist and found the design pass above hit several
  of its named "generic AI-design" tells almost exactly: an ALL-CAPS
  eyebrow label, gradient-highlighted single words in the headline, a
  monospace face used decoratively on small badges, and a 3-card grid for
  content that's actually a sequence. Revised: dropped the eyebrow and the
  headline word-highlighting, replaced the feature-card grid with a
  connected "thread" diagram (book → refer → order → settle — the
  product's own core flow, genuinely sequential), dropped the unused IBM
  Plex Mono webfont. Saved the checklist to memory
  (`frontend_design_tells.md`) for future design work.
- 2026-09-14 — Properly installed `frontend-design@claude-plugins-official`
  via `claude plugin install` (the real plugin mechanism — supersedes the
  manual `~/.claude/skills/frontend-design/` copy above, which was
  removed). Also manually installed `Leonxlnx/taste-skill`'s
  `taste-skill` skill at `~/.claude/skills/design-taste-frontend/`
  (`npx`/`bunx skills add` both fail in this environment — Node 20.10.0
  lacks `util.styleText`, added in Node 20.12+ — so fetched the file
  directly instead; verified the repo/script/content first, same as the
  frontend-design checks).

  Applied that skill's process (brief inference → dials → solid palette →
  typography → layout) to a full redesign, per explicit direction: no
  gradients, solid colors, web3 × **hospitality** (not medical this
  time — read as warmth/welcome, not clinical). New palette is solid pine
  green (`--color-accent`, trust/value) + warm brass (`--color-accent-2`,
  hospitality metal + web3 store-of-value) over warm porcelain/espresso
  neutrals — replaces the teal/violet gradient pair entirely, in every
  component (`Button`, nav CTA, hero CTA, the logo mark, the thread
  diagram's connecting line — all were gradient-filled, none are now).
  Typography swapped from Space Grotesk/Inter to Fraunces (warm serif —
  the hospitality half) + IBM Plex Sans (precise grotesk — the web3
  half), a more deliberate pairing than the previous tech-startup default.
  Hero layout switched from centered to left-aligned/editorial — taste-
  skill and the official skill both flag centered-hero-with-accent as the
  generic default treatment. Logo mark redrawn: was a filled hexagon with
  a literal medical pulse-line (too on-the-nose for "medical," and
  gradient-filled); now an outlined hexagon (hospitality threshold / web3
  node) around a three-point connected path, matching the thread
  metaphor, ending in a solid brass point where the redesign puts
  "this is where value settles." Not visually verified in a browser this
  session (still no browser tool available) — typecheck/tests/build all
  pass; confirm the rendered result at the live Pages URL.
- 2026-09-14 — Applied `gsap-core` and `svg-animations` (installed
  earlier) to two places, deliberately not "everywhere" — motion stays
  restrained (trust-first territory) and tied to what the marks already
  represent, per both design skills' "spend boldness in one place"
  guidance:
  - **Logo** (`Layout` header, mounts once): the three-point path now
    draws itself in via `stroke-dasharray`/`stroke-dashoffset` (the
    svg-animations path-drawing technique), dots popping in as the line
    reaches them, GSAP-driven and timed.
  - **HomePage thread diagram**: connector lines are now real SVG
    `<line>` elements (were CSS-colored `<div>`s) that draw themselves
    left to right as the section scrolls into view — the diagram extends
    the same way the thread it represents does. Triggered by a plain
    `IntersectionObserver` (no ScrollTrigger plugin — not installed, core
    GSAP only), plays once. Hero headline/subhead/CTA also get one
    staggered fade-up entrance on mount — a single reveal, not scattered
    per-section effects.

  Both wrapped in `gsap.matchMedia('(prefers-reduced-motion: no-preference)')`
  — reduced-motion users get the finished state immediately, no animation,
  per the official skill's accessibility floor. Added `gsap` as a real
  dependency (+~29KB gzip to the bundle — 97KB → 126KB). Typecheck, all
  14 tests, and build all pass. Not visually verified in a browser this
  session (still no browser tool available) — the animation-specific risk
  here is real (SVG geometry APIs, timing, matchMedia behavior are all
  much harder to fully trust from code review alone than static CSS was)
  — please actually look at this one before trusting it.
- 2026-09-14 — Thread diagram now loops continuously (explicit user
  request — overrides the "single reveal, not scattered/repeated
  effects" default both design skills recommend, which is fine per those
  same skills: "where the brief pins down a direction, follow it
  exactly"). The one-shot `IntersectionObserver` trigger became a
  `gsap.timeline({repeat: -1, yoyo: true, repeatDelay: 1})`: draws in
  (~1.7s) → holds fully drawn (~1.4s) → undraws in reverse (~1.7s) →
  pauses (~1s) → repeats. Still gated by
  `prefers-reduced-motion` (no animation at all, not just non-looping,
  for those users) and still only runs while the section is actually on
  screen — the `IntersectionObserver` now play()/pause()s the loop
  instead of firing once, so it doesn't spend cycles off-screen.
- 2026-09-14 — Loading UX pass, three gaps addressed:
  - **Pre-hydration shell**: `index.html` had nothing but `<div
    id="root">` — blank white page for however long the JS bundle
    (~126KB gzip, now including GSAP) takes to download/parse/run. Added
    a static HTML/CSS-only loading shell (brand mark + "Loading
    DocForum…", pulse animation) inside `#root`, using `var(--color-*,
    fallback)` so it's styled correctly independent of the app's own
    stylesheet load order. React's `createRoot().render()` replaces it
    automatically — no cleanup script needed.
  - **Cold-start-aware auth loading**: docforum-core's Render deployment
    (free tier, `docs/adr/0003-render-preview-deployment.md`) spins down
    after 15 minutes idle — first request after that can take up to
    ~a minute. Added `useSlowRequestHint(isPending, delayMs=4000)`
    (`src/hooks/`, finally has real content — placeholder README
    removed): past 4s of a pending login/signup, shows "the server may
    be waking up... this can take up to a minute" instead of leaving a
    spinner with no explanation indistinguishable from "broken."
  - **`Button` gained a proper `loading` prop** (spinner + `aria-busy`,
    implicitly disabled) — new `Spinner` component (`src/components/`,
    functional motion exempted from the restrained-motion default since
    it communicates real state, but still slows under
    `prefers-reduced-motion` rather than freezing). Replaces manual
    `disabled={mutation.isPending}` text-only toggling on
    login/signup/logout buttons.

  New tests: `Button.test.tsx` (loading/disabled states),
  `useSlowRequestHint.test.ts` (timing behavior — real timers + small
  delays, not `vi.useFakeTimers()`, which hangs Testing Library's
  auto-cleanup in this environment). 21/21 tests, typecheck, and build
  all pass.
- 2026-09-14 — Added `.github/ISSUE_TEMPLATE/bug_report.md` (identical
  copy across all three org repos — see `docforum-core`'s changelog for
  the sourcing note: a user-supplied bug-report structure plus
  drips.network's "Creating Meaningful Issues" guide).
- 2026-09-14 — Scoped the start of Phase W2 into three real GitHub issues
  (#1–#3): doctor search, booking + intake form, my appointments list.
  Two of the three (search, booking) are explicitly built against a
  **documented assumed API contract** — `docforum-core`'s Phase 2 doesn't
  exist yet — flagged plainly in each issue rather than implied as
  already-working; the third (appointments list) calls a real,
  already-implemented `docforum-core` endpoint with no assumption
  involved. Booking's issue specifically calls out handling the `409`
  slot-taken response as a first-class case, not a generic error path —
  that response is `docforum-core`'s actual double-booking-prevention
  guarantee (Phase 1) surfacing at the UI layer for the first time.
  Referral and orders screens intentionally left unscoped — not enough of
  a real contract to assume against yet (`docforum-core` Phase 3/4 don't
  exist). Phase W2 checklist above updated to link each item to its issue.
- 2026-09-14 — Scoped the rest of the frontend roadmap that has a real
  (even if assumed) backend contract to build against: five more issues
  (#4–#8) covering the rest of W2 (referral accept/decline, orders +
  facility-selection — now buildable since `docforum-core` opened issues
  #5–#16 for the referral/order/facility work they assume against), all
  of W3 (doctor's today view, and a deliberately large consultation
  screen issue that explicitly permits splitting into multiple PRs given
  it touches three separate assumed contracts at once), and all of W4
  (facility fulfillment queue + status + lab-result attachment, folded
  into one issue since both bullets are one cohesive feature). Every one
  of these issues documents its assumed API shape in
  `ARCHITECTURE_ESSENTIALS.md` "Known assumptions" as part of its DoD —
  not yet done in this commit, tracked as part of each issue's own work,
  not this roadmap update's.

  W5 (Payments UI) deliberately left unscoped: it depends on
  `docforum-core` Phase 5.5, which is itself unscoped pending
  `docforum-escrow` publishing its SDK — two layers of "no real contract
  to build against yet," so no issue was opened for it. All checklist
  items above updated to link to their issues.
- 2026-09-14 — Replaced the placeholder `.github/workflows/ci.yml`
  (`pull_request`-only, `echo "TODO"`, never once run — this repo's
  existing `deploy-pages.yml` was the only workflow that ever actually
  ran) with a real one: `typecheck` → `test` → `build`, on push to
  `main` and on PRs. Verified locally first (21/21 tests, typecheck, and
  build all pass) and confirmed green in Actions. Companion fix applied
  identically in `docforum-core` (issue #21) and, separately, already
  done in `docforum-escrow` — all three org repos now run their real
  checks in CI instead of a stub, done ahead of the `docforum-escrow`
  Drips Wave application so any repo a reviewer or contributor lands on
  looks actively maintained. No lint script exists in this repo's
  `package.json` yet, so this doesn't include one.
- 2026-09-15 — General workspace-audit fixes (applied identically across
  all three org repos, see `docforum-core`'s changelog for the full
  rationale): added `CONTRIBUTING.md` (human onboarding — `AGENTS.md` is
  agent-facing); enabled branch protection on `main` (real CI check +
  1 approval required to merge, force-push/deletion disabled,
  `enforce_admins` left `false` so the maintainer isn't blocked); added
  GitHub topics for discoverability.
- 2026-09-15 — Built Phase W5 (Payments UI) for real, now that
  `docforum-core`'s Phase 5.5 shipped: added `WalletLink`/`PaymentIntent`
  types to `src/types/models.ts` (real, mirroring `docforum-core`'s
  actual schema — not "assumed" like most of this repo's other types
  still are), `src/services/payments-service.ts`, and
  `src/features/payments/` (hooks + `WalletLinkForm`,
  `CreatePaymentIntentForm`, `PaymentIntentPanel`). Wired `WalletLinkForm`
  into `FacilityDashboardPage`; added a new `AdminDashboardPage` at
  `/admin` (new `admin`-role-gated route) driving the full
  create → fund → release/refund lifecycle. Every call goes through
  `docforum-core`'s API only — confirmed no Stellar/`@docforum/escrow-sdk`
  dependency was added here, holding hard rule 1. 6 new component tests
  (mocking `payments-service`, following this repo's existing
  `SignupForm.test.tsx` pattern) — 27/27 tests, typecheck, and build all
  pass. Not visually verified in a browser this session (still no
  browser tool available) — same disclosed gap as every other UI change
  in this repo's history; the actual end-to-end payment mechanics
  (fund/release/refund really moving testnet funds) are proven by
  `docforum-core`'s own live-testnet integration test, which this UI
  calls through unmodified endpoints.
- 2026-09-26 — Opened [issue #9](https://github.com/DocForum/docforum-web/issues/9)
  for the one remaining W1 gap (no refresh-on-reload), and fixed the
  stale `auth-store.ts` comment that said `docforum-core` hadn't picked
  a refresh-token transport (it's an httpOnly cookie). Linked issue #1
  to its new backend counterpart, `docforum-core` issue #23.
- 2026-10-07 — Opened issues #10 (explorer links in the payments
  console), #11 (ESLint in CI) and #12 (end-to-end smoke test against a
  real `docforum-core`, the unchecked Phase W1 item).
- 2026-10-15 — Implemented Phase W2 issue #25 (order detail with verifiable
  QR code and print-friendly view): added `OrderType`/`OrderStatus`/`Order`/
  `OrderItem` types to `src/types/models.ts` (assumed — see
  `ARCHITECTURE_ESSENTIALS.md` "Known assumptions"), `orders-service.ts`,
  `src/features/orders/` (hook + `OrderDetail` + `OrderQrCode` components +
  CSS modules with `@media print` rules), and `src/pages/OrderDetailPage.tsx`
  routed at `/patient/orders/:orderId`. QR code encoded client-side via
  `qrcode@1.5.4` from the token string only (no order details in QR).
  Superseded/expired/cancelled orders show an explanation instead of a QR;
  active orders show a large scannable QR with a full-screen mode and a
  print/PDF button. Global `.no-print` utility class added to `global.css`.
  14 new component tests added; all 41 tests pass, typecheck and build green.
- 2026-10-16 — Built Phase W2 patient features: dependents management
  (#19), acting-for profile switcher (#20), health profile editor (#18),
  and guardian consent/age-of-majority handover screens (#21). All four
  built against documented assumed API shapes (recorded in
  `ARCHITECTURE_ESSENTIALS.md` "Known assumptions"). New types in
  `models.ts` (`Dependent`, `HealthEntry`, `ActingProfile`), services
  (`dependents-service.ts`, `health-profile-service.ts`), Zustand
  profile store (`profile-store.ts`), feature folders
  (`src/features/dependents/`, `src/features/health-profile/`), pages
  (`DependentsPage`, `HealthProfilePage`, `ClaimAccountPage`), and routes
  (`/patient/dependents`, `/patient/health`, `/claim-account`). Profile
  switcher in header, acting-for banner on patient pages. Tests for every
  new component.
- 2026-10-16 — Built Phase W2 patient core flows: download my data (#26),
  account deletion with clinical retention explanation (#27), care thread
  timeline (#28), and facility finder with map and distance-sorted results
  (#29). Built against documented assumed API shapes in
  `ARCHITECTURE_ESSENTIALS.md`. New types in `models.ts` (`DataExport`,
  `DeleteAccountResponse`, `CareThread`, `CareThreadStep`, `FacilityWithDistance`),
  services (`account-service.ts`, `care-thread-service.ts`, `facility-service.ts`),
  features (`src/features/account/`, `src/features/care-thread/`, `src/features/orders/`),
  components (`DataExportSection`, `DeleteAccountSection`, `CareTimeline`,
  `FacilityFinder`, `FacilityMap`, `FacilityCard`), pages (`AccountSettingsPage`,
  `AccountDeletedPage`, `CareThreadPage`, `FacilityFinderPage`), and routes
  (`/patient/settings`, `/account-deleted`, `/care`, `/care/:threadId`,
  `/patient/facilities`). Strict privacy enforcement: transient in-memory
  location only (never persisted to storage or URLs). 15 test files and
  62/62 tests passing.
- 2026-10-16 — Rebuilt `PatientDashboardPage` from a placeholder into the
  patient care hub ([issue #33](https://github.com/DocForum/docforum-web/issues/33)): `src/features/care-hub/` holds a pure
  ranking module (`ranking.ts`) plus `useCareHub`, which fans out to the
  existing dependents and health-profile queries in parallel and turns
  their results into cards ranked `blocked now → needs you → good to know`,
  with a 30-day "Recent" window. One failing source degrades its own
  section instead of blanking the page, and a health section that *errored*
  is never reported to the patient as an empty profile. Sections for
  unbuilt features are hidden, not stubbed — "Coming up" only appears once
  a card source for it lands, which [issue #32](https://github.com/DocForum/docforum-web/issues/32)
  supplies from `docforum-core`'s real `GET /appointments/mine`. Adds
  `src/features/care-hub/ranking.test.ts` and
  `src/pages/PatientDashboardPage.test.tsx`; 57 tests pass (was 44 on
  `main`), typecheck and build green.
- 2026-10-16 — Checked the three other assigned W2 issues against the
  current code and backend: #32 (check-in + live queue position), #34
  ("who viewed my records" access log) and #37 (payment history and
  receipts) each need a `docforum-core` endpoint that does not exist yet —
  no check-in/queue route, no access-log route, and
  `src/services/payments-service.ts` can create/read/fund a single
  `PaymentIntent` by id but has no list-the-patient's-payments route.
  Concluded they "stay unimplemented rather than built on a fabricated
  contract", which was the wrong call and is corrected by the entries
  below: hard rule 1 forbids calling Stellar/escrow directly, not building
  a patient screen against a *documented* assumed shape — and #18, #19 and
  #21 all did exactly that, recorded in "Known assumptions". What the check
  did establish and what still gates these screens is the missing backend
  work (`docforum-core` #129, #45 and #90).
- 2026-10-16 — Built #32: check-in and live queue position on appointment
  day. `src/services/appointments-service.ts` calls `docforum-core`'s real
  `GET /appointments/mine` (a bare array, newest-first, `availabilitySlot`
  included) and the assumed queue/check-in routes. `src/features/appointments/`
  holds the pure parts (`slot.ts` — local-calendar-day maths, so "today"
  means the patient's day not UTC's; `queue.ts` — notification threshold and
  a signature so a patient is told about a *change*, not every poll), the
  `useAppointmentQueue` hook (polls only while the visit is on screen and
  `status === 'scheduled'`, `gcTime: 0` so leaving the page stops the
  requests) and `QueuePanel`. `AppointmentDetailPage` at
  `/patient/appointments/:appointmentId` is reachable from the care hub's
  "Coming up"/"Action needed" cards; check-in UI only appears on the day of
  the visit. Estimates are always labelled as estimates, `peopleAhead: null`
  renders as "not published" rather than "zero people ahead", and a 404 from
  the unlanded queue route reads "check-in is not available for this visit
  yet" instead of an empty queue. `src/hooks/useBrowserNotification.ts` asks
  for permission only on a click and never re-asks after a refusal.
- 2026-10-16 — Built #34: 'who viewed my records' access log at
  `/account/access-log`. `src/services/access-log-service.ts` reads the
  assumed `GET /patients/me/access-log` (cursor-paginated, `from`/`to`/
  `recordType` filters) through `useInfiniteQuery`, so "show older entries"
  asks for the next cursor only when the patient asks for it.
  `src/features/account/` renders who (name + role), what and why, and
  never an internal id; the "why" copy explains the treating-clinician and
  fulfilling-facility cases rather than dumping a reason code. The
  report-a-concern link is only rendered when `VITE_SUPPORT_EMAIL` is set —
  an invented mailto would send a patient's privacy complaint nowhere.
- 2026-10-16 — Built #37: payment history and printable receipts at
  `/payments` and `/payments/:intentId`. `src/features/payments/stroops.ts`
  converts `amountStroops` with BigInt only, so an amount above 2^53 prints
  exactly (`900,719,925.4740993 XLM`) instead of silently rounding the
  patient's own money; `explorer.ts` is the single source of testnet
  explorer links (all calls still go through `docforum-core` — hard rule 1
  — this only turns a hash core already returned into a URL); `status.ts`
  labels and explains every `PaymentIntentStatus` in the patient's terms.
  `PaymentReceipt` keeps the transaction hash and escrow contract id as
  readable text so a printed copy is still verifiable, hides the page
  chrome at print time, and omits `orderId`, which a patient cannot act on.
  The assumed `refundDeadlineAt` renders nothing when absent rather than a
  guessed window.
- 2026-10-16 — #32/#34/#37 together: 156 tests pass across 25 files (57 on
  this branch before, 44 on `main`), `npm run typecheck` clean, `npm run
  build` clean. Types for every assumed shape are annotated as assumed in
  `src/types/models.ts` and recorded in `ARCHITECTURE_ESSENTIALS.md`.
- 2026-10-17 — Built Phase W3 doctor core flow (#45–#49): live queue with
  start/complete visits, running delay + manual override and 4s undo window
  (#49); doctor messages inbox with unread badge, truncated PHI previews,
  oldest-unanswered-first sorting, filters and pagination (#47); command
  palette + configurable keyboard shortcuts with input suppression and help
  dialog (#46); consultation note sign-off with append-only addenda (#45).
  New types/services/features for queue, messaging and consultation; wired
  into `DoctorDashboardPage`, `Layout` (unread badge) and routes
  (`/doctor/consultation/:id`, `/doctor/messages`). Updated
  `ARCHITECTURE_ESSENTIALS.md` "Known assumptions" with the Phase W3
  assumed API shapes. Typecheck, build, and all non-pre-existing tests pass.
- 2026-10-18 — Built Phase W3 Doctor practice insights (#50) and Phase W4 Facility staff accounts with fulfillment attribution (#51):
  - `#50 Doctor practice insights`: private insights page (`/doctor/insights`) with weekly slot utilisation, no-show and late-cancellation rates, referral acceptance turnaround, and messages response time. Includes SVG charts paired with accessible semantic `<table>` alternatives, date range selector (presets + custom), clearly labelled small-sample caveats, and strict peer-comparison suppression (doctor's own confidential data only). Wired into `DoctorDashboardPage`, command palette (`⌘K`), and navigation.
  - `#51 Facility staff accounts & fulfillment attribution`: dedicated team management page (`/facility/team`) with member list, role assignment (`owner` vs `staff`), email invitations, resend/revoke pending invites, member removal with backend session revocation warning, and last-owner deletion protection. Enforced read-only view and action suppression for staff members. In the fulfillment queue (`/facility`), added action attribution display showing which staff member dispensed/fulfilled each order for PRD §7 audit trail.
  - Updated `ARCHITECTURE_ESSENTIALS.md` "Known assumptions" and `ROADMAP.md`. 24 test files and 112/112 tests passing; typecheck and build green.
- 2026-10-18 — Built Phase W6 (new section) audit and access log viewer (#71): `/admin/audit` with state-change and record-access tabs, URL-synced filters (entity type/id, actor, action, date range) and keyset cursor pagination (newer-page trail kept in history state so browser back/forward agrees with the pager), entity record links, entity-history/actor pivots, and formula-safe client-side CSV export of the current page. Audit events use `docforum-core`'s real contract (#43); access logs are an assumed shape pending docforum-core#45. Admin nav gained Payments/Audit trail links; `/admin?intent=<id>` now opens a payment intent directly. Viewer never logs to the console (tested). 27 test files and 153/153 tests passing; typecheck and build green.
- 2026-10-18 — Built Phase W6 stuck referrals console (#72): `/admin/referrals` queue of referrals pending past an age threshold (URL-synced threshold and reason filter, oldest first, cursor "Load more"), loop-chain context for loop-flagged referrals, reassign dialog with a doctor picker limited to verified doctors in the target specialty (with availability, chain-member warning, ineligible rows hidden and counted), and cancel dialog with patient-notification notice. Both actions need a 10–500 character reason, send `expectedUpdatedAt` for conflict detection, handle 409/404 (someone else acted) by closing and refreshing, and link to the referral's audit trail afterwards. Admin nav and dashboard link to it. API shapes are assumed pending docforum-core#68/#65. 30 test files and 207/207 tests passing; typecheck and build green.
- 2026-10-18 — Built Phase W6 system health page (#73): `/admin/system` with readiness, background-job and outbox overview tiles, per-check readiness list (required/optional, duration, detail, cold-start hint), job cards (healthy, last run failed, overdue, running, never run; last success, last failure, next run), recent failures from the last 24 hours, and a confirmed "Run now" that shows the run's result in place (finished, failed, still running, `409` already running, unconfirmed). Polls every 30 s only while the tab is visible. 404s show as "not served yet"/"not exposed" rather than errors. Admin nav and dashboard link to it. API shapes are assumed pending docforum-core#104/#100/#94. 33 test files and 267/267 tests passing; typecheck and build green.
- 2026-10-18 — Built Phase W6 feature flags console (#74): `/admin/flags` lists flags with state, type, rollout bar, targeting, a "who it reaches" summary and last change (actor and time from `GET /admin/audit-events?entityType=FeatureFlag`, one request for all flags). Search, state and type filters are synced to the URL. The edit and quick-toggle dialogs share a review-then-confirm step (field diff, audience before and after, last change). Validation covers a whole-number 0–100 percentage and a UUID allowlist (max 500). Optimistic saves roll back per flag on failure, re-read the server's state afterwards, and handle 409/404 conflicts and mid-edit staleness. Admin nav and dashboard link to it. API shape assumed pending docforum-core#132. 37 test files and 335/335 tests passing; typecheck and build green.
- 2026-10-19 — Built Phase W2 symptom-based doctor search (#30): `/patient/search` (new route, patient-gated, linked from the header and patient dashboard) with a WAI-ARIA 1.2 combobox (`src/components/Combobox.tsx`) autocompleting against a controlled symptom vocabulary, mapped-specialty disclosure ("Showing doctors in Cardiology and General practice"), an availability filter combined with the symptom, and a no-match state with concrete guidance. Suggestion requests are debounced (250 ms) and superseded in-flight requests are cancelled via React Query's AbortSignal. All state (symptom slug + availability) lives in the URL with validation and drop-notices for hand-edited links. Because issue #1 (doctor search) was still open, this PR also adds the underlying doctor-search page/service (`src/services/search-service.ts`, assumed shapes for docforum-core#23 and #60), the reusable combobox, and MSW handlers/fixtures for `/symptoms`, `/symptoms/:slug` and `/doctors`. Mock bootstrap (`src/mocks/setup.tsx`/`main.tsx`) now awaits MSW readiness before the first render, so deep-linked states no longer race the worker's startup. New tests: Combobox keyboard/ARIA suite, SymptomCombobox debounce + cancellation suite, DoctorSearchView integration suite, URL-param and specialty-list units, and 3 new handler tests. 45 test files and 407/407 tests passing; typecheck, build and `check:dist` green. Desktop and mobile screenshots of all four states in `screenshots/doctor-search-*`. `ROADMAP.md` and `ARCHITECTURE_ESSENTIALS.md` "Known assumptions" updated.
- 2026-10-18 — Built Phase W4 Scan-to-verify orders (#52) and Facility payout ledger with escrow terms (#53):
  - `#52 Scan-to-verify orders with device camera`: dedicated verification page (`/facility/verify`) enabling facility staff to scan order QR codes via device camera or enter tokens manually. Uses native `BarcodeDetector` API with fallback; guarantees complete media stream track teardown on screen unmount/exit. Dispatches to `POST /facilities/me/verify-order` and cleanly displays all 5 result states (`valid`, `superseded`, `expired`, `fulfilled`, `not_eligible`) alongside minimal clinical order summaries. Valid results feature an immediate CTA to jump into fulfillment (`/facility?orderId=...`). Surfaces HTTP 429 rate-limit protection against enumeration.
  - `#53 Facility payout ledger with escrow terms`: dedicated payments page (`/facility/payments`) displaying held, released, and refunded totals for both XLM and USDC. Uses BigInt-safe math (`formatStroops`) for Stellar 7-decimal stroop precision. Renders cursor-paginated escrow ledger with plain-language terms (releaser rules and refund deadline countdowns) adhering to threat model T8. Prominently flags approaching refund deadlines (< 48h) on unfulfilled orders. Integrates direct deep links to Stellar Expert testnet explorer for funding, release, and refund transactions.
  - Updated `ARCHITECTURE_ESSENTIALS.md` "Known assumptions" and `ROADMAP.md`. 26 test files and 124/124 tests passing; typecheck and build green. Captured desktop and mobile screenshots into `screenshots/`.
- 2026-10-19 — Built invitation redemption for admins & facility staff
  (#81, PRD OQ-2): `InvitePage` at `/#/invite?token=` that validates the
  token, shows the inviting organisation, role and inviter, and drives
  both acceptance paths — new-user account creation (email locked to
  the invite; role comes from the invite and is never a form field or a
  request field) and existing-user accept (one click when already signed
  in, or through `/login` and straight back to the invite via router
  state). Clear expired / revoked / already-used / not-found states. The
  token is read from the URL once and immediately stripped, so the
  credential never lingers in the address bar or history; nothing is
  persisted to storage. New: `AccountInvite`/`InviteRole` types in
  `models.ts`, `getInvite`/`acceptInvite` in `auth-service.ts`,
  `src/features/invite/`, the `/invite` route, and MSW mock handlers
  with demo tokens (`admin-demo`, `expired-demo`, `revoked-demo`,
  `used-demo`, `missing`). Tests: 13 new — invite detail/state screens,
  a `?role=admin` URL-tampering test proving the role and payload stay
  server-derived, the login round trip, and the bearer token on
  existing-user accept — plus the signup test extended to assert
  facility AND admin are never offered at self-serve signup.
  `ARCHITECTURE_ESSENTIALS.md` "Known assumptions" updated with the
  assumed contract (pending docforum-core#39/#75). Screenshots captured
  into `screenshots/`.



- 2026-10-20 — Phase W7 React Query key factory and cache invalidation conventions (#122): `src/query-keys.ts` owns every cache key as a typed per-resource factory (roots, profile-scoped lists, sibling flag keys preserved) and `src/invalidations.ts` is the documented mutation → keys map with an `invalidateFor` helper; every query/mutation hook in the tree migrated off ad-hoc arrays — including the ones merged to `main` after this branch was cut (appointments, appointment queue/detail, patient chart, abnormal results, calendar feed, payment history, access log). Behavior added: payment fund/release/refund also invalidates the facility ledgers whose held/released totals moved, confirmed visit actions refresh the dashboard appointment list + queue, and every write invalidates the narrowest true key (profile- and section-scoped for health, per-sub-list for facility team). 61 test files and 532/532 tests passing; typecheck, build and check:dist green. No API shapes assumed; no screen changed, so no screenshots.
- 2026-10-20 — Hardened the API client (#123): every request now has a timeout — `DEFAULT_TIMEOUT_MS` (60 s, deliberately longer than docforum-core's ~1 minute cold start so the 4 s slow-request hint describes a wait that then succeeds) and `SLOW_REQUEST_TIMEOUT_MS` (120 s) for data-export create/download and admin job runs — failing with a typed `ApiTimeoutError` distinct from `ApiError` and from an abort. Identical concurrent GETs share one network request and one parsed result (keyed by URL, bearer token and timeout) with independent per-caller cancellation; mutations are never de-duplicated. Every query-serving service function takes an optional `AbortSignal` and every `queryFn` passes React Query's signal through, so navigating away stops the request; catch-all fallbacks rethrow aborts/timeouts so a cancelled query never caches placeholder data (`useCareThreads`, `useFacilityLedger`). The shared `QueryClient` retries transient failures once and never a cancellation (`isAbortError`). Documented in `ARCHITECTURE_ESSENTIALS.md` "API client behaviour". After merging `main`, the services that landed there (access log, appointment detail/list/check-in queue, calendar feed, patient chart, payment history, abnormal results, doctor today's intake, patient orders + qualified facilities, facility fulfillment queue) take and thread the same signal, and the multipart upload helper `apiFetchForm` rides the same timeout/abort plumbing (still never de-duplicated, still no `Content-Type` so the browser keeps the boundary). 68 test files and 584/584 tests passing (27 new on this branch: timeout, abort, de-dup, mutation-non-sharing, service signal wiring, slow-endpoint budget, multipart upload); typecheck, build and `check:dist` green.
- 2026-10-19 — Added Phase W3 doctor core flow components (`AbnormalResultsInbox`, `CalendarSubscriptionSection`, `PatientChartPanel` + `/doctor/patient-chart/:patientProfileId`) and resolved TypeScript typecheck/JSX errors across `App.tsx`, `ConsultationNote.tsx`, `PatientChartPanel.tsx`, `usePatientChart.ts`, `AbnormalResultsInbox.tsx`, and `useCalendar.ts`.
- 2026-10-20 — Shared form system: react-hook-form with schema validation (issue #102): `react-hook-form` + `zod` layer (`src/components/form/FormField.tsx`, `src/hooks/useZodForm.ts`, `src/utils/form.ts`) with accessible errors, focus-to-first-error, and server validation-error mapping onto fields. Migrated login, signup, wallet link and create payment intent forms; added LoginForm, CreatePaymentIntentForm tests and extended SignupForm/WalletLinkForm tests with server-error mapping. 42 test files and 380 tests passing; typecheck, build and check:dist green.
- 2026-10-20 — Added the PR conflict notifier workflow (see the CI item above): maintainers no longer need to manually ask authors to rebase after each merge.
- 2026-10-20 — Fixed the failing `CI / Frontend (typecheck + test + build)`
  check on the closure-calendar branch: the new
  `src/mocks/handlers/admin-closures.ts` was written in a made-up handler
  shape instead of this repo's MSW convention, so `setupWorker(...)` /
  `setupServer(...)` in `browser.ts` and `handlers.test.ts` failed
  typecheck (12 errors, CI step 1). Rewrote the five `/admin/closures`
  endpoints as `http.*` + `respond(...)` handlers, seeded `closures` into
  the mock `MockDb` (`src/mocks/fixtures.ts`) so create/update/delete
  persist across requests for the dev-server lifetime, and made the
  affected-appointments preview compute real overlap with `db.appointments`
  (scheduled/checked_in bookings only, 404 for an unknown closure) instead
  of returning a hard-coded list. Added 3 handler tests driving
  `admin-closures-service` through MSW per this repo's convention. Also
  restored `@sentry/react` as a **declared** `package.json` dependency:
  #171 imports it from `src/main.tsx` and `src/utils/phi-scrubber.ts` and
  put it in the lockfile, but never in `package.json`, so `npm ci` pruned
  it and typecheck failed on every branch after that merge. Also merged
  `main` (#185/#183/#186) into this branch to clear the PR's merge
  conflicts, which had stopped GitHub building the merge ref — so the
  `pull_request` CI run never started at all. Verified on the final
  merged tree: 70 test files and 597/597 tests, typecheck, build and
  `check:dist` all green.
- 2026-10-20 — Built Phase W6 fulfilment disputes queue (#76): `/admin/disputes` lists open disputes oldest first with age badges (24 h/72 h escalation), order, facility, patient and the escrow amount blocked, loading further cursor pages; `/admin/disputes/:id` shows the patient's report, facility proof and reference, a timeline, the held payment intent, and attachments opened only through signed URLs minted per click. Resolution is final: the dialog previews the exact payment consequence (release or refund the held amount, or "no money moves" if escrow was already settled), requires 10–500 character notes and an explicit final-confirmation checkbox, sends `expectedUpdatedAt`, closes and reloads on `409`/`404`, stays open on `422`, and refuses to offer a retry when a network failure leaves the outcome unknown. Admin nav and dashboard link to it; dev-mock fixtures/handlers cover proof, no-proof and multi-page states. 12 desktop/mobile screenshots in `screenshots/`. **Built against assumed shapes:** docforum-core#76 hasn't landed. 63 test files and 557/557 tests passing; typecheck, build, `check:dist` and the Stellar boundary check green.
- 2026-10-20 — Built #5 orders list + facility selection (`/patient/orders`): `src/features/orders/`, `orders-service.ts`, current-version resolution from supersedes chains, qualified-facility chooser with `expectedVersion` conflict handling, mock endpoints/fixtures, and tests. Assumed shape recorded in `ARCHITECTURE_ESSENTIALS.md`.
- 2026-10-20 — Built #6 doctor today's appointments + intake: `src/features/doctor-today/`, `doctor-today-service.ts` (`GET /appointments/:id/intake`), expandable intake rows on the doctor dashboard, lazy per-appointment intake queries, mock fixtures/handler, and tests. Assumed `IntakeForm` shape recorded in `ARCHITECTURE_ESSENTIALS.md`.
- 2026-10-20 — Built #7 consultation outcome + referral/order issuance: outcome panel in `src/features/consultation/`, `recordConsultation`/`createConsultationReferral`/`issueConsultationOrder` services, sequential submission with partial-success handling, conditional validation, mock records/referrals/orders and handler tests. Assumed contracts recorded in `ARCHITECTURE_ESSENTIALS.md`.
- 2026-10-20 — Built #8 facility fulfillment queue + lab-result upload: `src/features/facility-queue/`, `fulfillment-service.ts`, `apiFetchForm` multipart transport, in-progress/fulfilled/rejected transitions with terminal protection, file validation and upload UI, mock action/upload handlers, and queue tests. Removed the dashboard's hardcoded `DEFAULT_MOCK_QUEUE` fallback. Documented the pending `FulfillmentRecord` ADR and object-storage caveats in `ARCHITECTURE_ESSENTIALS.md`.
- 2026-10-20 — Built Phase W5 payment status panel on patient orders (#61, custodial mode): patient order detail page `/patient/orders/:orderId` (`OrderDetailPage`, linked from #5's orders list) plus `OrderPaymentPanel` on `src/features/payments/` — the intent's status shown to the patient in plain language with a timeline for every state (not funded → held in escrow → released or refunded; failed says contact support), the escrow's protection made visible on the order itself rather than only in the admin console. Panel hides entirely when an order has no payment intent (404 → `null` in `payments-service.getPaymentIntentForOrder`); any other payment-lookup failure degrades to a quiet note. Reuses issue #5's `PatientOrder` shape and the shared patient-payment helpers (`status.ts` copy, `stroops.ts` BigInt-safe amounts, `explorer.ts` links) so wording matches the payment history screens. MSW mocks gained the two assumed endpoints (`GET /orders/:orderId`, `GET /payments/intents?orderId=`); demo orders were extended so all five intent statuses and a no-intent (panel hidden) case are exercisable in `npm run dev:mock`. **Built against assumed contracts** pending docforum-core#85 — documented in `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Patient order detail & payment panel".
- 2026-10-20 — Hardened the PR automation against transient GitHub API errors. Today a single 500/503 response aborted a whole conflict-notifier run, so no PR after it got labelled. Both `pr-conflict-notifier.yml` and `pr-malware-scan.yml` now set `retries: 3` on `actions/github-script`, so 5xx responses are retried. The notifier also isolates each PR: a PR whose API calls still fail is skipped with a warning, listed as "API error, retried next run" in the run summary, and the remaining PRs are processed normally.
- 2026-10-20 — Rebased message attachments (#23) onto the latest main: kept the doctor inbox's per-thread summary as `DoctorMessageThread` (freeing `MessageThread` for the consultation thread entity), added the shared thread route for doctors at `/doctor/messages/:threadId` alongside the existing patient route, and resolved the `ROADMAP.md`/`ARCHITECTURE_ESSENTIALS.md` conflicts. Upload progress/cancel/retry, inline image previews, PDF chips and per-click signed downloads remain as originally implemented; signed URLs are never cached. `npm run typecheck`, `npm test` and `npm run build` all pass on the rebased tree.
- 2026-10-19 — i18n (#87) + safe error rendering (#84) for the auth,
  account and dependents feature components. Migrated hard-coded English
  UI copy to `useT()`/`react-intl`; forms now render `useErrorMessage()`
  instead of raw `ApiError.message` values. Remaining literals without
  catalogue ids (data-export and account-deletion screens) are reported
  for a follow-up catalogue addition. `npx vitest run src/features`
  (19 files, 90 tests) and `tsc -b --noEmit` pass.
- 2026-10-19 — Completed W7 platform quality issues #83, #84, #86, and #87:
  vendored the generated API client and replaced hand-written model/service
  contracts; added typed error-code mapping and layered error boundaries;
  shipped a static-only installable PWA with prompted updates; and added
  lazy ICU locale bundles with CI validation. Full validation is recorded in
  the pull request.
- 2026-10-20 — Contributing: changelog entries now go in `changelog.d/` (one new file per
  PR) instead of being appended to this section, which used to put most open
  PRs into merge conflict on every merge. Maintainers fold them in with
  `node scripts/fold-changelog.mjs`. Also dropped the hard-coded test count
  from the README and documented the "edit only your own lines" rule in
  `AGENTS.md` and `CONTRIBUTING.md`. The conflict notifier now points authors
  at `changelog.d/`.
- 2026-10-21 — Phase W7: platform quality — data table, print/PDF, privacy-preserving
  analytics and a configurable router
  ([issue #116](https://github.com/DocForum/docforum-web/issues/116),
  [#117](https://github.com/DocForum/docforum-web/issues/117),
  [#118](https://github.com/DocForum/docforum-web/issues/118),
  [#119](https://github.com/DocForum/docforum-web/issues/119)).
  Generic `DataTable<T>` with URL-synced sort/filter/cursor state; `PrintLayout`
  with lazy-loaded `jspdf`/`html2canvas` export (never in the main bundle);
  cookieless self-hostable analytics with an event allowlist, DNT/GPC respect
  and URL scrubbing — no PHI, no third-party tracking; `BrowserRouter` by
  default with a `HashRouter` fallback for GitHub Pages plus a
  `HashRedirectShim` for old `#/path` links. Routing options are compared in
  `docs/adr/0001-routing-strategy.md`. typecheck, build and check:dist are
  green; 50 new tests.
- 2026-10-21 — Phase W5 pay with wallet ([issue #59](https://github.com/DocForum/docforum-web/issues/59)) and Phase W6 doctor
  verification review queue ([issue #64](https://github.com/DocForum/docforum-web/issues/64)).
  Pay with wallet: prepare (docforum-core) → sign (patient's wallet) → submit (docforum-core) → poll, as a stepper
  on the order card behind a default-off `VITE_PAY_WITH_WALLET` flag; expired prepared transactions re-prepare in
  one tap without losing the patient's place, wallet refusals land back at the start without error styling, and the
  browser never builds/simulates/submits anything (Stellar boundary check green). New `wallet.ts` bridge
  (injected-extension detection only), pure `wallet-pay.ts` reducer, `usePayWithWallet` poll, MSW
  prepare/submit/order-intents handlers.
  Verification queue: `/admin/verifications` pending queue (oldest first, submitted date, document count, 3-day/week
  age escalation) and `/admin/verifications/:doctorProfileId` detail with credential documents opened only via
  per-click short-lived signed URLs, decision history from the real audit trail, and approve/reject dialogs
  requiring a 10–500 character reason with `expectedUpdatedAt` conflict handling (`409`/`404` close and reload,
  `400`/`422` stay open). Decisions call the real `PATCH /doctors/:id/verification`; admin nav and dashboard link to
  it; MSW fixtures/handlers cover queue, detail, documents, decisions and audit history.
  Assumed contracts (core#80/#81 prepare/submit; queue/detail/signed-url endpoints, credential storage core#52)
  recorded in `ARCHITECTURE_ESSENTIALS.md`.
- 2026-10-21 — Phase W6: per-specialty verification review for admins
  ([issue #65](https://github.com/DocForum/docforum-web/issues/65), PRD
  §8.1.5). A new specialty claims queue at `/admin/verification` — the
  per-doctor verification queue (#64) decides a doctor account, this one
  decides each claimed doctor↔specialty pair, so a GP can't quietly list
  cardiology and receive cardiology referrals. Claims are grouped by doctor
  with the supporting credential beside each claim (opened via blob URL so
  the bearer token never lands in a link href, and a missing document is
  flagged as a judgement call); approve/reject per claim in one dialog,
  with a rejection requiring a doctor-facing reason saying what to fix or
  resubmit and an approval taking an optional audit note. No bulk actions,
  per the issue. Specialty and claim-age filters are server-side and
  synced to the URL; `expectedUpdatedAt` turns concurrent reviews into
  conflicts. New service functions live alongside #64's in
  `admin-verification-service.ts`; mock handlers serve the queue, filters,
  decisions (a bare rejection is a `422`) and credential bytes. **Built
  against assumed shapes:** docforum-core#51 hasn't landed; see
  `ARCHITECTURE_ESSENTIALS.md` "Known assumptions — Phase W6".
- 2026-10-21 — Malware scan: `.vue`, `.svelte`, `.astro`, `.less`, `.sass`, `.go`,
  `go.mod` and `go.sum` files are now scanned as code. Before this, a Vue
  single-file component was flagged HIGH as "disguised code" (JavaScript
  inside a file with a non-code extension), which wrongly blocked
  docforum-core #207. The same line rules still apply to these files.
- 2026-10-21 — Malware scan: closed three gaps found in the malicious docforum-web #137,
  which only had three of its nine problems flagged. Code pushed off-screen by
  leading whitespace is now flagged (`api.js` hid its payload behind 315 tabs).
  A `package.json` script such as `dev` or `build` that now also runs
  `node <file>` (or bun, deno, sh, bash, python) alongside its original command
  is flagged as `script-hijack`. The `global['!'] = …` marker of the loader used
  in escrow #163 and web #137 is flagged as `known-payload`. The whole-line
  heuristics no longer stop the per-line rules from running on the same file.
- 2026-10-21 — Malware scan: TLA+ specifications (`.tla`) are now scanned as text, like
  other source files. Before this, a TLA+ spec was flagged HIGH as "disguised
  code", which wrongly blocked docforum-escrow #225. Every line rule still
  applies to `.tla` files.
- 2026-10-22 — Phase W7: search across a user's own loaded records
  ([issue #126](https://github.com/DocForum/docforum-web/issues/126)).
  `src/features/search-records/` builds an in-memory index from only the active
  acting-for profile's care-thread cache or the signed-in doctor's
  appointment/message caches. Header search groups keyboard-navigable results
  and links to the corresponding record views; logout clears React Query data
  and profile changes discard the active query/index. `createRecordIndex` is the
  replacement seam for a future authenticated backend search service; no new
  API contract is assumed.
- 2026-10-23 — Phase W7: notification preferences, real-time updates, time zones and
  evaluated feature flags
  ([issue #108](https://github.com/DocForum/docforum-web/issues/108),
  [#109](https://github.com/DocForum/docforum-web/issues/109),
  [#110](https://github.com/DocForum/docforum-web/issues/110),
  [#111](https://github.com/DocForum/docforum-web/issues/111)).
  Notification preferences with role defaults, locked safety-critical rows and
  zone-aware quiet hours; a shared fetch-based SSE client with typed events,
  backoff, auth refresh, hidden-tab pause and React Query invalidation;
  app-wide IANA time-zone formatting with a persisted preference and dual-zone
  care-timeline display; and a typed evaluated-flag client gating the
  notification settings route/nav and realtime updates. API shapes for
  `/notifications/preferences`, `/events` and `/me/flags` are assumed pending
  docforum-core#99, #97 and #132, documented in `ARCHITECTURE_ESSENTIALS.md`
  "Known assumptions — Phase W7". The issue's booking-screen dual-zone
  requirement is not wired because this repo has no booking/appointment screens
  yet.
- 2026-10-24 — Added shared Playwright browser quality suites for #91–#94: MSW-backed routes,
  zero-baseline axe scans, 16 desktop/mobile snapshots, role journeys and exact
  payment call assertions. Pinned browser CI, HTML artifacts and baseline
  workflow added. Fixed existing accessibility defects and a malformed
  dark-theme CSS block. #93 and #94 remain open where their required product
  screens do not yet exist.
- 2026-10-24 — Upgraded `jspdf` 2.5.2 → 4.2.1 to clear a critical advisory (ReDoS/DoS) and the high-severity DOMPurify XSS advisories it carried (DOMPurify 3.4.17), and bumped the dev-only `vite` 6.4.3 → 6.4.5 and `source-map-js` 1.2.1 → 1.2.2. `npm audit --omit=dev` is now clean. The PDF export in `PrintLayout` uses only APIs unchanged in v4 (default export, `internal.pageSize`, `addImage`, `addPage`, `save`).
- 2026-10-25 — Fix e2e CI failures after W7 platform quality integration
  - Move `UpdatePromptContainer` inside `I18nProvider` (App.tsx) to resolve React Intl crash that blanked the app.
  - Wrap Delete Account policy lists in `<li>` elements to satisfy axe `list` rule on `/patient/settings`.
  - Update journey test to expect the new localized recoverable error message (`Something went wrong…`) instead of the raw mock message.
  - Add responsive mobile header wrapping (≤639px) so LanguageSwitcher, ProfileSwitcher, RecordSearch, and Log out no longer overflow horizontally.
  - Regenerate all visual snapshots (desktop + mobile) to reflect W7 UI changes (language selector, updated dashboard content, mobile header layout).
  All 79 Playwright tests (journeys, a11y-light, a11y-reduced, visual-desktop, visual-mobile) now pass. Unit tests, typecheck, and i18n check also pass.
- 2026-10-26 — PR #151: merged the latest `upstream/main` into the W7 platform-quality
  branch and resolved the resulting conflicts without dropping either side.
  Kept the W7 locale-aware formatting, offline/retry behaviour and
  accessibility fixes (headings, table captions, live regions, focus
  handling, dialog focus management, contrast tokens) while adopting
  upstream's time-zone display, record search, notification preferences,
  feature flags, SSE cache sync and mock-API coverage. Tests now run against
  the shared MSW handlers, including hanging handlers for the api-client
  timeout tests, so no test can fall through to a real backend.
- 2026-10-27 — Phase W7: PR preview builds, shared test utilities + coverage gate,
  consistent loading/empty/error states, and the notification centre
  ([issue #104](https://github.com/DocForum/docforum-web/issues/104),
  [#105](https://github.com/DocForum/docforum-web/issues/105),
  [#106](https://github.com/DocForum/docforum-web/issues/106),
  [#107](https://github.com/DocForum/docforum-web/issues/107)).
  Every PR now gets a mock-API preview build, attached to the PR as a
  downloadable artifact and commented by `pr-preview-comment.yml`; nothing is
  published to GitHub Pages or any other shared origin. The build runs
  unprivileged on `pull_request`, and the comment job resolves fork PRs from the
  run's head SHA/branch, so fork code never sees a write token or a secret.
  Artifacts are private and expire after 14 days, and previews are built against
  a reserved-invalid API URL checked by `npm run check:preview` — they can never
  reach the real backend.
  Tests now share `renderWithProviders`, typed factories and one MSW server, and
  CI enforces v8 coverage thresholds on `src/features/` and `src/services/`
  (`npm run test:coverage`). `src/components/states/` provides `Skeleton`,
  `EmptyState`, `InlineError`, `PageError` and `QueryState`, applied across the
  query-driven views; the notification bell and `/notifications` inbox add
  cursor pagination, per-kind deep links (generic fallback for unknown kinds),
  mark-one/mark-all read, SSE via a single-use stream ticket and cross-tab badge
  consistency.
  The notification API is assumed until docforum-core#93 lands — see
  `ARCHITECTURE_ESSENTIALS.md` → "Known assumptions (issue #107)". Preview
  artifacts need no repository settings or secrets; see `CONTRIBUTING.md` →
  "Preview builds".
- 2026-10-27 — Phase W4: API keys and webhooks management for facility system integrations
  ([issue #55](https://github.com/DocForum/docforum-web/issues/55)).
  Added `/facility/integrations` with an API key list (prefix, created, last
  used), create with a one-time secret (copy + warning, dropped from the
  mutation cache and DOM when the dialog closes), and revoke with
  confirmation. Webhook endpoints list URL and event subscriptions, create
  with a one-time HMAC signing secret, send a test delivery, and show recent
  deliveries with status and redelivery. Owner-only access notice, integration
  docs link, and the facility tab nav/header nav updated. New
  `src/features/integrations/` (components, hooks, CSS module),
  `src/services/integrations-service.ts`, types in `models.ts`, MSW
  handlers/fixtures and handler tests. API shapes are assumed pending
  `docforum-core`#125/#126, recorded in `ARCHITECTURE_ESSENTIALS.md` "Known
  assumptions — Phase W4".
- 2026-10-27 — Restored the required CI check name, `Frontend (typecheck + test + build)`;
  the lint step remains in the job.
- 2026-10-27 — Phase W4: partial fulfilment — dispense some items and route the rest elsewhere
  ([issue #54](https://github.com/DocForum/docforum-web/issues/54)).
  The facility queue now carries item-level quantities (prescribed / dispensed /
  outstanding) and can dispense or reject a single item instead of a whole order;
  order-level `partially_fulfilled` is derived from the item rows. Patients get
  an order list and detail page under `/patient/orders`, an "Get remaining items
  elsewhere" flow that routes only the outstanding items to a second facility
  via an eligible-facility picker, and a payment callout that renders
  `docforum-core`'s release rule verbatim — no client-side release amount is
  computed. Items dispensed elsewhere are blocked and disabled, and a 409 from
  `docforum-core` is surfaced as "another facility dispensed this first".
  **Assumed contract.** The item-level fulfilment endpoints, the eligible-facility
  list and the payment-release rule are assumed pending `docforum-core`#73; the
  shapes are recorded in `ARCHITECTURE_ESSENTIALS.md` "Known assumptions".
  The partial-fulfilment item row is modelled as `OrderItemFulfillment` in
  `src/types/models.ts`, not `OrderItem` — `OrderItem` is `main`'s plain order
  line item (`name` / `note`), a different concept, and the two would otherwise
  collide in the same module.
- 2026-10-27 — Restored the `fix/w1-gaps-issues-9-12` → `main` merge so CI runs again. The
  conflict resolution had taken `main`'s side of `package.json` and
  `src/store/auth-store.ts` wholesale, which dropped the `lint` script and
  `@eslint/js` (so `npm run lint` could not start), and removed the CSRF token
  plus the boot-refresh `status`/`beginAuthCheck`/`endAuthCheck` state that
  `RequireSession`, `session.ts`, `api-client.ts` and the mock role switcher
  call — typecheck failed with 25 errors. Both are merged rather than re-picked,
  so idle-timeout sign-out (`signOutDueToIdle`, issue #82) and silent re-auth on
  reload (issue #9) coexist; a timeout sign-out now also clears the CSRF cookie,
  so reload cannot silently re-authenticate on a shared device. The committed
  lockfile was also missing 24 transitive packages, so `npm ci` refused to
  install at all.
  Also fixed the five real lint errors the newly-runnable config found
  (an intentional `case` fall-through in `OrderPaymentPanel`, a useless
  `refreshed` flag in `event-stream-service`, `{}` in the analytics event map,
  and a Playwright fixture `use` callback flagged as a React hook), and pinned
  the browser clock in `e2e/visual.spec.ts`: mock fixtures carry absolute dates,
  and Tyke's handover invite expires on 2026-10-25T09:00Z, so the day it passed
  the patient hub grew an "Invite expired" card and every visual run went red
  with no code change. Verified from a clean `npm ci`: typecheck, lint, 1278
  unit tests, build, `check:dist` and all 79 Playwright tests pass.
  Known gap found while fixing this, not fixed here: mock mode has no handlers
  for `GET /patients/me` or `GET /appointments/mine`, so the patient dashboard
  shows its "some of your information could not be loaded" banner and no
  "Coming up" section under `npm run dev:mock`.
- 2026-10-28 — PR #158 now incorporates the latest `main` while retaining invitation redemption,
  CSRF-aware mock sessions, idle-timeout handling, and the routes and documentation
  added on both branches.
- 2026-10-29 — Fixed the blank home page hero on GitHub Pages. The production CSS minifier
  rewrites motion duration tokens such as `100ms` as `.1s`, and
  `motionDuration()` (`src/hooks/useMotion.ts`) rejected the leading dot, so the
  hero animation threw after hiding its targets and left the headline, subtitle
  and call-to-action at opacity 0 (since #189). The parser now accepts the
  minified form, and `useMotion` fails open: if an animation setup throws, it
  reverts the GSAP context so the content is shown without animation.
- 2026-10-30 — Phase W4: facility settings — location, opening details and price list
  ([issue #56](https://github.com/DocForum/docforum-web/issues/56)).
  - `Location & contact` editor: street address, city, phone/email, OSM map with a click-to-move pin, always-visible latitude/longitude fields as the keyboard-accessible alternative to the map, and per-day opening hours (open/close times with a closed toggle). Required-field, coordinate-range, email-format and opening-time-ordering validation; save/discard with an unsaved-changes guard.
  - `Price list` editor: catalog search (name or code), per-asset price entry (XLM/USDC), an effective-from timestamp, and a newest-first version history labelled current / scheduled / superseded. Decimal input is converted to BigInt-safe stroops client-side with per-asset decimal limits (7), rejecting over-precise, negative, zero and non-numeric amounts before any request. A prominent notice states that existing PaymentIntents keep their snapshotted amount, so price changes never reprice an existing payment.
  - Unsaved-changes guard works with `HashRouter` (capture-phase anchor interception + `beforeunload`) since it isn't a data router.
  - New `facility-settings` service/hooks/feature, `/facility/settings` route (facility-role-gated), Settings links in the header nav and every facility page tab bar, and mock handlers/fixtures for settings, catalog and price history. API shapes are assumed pending `docforum-core#74`/`#127`, recorded in `ARCHITECTURE_ESSENTIALS.md` "Known assumptions".
  - Desktop and mobile screenshots in `screenshots/`.
  - After merging `main`, de-duplicated the `fac-main` price seed so each catalog item's version history loads once, and refreshed the facility-dashboard visual baselines in the CI Playwright image for the new Settings tab.
- 2026-11-18 — Built Phase W7 public information pages with prerendering (#120): six new logged-out pages (`/how-it-works`, `/for-doctors`, `/for-facilities`, `/privacy`, `/accessibility`, `/faq`), each PRD-sourced and registered once in `src/pages/public-routes.ts`, rendered through a shared `PublicPage` shell with `usePageMeta` client-side metadata sync. `npm run build`/`build:pages` now prerender every public route to static HTML via `src/prerender/` (SSR entry rendering the real `<App/>` with an empty auth store) plus `scripts/prerender.mjs`, which writes `dist/<route>/index.html`, `sitemap.xml` and `robots.txt` and fails the build on any validation problem (missing title/description/canonical/og:url, empty `#root`, missing/wrong `<h1>`, leftover loading shell, or authenticated UI leaking in). Cross-links between public pages are rewritten to real crawlable paths (`/faq/`), app-only routes to hash links that boot the SPA, and `restorePublicPathIntoHash()` moves path-based URLs into the `HashRouter` on load. Canonical origin is always the production `https://docforum.github.io/docforum-web/` base regardless of build base. Landing-page GSAP animations hardened to progressive enhancement (content stays visible if GSAP fails — regression-tested). The app shell skips its own `PageHeader` on public routes, so these pages keep one `<h1>`, no breadcrumb duplicate and no header actions. Privacy/Accessibility statements are marked "Draft — pending legal review"; facility accounts described as admin-invited; payouts as Stellar testnet — no invented pricing or compliance claims. `vite.config.ts` disables happy-dom's stylesheet fetching so tests never hit the network. 80 test files and 752/752 tests passing; typecheck, build, prerender and `check:dist` green.
- 2026-11-18 — Phase W7: synchronize logout and acting-for profile changes across tabs
  ([issue #124](https://github.com/DocForum/docforum-web/issues/124)).
  A `BroadcastChannel` carries logout and profile-change signals only — never
  access tokens or user data. Logging out in one tab clears the session and
  React Query cache in the others; switching the acting-for profile follows in
  every tab. Browsers without `BroadcastChannel` keep normal single-tab
  behaviour. Refresh single-flight remains blocked on issue #9's
  refresh-on-reload flow.
- 2026-11-18 — Phase W2: patient confirm receipt or report problem for fulfilled orders
  ([issue #35](https://github.com/DocForum/docforum-web/issues/35)).
  Patients can confirm receipt of medication or report a problem within a time window
  on fulfilled orders and in the dashboard "Action needed" section. Implemented
  against assumed API contracts (see ARCHITECTURE_ESSENTIALS.md "Known assumptions").
- 2026-11-18 — Built Phase W6 catalog management (#67): `/admin/catalogs` adds searchable pagination and create/edit/retire controls for specialties, symptoms, medications and lab tests, an editor for symptom-to-specialty weights, usage verification before retirement, and slug change warnings. Added per-tab query coverage, role gated routing and admin navigation. API assumptions are recorded in `ARCHITECTURE_ESSENTIALS.md` pending docforum-core #23/#60/#69/#70.
- 2026-11-18 — Phase W7: active sessions and Retry-After lockout UX
  ([issue #79](https://github.com/DocForum/docforum-web/issues/79),
  [issue #80](https://github.com/DocForum/docforum-web/issues/80)).
  Account settings lists the user's sessions from docforum-core's
  `GET /auth/sessions` with a coarse "OS · Browser" label (the IP address the API
  returns is never shown) and can revoke one session or every other session. A
  `429` becomes a typed `RateLimitError`; login and signup show an
  account-agnostic countdown and keep submit disabled until `Retry-After` passes,
  the app shell shows one global notice, and React Query never retries a 429
  sooner than the server allows.
- 2026-11-19 — Shared docs now take new content as fragments: a PR adds a file under
  `docs.d/` naming the doc and the heading (or line) its text goes under,
  instead of adding lines to `ROADMAP.md`,
  `ARCHITECTURE_ESSENTIALS.md` or `README.md`. Maintainers fold them with
  `node scripts/docs-fragments.mjs fold`. The new `Docs fragments` CI job fails
  PRs that add lines to those docs directly or whose fragments don't fold.
- 2026-11-19 — Fixed the footer's "Privacy & analytics" link: it pointed at `/privacy`, which
  became the public privacy page in #176, and was a raw `href`, so on GitHub
  Pages it left the app's base path. It is now a router link to
  `/privacy/analytics`, with a regression test.
- 2026-11-19 — The generated API client types (`packages/api-client/src/generated/`) are marked
  `linguist-generated` in `.gitattributes`, so GitHub collapses them in PR diffs,
  and CI now fails if `npm run generate:api` would change the committed file.
- 2026-11-19 — Split the three files nearly every feature PR edited, so PRs stop conflicting
  on them: `src/types/models.ts` is now a barrel over `src/types/models/<feature>.ts`
  (one file per former section; imports from `types/models` are unchanged),
  routes moved from `App.tsx` to `src/routes/<area>.tsx`, and nav entries from
  `Layout.tsx` to `src/navigation/<role>.ts`. No route, nav entry or type changed.
- 2026-11-20 — Adopt shared loading, error, and empty states across patient and admin screens ([issue #106](https://github.com/DocForum/docforum-web/issues/106)).
  `PatientOrdersList`, `PatientOrderDetail`, `MedicationSchedule`, `PaymentHistoryPage`, `PaymentDetailPage`, `AccessLogPage`, `AppointmentDetailPage`, `VerificationsQueue`, and `SpecialtyClaimsConsole` now use `Skeleton`, `QueryState`, `PageError`/`InlineError` with retry, and `EmptyState` with next-step navigation, replacing bespoke loading text and bare error blocks while preserving cold-start hints and screen copy.
- 2026-11-20 — Phase W1: one `signOut(reason)` helper clears every piece of client state
  ([issue #227](https://github.com/DocForum/docforum-web/issues/227)).
  Logout, idle timeout, refresh failure, account deletion, current-device
  revocation, cross-tab logout and the mock dev sign-out all go through
  `src/services/sign-out.ts`, which drops the auth session and CSRF cookie,
  React Query cache, profile/acting-for store, unsaved-changes registry and
  app-owned service-worker caches. Tests assert the query cache and profile
  store are empty after each path.
- 2026-11-20 — Phase W3: "Message patient" in the abnormal results inbox now opens the doctor's existing care thread with that patient instead of logging the patient name to the console ([issue #230](https://github.com/DocForum/docforum-web/issues/230)). The lookup walks every page of the thread list, one request for the whole inbox, so a patient whose thread is beyond the first page still gets the action; rows whose patient has no thread show no message button. No new API shape is assumed — `DoctorMessageThread` already carries `patientProfileId`.
- 2026-11-20 — Phase W7: every routed patient and facility screen is in that role's
  navigation ([issue #231](https://github.com/DocForum/docforum-web/issues/231)).
  Patients gain My orders and Payments entries, facility users gain Insights
  and Settings, and secondary entries (payments, settings) sit after a divider
  so the desktop bar stays on one line; the mobile drawer reuses the same flat
  list. Layout tests now assert each role's expected nav entries so a new route
  without a nav entry is a deliberate choice.
- 2026-11-20 — Phase W7: breadcrumbs come from route metadata instead of raw URL segments
  ([issue #234](https://github.com/DocForum/docforum-web/issues/234)).
  `src/navigation/breadcrumbs.ts` maps path patterns to a human label and
  parent, so a crumb only links when a matching route exists; dynamic ids are
  never rendered as labels and the current crumb uses the page's own title.
  Crumb labels and the breadcrumb nav's accessible name are translated. Tests
  cover doctor consultation, care threads, patient charts and role dashboards.
- 2026-11-20 — Phase W7: the installed PWA follows the device orientation (WCAG 1.3.4,
  [issue #240](https://github.com/DocForum/docforum-web/issues/240)). The
  manifest no longer locks to portrait; below 900px (which covers a 740x360
  landscape mount) the compact drawer navigation is used, short viewports get
  tighter header/page-header spacing, and a new Playwright landscape project
  checks login, patient home, the doctor queue and facility verify for
  horizontal overflow.
- 2026-11-20 — Phase W2: the facility finder uses docforum-core's real public
  `GET /facilities/eligible` instead of the assumed `GET /facilities`
  ([issue #257](https://github.com/DocForum/docforum-web/issues/257)).
  `type` is always sent (the "All facilities" tab asks once per type and
  merges), location goes as `near=lat,lng`, the unsupported free-text `query`
  is applied client-side to name, city and address, and facilities with an
  unknown distance are listed last as "Distance unknown". The mock API returns
  core's `400` for a missing type and for `radiusKm` without `near`.
- 2026-11-20 — Phase W2: compare facility prices for an order item, including price on request
  ([issue #258](https://github.com/DocForum/docforum-web/issues/258)). The facility
  finder accepts the order item's catalog code (`/patient/facilities?catalogItemCode=…`)
  and shows every eligible facility's current price, formatted from BigInt stroop
  strings with the existing helpers (never through `Number`), or "Price on request".
  A sort toggle switches between distance and price, with price-on-request
  facilities always after priced ones and the chosen order announced to screen
  readers. Each priced card lazily loads that facility's price history for a small
  "price changed on …" note; only versions already in force count, so a
  future-dated price is never shown as the current one. Orders that still need a
  facility link to the finder with their item's code. The assumed API shapes are
  recorded in `ARCHITECTURE_ESSENTIALS.md` "Known assumptions".
- 2026-11-20 — Phase W2: data export against docforum-core's real
  `/patients/me/export` endpoints ([issue #259](https://github.com/DocForum/docforum-web/issues/259)).
  `POST /patients/me/export` starts (or reuses) an export and its 202 body
  carries the only id the API offers — there is no list endpoint. Status is
  polled with `GET /patients/me/export/:id`; downloads map `409
  EXPORT_NOT_READY` and `410 EXPORT_EXPIRED` to clear states with a "request a
  new export" action. The password prompt was removed: core reads no body, so
  asking for a password could not verify anything. The export id stays in
  memory/React Query rather than storage (hard rule: no server-derived data in
  localStorage), and the UI states honestly that an export requested before a
  reload cannot be listed.
- 2026-11-20 — Account deletion now calls docforum-core's real `DELETE /patients/me`
  (body `{password}`, `204 No Content`) instead of the assumed
  `POST /account/delete` ([issue #260](https://github.com/DocForum/docforum-web/issues/260)).
  A wrong password (`403 PASSWORD_CONFIRMATION_FAILED`) is shown on the
  password field, the typed `DELETE` phrase stays a client-side check, and a
  double submit sends one request. Guardians may delete their account: core
  revokes guardianships and keeps dependents' profiles and appointments.
- 2026-11-20 — Phase W7: expand error catalogue with all codes documented in docforum-core's API ([issue #276](https://github.com/DocForum/docforum-web/issues/276)).
  Mapped missing backend error codes (including `EMAIL_NOT_VERIFIED`, `FEATURE_DISABLED`, `GUARDIANSHIP_INACTIVE`, `DEPENDENT_NOT_A_MINOR`, `EXPORT_NOT_READY`, `EXPORT_EXPIRED`, `LAB_RESULT_*`, `REFERRAL_NO_ELIGIBLE_TARGET`, `WALLET_NOT_LINKED`, `FACILITY_WALLET_NOT_LINKED`, `PAYEE_TRUSTLINE_MISSING`, `INVALID_CURSOR`, and `OBJECT_STORAGE_NOT_CONFIGURED`) to localized English and Spanish copy with actionable recovery options, guarded by tests against a checked-in code list.
- 2026-11-20 — Phase W5: filter patient payment history by status and date, and export it as CSV ([issue #277](https://github.com/DocForum/docforum-web/issues/277)).
  Patients can filter payments by status (`created`, `awaiting_signature`, `escrowed`, `released`, `refunded`, `failed`) and date range (`from`, `to`), synced to the URL via `useTableUrlState`. Filtered results can be exported to CSV in-memory with progress tracking, BigInt stroop formatting without float arithmetic, formula injection neutralization, and Stellar testnet explorer links.
- 2026-11-20 — Phase W7: doctor and facility screens now use the shared loading, error and
  empty states from issue #106 instead of ad-hoc "Loading…" text and inline
  error paragraphs ([issue #281](https://github.com/DocForum/docforum-web/issues/281)).
  ReferralInbox, ReferralDetailPage, CredentialList, SpecialtyClaimPicker,
  ApiKeysPanel, WebhooksPanel and DoctorAvailabilityPage render a `Skeleton`
  while loading, a catalogue-derived `InlineError`/`PageError` with a retry when
  a request fails, and an `EmptyState` with a next action. Failed background
  refetches keep the loaded content on screen and are reported beside it.
- 2026-11-20 — Phase W3: consultation outcome panel now uses the shared form system ([issue #286](https://github.com/DocForum/docforum-web/issues/286)).
  Outcome, referral and order fields are validated by a zod schema, server field errors are mapped onto the matching fields, and the first invalid field is focused on submit. A consultation recorded before a failed referral/order step is cached and reused on retry, so retrying never records the same consultation twice.
- 2026-11-20 — Phase W4: webhook endpoints must use HTTPS ([issue #287](https://github.com/DocForum/docforum-web/issues/287)).
  The create-endpoint dialog now validates the URL with the shared form system: HTTPS only, `http://localhost` and `http://127.0.0.1` allowed solely in dev/mock builds, URLs with embedded credentials rejected, and at least one event required. **The server must enforce the same rules**: a client-side check alone can be bypassed, so docforum-core needs the matching validation on the create-webhook endpoint.
- 2026-11-20 — Phase W2: structured intake with an autosaved draft (issue #36), patient referral
  accept/decline (issue #4), the waitlist with time-boxed slot offers (issue #16),
  and the full consultation thread (issue #22).
  - `/patient/appointments/:appointmentId/intake` saves each answer per slot in
    memory as the patient types — never browser storage — so a route change or a
    failed submit loses nothing. The draft is cleared only after success, and a
    slot that expired mid-typing (`409`/`404`) keeps it.
  - `/patient/referrals` lists pending referrals before answered ones. Accepting
    asks for confirmation, then shows the appointment `docforum-core` created
    (and links to any intake still owed) rather than just flipping the status;
    declining says the referring doctor will be told. A referral is never
    auto-booked.
  - `/patient/waitlist` plus a "Join waitlist" action on every doctor search
    result and the no-match state. Held offers appear in a patient-dashboard
    banner and count down against the server's clock; the preferred window can be
    edited with `expectedUpdatedAt`, and leaving asks for confirmation.
  - `MessageThread` now sends optimistically with failed/retry/discard states,
    refreshes on `message.created` events with a 30-second poll fallback, loads
    older pages without disturbing visible history, linkifies plain text safely
    (never HTML), keeps a per-thread in-memory draft, and keeps a closed thread
    readable while explaining why it can no longer be replied to.
  PHI drafts are dropped on sign-out, idle timeout and acting-for profile switch.
  `useUnsavedChangesGuard` moved to `src/hooks/` so the intake form can share it
  with facility settings. Backend contracts for intake, referrals and waitlist are
  assumed (`docforum-core` #1/#2, #5–#8 and #57) and recorded under
  `ARCHITECTURE_ESSENTIALS.md` "Known assumptions" via a `docs.d/` fragment.
- 2026-11-20 — Phase W7 platform quality: early backend wake-up and API reachability tracking.
  The app fires a non-blocking `GET /health/live` ping on boot to warm cold-started
  Render instances before login submission. `OfflineBanner` now distinguishes
  browser offline status from an unreachable/waking server, providing a dedicated
  "Our server is waking up / unreachable" banner with a retry action and polite
  live-region announcements when reconnected.
- 2026-11-20 — CI: fork PRs' workflow runs are now approved automatically once they pass
  security review (`PR CI auto-approval`). The workflow runs after `PR malware
  scan` succeeds. It re-runs the scanner, then checks the diff and every
  commit in the PR's history for workflow, editor-config, font, payload-loader,
  npm-script and lockfile changes, and requires every commit to come from the
  PR author, a known AI coding tool account or a GitHub update merge. A PR that
  fails any check is labelled `ci-needs-manual-approval` and waits for a
  maintainer, as before.
- 2026-11-20 — CI: `PR CI auto-approval` also holds PRs whose `Cargo.lock` pulls crates from
  outside crates.io or whose `go.mod` adds a `replace` directive, so the
  approver script is identical in all three repos.
- 2026-11-20 — Phase W7: routing migrated to React Router data routers
  ([issue #112](https://github.com/DocForum/docforum-web/issues/112)). The route
  table is now route objects (`src/routes/<area>.tsx`, assembled by
  `createAppRoutes` in `src/routes/index.tsx`) mounted with
  `createBrowserRouter`/`createHashRouter` (same `VITE_USE_HASH_ROUTER` switch,
  same GitHub Pages semantics). Every page is a `lazy` route module; each
  role-guarded section has its own `errorElement`. `<RequireAuth>` is replaced
  by loader guards (`src/routes/guards.ts`) that still wait for the boot session
  restore (#9) and redirect exactly where it did, plus `RoleGate` to keep the
  decision live while a page is open. Loaders prefetch React Query data
  (`ensureQueryData`) in parallel with the page chunk, so key pages no longer
  fetch only after rendering. The prerender uses the static data-router APIs.
  Tests render the real table with `renderAppAt` (`src/test/render-app.tsx`).
- 2026-11-20 — Phase W7: mutation feedback framework — toasts, optimistic updates and undo
  ([issue #113](https://github.com/DocForum/docforum-web/issues/113)). An
  accessible toast region (`src/components/Toast.tsx`, two permanent live
  regions, never moves focus, dismiss/Escape, auto-timeout paused on hover or
  focus), `useOptimisticMutation` (apply → rollback + error toast → invalidate)
  and `useUndoableAction` (delayed commit with an Undo toast; commits instead of
  dropping on unmount/pagehide). Applied to the notification inbox: mark-one is
  optimistic with rollback, mark-all-read is undoable. Money movement is never
  optimistic — `src/hooks/optimistic-policy.test.ts` fails CI if the helpers or
  an `onMutate` appear in payments, fulfilment or dispute code.
- 2026-11-20 — Phase W7: accessible date and time pickers
  ([issue #114](https://github.com/DocForum/docforum-web/issues/114)).
  `DatePicker` follows the WAI-ARIA date picker dialog pattern (typed entry in
  the locale's order or ISO, modal month grid with full keyboard support,
  min/max and disabled days, "today" in an explicit IANA zone, 44px targets);
  `TimePicker` is a combobox with typed entry (`14:30`, `2:30 pm`, `1430`) and
  stepped suggestions, stating its zone. Both keep native value formats
  (`YYYY-MM-DD`, `HH:mm`) and replace every native date, time and
  datetime-local input in the app. Stories in `DatePicker.stories.tsx`.
- 2026-11-20 — Phase W7: new notifications are announced to screen readers, and icon-only
  header controls have a consistent target size
  ([issue #246](https://github.com/DocForum/docforum-web/issues/246), WCAG 4.1.3
  and 2.5.8). When the bell's unread count goes up, a permanently mounted polite
  live region says "N new notifications. M unread." once per burst
  (`useNewNotificationAnnouncement`, batched through `useAnnouncer`). The count
  from the initial load and any decrease (mark read, mark all read) are never
  announced, and switching account starts from a fresh baseline. `useAnnouncer`
  now accepts a function resolved when the batch flushes, and re-announces a
  batch that reads the same as the previous one. The drawer close button uses an
  `aria-hidden` SVG instead of the "✕" text glyph and keeps its label. It and the
  language switcher are now 36px like the bell and menu toggle (the close button
  was 25×28 and the switcher 32px tall). The mock API panel has a "Simulate a new
  notification" button for checking the announcement.
- 2026-11-20 — Phase W7: performance budget — route-level code splitting, lazy GSAP and
  Lighthouse CI ([issue #99](https://github.com/DocForum/docforum-web/issues/99)).
  Every page is its own lazy chunk (via the #112 data router), so first-load JS
  fell from 368 kB to 165 kB gzip (1,231 kB → 528 kB minified); GSAP is no
  longer downloaded at all for reduced-motion users. `npm run check:bundle`
  enforces `performance-budget.json` in CI, a new Lighthouse CI job
  (`.lighthouserc.json`) fails on LCP/CLS/TBT/script-size regressions, and
  `npm run analyze` produces the bundle treemap (uploaded as a CI artifact).
  The two above-the-fold fonts and the landing route chunk are preloaded.
- 2026-11-21 — Phase W2: doctor directory, booking with structured intake, appointments list,
  and a doctor profile with a week-view calendar (issues
  [#1](https://github.com/DocForum/docforum-web/issues/1),
  [#2](https://github.com/DocForum/docforum-web/issues/2),
  [#3](https://github.com/DocForum/docforum-web/issues/3),
  [#13](https://github.com/DocForum/docforum-web/issues/13)).
  All four read/write through docforum-core's real API only:
  `GET /specialties`, `GET /doctors`, `GET /availability/doctors/:id/slots`,
  `POST /intake`, `POST /appointments` and `GET /appointments/mine`. New routes
  are `/patient/doctors`, `/doctors/:doctorId`, `/patient/book` and
  `/patient/appointments`. The doctor directory and appointments list are linked
  from patient navigation. The booking flow writes the structured intake first
  and treats a booking `409` as its own recoverable "time was just taken" state.
  The week calendar uses roving tabindex with arrow/Home/End keys and names every
  slot with its full date and time range. The only remaining gap is
  `DoctorProfile.timeZone` not being in the public doctor projection; the profile
  labels the doctor's zone only when present (recorded in
  `ARCHITECTURE_ESSENTIALS.md` "Known assumptions").
- 2026-11-21 — Phase W7: the pre-hydration language shell is no longer blocked by the
  production CSP ([issue #225](https://github.com/DocForum/docforum-web/issues/225)).
  The inline script in `index.html` moved to `public/prehydrate-locale.js`, loaded
  as a same-origin classic script before the module entry and base-aware through
  `%BASE_URL%`, so Spanish browsers still get "Cargando DocForum…" and
  `<html lang="es">` on first paint without `script-src` ever allowing inline
  code. The footer analytics link's inline `style` prop became a CSS class, since
  prerendered public pages ship that attribute and `style-src 'self'` refused it.
  `npm run check:csp` (run in CI after the build) now scans every built and
  prerendered HTML page for inline scripts/styles/handlers and verifies the
  pre-hydration file ships. `require-trusted-types-for 'script'` is unchanged.
  No API shape is assumed, so no docs.d fragment accompanies this change.
- 2026-11-21 — Phase W7: deep links survive login ([issue #226](https://github.com/DocForum/docforum-web/issues/226)).
  The route loader guards (`requireRoles`) now remember the attempted path in memory before redirecting a signed-out visitor to `/login`, and `LoginPage` consumes it via `safeReturnPath()` with a role-based allowlist, restoring the originally requested page after authentication while preventing open redirects. An idle-timeout sign-out still lands on the role home, so a shared device never reopens the previous session's page.
- 2026-11-21 — Phase W7: locale stores merged ([issue #228](https://github.com/DocForum/docforum-web/issues/228)).
  The patient locale (en/es) and formatting locale (en-US, en-GB, de-DE, ar-EG)
  now share one store; `dir` is computed from the language subtag and
  `document.lang`/`dir` are synced by `I18nProvider`. `LanguageSwitcher` and
  `LocaleSync` use the new API.
- 2026-11-21 — Phase W7: doctor palette actions and shortcuts are real ([issue #229](https://github.com/DocForum/docforum-web/issues/229)).
  Queue and inbox palette entries navigate to `/doctor/messages`; the consultation
  shortcut (`mod+3`) opens `/doctor/consultation/new`. Shortcut handlers for
  next-patient, open-chart and sign-note surface the palette as a placeholder
  pending backend wiring.
- 2026-11-21 — Phase W7: DataTable and the admin/facility record tables now reflow at 320 CSS px
  ([issue #244](https://github.com/DocForum/docforum-web/issues/244)). Below the
  breakpoint each row becomes a labelled card, the column headers are shown as
  cell labels, and sorting stays available through a dedicated control group.
  Applied to audit events, PHI access logs and the facility payout ledger, with
  Playwright checks that these screens have no horizontal page scroll at 320px.
  Analytics data grids intentionally keep their two-dimensional scrolling.
- 2026-11-21 — Phase W7: facility insights, integrations, settings, order verification and
  fulfillment screens now render their headings, buttons, empty states, errors and
  status labels through the i18n catalogues
  ([issue #251](https://github.com/DocForum/docforum-web/issues/251)). API status
  identifiers and webhook event names stay verbatim, with translated labels and
  descriptions beside them. Each feature has a test that renders under Español.
- 2026-11-21 — Phase W7: doctor availability, referrals, results, today's appointments, patient
  chart and verification screens now render all UI copy through the i18n catalogues
  ([issue #252](https://github.com/DocForum/docforum-web/issues/252)). Counts and
  API status values use ICU messages; weekday and month names still come from Intl,
  now with the app locale. Each feature has a test that renders under Español.
- 2026-11-21 — Phase W7: notifications, search, care timeline/hub, health profile, medications
  and the app shell now render all UI copy through the i18n catalogues
  ([issue #253](https://github.com/DocForum/docforum-web/issues/253)). Counts and
  API status/kind values use ICU messages; symptom vocabulary and weekday/month
  names stay as data/Intl output. Each feature has a test that renders under Español.
  Completing the catalogues grows `en.json` from 434 to 1372 message ids, and the
  English chunk is fetched at boot, which adds ~17 kB gzip to the page's script
  total. The Lighthouse `resource-summary:script:size` ceiling moves from 450 kB
  to 480 kB to cover the bilingual message data; the gzip first-load and lazy
  chunk budgets in `performance-budget.json` are unchanged.
- 2026-11-21 — Phase W4: price list editor against `/facilities/me/prices`
  - Service switched from `/facilities/:facilityId/prices` to `/facilities/me/prices` so the backend determines the facility from the signed-in user.
  - Amounts are sent as integer strings (stroops) converted from decimal enteries using the `parseAssetAmount` BigInt helpers in `src/features/facility-settings/validation.ts`.
  - Prices are versioned (current / scheduled / past) rather than edited in place; writes create new versions via `POST /facilities/me/prices`.
  - Future `effectiveFrom` dates are supported via date/time picker; a `409` conflict is handled by refetching the queue.
  - Decimal precision is validated per asset (XLM/USDC: max 7 decimal places); exponent notation and over-wide decimals are rejected with a `400` error.
  - Writes require a verified email on the user's account.
  - MSW handlers in `src/mocks/handlers/facility-settings.ts` updated to match the new `/me` endpoints.
  - `FacilitySettings.test.tsx` and `FacilitySettings.es.test.tsx` updated to assert the new endpoint shapes and stroops conversion.
- 2026-11-21 — Phase W6: stuck referrals console against `/referrals/admin/*` (issue #273)
  - Queue endpoint switched from `GET /admin/referrals?status=pending&olderThan=...` to `GET /referrals/admin/queue?olderThan=...` per docforum-core#68.
  - New `listStuckReferrals` service function in `src/services/admin-referrals-service.ts` maps the UI's 1/2/3/7-day age thresholds to the `olderThan` query parameter.
  - `listReferralAuditEvents` added to fetch `GET /referrals/admin/:id/audit-events` for the expandable history panel per referral.
  - `listReassignCandidates` updated to query `/admin/doctors?specialtyId&verificationStatus=verified` (unchanged path but service layer now calls the real backend contract).
  - `reassignReferral` and `cancelReferral` now POST to `/referrals/admin/:id/reassign` and `/referrals/admin/:id/cancel` respectively.
  - `409` conflict on reassign (non-pending referral) is handled by closing the dialog and refetching the queue; `404` on queue refetch explains "docforum-core doesn't serve this yet".
  - Loop-flagged filter added to the UI: the reason filter client-side filters loaded pages since docforum-core#68 doesn't define a server-side reason filter.
  - Expandable history panel per referral from the `audit-events` endpoint, showing actor role, action, fromState, toState, reason, and time.
  - MSW handlers updated; test mocks updated to match new endpoint shapes.
  - `StuckReferralsConsole.test.tsx` and `StuckReferralsConsole.es.test.tsx` updated to assert the new service function signatures and audit panel behavior.
- 2026-11-21 — Phase W6: feature flags console against `/admin/feature-flags` (issue #274)
  - Service switched from `/admin/flags` to `/admin/feature-flags` and `PATCH /admin/flags/:key` to `PATCH /admin/feature-flags/:key` per docforum-core#132.
  - `listFeatureFlags` now calls `GET /admin/feature-flags` — returns all flags in the environment, unpaginated (tens of flags, not thousands).
  - `updateFeatureFlag` now calls `PATCH /admin/feature-flags/:key` with the flag key in the URL path.
  - Key validation: new keys must be lowercase dotted segments of up to 64 characters; the backend returns `400` for invalid keys, which the UI maps to field-level errors.
  - `updatedAt` is returned with every flag and displayed in the "Last changed" column; clicking "View in audit trail" links to `/admin/audit?entityType=FeatureFlag&entityId=<id>`.
  - Role targeting and allowlist UI: the edit dialog shows before/after values for enabled, rollout percentage, roles, and user allowlist. A review step renders each changed field side-by-side before the admin confirms.
  - Percentage values must be whole numbers 0–100; allowlist entries must be user UUIDs (emails are rejected).
  - 409 conflict on concurrent edit: the dialog notices when the flag changes under the admin, and offers "Start again from the latest" to reload the server state.
  - MSW handlers updated to match `/admin/feature-flags`; test mocks updated to assert the new endpoint paths and key validation.
  - `FeatureFlagsConsole.test.tsx` and `FeatureFlagsConsole.es.test.tsx` updated to assert the new service function signatures, key validation, and audit trail links.
- 2026-11-21 — CI: less friction for contributors. Screenshot differences on PRs now only
  report (a warning plus the list of changed screens); the new `Visual baselines`
  workflow regenerates the baselines after each merge and pushes them to
  `chore/refresh-visual-baselines` for a maintainer to review. The PR preview
  build no longer re-runs typecheck and unit tests (the Frontend job already
  does), so one failing test is one red check. `Docs fragments` now fails only
  when a PR adds lines straight to a shared doc; a fragment that wouldn't fold
  is a warning with a suggested fix (closest headings, or the shared doc that
  has the heading), shown inline on the PR.
- 2026-11-21 — PR malware scan: flags unsigned commits that are attributed to a maintainer account (anyone with write access) on PRs opened by someone else, as the `unverified-maintainer-identity` note. Signed commits and web-flow merges pass; write access is read from the API, so the script stores no names or emails.
- 2026-11-21 — Visual baselines workflow: the commit message used the bash-only `${GITHUB_SHA::8}`, but the step runs under `sh` in the Playwright container, so the first run that found changed screenshots failed with "Bad substitution" before pushing them (main `2a4fffd4`). It now uses POSIX `printf %.8s`.
- 2026-11-22 — Phase W7: the footer's "Accessibility" link now opens the accessibility
  statement ([issue #220](https://github.com/DocForum/docforum-web/issues/220)).
  `/accessibility` is registered once as a public page and renders
  `AccessibilityStatementPage` in both BrowserRouter and HashRouter builds. The
  duplicate `AccessibilityPage` was removed, the statement was re-reviewed
  against `docs/accessibility/audit.md` (its known limitations and feedback
  route still match), and the route is included in the Playwright axe scan. A
  Layout test now checks that the footer link resolves to a registered route.
- 2026-11-22 — Phase W2: patient orders now have exactly one list and one detail screen
  ([issue #222](https://github.com/DocForum/docforum-web/issues/222)). The
  duplicate `PatientOrdersPage`/`PatientOrderDetailPage` pair and the extra
  top-level `/patient/orders/:orderId` route were removed, so route ranking can
  no longer decide which copy a patient sees. The surviving `OrdersList` gained
  the item-count/outstanding summary, fulfilment badge and expiry from the
  deleted list; the surviving `OrderDetailPage` now composes the QR, print and
  confirm-receipt card with a new `OrderFulfillment` section covering item
  quantities, the payment rule and partial-fulfilment routing. Acting-for
  scoping, notification deep links and the existing `/patient/orders` URLs are
  unchanged, and the coverage from the deleted tests moved to the kept
  components.
- 2026-11-22 — Phase W1: every role now lands on its own dashboard after signing in or
  visiting `/` ([issue #223](https://github.com/DocForum/docforum-web/issues/223)).
  Admins were missing from the landing page's redirect map, and `LoginPage`
  always sent people to `/`. The role → home mapping now lives in one helper
  (`src/navigation/role-home.ts`) used by `HomePage`, `LoginPage`, the invite
  acceptance flow, the mock role switcher and the notifications fallback.
  Unknown roles fall back to the public home page instead of crashing, and the
  invite flow now routes admins and facility staff through the same source of
  truth.
- 2026-11-22 — Phase W1: `?previewRole=` is now a mock/preview-build convenience only
  ([issue #224](https://github.com/DocForum/docforum-web/issues/224)). The
  production bundle no longer reads it or writes a fake `preview-token`
  session, so opening the Pages deploy with `?previewRole=admin` leaves the
  visitor signed out. Reading and stripping the parameter moved into
  `src/mocks/roles.ts`/`src/mocks/setup.tsx` behind the existing
  `mocksEnabled` guard and reuses `activateMockRole`, and the parameter is
  removed from the URL after use. `npm run check:dist` now fails if
  `preview-token` or `previewRole` appears in a production bundle, and
  CONTRIBUTING explains where the parameter is supported. PR preview builds
  (`VITE_PREVIEW_MOCKS=true`) keep the convenience.
- 2026-11-22 — Phase W6: browser journey for admin verification and dispute decisions
  ([issue #294](https://github.com/DocForum/docforum-web/issues/294)). The
  journey approves a doctor with a reason, proves a rejected decision needs one,
  resolves a fulfilment dispute with notes and the final acknowledgement, checks
  the exact request payloads and that each queue updates, and runs axe at every
  step.
- 2026-11-22 — Phase W2: browser journey for acting-for across the patient screens
  ([issue #295](https://github.com/DocForum/docforum-web/issues/295)). The mock
  API now scopes care threads, orders and health entries to the selected acting
  profile, with dependent-only fixtures, and `useMyOrders` sends the acting
  profile id so a switch cannot show one person's orders under another's name.
  The journey switches to the dependent, checks the banner and each screen,
  asserts the profile id on the requests, and switches back to prove no stale
  data remains.
- 2026-11-22 — Phase W7: dark and high-contrast visual baselines
  ([issue #296](https://github.com/DocForum/docforum-web/issues/296)). New
  `visual-dark` and `visual-hc` projects capture the same eight screens in the
  other themes, and the saved `docforum-theme` choice is applied on boot so the
  stylesheet's `data-theme` is what the screenshots (and users) get. The
  high-contrast token set lives in `global.css`; the light baselines are
  unchanged.
- 2026-11-22 — Phase W7: behaviour tests for six untested patient and doctor views
  ([issue #297](https://github.com/DocForum/docforum-web/issues/297)).
  `CareCardList`, `PatientChartPanel`, `AbnormalResultsInbox`,
  `CalendarSubscriptionSection`, `PaymentHistoryList` and `PaymentReceipt` now
  have loading/empty/error coverage and their key interactions, driven through
  the shared MSW server and `renderWithProviders`, with `jest-axe` checks. The
  calendar feed input's label is now actually associated with its input, which
  the new accessibility assertion caught.
- 2026-11-22 — ### Live queue endpoints match docforum-core (#236)
  Starting and completing a visit now use
  `PATCH /appointments/:appointmentId/start` and
  `PATCH /appointments/:appointmentId/complete` (previously `POST`), and today's
  list uses `GET /appointments/doctor/today` with no client-computed date — the
  server scopes the day from the doctor's practice time zone. The OpenAPI
  fixture, generated schema, typed client, MSW handlers and dev-mock queue were
  updated together. A `409` (not scheduled / not checked in / not in progress)
  rolls the optimistic row back and refetches, one deferred PATCH per
  appointment is enforced (a repeated tap or a second action while the first is
  in flight cannot send a conflicting request), and undo after the 4-second
  window is a no-op rather than a reversing PATCH. Contract tests pin the
  methods and paths.
- 2026-11-22 — ### Admin accessibility and keyboard tests (#247)
  Six admin consoles — audit trail, disputes, feature flags, stuck referrals,
  system health and doctor verification — now have `*.a11y.test.tsx` suites that
  run axe over the rendered page and check the labelling patterns they rely on
  (tabs, switches, filter groups, review links). The four destructive dialogs
  (`ResolutionDialog`, `FlagChangeDialog`, `ReassignDialog`, `DecisionDialog`)
  have keyboard suites covering focus entering the dialog, Tab staying inside
  the modal, Escape closing it and focus returning to the control that opened
  it. The suites found and fixed a real defect: the resolution and verification
  dialogs captured the opener after `autoFocus` had already moved focus, so
  closing them dropped focus onto `<body>`. `e2e/axe-allowlist.json` stays empty
  and the new admin routes are in `e2e/routes.ts`.
- 2026-11-22 — ### Admin audit, disputes and feature flags in Spanish (#248)
  The audit trail, fulfilment disputes and feature-flag consoles
  (`src/features/admin-audit/`, `src/features/admin-disputes/`,
  `src/features/admin-flags/`) now take every string through `useT`, including
  filter labels, statuses, validation and resolution copy, placeholders and
  accessibility labels. Pure helpers (`filters`, `queue`, `resolution`, `format`,
  `flags`, `draft`, `errors`) accept an optional translator, defaulting to the
  English ICU fallback so existing tests and non-React callers keep working.
  Audit actions, flag keys, entity ids and user-supplied reasons stay as the API
  sent them. CSV export headers remain stable English (documented in
  `ARCHITECTURE_ESSENTIALS.md`), and Spanish-rendering tests cover all three
  consoles.
- 2026-11-22 — Patient orders and payments, plus the admin audit, disputes and feature-flag consoles, now render in Spanish. Admin Axe and dialog keyboard/focus coverage is extended, and the live queue uses docforum-core's confirmed appointment endpoints with four-second undo and conflict rollback. Closes issues #250, #248, #247 and #236.
- 2026-11-22 — ### Patient orders and payments in Spanish (#250)
  Patient orders and payment screens (`src/features/orders/`, `src/features/payments/`)
  now read all copy through `useT`: headings, empty and error states, buttons,
  placeholders, accessibility labels, fulfilment statuses and every payment
  status. Counts and statuses use ICU plurals/selects in the catalogue, and the
  Spanish catalogue (`src/i18n/messages/es.json`) carries the translations.
  Clinical data — medication and test names, doses, quantities and instructions
  — plus facility names are never translated, and raw API status ids never reach
  the page. Tests render each screen with the Spanish catalogue and assert both
  the translated chrome and the untouched clinical fields
  (`*.es.test.tsx`). The API contract is unchanged.
- 2026-11-22 — Dependents: the add form now sends only `fullName` and `dateOfBirth` to
    docforum-core's strict `POST /patients/me/dependents`, validates the age of
    majority (18 by default) before submitting, and shows
    `DEPENDENT_NOT_A_MINOR` on the date-of-birth field. Acting-for health
    screens now explain `GUARDIANSHIP_INACTIVE` as the end of the guardianship
    handover instead of surfacing a raw 403.
- 2026-11-22 — Orders: the patient order list and detail now show item-level fulfilment
    progress from docforum-core's
    `GET /pharmacy-orders/orders/:orderId/fulfillment-status?orderType=`
    endpoint — a status badge plus "2 of 3 items dispensed" (never colour-only).
    A partially filled order links to the existing remaining-items facility
    picker so the rest can be collected elsewhere. Progress refreshes on focus,
    every 30 seconds, and after routing remaining items; superseded order
    versions never show progress, only the current version does.
- 2026-11-22 — Doctors can now issue **multi-item prescriptions** and **lab orders** from
    the consultation screen, against docforum-core's real endpoints
    (`POST /orders/consultations/:consultationId/prescriptions` and
    `.../lab-orders`). Closing the visit creates the consultation
    (`POST /orders/consultations`), then the outcome panel offers a
    Prescription tab (one or more medications, each with dose, frequency and
    duration) and a Lab order tab (one or more tests, urgency and optional
    clinical instructions).
  - Every order carries exactly one price: a facility catalog item code priced
    from that facility's published list, or a manual amount typed in XLM and
    converted to integer stroops. The dispensing pharmacy / fulfilling lab is
    chosen from `GET /facilities/eligible`, so an order can't be sent to a
    facility that can't fulfil it.
  - Issued orders are shown with their payment intent, full details and an
    append-only notice, and a profile that isn't verified sees the gate up
    front plus a link to the new `/doctor/verification` page. A `403` from the
    API is explained in the form (with the same link), never as a generic error.
- 2026-11-22 — Fix: the saved theme is applied on boot again, and the `visual-dark` and
  `visual-hc` Playwright projects are back
  ([issue #296](https://github.com/DocForum/docforum-web/issues/296)). Both were
  part of #359 but were lost in merges from `main` before it landed, so a saved
  dark or high-contrast choice was forgotten on reload and every screenshot in
  the `Visual baselines` workflow failed on `<html data-theme>`.
- 2026-11-22 — Backup and merge-artefact files (`*.bak`, `*.orig`, `*.rej`) are now caught only by CI's
  `npm run check:no-backups` step, not by the malware scanner
  ([issue #298](https://github.com/DocForum/docforum-web/issues/298)). A leftover
  `.orig` from resolving a conflict is a fixable mistake, not malware: the
  scanner rule blocked the required `Malware scan` check, stopped CI from being
  auto-approved, and skipped scanning the file's contents. The CI step still
  fails the `Frontend` job with instructions to delete the file.
- 2026-11-22 — Phase W7: removed five committed editor backups (`src/App.tsx.bak` among them)
  and made CI reject new ones ([issue #298](https://github.com/DocForum/docforum-web/issues/298)).
  `*.bak`, `*.orig` and `*.rej` are now ignored, `npm run check:no-backups` runs
  in the Frontend job, and the PR malware scan flags such files by name.
- 2026-11-22 — Phase W7: ESLint now enforces three architecture rules that were review-only
  ([issue #299](https://github.com/DocForum/docforum-web/issues/299)). Raw
  `fetch` is limited to `src/services/api-client.ts`,
  `event-stream-service.ts`, `src/utils/analytics.ts` and the package client;
  browser storage is limited to the time-zone preference; `MOCK_*` fixtures are
  limited to `src/mocks/` and tests. Existing violations carry file-level
  disables pointing at the issue, and `check:dist` also looks for fixture
  markers in the production bundle.
- 2026-11-22 — Phase W7: route paths now live in one typed table,
  `src/routes/paths.ts` ([issue #300](https://github.com/DocForum/docforum-web/issues/300)).
  Route definitions, navigation, notification fallbacks, the patient hub and the
  doctor dashboard build targets through `paths.*`/`patientSections`, so a renamed
  route fails `npm run typecheck`. The unrouted `/doctor/consultation/new` action
  now goes to the queue, the duplicate `/patient/orders` routes are gone, and new
  hand-written `to="/…"`/`navigate('/…')` literals show up as lint warnings.
- 2026-11-22 — Phase W7: `npm run check:contract-drift` lists every `apiFetch`-family call in
  `src/services` and the package client against docforum-core's endpoint docs,
  marked documented, assumed or drifted ([issue #301](https://github.com/DocForum/docforum-web/issues/301)).
  It reads a local core checkout or fetches the pinned ref, runs warn-only in CI,
  and reports 11 assumed / 120 drifted calls today so the drift is visible.
- 2026-11-23 — Phase W7: footer privacy analytics link reliability
  ([issue #221](https://github.com/DocForum/docforum-web/issues/221)).
  Replaced raw `<a href="/privacy">` anchor in footer with `<Link to="/privacy/analytics">` using shared `styles.navLink` class, matching the Accessibility link behavior. Also replaced root-absolute `<a href="/admin/closures">` in AdminClosuresPage.tsx with `<Link to="/admin/closures">`. Footer links now render within the router, preserving session and avoiding full navigation / GitHub Pages 404. Translated labels retained.
- 2026-11-23 — Doctor's day: scheduled visits can now be marked **no-show** or
    **cancelled** from today's appointments list and from the queue's
    "Still expected" rows, after a confirmation dialog that names the patient.
    Both actions call docforum-core's
    `PATCH /appointments/:appointmentId/status`, refresh today's list, the live
    queue and practice insights so no-show metrics and referral cascades show
    up immediately. No-show isn't offered before the appointment's start time,
    and a linked referral's consequence (back to pending, or expired after
    repeated no-shows) is stated before confirming. A `409` — someone else
    already changed the appointment — closes the dialog, says the visit is no
    longer scheduled, and refreshes the list.
- 2026-11-23 — Phase W3: "Referrals I've sent" for doctors, including expired and
  loop-flagged referrals ([issue #265](https://github.com/DocForum/docforum-web/issues/265)).
  The doctor referrals page now has Received/Sent tabs; Sent reads
  `GET /referrals/created`, shows target doctor/specialty, status, age and
  badges for expired-after-no-shows (referring doctor notified) and
  loop-flagged referrals, newest needing attention first, and links each row
  to the existing role-scoped detail. The endpoint is unpaginated, so the
  whole array is sorted in one pass; snapshot notes are never rendered in the
  list. The referrals page was also mounted at `/doctor/referrals` and added
  to doctor navigation (it existed but had no route). Mock mode seeds one row
  per status through `GET /referrals/created`. Assumed target-name expansions
  are recorded in `ARCHITECTURE_ESSENTIALS.md` as a docs fragment.
- 2026-11-23 — Fulfillment writes now go through docforum-core's real pharmacy-order routes
  ([issue #269](https://github.com/DocForum/docforum-web/issues/269)). Record
  status is limited to `in_progress`/`rejected`; dispensing (and marking an item
  unfulfilled) uses the item PATCH, which is one-shot. The queue refreshes on a
  `409` and explains that the item may have been dispensed elsewhere instead of
  offering a retry. `fulfilled` is derived server-side and the old client-side
  fulfil action was removed.
- 2026-11-23 — The facility payout ledger now reads the real
  `GET /payments/facility/ledger`
  ([issue #271](https://github.com/DocForum/docforum-web/issues/271)). Status and
  date filters, cursor pagination and lifecycle totals are server-side; totals
  are no longer summed in the browser. BigInt stroop amounts stay strings, the
  ledger no longer shows patient names the API doesn't return, an
  `INVALID_CURSOR` resets to the newest page, and the fake fallback data was
  removed so an API failure is visible instead of masked.
- 2026-11-23 — Admins can clear a user's login lockout from `/admin/system`
  ([issue #275](https://github.com/DocForum/docforum-web/issues/275)). The panel
  validates the email, asks for confirmation, and calls the real
  `POST /auth/login-attempts/clear`; the response reports only how many throttle
  buckets were cleared, so it cannot reveal whether an account exists. No
  free-text reason is collected because docforum-core's audit trail records the
  acting admin and does not accept one.
- 2026-11-23 — Warn facilities when payouts are blocked by a missing wallet or trustline
  ([issue #279](https://github.com/DocForum/docforum-web/issues/279)). The
  facility dashboard and payouts page now show a persistent banner while
  docforum-core is refusing this facility's payments, derived from the existing
  wallet-link query plus the `FACILITY_WALLET_NOT_LINKED` and
  `PAYEE_TRUSTLINE_MISSING` codes returned by facility payment calls. Copy is
  written for non-technical staff — what stops working, who to ask, and what
  "add a USDC trustline" means; the banner clears once the link is confirmed or
  a payment call succeeds. `useFacilityLedger` now records those errors instead
  of hiding them, and mock mode gained `no payout wallet` / `missing trustline`
  scenarios that answer the payout-ledger read with the blocking codes so both
  states are reproducible with `npm run dev:mock`. No Stellar calls were added
  to this repo (hard rule 1).
- 2026-11-23 — Phase W5: validate the Stellar address checksum before linking a payout wallet
  ([issue #280](https://github.com/DocForum/docforum-web/issues/280)).
  `WalletLinkForm` now rejects payout addresses whose StrKey CRC16-XModem
  checksum fails (offline base32 + CRC16-XModem in
  `src/features/payments/strkey.ts`, no Stellar SDK) with "This address has a
  typo", before anything is sent to docforum-core. Muxed (`M...`) addresses
  are rejected, lowercase input is rejected with a hint instead of being
  uppercased, and the server remains the authority.
- 2026-11-23 — Phase W7: unit-test the shared UI primitives, and stop the Dialog backdrop dismissing a form mid-edit ([issue #290](https://github.com/DocForum/docforum-web/issues/290)).
  `src/components/Dialog.tsx` closes only on a primary-button press that starts on the backdrop itself: selecting text and releasing outside the panel, and right-clicking the backdrop for the context menu, no longer throw away a half-filled form. Adds `Dialog.test.tsx`, `TextField.test.tsx`, `FormError.test.tsx`, `LiveRegion.test.tsx` and `RequireFlag.test.tsx` (43 tests) over open/close, focus return, `aria-*` wiring, error association and flag gating — the primitives every role's screens build on, which had no tests of their own.
- 2026-11-23 — Phase W7: unit-test the shared hooks that gate and hydrate the UI ([issue #291](https://github.com/DocForum/docforum-web/issues/291)).
  Adds `useServerEvents`, `useRealtimeCacheSync`, `useOnlineStatus`, `useFocusTrap`, `useErrorText` and `useZodForm` test files (51 tests): one tab-wide SSE connection per event type with subscriptions removed on unmount, the event-to-React-Query invalidation map, queries pausing while offline and resuming on reconnect, the focus trap's containment and restore behaviour, server errors turned into translated copy that never leaks the raw message, and schema-driven form validation. These hooks sit between the API and every screen but were only exercised through the screens themselves.
  It also takes `useUnsavedChangesGuard` from 2 tests to 18, pinning the unload warning and every click the guard has to leave alone: modifier and non-left clicks, a click another handler already cancelled, a click that is not on a link, `target="_blank"`, download links and a link to the page you are already on. Those branches were untested when the hook landed on main, and they were what held `src/hooks/**` below the floor #292 sets for it.
- 2026-11-23 — Phase W7: put the shared components and hooks under the coverage gate ([issue #292](https://github.com/DocForum/docforum-web/issues/292)).
  `npm run test:coverage` now measures `src/components/**` and `src/hooks/**` alongside `src/features/**` and `src/services/**`, so a primitive used by every screen can no longer lose all its tests without CI noticing. Each new folder also gets its own threshold floor in `vite.config.ts` (`src/components/**` 87/82/89/88, `src/hooks/**` 95/89/95/97) so one folder cannot slide to zero while the aggregate still clears it. Nothing was lowered to get there: the existing aggregate floors (78/70/77/79) are untouched, the two folders measure above their own floors (88.2/82.4/89.7/88.9 and 95.6/91.0/95.7/97.9), and the total measures 83.6/75.4/82.3/85.5. The hooks floor did go red once while this branch was being rebased onto a moving main — `useUnsavedChangesGuard.ts` arrived from #329 with eight untested statements — and it was cleared by testing that hook (#291), not by moving the number. Floors and what they gate are recorded in `ARCHITECTURE_ESSENTIALS.md`.
- 2026-11-23 — Phase W4: a browser journey takes a facility owner through setup, and staff see none of it ([issue #293](https://github.com/DocForum/docforum-web/issues/293)).
  `e2e/journeys.spec.ts` now walks the owner-only screens against the mock API — add a price version, create an API key, add a webhook endpoint, invite a staff member — and asserts the exact four `POST`s the screens send, that an API key's `df_live_…` secret and a webhook's `whsec_…` signing secret leave the DOM once their dialog is closed (the list only ever carries the prefix), and axe at every step. A second case rewrites the membership response to `staff` and checks the owner controls — invite, create key, add endpoint — are not on screen at all. These dialogs, one-time secrets and unsaved-change guards were previously only exercised unit-deep. Walking the screen is also what found the bug it fixes: the API key and webhook-delivery tables labelled their action column with `<th aria-label="Actions" />`, and axe's `empty-table-header` rule accepts only visible text, so both headers now read `Actions`.
- 2026-11-24 — Added a shared `Upload` control for intake, lab results, facility
  fulfillment and messaging. It supports drag-and-drop, a keyboard picker,
  mobile camera capture, signature-based image/PDF validation, image
  downscaling, per-file progress, cancel and retry, with file contents kept in
  component-local state. `apiUpload` adds an XHR transport to the service layer
  for upload progress; endpoint shapes remain documented assumptions.
  Closes [#115](https://github.com/DocForum/docforum-web/issues/115).
- 2026-11-24 — Phase W2: appointment cancellation with policy-aware messaging
  ([issue #15](https://github.com/DocForum/docforum-web/issues/15)). The
  cancellation dialog reads the per-appointment policy from `docforum-core`
  instead of hard-coding a cutoff, explains slot release, late-cancellation
  recording and the referral consequence before confirming, stays available
  after the cutoff, and refreshes the appointment detail and lists on success.
  The policy and cancel writes are assumed shapes pending docforum-core#56.
- 2026-11-24 — Phase W2: patient lab results list and detail viewer
  ([issue #24](https://github.com/DocForum/docforum-web/issues/24)). New
  `/patient/results` and `/patient/results/:resultId` screens show the
  backend's flag (normal, abnormal, critical), explain what a flagged result
  means and what happens next, and withhold held results until a doctor
  reviews them. PDFs and images open in a lazy in-app viewer fetched as an
  authenticated blob, with download. Assumed shapes pending docforum-core#72.
- 2026-11-24 — Phase W2-W5: coordinate real pharmacy routing, multi-target consultation
  referrals, raw lab-result uploads, and payment-intent receipt details
  (issues #263, #266, #268, and #272). The coordinated change adds 400/409,
  422, upload, and 404 recovery copy while preserving the real API boundaries
  and no-direct-Stellar rule.
- 2026-11-24 — Phase W2: patients can review open and expired follow-up requests and book an
  open request with the same doctor inside its suggested window
  ([issue #31](https://github.com/DocForum/docforum-web/issues/31)). The existing
  intake is carried forward; no new intake step is shown.
- 2026-11-24 — Phase W6: admin operations overview replaces the payments console at `/admin`
  ([issue #68](https://github.com/DocForum/docforum-web/issues/68)). The landing
  page now shows one card per queue with count, oldest-item age and a drill-down
  link, mutes sections the backend reports as unavailable, refreshes every minute
  while visible, and keeps every console reachable when the aggregated endpoint
  is not served. The payments console moved unchanged to `/admin/payments/console`.
  Assumed shape pending docforum-core#123.
- 2026-11-24 — Phase W6: added the admin-only `/admin/metrics` dashboard for no-show rate
  and booking lead time, with date filtering, metric definitions, accessible
  table alternatives, suppression indicators and explicit unavailable states
  ([issue #69](https://github.com/DocForum/docforum-web/issues/69)).
- 2026-11-24 — Phase W6: admin user management at `/admin/users`
  ([issue #70](https://github.com/DocForum/docforum-web/issues/70)). Search by
  email or name, role/status filters and pagination are URL-synced; the detail
  dialog shows role, status and live session count, deactivation requires a
  10–500 character reason with a second confirmation, accounts can be
  reactivated, and admin invites can be sent, listed and revoked. The
  last-active-admin guard is surfaced as its own explanation. Assumed shapes
  pending docforum-core#39.
- 2026-11-24 — Phase W7: Storybook's CSF catalogue builds cleanly, and patient hub subpages
  load their own chunks on demand to keep the home route's Lighthouse blocking
  time within budget ([issues #97](https://github.com/DocForum/docforum-web/issues/97)
  and [#99](https://github.com/DocForum/docforum-web/issues/99)). The default
  appointment-time test now follows the runtime's local time zone instead of
  assuming UTC.
- 2026-11-24 — Phase W7: added the Vite-powered Storybook catalogue, accessibility addon,
  interactive stories for shared controls, contributor guidance and a Pages
  deployment at `/storybook/` without changing the app's deploy path
  ([issue #97](https://github.com/DocForum/docforum-web/issues/97)).
- 2026-11-25 — Session expiry notice on login page (issue #284).
  When a previously authenticated user's session expires and a refresh attempt
  fails with HTTP 401 or 403, the login page now displays a notice explaining
  that the session has expired. The notice:
  - Uses the existing translation system (English: "Your session has expired —
    you have been signed out. Anything you hadn't saved is gone; sign in again to
    continue.").
  - Is accessible (role="status").
  - Appears alongside the existing idle-timeout notice without confusing the two
    reasons.
  - Is not displayed on a fresh visit where no refresh cookie/session exists.
  The sign-out reason 'session-expired' is set by the shared sign-out helper when
  a refresh fails, and cleared on successful login via setSession.
  Closes #284.
- 2026-11-25 — Router-aware unsaved-changes guard (issue #285).
  Replaced the two existing unsaved-changes guard implementations with one
  reusable hook (`useUnsavedChangesGuard`) that protects dirty forms against:
  - In-app navigation blocking (links, programmatic navigate(), back/forward,
    command palette) via React Router's useBlocker.
  - Browser tab close/refresh protection via beforeunload.
  - Shared accessible Dialog component (replaces window.confirm).
  - Shared unsaved-changes store updates (idle-timeout warning continues to work).
  The shared hook was migrated to three editors:
  1. Facility settings — FacilitySettingsView now uses the shared guard.
  2. Consultation notes — ConsultationNote now uses the shared guard to protect
     draft content.
  3. Health profile — HealthSection now uses the shared guard instead of the
     old useUnsavedChangesWarning hook.
  Key design decisions:
  - The app uses createBrowserRouter (data router), so useBlocker is supported
    without a router migration.
  - The guard explicitly bypasses forced authentication transitions: expired
    session sign-out, idle-timeout sign-out, and auth redirects to /login cannot
    become trapped behind the dialog.
  - Multiple dirty forms each maintain independent state via the shared store.
  - On successful save, the form is marked clean and navigation blocking is
    removed.
  Closes #285.
- 2026-11-26 — Phase W7: the mobile navigation drawer is now a real modal dialog when open
  and completely inert when closed, so its links are no longer reachable by Tab
  while it is hidden (aria-hidden-focus, aria-modal on a nav). Closes issue
  #239.
  `src/components/Layout.tsx` marks the closed drawer `inert` and every part of
  the page behind the open drawer `inert`; the open drawer is a labelled
  `role="dialog"` ("Mobile navigation menu") that contains the labelled nav,
  uses the shared `useFocusTrap` so focus cannot escape and links added later
  are still covered, closes on Escape, and returns focus to the menu toggle.
  `src/components/Layout.test.tsx` asserts the closed drawer's `inert` attribute
  (happy-dom does not implement inert) and that Tab wraps inside the open dialog
  with Escape restoring focus to the toggle; `e2e/accessibility.spec.ts`
  confirms the tab order and axe (`aria-hidden-focus`) at phone width in both
  states.
