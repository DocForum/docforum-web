Phase W7: server-error screens show a short copyable support reference
([issue #472](https://github.com/DocForum/docforum-web/issues/472)).
`PageError` and `InlineError` take an optional `reference` prop that shows the
first 8 characters of the request id with a copy button (falling back to text
selection without the Clipboard API). `QueryState`, `ErrorBoundary` and the
route error element pass it only for 5xx and network failures, not validation
errors.
