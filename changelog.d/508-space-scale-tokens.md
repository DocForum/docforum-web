Phase W7: add the missing `--space-5` (1.25rem) and `--space-10` (2.5rem)
steps to the spacing scale in `src/styles/global.css`
([issue #508](https://github.com/DocForum/docforum-web/issues/508)).
Screens that used those steps now get their intended gap, margin and padding
back instead of collapsing to zero.
