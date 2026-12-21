/// <reference types="vite/client" />

interface ImportMetaEnv {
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
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
