Phase W7: journeys run in WebKit and Firefox too
([issue #493](https://github.com/DocForum/docforum-web/issues/493)).
`playwright.config.ts` adds `journeys-webkit` (Desktop Safari) and
`journeys-firefox` projects matching `e2e/journeys.spec.ts`; the CI Browser
job already uses the Playwright image that bundles all three browsers, so
`npm run test:e2e` runs the journeys on each engine. Accessibility, landscape
and visual projects stay Chromium-only.
