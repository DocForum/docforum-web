import { describe, expect, it, vi } from 'vitest';
import {
  blockedOrigin,
  deployEnvironmentFrom,
  installCspViolationReporter,
  monitoringInitOptions,
  releaseFrom,
  shortRelease,
  startMonitoring,
  summarizeCspViolation,
  type CspViolationLike,
} from './monitoring';
import { phiBeforeBreadcrumb, phiScrubber } from './phi-scrubber';

const DSN = 'https://public@o0.ingest.sentry.io/1';
const SHA = '0123456789abcdef0123456789abcdef01234567';

describe('monitoringInitOptions (#521)', () => {
  it('is null without a DSN, so nothing is initialised', () => {
    expect(monitoringInitOptions({ VITE_APP_RELEASE: SHA, VITE_DEPLOY_ENV: 'production' })).toBeNull();
    expect(monitoringInitOptions({ VITE_SENTRY_DSN: '  ' })).toBeNull();
  });

  it('includes the release and environment alongside the PHI scrubber hooks', () => {
    expect(
      monitoringInitOptions({ VITE_SENTRY_DSN: DSN, VITE_APP_RELEASE: SHA, VITE_DEPLOY_ENV: 'preview' }),
    ).toEqual({
      dsn: DSN,
      release: SHA,
      environment: 'preview',
      beforeSend: phiScrubber,
      beforeBreadcrumb: phiBeforeBreadcrumb,
      tracesSampleRate: 0,
    });
  });

  it('drops a release that is not a commit SHA', () => {
    const options = monitoringInitOptions({ VITE_SENTRY_DSN: DSN, VITE_APP_RELEASE: 'feature/jane-doe-fix' });
    expect(options?.release).toBeUndefined();
  });
});

describe('releaseFrom / shortRelease', () => {
  it('accepts short and full hex SHAs only', () => {
    expect(releaseFrom('ABCDEF1')).toBe('abcdef1');
    expect(releaseFrom(` ${SHA}\n`)).toBe(SHA);
    expect(releaseFrom('main')).toBeUndefined();
    expect(releaseFrom('abc12')).toBeUndefined();
    expect(releaseFrom(undefined)).toBeUndefined();
  });

  it('shortens to seven characters for the error screen', () => {
    expect(shortRelease(SHA)).toBe('0123456');
    expect(shortRelease('')).toBeNull();
  });
});

describe('deployEnvironmentFrom', () => {
  it('uses a known VITE_DEPLOY_ENV', () => {
    expect(deployEnvironmentFrom({ VITE_DEPLOY_ENV: 'production' })).toBe('production');
    expect(deployEnvironmentFrom({ VITE_DEPLOY_ENV: 'preview', DEV: true })).toBe('preview');
  });

  it('falls back to development on a dev server and production otherwise', () => {
    expect(deployEnvironmentFrom({ DEV: true })).toBe('development');
    expect(deployEnvironmentFrom({ VITE_DEPLOY_ENV: 'staging' })).toBe('production');
  });
});

function violation(overrides: Partial<CspViolationLike> = {}): Event {
  const event = new Event('securitypolicyviolation');
  return Object.assign(event, {
    effectiveDirective: 'connect-src',
    disposition: 'enforce',
    blockedURI: 'https://api.example.test/patients/pp-123/records?token=secret#frag',
    // Never read: these must not appear in anything captured.
    sample: 'patient=Jane Doe',
    sourceFile: 'https://app.example.test/assets/index.js?session=abc',
    documentURI: 'https://app.example.test/patient/records/pp-123?x=1',
    ...overrides,
  });
}

describe('CSP violation summary (#526)', () => {
  it('keeps only the directive, disposition and blocked scheme + host', () => {
    expect(summarizeCspViolation(violation() as unknown as CspViolationLike)).toEqual({
      directive: 'connect-src',
      disposition: 'enforce',
      blocked: 'https://api.example.test',
    });
  });

  it.each([
    ['inline', 'inline'],
    ['eval', 'eval'],
    ['data:image/png;base64,AAAA', 'data'],
    ['blob:https://app.example.test/1234-5678', 'blob'],
    ['wss://socket.example.test:8443/stream?id=1', 'wss://socket.example.test:8443'],
    ['', 'unknown'],
    ['not a url /with/path?q=1', 'unknown'],
  ])('reduces %s to %s', (uri, expected) => {
    expect(blockedOrigin(uri)).toBe(expected);
  });
});

describe('installCspViolationReporter', () => {
  it('captures no path, query, sample, source file or document URL', () => {
    const target = new EventTarget();
    const capture = vi.fn();
    installCspViolationReporter(target, capture);

    target.dispatchEvent(violation());

    expect(capture).toHaveBeenCalledTimes(1);
    const captured = JSON.stringify(capture.mock.calls[0][0]);
    for (const leak of ['/patients', 'pp-123', 'token', 'secret', 'frag', 'Jane', 'index.js', 'session', 'app.example.test']) {
      expect(captured).not.toContain(leak);
    }
  });

  it('captures each directive and host once per page load', () => {
    const target = new EventTarget();
    const capture = vi.fn();
    installCspViolationReporter(target, capture);

    target.dispatchEvent(violation());
    target.dispatchEvent(violation({ blockedURI: 'https://api.example.test/other/path' }));
    target.dispatchEvent(violation({ effectiveDirective: 'img-src' }));
    target.dispatchEvent(violation({ blockedURI: 'https://cdn.example.test/x.js' }));

    expect(capture.mock.calls.map(([summary]) => `${summary.directive} ${summary.blocked}`)).toEqual([
      'connect-src https://api.example.test',
      'img-src https://api.example.test',
      'connect-src https://cdn.example.test',
    ]);
  });

  it('stops listening when removed', () => {
    const target = new EventTarget();
    const capture = vi.fn();
    const remove = installCspViolationReporter(target, capture);
    remove();
    target.dispatchEvent(violation());
    expect(capture).not.toHaveBeenCalled();
  });
});

describe('startMonitoring', () => {
  it('does nothing at all when monitoring is disabled', () => {
    const target = new EventTarget();
    const deps = { init: vi.fn(), captureMessage: vi.fn(), target };

    expect(startMonitoring({ VITE_APP_RELEASE: SHA }, deps)).toBe(false);
    target.dispatchEvent(violation());

    expect(deps.init).not.toHaveBeenCalled();
    expect(deps.captureMessage).not.toHaveBeenCalled();
  });

  it('initialises with release and environment, then records violations as warnings', () => {
    const target = new EventTarget();
    const deps = { init: vi.fn(), captureMessage: vi.fn(), target };

    expect(
      startMonitoring({ VITE_SENTRY_DSN: DSN, VITE_APP_RELEASE: SHA, VITE_DEPLOY_ENV: 'production' }, deps),
    ).toBe(true);
    expect(deps.init).toHaveBeenCalledWith(
      expect.objectContaining({ release: SHA, environment: 'production' }),
    );

    target.dispatchEvent(violation());

    expect(deps.captureMessage).toHaveBeenCalledWith(
      'CSP violation: connect-src blocked https://api.example.test',
      {
        level: 'warning',
        tags: {
          csp_directive: 'connect-src',
          csp_disposition: 'enforce',
          csp_blocked: 'https://api.example.test',
        },
      },
    );
  });
});
