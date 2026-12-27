Phase W7: Document and type every VITE_* variable the app reads ([issue #463](https://github.com/DocForum/docforum-web/issues/463)).

Added the twelve previously undocumented VITE_* variables to `.env.example` with one-line
comments (what it does, default, whether production sets it) and typed them all in
`ImportMetaEnv` in `src/vite-env.d.ts` with doc comments. Added `scripts/check-env-docs.mjs`
and `npm run check:env`, which fails when `src/` reads a `VITE_*` name missing from either
file (ignoring Vite built-ins `BASE_URL` and `DEV`). Wired `check:env` into CI as a
blocking step so a `VITE_FOO` read without docs/type fails the build.
