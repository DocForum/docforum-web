Phase W6: the admin invites panel now uses docforum-core's real
`GET /admin/invites` and `DELETE /admin/invites/:id` shapes
([issue #425](https://github.com/DocForum/docforum-web/issues/425)).
It filters by pending, accepted, expired and revoked, loads more by cursor and
shows expiry as relative and exact time. Revoking an invite that was already
revoked counts as success with a note; a `409` says the invite was already
accepted and reloads the list. Focus moves to the neighbouring row after a
revoke.
