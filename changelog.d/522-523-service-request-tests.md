Phase W7: request tests for twelve services that had none
([issue #522](https://github.com/DocForum/docforum-web/issues/522),
[issue #523](https://github.com/DocForum/docforum-web/issues/523)).
`src/services/patient-services.request.test.ts` covers follow-ups, waitlist,
calendar, health profile, prescriptions and lab results;
`src/services/facility-admin-services.request.test.ts` covers facility
settings, facility team, integrations, insights, admin users and audit. Each
exported function's method, path, query string, body and `Authorization`
header is pinned through `recordRequests()` in `src/test/record-requests.ts`,
which records requests on the shared MSW test server; use it for new service
tests.
