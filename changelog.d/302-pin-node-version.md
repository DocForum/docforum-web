Phase W7: contributors and every GitHub Actions workflow now use the Node 22
version declared in `.nvmrc` ([issue #302](https://github.com/DocForum/docforum-web/issues/302)).
`package.json` engines (`>=22`) make npm warn on an older Node; it isn't a hard failure.
