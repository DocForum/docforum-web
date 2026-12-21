---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---
### Two-factor recovery-code warnings (issue #487)

`POST /auth/2fa/verify` may return an optional boolean `recoveryCodeUsed` on
the session response. When present and true, the login flow makes one
follow-up `GET /auth/2fa/status` call to read `unusedRecoveryCodes` and shows
the low-code warning once before the user continues. A response without the
field is treated as an authenticator-code sign-in. Recovery codes themselves
are never stored, returned in the status response, or sent to logs.
