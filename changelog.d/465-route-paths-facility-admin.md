Phase W7: Replace hand-written route strings in facility and admin pages with paths builders ([issue #465](https://github.com/DocForum/docforum-web/issues/465)).

AdminDashboardPage, AdminPaymentsConsolePage, OrderVerifyPage, FacilityTeamPage,
FacilityPaymentsPage, FacilityDashboardPage, FacilitySettingsPage, FacilityIntegrationsPage
and FacilityInsightsPage now build every link through `paths.*` (or `patientSections` for
relative links) instead of literal `to="/..."` strings. `local/no-route-literals` is an
error for those nine files, so any future literal target fails `npm run lint`. No link
text or target changed.
