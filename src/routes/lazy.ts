// Route-level code splitting (issues #99, #112). Each page becomes its own
// chunk, fetched only when a route that renders it matches — a patient never
// downloads admin, doctor or facility screens.
//
// `lazy` (not `React.lazy`) so React Router loads the chunk *in parallel*
// with the route's loader: data prefetch and code download start together
// instead of one after the other (no render-then-fetch waterfall).
import type { ComponentType } from 'react';
import { matchRoutes, type LazyRouteFunction, type RouteObject } from 'react-router-dom';

/**
 * Lazily load a named page export as the route's `Component`.
 *
 *   { path: 'payments', lazy: lazyPage(() => import('../pages/PaymentHistoryPage'), 'PaymentHistoryPage') }
 */
export function lazyPage<M extends Record<string, unknown>, K extends keyof M & string>(
  load: () => Promise<M>,
  exportName: K,
): LazyRouteFunction<RouteObject> {
  return async () => {
    const module = await load();
    return { Component: module[exportName] as ComponentType };
  };
}

// --- Preloading on intent (issue #469) ---------------------------------------
//
// Hovering or focusing a nav link starts its page chunk downloading, so the
// click doesn't wait for it. Only code is fetched: `lazy` resolves to the
// page `Component` and nothing else, so no loader runs, no data is requested
// and no role guard is skipped. The route table is registered by
// `createAppRouter`; until then (tests, prerender) preloading does nothing.

let preloadRoutes: RouteObject[] | null = null;
const preloadedPaths = new Set<string>();

/** Give `preloadRoute` the route table the router was built from. */
export function registerPreloadRoutes(routes: RouteObject[] | null): void {
  preloadRoutes = routes;
  preloadedPaths.clear();
}

type ConnectionLike = { connection?: { saveData?: boolean } };

/** True when the browser asks for reduced data use (Save-Data / Lite mode). */
export function prefersSaveData(nav: ConnectionLike | undefined = globalThis.navigator as ConnectionLike | undefined): boolean {
  return nav?.connection?.saveData === true;
}

/**
 * Start fetching the code of every lazy route `to` matches. `to` is a router
 * path (`/doctor/messages`), the same for the browser and hash routers; any
 * query or hash is ignored. Each path is preloaded once; a failed download is
 * forgotten so a later hover tries again, and never throws.
 */
export function preloadRoute(to: string, nav?: ConnectionLike): void {
  if (!preloadRoutes || prefersSaveData(nav)) return;
  const pathname = to.split(/[?#]/)[0] || '/';
  if (preloadedPaths.has(pathname)) return;
  preloadedPaths.add(pathname);
  const loads = (matchRoutes(preloadRoutes, pathname) ?? []).flatMap(({ route }) =>
    typeof route.lazy === 'function' ? [route.lazy()] : [],
  );
  void Promise.all(loads).catch(() => preloadedPaths.delete(pathname));
}

/** `onPointerEnter`/`onFocus` props that preload `to`'s code. */
export function preloadOnIntent(to: string): { onPointerEnter: () => void; onFocus: () => void } {
  const preload = () => preloadRoute(to);
  return { onPointerEnter: preload, onFocus: preload };
}
