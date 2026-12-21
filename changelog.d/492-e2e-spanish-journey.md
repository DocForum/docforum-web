Phase W7: browser journey for switching to Spanish and keeping it
([issue #492](https://github.com/DocForum/docforum-web/issues/492)).
`e2e/journeys.spec.ts` switches the mock patient to Español from the header,
checks `<html lang="es">`, the Spanish navigation labels, translated orders
and payments pages, a Spanish-formatted payment date, and that the choice
survives navigations and a reload. The language choice is now stored in
`localStorage` under `docforum-locale` (`src/store/locale-store.ts`), so a
manual switch survives reloads until docforum-core exposes a server-side
locale.
