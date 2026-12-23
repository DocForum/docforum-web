import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RouteObject } from 'react-router-dom';
import { prefersSaveData, preloadOnIntent, preloadRoute, registerPreloadRoutes } from './lazy';

function page() {
  return vi.fn(async () => ({ Component: () => null }));
}

/** A small table shaped like the app's: a guarded section whose children have
 * a loader (the role guard / prefetch) and a lazy page. */
function table() {
  const messages = page();
  const insights = page();
  const loader = vi.fn(() => null);
  const routes: RouteObject[] = [
    {
      id: 'layout',
      children: [
        {
          id: 'doctor',
          children: [
            { path: 'doctor/messages', loader, lazy: messages },
            { path: 'doctor/insights', loader, lazy: insights },
          ],
        },
      ],
    },
  ];
  return { routes, messages, insights, loader };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => registerPreloadRoutes(null));

describe('preloadRoute (#469)', () => {
  it('loads the matched page code once per path, and never runs a loader', async () => {
    const { routes, messages, insights, loader } = table();
    registerPreloadRoutes(routes);

    preloadRoute('/doctor/messages');
    preloadRoute('/doctor/messages');
    await flush();

    expect(messages).toHaveBeenCalledTimes(1);
    expect(insights).not.toHaveBeenCalled();
    expect(loader).not.toHaveBeenCalled();
  });

  it('ignores the query and hash, so browser and hash router paths match alike', () => {
    const { routes, messages } = table();
    registerPreloadRoutes(routes);

    preloadRoute('/doctor/messages?thread=1#top');
    preloadRoute('/doctor/messages');

    expect(messages).toHaveBeenCalledTimes(1);
  });

  it('does nothing when Save-Data is on', () => {
    const { routes, messages } = table();
    registerPreloadRoutes(routes);

    preloadRoute('/doctor/messages', { connection: { saveData: true } });

    expect(messages).not.toHaveBeenCalled();
    expect(prefersSaveData({ connection: { saveData: true } })).toBe(true);
    expect(prefersSaveData({})).toBe(false);
    expect(prefersSaveData(undefined)).toBe(false);
  });

  it('does nothing for an unknown path or before the router registers its routes', () => {
    const { routes, messages } = table();
    preloadRoute('/doctor/messages');
    registerPreloadRoutes(routes);
    preloadRoute('/nowhere');
    expect(messages).not.toHaveBeenCalled();
  });

  it('forgets a failed download so the next hover retries, without throwing', async () => {
    const { routes, messages } = table();
    messages.mockRejectedValueOnce(new Error('chunk failed'));
    registerPreloadRoutes(routes);

    preloadRoute('/doctor/messages');
    await flush();
    preloadRoute('/doctor/messages');
    await flush();

    expect(messages).toHaveBeenCalledTimes(2);
  });

  it('gives pointerenter and focus handlers for the same path', () => {
    const { routes, messages } = table();
    registerPreloadRoutes(routes);

    const handlers = preloadOnIntent('/doctor/messages');
    handlers.onPointerEnter();
    handlers.onFocus();

    expect(messages).toHaveBeenCalledTimes(1);
  });
});
