/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API base URL for docforum-core. Defaults to http://localhost:4000. */
  readonly VITE_API_BASE_URL?: string;
  /** Set only by `npm run dev:mock` — enables the MSW mock API (issue #95). */
  readonly VITE_ENABLE_MOCKS?: string;
  /** Compiles in the public demo (issue #127). Set only for a dedicated
   * demo/preview build; production builds leave it unset. */
  readonly VITE_DEMO_MODE?: string;
  /** Pay-with-wallet feature flag (issue #59), default off. ADR 0005 calls
   * patient-wallet payment "an option, not the default", so the UI only
   * renders the flow when this is exactly 'true' at build time. */
  readonly VITE_PAY_WITH_WALLET?: string;
  /** Error monitoring DSN; monitoring is off when unset. */
  readonly VITE_SENTRY_DSN?: string;
  /** The build's commit SHA (issue #521), injected by `vite.config.ts` from
   * `GITHUB_SHA` in CI or `git rev-parse HEAD` locally. Sentry `release`. */
  readonly VITE_APP_RELEASE?: string;
  /** `production`, `preview` or `development` (issue #521). Sentry
   * `environment`; set by the deploy and preview workflows. */
  readonly VITE_DEPLOY_ENV?: string;
  /** Router selection (issue #119). Set to "true" for GitHub Pages
   * deployments (no server-side rewrites). Omit or "false" elsewhere. */
  readonly VITE_USE_HASH_ROUTER?: string;
  /** Privacy-preserving analytics endpoint (issue #118). A self-hosted
   * Plausible/Umami events URL; its origin joins the production CSP
   * `connect-src`. Omit to disable analytics. */
  readonly VITE_ANALYTICS_ENDPOINT?: string;
  /** Privacy-preserving analytics domain (issue #118). The site domain the
   * analytics tool uses. Omit to disable analytics. */
  readonly VITE_ANALYTICS_DOMAIN?: string;
  /** Stellar explorer base for display-only links (issue #10). Defaults to
   * Stellar Expert's testnet/public explorer. This repo never queries Stellar. */
  readonly VITE_STELLAR_EXPLORER_BASE_URL?: string;
  /** Age of majority in years (src/features/dependents/age.ts). Defaults to
   * 18; set for a different jurisdiction. */
  readonly VITE_AGE_OF_MAJORITY_YEARS?: string;
  /** Support email address (src/features/account/copy.ts). Used for the
   * report-a-concern link; unset means no link is shown. */
  readonly VITE_SUPPORT_EMAIL?: string;
  /** Public site origin (src/pages/public-routes.ts). Canonical URL for
   * absolute metadata. Defaults to the GitHub Pages origin or preview.invalid
   * in mock mode. */
  readonly VITE_PUBLIC_SITE_ORIGIN?: string;
  /** Preview mocks (src/main.tsx). Set to "true" for a PR-preview build
   * that answers every request through MSW and never reaches the real
   * backend. */
  readonly VITE_PREVIEW_MOCKS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
