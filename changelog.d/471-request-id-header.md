Phase W7: every API request now sends a random `X-Request-Id`, stable across retries and the 401 refresh replay, and keeps the echoed id on `ApiError.requestId`
([issue #471](https://github.com/DocForum/docforum-web/issues/471)).
Sentry events for an `ApiError` carry the id as a `request_id` tag after the PHI scrubber runs.
The header is also sent on uploads, blob downloads and the notification event stream.
