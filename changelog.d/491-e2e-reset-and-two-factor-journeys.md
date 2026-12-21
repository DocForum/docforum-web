Phase W7: browser journeys for password reset and two-factor sign-in
([issue #491](https://github.com/DocForum/docforum-web/issues/491)).
`e2e/journeys.spec.ts` now walks forgot-password → mock reset link → new
password → sign-in, and a two-factor sign-in with a wrong code, then a valid
recovery code, landing on the patient home. The reset token is gone from the
address bar after use.
