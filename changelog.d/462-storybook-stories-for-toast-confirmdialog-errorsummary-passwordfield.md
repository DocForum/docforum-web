Phase W7: Storybook stories for Toast, ConfirmDialog, ErrorSummary and
PasswordField ([issue #462](https://github.com/DocForum/docforum-web/issues/462)).
Added `Toast.stories.tsx`, `ConfirmDialog.stories.tsx`,
`ErrorSummary.stories.tsx` and `PasswordField.stories.tsx` with their main
states and a play function for each component's key interaction (hover pauses
the toast timer, Escape closes the dialog and returns focus, an error-summary
link focuses its field, and the password toggle reveals the value). All copy
is obviously fake demo text. No assumed API shape was introduced, so no
`docs.d/` fragment is needed.
