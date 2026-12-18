import { ApiError, SLOW_REQUEST_TIMEOUT_MS, apiFetch } from './api-client';
import type { BackgroundJob, JobRun, OutboxDeadLetters, ReadinessReport } from '../types/models';

/** Timeout for the lightweight boot liveness ping. */
export const PING_TIMEOUT_MS = 5_000;

export function isMockOrPreviewMode(): boolean {
  return import.meta.env.DEV
    ? import.meta.env.VITE_ENABLE_MOCKS === 'true'
    : import.meta.env.VITE_PREVIEW_MOCKS === 'true';
}

/**
 * `GET /health/live` returns HTTP 200 when docforum-core is live (documented
 * in core's API docs; checked at docforum-core@584634c, issue #525).
 *
 * Non-blocking ping fired once at boot and on user retry to warm a cold-started
 * backend instance. Mock and preview builds must not ping the real host.
 */
export async function pingHealthLive(signal?: AbortSignal): Promise<boolean> {
  if (isMockOrPreviewMode()) {
    return true;
  }

  try {
    await apiFetch('/health/live', {
      signal,
      timeoutMs: PING_TIMEOUT_MS,
      retry: false,
    });
    return true;
  } catch {
    return false;
  }
}

// docforum-core answers "not ready" with a 503 whose body is still the full
// report — that's what Render's probe keys off. Only unwrap it when it
// actually looks like one; a proxy's 503 page is a real failure.
function isReadinessReport(body: unknown): body is ReadinessReport {
  if (typeof body !== 'object' || body === null) return false;
  const candidate = body as Partial<ReadinessReport>;
  return typeof candidate.status === 'string' && Array.isArray(candidate.checks);
}

/** `GET /health/ready` is real (docforum-core#104, checked at docforum-core@584634c,
 * issue #525); the `ReadinessReport` body is still assumed: `200` when ready
 * or degraded, `503` when not ready, same body either way. */
export async function getReadiness(accessToken: string, signal?: AbortSignal): Promise<ReadinessReport> {
  try {
    return await apiFetch<ReadinessReport>('/health/ready', { accessToken, signal, retry: false });
  } catch (error) {
    if (error instanceof ApiError && error.status === 503 && isReadinessReport(error.body)) return error.body;
    throw error;
  }
}

/** Assumed contract (docforum-core#100): every registered job, with its most
 * recent run, success and failure. */
export function listJobs(accessToken: string, signal?: AbortSignal): Promise<BackgroundJob[]> {
  return apiFetch<BackgroundJob[]>('/admin/jobs', { accessToken, signal });
}

/**
 * Triggers one run outside the schedule. docforum-core takes the job's
 * advisory lock first, so a run already in progress on any instance comes
 * back as `409` rather than running twice. The returned run may still be
 * `running` if the job outlives the request.
 */
export function runJob(jobName: string, accessToken: string): Promise<JobRun> {
  return apiFetch<JobRun>(`/admin/jobs/${encodeURIComponent(jobName)}/run`, {
    method: 'POST',
    accessToken,
    // The runner does the work inside the request, so this can be slower
    // than a normal call (same reasoning as the data-export endpoints).
    timeoutMs: SLOW_REQUEST_TIMEOUT_MS,
  });
}

/** Mirrors docforum-core's `GET /admin/outbox/dead-letters` (most recent
 * first). A `404` means this core version doesn't expose it. */
export function getOutboxDeadLetters(accessToken: string, signal?: AbortSignal): Promise<OutboxDeadLetters> {
  return apiFetch<OutboxDeadLetters>('/admin/outbox/dead-letters?limit=50', { accessToken, signal });
}

export interface ClearLoginAttemptsInput {
  email?: string;
  ip?: string;
}

/**
 * Admin escape hatch for a login lock (docforum-core Phase 8, issue #35).
 * Clears the throttle bucket for an email and/or IP, records an AuditEvent
 * in the same transaction, and answers `{ cleared }` — the number of
 * buckets removed. An unknown email is `cleared: 0`, never a 404: the
 * endpoint's response must not reveal whether an account exists.
 */
export function clearLoginAttempts(
  input: ClearLoginAttemptsInput,
  accessToken: string,
): Promise<{ cleared: number }> {
  return apiFetch<{ cleared: number }>('/auth/login-attempts/clear', {
    method: 'POST',
    body: input,
    accessToken,
  });
}
