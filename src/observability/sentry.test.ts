import { describe, expect, it, vi } from 'vitest';
import { phiBeforeBreadcrumb, phiScrubber } from '../utils/phi-scrubber';

const sdk = vi.hoisted(() => ({ init: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@sentry/react', () => sdk);

const { startSentry } = await import('./sentry');

describe('startSentry (#468)', () => {
  it('initialises the SDK with the PHI scrubber on every event and breadcrumb', () => {
    const target = new EventTarget();
    expect(startSentry({ VITE_SENTRY_DSN: 'https://public@o0.ingest.sentry.io/1' }, target)).toBe(true);
    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.init.mock.calls[0]?.[0]).toMatchObject({
      beforeSend: phiScrubber,
      beforeBreadcrumb: phiBeforeBreadcrumb,
      tracesSampleRate: 0,
    });
  });

  it('does nothing without a DSN', () => {
    sdk.init.mockClear();
    expect(startSentry({}, new EventTarget())).toBe(false);
    expect(sdk.init).not.toHaveBeenCalled();
  });
});
