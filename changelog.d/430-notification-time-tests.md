Phase W7: tests for relative notification timestamps, covering every band,
clock skew, invalid input and the Spanish catalogue
([issue #430](https://github.com/DocForum/docforum-web/issues/430)). Fixes a bug they found: calling
`formatNotificationTime` without a translator returned the raw ICU plural
source instead of "5 min ago".
