Phase W6: the admin user directory now uses docforum-core's real
`GET /admin/users` query ([issue #424](https://github.com/DocForum/docforum-web/issues/424)).
It filters by the start of the email address, role and state, and pages by
cursor; all of it lives in the URL. Deleted accounts show as "Deleted account"
with no email and no actions. Core returns no name, session count or
deactivation reason, so the console no longer shows them. The mock rejects
unknown parameters with a `400`, like core.
