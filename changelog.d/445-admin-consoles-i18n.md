Phase W6: the operations overview and the admin users, metrics and catalog
consoles now render in Spanish
([issue #445](https://github.com/DocForum/docforum-web/issues/445)).
`AdminDashboardPage.tsx`, `OverviewBoard.tsx`, `AdminUsersConsole.tsx`,
`AdminUserDialog.tsx`, `AdminInvitesPanel.tsx`, `AdminMetricsDashboard.tsx` and
`CatalogConsole.tsx` route their copy through `t()` with ICU plurals and
selects; CSV headers stay English. Adds `AdminConsoles.es.test.tsx` and full
`es` catalogue entries.
