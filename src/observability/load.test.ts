import { describe, expect, it, vi } from 'vitest';
import mainSource from '../main.tsx?raw';
import loadSource from './load.ts?raw';
import monitoringSource from '../utils/monitoring.ts?raw';
import scrubberSource from '../utils/phi-scrubber.ts?raw';
import { loadErrorMonitoring } from './load';

const DSN = 'https://public@o0.ingest.sentry.io/1';

/** A stand-in for `import('./sentry')`, recording what it was asked to do. */
function fakeLoader(result: boolean | Error = true) {
  const startSentry = vi.fn(() => result === true);
  const load = vi.fn(() =>
    result instanceof Error
      ? Promise.reject(result)
      : Promise.resolve({ startSentry } as unknown as typeof import('./sentry')),
  );
  return { load, startSentry };
}

describe('loadErrorMonitoring (#468)', () => {
  it('does not import the Sentry module when no DSN is set', async () => {
    const { load } = fakeLoader();
    await expect(loadErrorMonitoring({}, load)).resolves.toBe(false);
    await expect(loadErrorMonitoring({ VITE_SENTRY_DSN: '' }, load)).resolves.toBe(false);
    await expect(loadErrorMonitoring({ VITE_SENTRY_DSN: '   ' }, load)).resolves.toBe(false);
    expect(load).not.toHaveBeenCalled();
  });

  it('imports the module once and starts Sentry with the same env when a DSN is set', async () => {
    const { load, startSentry } = fakeLoader();
    const env = { VITE_SENTRY_DSN: DSN, VITE_DEPLOY_ENV: 'preview' };
    await expect(loadErrorMonitoring(env, load)).resolves.toBe(true);
    expect(load).toHaveBeenCalledTimes(1);
    expect(startSentry).toHaveBeenCalledWith(env);
  });

  it('resolves false instead of throwing when the SDK chunk fails to load', async () => {
    const { load, startSentry } = fakeLoader(new Error('chunk blocked'));
    await expect(loadErrorMonitoring({ VITE_SENTRY_DSN: DSN }, load)).resolves.toBe(false);
    expect(startSentry).not.toHaveBeenCalled();
  });

  it('keeps @sentry/react out of every module the entry imports statically', () => {
    const runtimeImport = /^import\s+(?!type\b)[^;]*from\s+['"]@sentry\/react['"]/m;
    for (const [name, source] of [
      ['main.tsx', mainSource],
      ['observability/load.ts', loadSource],
      ['utils/monitoring.ts', monitoringSource],
      ['utils/phi-scrubber.ts', scrubberSource],
    ] as const) {
      expect(source, name).not.toMatch(runtimeImport);
    }
    expect(mainSource).toMatch(/loadErrorMonitoring\(import\.meta\.env\)/);
    expect(loadSource).toMatch(/import\('\.\/sentry'\)/);
  });
});
