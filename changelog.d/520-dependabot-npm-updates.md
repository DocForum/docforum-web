Phase W7: Dependabot now opens weekly npm update PRs
([issue #520](https://github.com/DocForum/docforum-web/issues/520)): one
grouped PR for production minor/patch updates, one for dev tooling, and one
per major, at most five open at a time. `@playwright/test` is left out and
bumped by hand together with the Playwright image in `ci.yml` and
`visual-baselines.yml`; see `CONTRIBUTING.md` "Dependency update PRs".
