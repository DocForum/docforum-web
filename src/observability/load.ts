// Lazy error monitoring (issue #468).
//
// Kept apart from `main.tsx` so the "no DSN, no download" rule can be unit
// tested without booting the app. It imports nothing from `@sentry/react` at
// runtime: the SDK lives in the `./sentry` chunk, fetched only below.
import { monitoringInitOptions, type MonitoringEnv } from '../utils/monitoring';

type SentryModule = typeof import('./sentry');

/**
 * Start error monitoring if a DSN is configured, without delaying the first
 * render. Resolves `true` once Sentry is running, `false` when monitoring is
 * off or the SDK chunk failed to load.
 *
 * Trade-off: Sentry starts after its chunk arrives, so an error thrown before
 * then is not captured.
 */
export function loadErrorMonitoring(
  env: MonitoringEnv,
  load: () => Promise<SentryModule> = () => import('./sentry'),
): Promise<boolean> {
  if (!monitoringInitOptions(env)) return Promise.resolve(false);
  return load().then(
    (sentry) => sentry.startSentry(env),
    // Monitoring is best effort: a blocked or failed chunk must not break boot.
    () => false,
  );
}
