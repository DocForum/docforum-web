Phase W7: added `docs/i18n.md`, the translation guide
([issue #497](https://github.com/DocForum/docforum-web/issues/497)). Covers
the `t()` signature, message id naming from existing keys, ICU examples for
plural, select, dates and rich-text tags, the shared formatters (`useFormat`,
`useFormatters`, `ZonedTime`, `useTimeZone`), what must never be translated,
what `scripts/check-i18n.mjs` checks and how to fix each failure, the steps
for adding a locale plus RTL notes, writing a `*.es.test.tsx`, and reviewing a
translation. Linked from `CONTRIBUTING.md`.
