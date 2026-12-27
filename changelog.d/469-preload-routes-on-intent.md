Phase W7: hovering or focusing a header or drawer nav link, or highlighting
a command palette item, now starts downloading that page's code
([issue #469](https://github.com/DocForum/docforum-web/issues/469)), so the
click doesn't wait for it. Only code is preloaded, never data, each page
once, and nothing is preloaded when the browser asks to save data.
