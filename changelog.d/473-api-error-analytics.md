Phase W7: privacy-preserving analytics now counts API failures
([issue #473](https://github.com/DocForum/docforum-web/issues/473)).
A new `api_error` event records only the error code (limited to the error
catalogue, else `UNKNOWN`), HTTP status and matched route pattern, emitted from
the React Query cache's `onError` and de-duplicated per code and route within a
page view. The `/privacy/analytics` page explains it.
