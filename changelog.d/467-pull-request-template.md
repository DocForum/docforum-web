Phase W7: the pull request template now lists only docs that exist in this
repo and the checks every PR needs
([issue #467](https://github.com/DocForum/docforum-web/issues/467)). It drops
`ARCHITECTURE.md` and `PRD.md` (they live in docforum-core), asks for the
`changelog.d/` fragment and `docs.d/` fragments the `Docs fragments` check
expects, and adds `Closes #`, screenshot and test-output sections.
`CONTRIBUTING.md` "Opening the PR" now states the screenshot and test-output
rules the template points to.
