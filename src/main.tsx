import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { loadErrorMonitoring } from './observability/load';
// Data router (issue #112): browser history by default, hash history when
// VITE_USE_HASH_ROUTER=true (the GitHub Pages build) — see src/router.ts.
import { RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './query-client';
import { TimeZoneProvider } from './i18n/TimeZoneProvider';
import { restorePublicPathIntoHash } from './pages/public-routes';
import { useSessionSync } from './hooks/useSessionSync';
import { bootstrapSession } from './services/session';
import { pingHealthLive } from './services/system-health-service';
import { createAppRouter } from './router';
import { applyStoredTheme } from './utils/theme';
import { demoModeEnabled } from './demo/enabled';
import './styles/global.css';

// Apply the saved light/dark/high-contrast choice before the first paint, so a
// reload never flashes the default theme (issue #98 / #296). It was added by
// #359 but lost in a merge from main, which left e2e/visual.spec.ts failing.
applyStoredTheme();

// Mock API for local development (issue #95) — only runs under
// `npm run dev:mock` (a DEV build with VITE_ENABLE_MOCKS=true). In
// production builds import.meta.env.DEV is statically false, so this
// branch is dead code and the mocks chunk is never emitted — CI enforces
// that with `npm run check:dist` (scripts/check-dist-no-mocks.mjs).
// Awaited before the first render so the persona session exists when
// route guards first evaluate (deep links would otherwise bounce to the
// login screen mid-boot).
// PR preview builds (#104) are production builds uploaded as a downloadable
// artifact, so `import.meta.env.DEV` is false there. They opt in explicitly
// with VITE_PREVIEW_MOCKS; the preview workflow sets that flag and nothing
// else, so a normal `npm run build` still cannot contain mock code (CI checks
// that with `npm run check:dist`). A preview must never talk to a real
// backend: it is built with a reserved-invalid API base URL and every request
// is answered by MSW. See .github/workflows/pr-preview-build.yml.
const mocksEnabled = import.meta.env.DEV
  ? import.meta.env.VITE_ENABLE_MOCKS === 'true'
  : import.meta.env.VITE_PREVIEW_MOCKS === 'true';

// React Query Devtools (issue #476): loaded through a dynamic import only in a
// Vite dev build (`npm run dev` and `npm run dev:mock`). Production and PR
// preview builds are production builds, so import.meta.env.DEV is statically
// false there, this expression is dead code and the devtools chunk is never
// emitted — CI enforces that with `check:dist` and `check:preview`. Query data
// can contain fake personal data in mock mode; devtools must never ship.
const QueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import('./devtools/QueryDevtools').then((mod) => ({ default: mod.QueryDevtools })),
    )
  : null;

// Boot is async (but not a top-level await): a preview/production build
// targets browsers without top-level await support, so the dynamic import
// lives inside an async function. The first render still waits for the mock
// API, so the persona session exists when route guards evaluate.
// Cross-tab logout and acting-profile sync (issue #124).
function SessionSyncBridge() {
  useSessionSync();
  return null;
}

async function boot(): Promise<void> {
  // Dev-only pseudo-locale preview (issue #515). In production builds
  // `import.meta.env.DEV` is statically false, so the dynamic import is
  // removed and `?locale=pseudo` is ignored.
  if (import.meta.env.DEV) {
    const { applyPseudoLocaleFromLocation } = await import('./i18n/pseudo');
    applyPseudoLocaleFromLocation(window.location.search);
  }

  // `?demo=1` is honoured only in a build made with VITE_DEMO_MODE=true;
  // in every other build `demoModeEnabled` is statically false, so the demo
  // import below is dropped and no demo or mock code ships (issue #127).
  const demoRequested =
    demoModeEnabled &&
    ['1', 'true'].includes(new URLSearchParams(window.location.search).get('demo') ?? '');
  if (demoRequested) {
    const { startDemoMode } = await import('./demo/bootstrap');
    await startDemoMode();
  } else if (mocksEnabled) {
    const { startMockApi } = await import('./mocks/setup');
    await startMockApi();
  }

  // Error monitoring: disabled unless a DSN is configured (VITE_SENTRY_DSN).
  // The Pages preview ships without one, so monitoring is off by default.
  // Session replay is deliberately never integrated. All events pass through
  // phiScrubber before leaving the browser — see src/utils/phi-scrubber.ts.
  // Every event carries the build's commit SHA as `release` and the deploy
  // environment (issue #521); see src/utils/monitoring.ts.
  // CSP violations are recorded too (issue #526): the CSP is a <meta> tag,
  // which cannot report them itself, so a blocked origin would otherwise fail
  // silently. Only the directive, disposition and blocked scheme+host are sent.
  // The SDK is its own chunk, fetched only when a DSN is set (issue #468), and
  // not awaited: errors thrown before it arrives are not captured.
  void loadErrorMonitoring(import.meta.env);

  // Silent re-auth on reload (issue #9). Deliberately NOT awaited before
  // render: a cold-started Render instance can take ~40s, and the route
  // guards (src/routes/guards.ts) wait for it while the guarded route shows
  // a "Restoring your session…" fallback inside the normal layout. If a
  // session already exists (mock mode / ?previewRole=), this resolves
  // immediately without a network call.
  void bootstrapSession();

  // Wake the cold-started backend early on boot (non-blocking) before the user
  // submits login or hits scattered per-section errors. Mock and preview builds
  // must not ping the real host.
  if (!mocksEnabled && !demoRequested) {
    void pingHealthLive();
  }

  const rootElement = document.getElementById('root');
  if (!rootElement) throw new Error('#root element not found');

  // Public information pages are prerendered at real, path-based URLs so
  // crawlers see them (issue #120), but the app routes on the hash. Move a
  // prerendered path to the equivalent hash route before React Router reads
  // the location — same page, no reload.
  restorePublicPathIntoHash(
    window.location,
    (url) => window.history.replaceState(null, '', url),
    import.meta.env.BASE_URL,
  );

  // Created after the hash restore above so the router reads the final URL.
  // Awaits only the first route's code chunk (not its data) — see
  // resolveInitialLazyRoutes; the loading shell stays up meanwhile.
  const router = await createAppRouter(queryClient);

  createRoot(rootElement).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        {QueryDevtools ? (
          <Suspense fallback={null}>
            <QueryDevtools />
          </Suspense>
        ) : null}
        <SessionSyncBridge />
        <TimeZoneProvider>
          <RouterProvider router={router} />
        </TimeZoneProvider>
      </QueryClientProvider>
    </StrictMode>,
  );
}

void boot();
