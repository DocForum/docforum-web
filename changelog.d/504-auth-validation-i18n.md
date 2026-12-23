Phase W7: translated the Zod validation messages in `LoginForm` and
`SignupForm` using schema factories memoised per locale (`intl`), re-validated
visible client errors on locale switch without clearing server errors,
documented the pattern in `src/hooks/useZodForm.ts`, added matching `en`/`es`
catalogue entries, and added Spanish validation tests
([issue #504](https://github.com/DocForum/docforum-web/issues/504)).
