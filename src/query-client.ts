// Single shared React Query client. Exported so the mock dev panel
// (issue #95) can invalidate every cache when the scenario/role changes —
// main.tsx mounts the same instance, so app behaviour is unchanged.
import { QueryCache, QueryClient, onlineManager } from '@tanstack/react-query';
import { isAbortError, RateLimitError } from './services/api-client';
import { registerSignOutQueryClient } from './services/sign-out';
import { trackApiError } from './utils/analytics';
import {
  STALE_TIME, accountKeys, appointmentKeys, careThreadKeys, catalogKeys,
  dependentKeys, doctorKeys, healthKeys, notificationKeys, orderKeys,
  paymentKeys, profileKeys, queueKeys,
} from './query-keys';

const BASE_RETRY_DELAY_MS = 1_000;
const MAX_RETRY_DELAY_MS = 30_000;

/**
 * Exponential backoff, except when the server said how long to wait: a 429's
 * `Retry-After` is a floor, so a retry can never fire sooner than allowed
 * (issue #80).
 */
export function retryDelay(failureCount: number, error: unknown): number {
  if (error instanceof RateLimitError) return error.retryAfterMs;
  return Math.min(BASE_RETRY_DELAY_MS * 2 ** Math.max(0, failureCount - 1), MAX_RETRY_DELAY_MS);
}

/** One automatic retry for ordinary failures (and 429s, delayed by retryDelay). */
export function shouldRetry(failureCount: number): boolean {
  return failureCount < 1;
}

type PollingInterval = number | false;

/**
 * Wraps a query's `refetchInterval` so interval polling pauses while the
 * browser is offline (issue #477). Returning false clears React Query's
 * interval timer after the offline tick pauses; on reconnect the paused fetch
 * resumes once and the interval is scheduled again. Mutations keep their
 * existing offline retry behaviour.
 */
export function onlinePollingInterval(interval: PollingInterval): () => PollingInterval {
  return () => (onlineManager.isOnline() ? interval : false);
}

export const queryClient = new QueryClient({
  // Count API failures by error code, status and route pattern in one place
  // (issue #473). `trackApiError` ignores non-ApiError values and de-duplicates
  // per code and route within a page view.
  queryCache: new QueryCache({
    onError: (error) => {
      if (isAbortError(error)) return;
      trackApiError(error);
    },
  }),
  defaultOptions: {
    queries: {
      // Retry policy (issue #123): one retry for transient failures (network
      // blips, a cold-starting backend answering slowly), never for a
      // cancellation — an aborted request is not a failure, and retrying it
      // would fire a request no component is waiting for any more.
      retry: (failureCount, error) => !isAbortError(error) && shouldRetry(failureCount),
      retryDelay,
      refetchOnWindowFocus: false,
      // Queries pause while the browser is offline and resume on reconnect;
      // interval polling opts in through onlinePollingInterval below.
      networkMode: 'online',
      refetchOnReconnect: true,
    },
  },
});

// Register broad families before specific keys. Payments, availability and
// queues remain live; reference lists stay warm between form mounts.
for (const key of [orderKeys.all, appointmentKeys.all, queueKeys.all, paymentKeys.all]) {
  queryClient.setQueryDefaults(key, { staleTime: STALE_TIME.live });
}
for (const key of [accountKeys.all, careThreadKeys.all, dependentKeys.all, healthKeys.all, profileKeys.all]) {
  queryClient.setQueryDefaults(key, { staleTime: STALE_TIME.profile });
}
queryClient.setQueryDefaults(doctorKeys.all, { staleTime: STALE_TIME.profile });
queryClient.setQueryDefaults(doctorKeys.slotsRoot, { staleTime: STALE_TIME.live });
queryClient.setQueryDefaults(doctorKeys.specialties(), { staleTime: STALE_TIME.reference });
queryClient.setQueryDefaults(catalogKeys.all, { staleTime: STALE_TIME.reference });
queryClient.setQueryDefaults(notificationKeys.all, { staleTime: STALE_TIME.short });

// Lets the transport's refresh-failure path clear this cache via
// `signOut` without importing this module (issue #227).
registerSignOutQueryClient(queryClient);
