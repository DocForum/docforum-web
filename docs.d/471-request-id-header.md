---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---

### `X-Request-Id` header and CORS (issue #471)

The API client now sends a random `X-Request-Id` on every request, including
uploads, blob downloads and the event stream. The core Express `cors` middleware
does not set `allowedHeaders`, so it reflects requested headers for allowed
origins and does not need an explicit `Access-Control-Allow-Headers` change.

The current core CORS configuration does not expose `X-Request-Id` to
cross-origin browser JavaScript. The client therefore uses the response header
when the browser can read it and otherwise falls back to the id it sent. If core
normalizes or replaces the inbound id and the browser must see that canonical
value, expose `X-Request-Id` in the core CORS configuration. No response body
shape is assumed.
