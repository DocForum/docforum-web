// Error-monitoring setup (issues #521, #526).
//
// Kept out of `main.tsx` so the init options and the CSP violation summary
// can be unit tested without booting the app. Nothing here runs unless a
// Sentry DSN is configured, and every event still passes through
// `phiScrubber` before it leaves the browser.
import type { BrowserOptions } from '@sentry/react';
import { phiBeforeBreadcrumb, phiScrubber } from './phi-scrubber';

/** Deploy environments an event can be tagged with. */
export const DEPLOY_ENVIRONMENTS = ['production', 'preview', 'development'] as const;
export type DeployEnvironment = (typeof DEPLOY_ENVIRONMENTS)[number];

export interface MonitoringEnv {
  VITE_SENTRY_DSN?: string;
  /** The build's commit SHA, injected by `vite.config.ts`. */
  VITE_APP_RELEASE?: string;
  /** `production`, `preview` or `development`, set by the deploy workflows. */
  VITE_DEPLOY_ENV?: string;
  DEV?: boolean;
}

const COMMIT_SHA = /^[0-9a-f]{7,40}$/i;

/** The release, only if it is a commit SHA: never a branch name or other
 * free text that could carry author data. */
export function releaseFrom(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed && COMMIT_SHA.test(trimmed) ? trimmed.toLowerCase() : undefined;
}

/** The first seven characters of the release, for the error screen. */
export function shortRelease(value: string | undefined): string | null {
  return releaseFrom(value)?.slice(0, 7) ?? null;
}

/** The configured deploy environment; a DEV server is `development` and any
 * other build without a valid value is `production`. */
export function deployEnvironmentFrom(env: MonitoringEnv): DeployEnvironment {
  const value = env.VITE_DEPLOY_ENV?.trim() as DeployEnvironment | undefined;
  if (value && DEPLOY_ENVIRONMENTS.includes(value)) return value;
  return env.DEV ? 'development' : 'production';
}

/** Sentry `init()` options, or `null` when monitoring is disabled (no DSN). */
export function monitoringInitOptions(env: MonitoringEnv): BrowserOptions | null {
  const dsn = env.VITE_SENTRY_DSN?.trim();
  if (!dsn) return null;
  return {
    dsn,
    release: releaseFrom(env.VITE_APP_RELEASE),
    environment: deployEnvironmentFrom(env),
    beforeSend: phiScrubber,
    beforeBreadcrumb: phiBeforeBreadcrumb,
    // Error monitoring only — no performance tracing.
    tracesSampleRate: 0,
  };
}

// --- Content-Security-Policy violations (issue #526) -------------------------

/** What is recorded about one violation. Nothing else from the event: never
 * `sample`, `sourceFile`, the document URL or the blocked URL's path/query. */
export interface CspViolationSummary {
  directive: string;
  disposition: string;
  /** Scheme and host of the blocked resource, or a CSP keyword such as
   * `inline` or `eval` when it was not a URL. */
  blocked: string;
}

/** The fields of a `SecurityPolicyViolationEvent` this module reads. */
export type CspViolationLike = Pick<
  SecurityPolicyViolationEvent,
  'effectiveDirective' | 'disposition' | 'blockedURI'
>;

const CSP_KEYWORDS = new Set(['inline', 'eval', 'wasm-eval', 'trusted-types-policy', 'trusted-types-sink', 'self']);

/** Reduce a blocked URI to scheme and host. */
export function blockedOrigin(blockedURI: string | undefined): string {
  const value = (blockedURI ?? '').trim();
  if (!value) return 'unknown';
  if (CSP_KEYWORDS.has(value)) return value;
  try {
    const url = new URL(value);
    // `data:`/`blob:` and similar have no host worth keeping, and their
    // "path" is the content itself.
    if (!url.host) return url.protocol.replace(/:$/, '');
    return `${url.protocol}//${url.host}`;
  } catch {
    return 'unknown';
  }
}

export function summarizeCspViolation(event: CspViolationLike): CspViolationSummary {
  return {
    directive: event.effectiveDirective || 'unknown',
    disposition: event.disposition || 'unknown',
    blocked: blockedOrigin(event.blockedURI),
  };
}

/**
 * Listen for `securitypolicyviolation` and pass each new summary to `capture`
 * once per directive and blocked origin per page load, so a blocked resource
 * on a loop cannot flood monitoring. Returns a function that removes the
 * listener.
 *
 * A `<meta http-equiv>` policy (how `vite.config.ts` ships the CSP) cannot use
 * `report-uri` or `report-to`, so this event is the only way to hear about a
 * violation.
 */
export function installCspViolationReporter(
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>,
  capture: (summary: CspViolationSummary) => void,
): () => void {
  const seen = new Set<string>();
  const listener = (event: Event) => {
    const summary = summarizeCspViolation(event as SecurityPolicyViolationEvent);
    const key = `${summary.directive} ${summary.blocked}`;
    if (seen.has(key)) return;
    seen.add(key);
    capture(summary);
  };
  target.addEventListener('securitypolicyviolation', listener);
  return () => target.removeEventListener('securitypolicyviolation', listener);
}

export interface MonitoringDeps {
  init: (options: BrowserOptions) => unknown;
  captureMessage: (message: string, context: CspCaptureContext) => unknown;
  /** Where `securitypolicyviolation` is listened for: `document`. */
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
}

/** What a CSP violation is captured with; scrubbed again by `phiScrubber`. */
export interface CspCaptureContext {
  level: 'warning';
  tags: Record<'csp_directive' | 'csp_disposition' | 'csp_blocked', string>;
}

/**
 * Start error monitoring, if a DSN is configured: Sentry `init()` with the
 * release and environment (#521), then the CSP violation reporter (#526).
 * Returns `false` and does nothing at all when monitoring is disabled.
 */
export function startMonitoring(env: MonitoringEnv, deps: MonitoringDeps): boolean {
  const options = monitoringInitOptions(env);
  if (!options) return false;
  deps.init(options);
  installCspViolationReporter(deps.target, (violation) => {
    deps.captureMessage(`CSP violation: ${violation.directive} blocked ${violation.blocked}`, {
      level: 'warning',
      tags: {
        csp_directive: violation.directive,
        csp_disposition: violation.disposition,
        csp_blocked: violation.blocked,
      },
    });
  });
  return true;
}
