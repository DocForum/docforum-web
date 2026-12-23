Phase W7: unit and seeded property tests for message linkification
([issue #428](https://github.com/DocForum/docforum-web/issues/428)). Fixes a bug they found: a scheme with no
valid host, such as `https://...`, stays plain text instead of becoming a dead
link.
