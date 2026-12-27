Phase W7: build Storybook on pull requests
([issue #460](https://github.com/DocForum/docforum-web/issues/460)). A separate
`storybook` job in `.github/workflows/ci.yml` runs
`npm run build-storybook` on every PR, in parallel with the other jobs, so a
broken story (bad import, removed prop) fails the PR instead of the Pages
deploy after merge. It reuses the npm cache, needs no secrets, and uploads no
artifact; a successful build is the check. CONTRIBUTING.md now notes that
stories are built in CI.
