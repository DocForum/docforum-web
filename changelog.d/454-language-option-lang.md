Phase W7: every language option in the language switcher now carries the
`lang` of its locale ([issue #454](https://github.com/DocForum/docforum-web/issues/454)),
so a screen reader pronounces "Español" with Spanish rules on an English page
and "English" with English rules on a Spanish page (WCAG 3.1.2). The `lang` is
taken from `SUPPORTED_LOCALES`, so adding a locale needs no extra step. Added
`LanguageSwitcher.test.tsx` and `LanguageSwitcher.stories.tsx` (this repo has no
`ComponentCatalogue.stories.tsx`; the story follows the local CSF stub style
used by `DataTable.stories.tsx`).
