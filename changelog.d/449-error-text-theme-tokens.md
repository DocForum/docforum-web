Phase W7: error and warning text in the facility team and integration dialogs
now uses the shared `FormError` component and the `--color-danger` token
([issue #449](https://github.com/DocForum/docforum-web/issues/449)). Replaced
the hard-coded `#b3261e` inline colours in `CreateApiKeyDialog.tsx`,
`CreateWebhookDialog.tsx`, `WebhookDeliveries.tsx` and `PendingInvitesList.tsx`.
`FormError` takes an optional `id`, and the field (or revoke button) points at
it with `aria-describedby`, so each error is announced once with `role="alert"`
and linked to its control. A failed invite revoke now shows an error instead of
failing silently; its copy is in `en.json`/`es.json`
(`facilityTeam.revokeError`). No API shape assumed.
