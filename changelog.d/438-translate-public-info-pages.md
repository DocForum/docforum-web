Phase W7: the How it works and FAQ public pages are translated
([issue #438](https://github.com/DocForum/docforum-web/issues/438)).
Both routes now read every heading, step, question, answer, callout title and
rich-text link from the catalogues through `useT`/`useRichT`, with each FAQ
answer kept as one message using tags for its links. `PublicPage` accepts
localized heading/title/description overrides so the client updates the tab and
metadata while prerendered HTML stays English. Full English and Spanish entries
were added, `check:i18n` understands `richT`, and
`PublicInfoPages.es.test.tsx` covers the Spanish headings, links and ICU
plurals.
