Routed the admin success-metrics dashboard
([issue #478](https://github.com/DocForum/docforum-web/issues/478)).
`/admin/metrics` now mounts the existing dashboard behind the admin guard
and is linked from the operations overview and admin navigation, with a
translated breadcrumb title. The back link now returns to the operations
overview.
