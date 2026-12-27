// The Sentry SDK, loaded on demand (issue #468).
//
// This is the only module that imports `@sentry/react` at runtime. `main.tsx`
// reaches it through `loadErrorMonitoring` (./load.ts), which uses a dynamic
// `import()` only when a DSN is configured, so a build without
// VITE_SENTRY_DSN never downloads the SDK. Every event still passes through
// `phiScrubber` (see monitoring.ts).
import { captureMessage, init } from '@sentry/react';
import { startMonitoring, type MonitoringEnv } from '../utils/monitoring';

/** Initialise Sentry and the CSP violation reporter. `false` without a DSN. */
export function startSentry(
  env: MonitoringEnv,
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> = document,
): boolean {
  return startMonitoring(env, { init, captureMessage, target });
}
