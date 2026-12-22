Dev-only pseudo-locale for spotting untranslated UI copy ([issue #515](https://github.com/DocForum/docforum-web/issues/515)).
In a Vite dev build, open the mock DevPanel toggle or load
`?locale=pseudo` to render the English catalogue with accented letters,
~35% padding and brackets while preserving ICU placeholders/plural/select
syntax and rich-text tags. Dates and numbers stay on the English formatting
locale. Production builds drop the module behind the `import.meta.env.DEV`
guard (`npm run check:dist` asserts its markers are absent), and pseudo is
not listed in `SUPPORTED_LOCALES` or either language switcher.
