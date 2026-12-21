React Query Devtools are available in development only
([issue #476](https://github.com/DocForum/docforum-web/issues/476)).
`npm run dev` and `npm run dev:mock` load `@tanstack/react-query-devtools`
through a dynamic import behind `import.meta.env.DEV`, with its toggle at
bottom-right so it does not overlap the mock DevPanel at bottom-left.
Production and PR preview builds contain none of it: `npm run check:dist` and
`npm run check:preview` fail on devtools markers, and the devtools chunk is dead
code when `import.meta.env.DEV` is false.
