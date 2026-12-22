Phase W7: run `check:stellar-boundary` in CI
([issue #459](https://github.com/DocForum/docforum-web/issues/459)). The
frontend CI job now runs `npm run check:stellar-boundary` on every PR, so the
hard-rule-1 boundary (no Stellar SDK imports, Horizon clients or direct
Horizon/Soroban/RPC URLs in `src/`) is enforced automatically. The check script
accepts a source root argument, and a Vitest test proves it fails on a
forbidden import while still allowing the block-explorer URL in
`src/features/payments/explorer.ts`. CONTRIBUTING.md now lists the check with
CI's other repository checks.
