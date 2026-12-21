Report bundle size changes in the PR preview comment
([issue #475](https://github.com/DocForum/docforum-web/issues/475)).
`check-bundle-budget.mjs --json <file>` writes the first-load and largest
lazy-chunk gzip byte counts; PR preview builds include that file in the
uploaded artifact and the comment job compares those finite numbers with
the latest `main` CI baseline, showing PR sizes alone when no baseline
exists.
