Keyboard focus and in-page targets now clear the sticky header. `Layout`
publishes the live header height as `--header-height` with `ResizeObserver`
and the document uses it as `scroll-padding-top`; the skip link scrolls and
focuses the main region without changing the hash route. Browser tests cover
Tab focus on the FAQ and signup pages at desktop and mobile widths.

Closes [#451](https://github.com/DocForum/docforum-web/issues/451).
