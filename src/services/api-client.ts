// Transport for docforum-core's API — the *only* place base URL, credentials,
// auth headers, retry policy, timeouts, cancellation, GET de-duplication and
// the error envelope live. Feature services call the typed client from
// `@docforum/api-client` (see packages/api-client/) through the `api` export
// below, or the compatibility `apiFetch*` helpers for routes that are not yet
// in the vendored OpenAPI fixture. Neither feature code nor the generated
// client calls `fetch()` directly.
//
// `credentials: 'include'` is required: the API sets its refresh token as a
// cross-site `SameSite=None; Secure` cookie (GitHub Pages and Render are
// different domains), which `fetch` only sends/stores with this flag.
import { createApiClient, type ApiTransport, type TransportOptions } from '@docforum/api-client';
import { useAuthStore } from '../store/auth-store';
import { readCsrfToken } from './csrf-storage';
import type { AuthSession } from './auth-service';
import { notifyRateLimit } from '../store/rate-limit-store';
import { markApiReachable, markApiUnreachable } from '../store/api-reachability-store';
import { signOut } from './sign-out';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000';

/** Absolute URL for a path on docforum-core. Exported for the one client API
 * that cannot go through `fetch`: `EventSource` (notification stream, #107)
 * needs a full URL and cannot send an Authorization header. */
export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

/** The configured base URL, for callers that build an absolute URL themselves. */
export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

/**
 * Default per-request timeout. Deliberately longer than docforum-core's
 * free-tier Render cold start (~1 minute, see
 * docs/adr/0003-render-preview-deployment.md): the slow-request hint
 * (`useSlowRequestHint`, 4s) explains that wait to the user, and a
 * timeout that fired *during* a legitimate cold start would turn a slow
 * success into a fake failure. Requests that genuinely can take longer
 * (data export, job run) pass `timeoutMs` explicitly.
 */
export const DEFAULT_TIMEOUT_MS = 60_000;

/** Timeout for the endpoints known to be slow: server-side data export
 * creation/download and the synchronous admin job runner. */
export const SLOW_REQUEST_TIMEOUT_MS = 120_000;

/** Shape of docforum-core's error body (see error-catalogue.ts for codes). */
export interface ApiErrorEnvelope {
  message?: unknown;
  /** Machine-readable code, e.g. `SLOT_TAKEN`. */
  code?: unknown;
  details?: unknown;
  requestId?: unknown;
  error?: unknown; // nested error envelope from some endpoints
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * Typed API failure.
 *
 * `message` is the server's raw text and is kept for logging/debugging only —
 * never render it directly. Use `describeError` from `error-catalogue.ts`
 * (or the `useErrorText` hook) so users get a curated message.
 */
export class ApiError extends Error {
  readonly code: string | null;
  readonly status: number;
  readonly details: unknown;
  readonly requestId: string | null;
  readonly body?: unknown;
  /** True when the request was aborted by the caller (e.g. an upload the
   * user cancelled) — distinct from a network error, which also reports
   * status 0. */
  readonly cancelled: boolean;

  constructor(
    message: string,
    status: number,
    body?: unknown,
    extra: {
      code?: string | null;
      details?: unknown;
      requestId?: string | null;
      cancelled?: boolean;
    } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
    this.code = extra.code ?? null;
    this.details = extra.details;
    this.requestId = extra.requestId ?? null;
    this.cancelled = extra.cancelled ?? false;
  }
}

/** Fallback when a 429 arrives without a usable `Retry-After` header. */
export const DEFAULT_RETRY_AFTER_SECONDS = 60;

/**
 * A `429 Too Many Requests` from docforum-core, carrying the wait the server
 * asked for. Every surface derives its countdown from `retryAfterSeconds` so
 * nothing retries sooner than `Retry-After` allows (issue #80).
 */
export class RateLimitError extends ApiError {
  constructor(
    message: string,
    public readonly retryAfterSeconds: number,
    body?: unknown,
    extra: ConstructorParameters<typeof ApiError>[3] = {},
  ) {
    super(message, 429, body, extra);
    this.name = 'RateLimitError';
  }

  get retryAfterMs(): number {
    return this.retryAfterSeconds * 1000;
  }
}

/**
 * Parse a `Retry-After` header (delta-seconds or an HTTP date) into whole
 * seconds. Returns `null` when the header is absent or unusable, so callers
 * can fall back to `DEFAULT_RETRY_AFTER_SECONDS`.
 */
export function parseRetryAfter(header: string | null, now: number = Date.now()): number | null {
  if (!header) return null;
  const value = header.trim();
  if (value === '') return null;

  if (/^\d+$/.test(value)) {
    const seconds = Number(value);
    return Number.isSafeInteger(seconds) ? seconds : null;
  }

  const date = Date.parse(value);
  if (Number.isNaN(date)) return null;
  return Math.max(0, Math.ceil((date - now) / 1000));
}

/** Error code used when the request never reached the backend. */
export const NETWORK_ERROR_CODE = 'NETWORK_ERROR';

/** A request that exceeded its timeout budget. Distinct from `ApiError`
 * (a response arrived) and from an `AbortError` (the caller went away —
 * e.g. React Query cancelled on unmount — which is never an error to
 * surface to the user). */
export class ApiTimeoutError extends Error {
  constructor(
    message: string,
    public readonly path: string,
    public readonly timeoutMs: number,
  ) {
    super(message);
    this.name = 'ApiTimeoutError';
  }
}

export const IDEMPOTENCY_HEADER = 'Idempotency-Key';

/** Header that correlates one browser request with docforum-core logs
 * (issue #471). The backend keeps a well-formed value (8–128 chars of
 * `[A-Za-z0-9._:-]`) and echoes it on the response. */
export const REQUEST_ID_HEADER = 'X-Request-Id';

/** A random request id for one logical request. Never derived from a user,
 * email or path. */
export function createRequestId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  return `df-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** Retry tuning for a single request. Inject `sleep` in tests. */
export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  accessToken?: string | null;
  /** Sent only on the cookie-authenticated routes (`/auth/refresh`,
   * `/auth/logout`). */
  csrfToken?: string | null;
  signal?: AbortSignal;
  /**
   * Stable key for one logical mutation attempt. Preset on POST/PATCH/DELETE
   * requests that are safe to retry: the same key is sent on every retry so
   * docforum-core can deduplicate (docforum-core#48).
   */
  idempotencyKey?: string;
  /** Request id for one logical request, reused across its retries and the
   * 401 refresh replay. Generated by the transport when absent. */
  requestId?: string;
  /**
   * Strong version ETag (quotes included, e.g. `"4"`) sent as `If-Match` on a
   * write to a versioned record. docforum-core answers `428` without it and
   * `412` when the record moved on. Read it with `apiFetchVersioned`.
   */
  ifMatch?: string | null;
  /** `false` disables retries entirely. */
  retry?: RetryOptions | false;
  /** Milliseconds before the request fails with `ApiTimeoutError`.
   * Defaults to `DEFAULT_TIMEOUT_MS`; slow endpoints use
   * `SLOW_REQUEST_TIMEOUT_MS`. `0` disables the timeout (tests only). */
  timeoutMs?: number;
}

const DEFAULT_READ_ATTEMPTS = 3;
/** Retried only when the caller supplied an Idempotency-Key. */
const DEFAULT_IDEMPOTENT_MUTATION_ATTEMPTS = 2;
const DEFAULT_BASE_DELAY_MS = 300;
const DEFAULT_MAX_DELAY_MS = 4_000;

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createIdempotencyKey(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  // Non-secure-context fallback (crypto.randomUUID needs a secure context
  // in some browsers). Still unique enough per attempt, and never reused
  // across attempts because the caller creates it once.
  return `df-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

/** True when `error` is a caller-initiated cancellation (React Query
 * unmount/navigation abort), not a real failure — nothing to retry, log
 * or show. Timeouts are *not* aborts: they are failures. */
export function isAbortError(error: unknown): boolean {
  if (error instanceof ApiTimeoutError || error instanceof ApiError) return false;
  return typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'AbortError';
}

/** Network failures and retryable HTTP statuses. 4xx is never retried. */
export function isRetryableError(error: unknown): boolean {
  if (isAbortError(error)) return false;
  // A 429 must wait for its Retry-After; the transport's short backoff would
  // retry too early. React Query's retryDelay (query-client.ts) honours it.
  if (error instanceof RateLimitError) return false;
  // Transport failures are wrapped as `NETWORK_ERROR` ApiErrors (see
  // `fetchResponse`), so treat that code like a bare fetch TypeError.
  if (error instanceof ApiError) {
    return error.code === NETWORK_ERROR_CODE || isRetryableStatus(error.status);
  }
  // fetch() rejects with TypeError on network failure (offline, DNS, CORS).
  return error instanceof TypeError;
}

export function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/** Exponential backoff with jitter, capped at `maxDelayMs`. */
export function computeBackoffMs(
  attempt: number,
  baseDelayMs = DEFAULT_BASE_DELAY_MS,
  maxDelayMs = DEFAULT_MAX_DELAY_MS,
  random: () => number = Math.random,
): number {
  const exponential = Math.min(maxDelayMs, baseDelayMs * 2 ** Math.max(0, attempt - 1));
  return Math.round(exponential * (0.5 + random() * 0.5));
}

function resolveMaxAttempts(options: RequestOptions, method: string): number {
  if (options.retry === false) return 1;
  if (options.retry?.maxAttempts !== undefined) return Math.max(1, options.retry.maxAttempts);
  if (method === 'GET') return DEFAULT_READ_ATTEMPTS;
  // Hard rule: a mutation without an Idempotency-Key is never retried
  // automatically — a flaky connection must not become a double booking.
  return options.idempotencyKey ? DEFAULT_IDEMPOTENT_MUTATION_ATTEMPTS : 1;
}

async function withRetry<T>(
  options: RequestOptions,
  method: string,
  run: () => Promise<T>,
  controller?: AbortController,
): Promise<T> {
  const maxAttempts = resolveMaxAttempts(options, method);
  const retry = options.retry === false ? {} : (options.retry ?? {});
  const sleep = retry.sleep ?? defaultSleep;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      lastError = error;
      const canRetry =
        attempt < maxAttempts &&
        isRetryableError(error) &&
        !isOffline() &&
        options.signal?.aborted !== true &&
        controller?.signal.aborted !== true;
      if (!canRetry) {
        if (
          !isOffline() &&
          (error instanceof ApiTimeoutError ||
            (error instanceof ApiError && (error.code === NETWORK_ERROR_CODE || error.status >= 500)))
        ) {
          markApiUnreachable();
        }
        throw error;
      }
      await sleep(
        computeBackoffMs(attempt, retry.baseDelayMs ?? DEFAULT_BASE_DELAY_MS, retry.maxDelayMs ?? DEFAULT_MAX_DELAY_MS),
      );
    }
  }
  throw lastError;
}

type ParseMode = 'json' | 'versioned' | 'blob' | 'file';

interface InflightEntry {
  controller: AbortController;
  /** Callers still waiting on this shared GET. When it reaches 0 the
   * shared request is aborted — nobody is waiting for it any more. */
  refs: number;
  promise: Promise<unknown>;
}

/** Identical concurrent GETs share one network request. Keyed by
 * everything that can change the response: URL, bearer token, parse mode
 * and timeout. Mutations never reach this map (see `apiFetch`). */
const inflight = new Map<string, InflightEntry>();

/** Shared single-flight refresh. Resolves to the new access token, or null
 * when the session could not be restored. Never rejects: callers only need
 * to know whether to retry. */
let refreshInFlight: Promise<string | null> | null = null;

export function refreshSession(): Promise<string | null> {
  refreshInFlight ??= performRefresh().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function performRefresh(): Promise<string | null> {
  const csrfToken = useAuthStore.getState().csrfToken ?? readCsrfToken();
  try {
    // Cookie-only body (the refresh token is httpOnly); the CSRF token is
    // echoed in the header per docforum-core's Phase 8 contract.
    const session = await executeOnce<AuthSession>('/auth/refresh', { method: 'POST', csrfToken }, 'json');
    useAuthStore.getState().setSession(session.user, session.accessToken, session.csrfToken);
    return session.accessToken;
  } catch (error) {
    // A rejected refresh (expired/revoked cookie, or a rejected CSRF token)
    // means the session is genuinely gone. A network error might just be a
    // Render cold start, so keep the local session and let the caller see
    // the original 401; the next protected call will try again.
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      // The session is gone for good: clear every piece of client state, not
      // just the token (issue #227). A network error keeps the session.
      await signOut('session-expired');
    }
    return null;
  }
}

/**
 * Run one request, and on a `401` refresh the session once and replay it
 * with the new access token. The replay is a fresh request (new de-dup key,
 * because the token is part of it), so it never reuses a failed response.
 * The original `401` is rethrown when the session cannot be restored.
 */
async function withAuthRetry<T>(
  options: RequestOptions,
  run: (options: RequestOptions) => Promise<T>,
): Promise<T> {
  // One request id per logical request: the same value is sent on every
  // retry and on the replay after a 401 refresh.
  const logicalOptions = options.requestId ? options : { ...options, requestId: createRequestId() };
  try {
    return await run(logicalOptions);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401 || !logicalOptions.accessToken) throw error;
    if (error.code === 'INVALID_MFA_TOKEN' || error.code === 'INVALID_TOTP_CODE') throw error;
    const refreshedToken = await refreshSession();
    if (!refreshedToken) throw error;
    return run({ ...logicalOptions, accessToken: refreshedToken });
  }
}

function buildHeaders(
  options: RequestOptions,
  parse: ParseMode,
  hasForm = false,
  requestId?: string,
): Record<string, string> {
  const headers: Record<string, string> =
    parse === 'json' || parse === 'versioned' ? { Accept: 'application/json' } : {};
  // A multipart body must keep the browser-generated boundary, so it never
  // sets Content-Type here.
  if (!hasForm && options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.accessToken) headers.Authorization = `Bearer ${options.accessToken}`;
  if (options.csrfToken) headers['X-CSRF-Token'] = options.csrfToken;
  if (options.idempotencyKey) headers[IDEMPOTENCY_HEADER] = options.idempotencyKey;
  if (options.ifMatch) headers['If-Match'] = options.ifMatch;
  if (requestId) headers[REQUEST_ID_HEADER] = requestId;
  return headers;
}

async function readJsonPayload(response: Response): Promise<unknown> {
  const isJson = response.headers.get('content-type')?.includes('application/json');
  return isJson ? await response.json().catch(() => undefined) : undefined;
}

/**
 * Wrap `fetch` so every non-abort transport failure surfaces as an `ApiError`
 * with `NETWORK_ERROR_CODE` — the error catalogue's "we could not reach
 * DocForum" copy depends on it.
 */
async function fetchResponse(url: string, init: RequestInit, requestId?: string): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    // Caller aborts (and timeout aborts) are control flow, not network
    // failures — they must keep their own identity.
    if (isAbortError(error) || error instanceof ApiTimeoutError || error instanceof ApiError) throw error;
    throw new ApiError(
      error instanceof Error ? error.message : 'Network request failed',
      0,
      undefined,
      { code: NETWORK_ERROR_CODE, requestId: requestId ?? null },
    );
  }
}

async function throwForResponse(response: Response, sentRequestId?: string): Promise<never> {
  const payload = await readJsonPayload(response);
  const envelope = (payload ?? {}) as ApiErrorEnvelope;
  const headerRequestId = response.headers.get('x-request-id');
  // Legacy envelope: `{ message }`. Newer envelope adds `code`, `details`,
  // `requestId`; some backends nest it under `error`. Accept all three so a
  // partially-rolled-out backend still surfaces a usable code.
  const nested = (envelope as { error?: ApiErrorEnvelope }).error;
  const source = nested && typeof nested === 'object' ? nested : envelope;
  const extra = {
    code: asString(source.code),
    details: source.details,
    requestId:
      asString(source.requestId) ?? asString(headerRequestId) ?? asString(sentRequestId),
  };

  if (response.status === 429) {
    const seconds = parseRetryAfter(response.headers.get('Retry-After')) ?? DEFAULT_RETRY_AFTER_SECONDS;
    // One global, non-blocking notice regardless of which caller hit the limit.
    notifyRateLimit(seconds);
    throw new RateLimitError(
      asString(source.message) ?? 'Too many requests. Please try again shortly.',
      seconds,
      payload,
      extra,
    );
  }

  throw new ApiError(asString(source.message) ?? response.statusText, response.status, payload, extra);
}

async function parseResponse<T>(response: Response, parse: ParseMode, requestId?: string): Promise<T> {
  if (!response.ok) await throwForResponse(response, requestId);
  markApiReachable();
  if (parse === 'blob') return (await response.blob()) as T;
  if (parse === 'file') {
    const file: DownloadedFile = {
      blob: await response.blob(),
      filename: filenameFromContentDisposition(response.headers.get('content-disposition')),
    };
    return file as T;
  }
  const data = response.status === 204 ? undefined : await readJsonPayload(response);
  if (parse === 'versioned') {
    const versioned: VersionedResponse<unknown> = { data, etag: response.headers.get('etag') };
    return versioned as T;
  }
  return data as T;
}

export interface StreamRequestOptions {
  accessToken?: string | null;
  /** Sent as `Last-Event-ID` so docforum-core replays missed events. */
  lastEventId?: string | null;
  signal?: AbortSignal;
}

/**
 * Opens a streaming response (`text/event-stream`). Unlike `apiFetch` this
 * leaves the body unread for an incremental parser. `EventSource` can't
 * send an Authorization header, so the shared SSE manager uses this
 * fetch-based path instead (issue #109).
 */
export async function apiFetchStream(
  path: string,
  options: StreamRequestOptions = {},
): Promise<Response> {
  const { accessToken, lastEventId, signal } = options;
  const requestId = createRequestId();
  const headers: Record<string, string> = {
    Accept: 'text/event-stream',
    [REQUEST_ID_HEADER]: requestId,
  };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (lastEventId) headers['Last-Event-ID'] = lastEventId;

  const response = await fetchResponse(
    `${API_BASE_URL}${path}`,
    {
      method: 'GET',
      headers,
      credentials: 'include',
      signal,
    },
    requestId,
  );

  if (!response.ok) {
    if (!isOffline() && response.status >= 500) markApiUnreachable();
    await throwForResponse(response, requestId);
  }
  markApiReachable();
  return response;
}

/**
 * One network attempt: `fetch` + timeout against a single controller.
 * - timeout fires → controller aborted with an `ApiTimeoutError`, which is
 *   what the caller sees;
 * - someone else aborts the controller (caller signal, or every caller of
 *   a de-duped GET walking away) → the caller sees that abort reason.
 */
async function runFetch<T>(
  url: string,
  init: RequestInit,
  path: string,
  timeoutMs: number,
  controller: AbortController,
  parse: ParseMode,
  requestId: string,
): Promise<T> {
  const work = (async () => {
    const response = await fetchResponse(url, { ...init, signal: controller.signal }, requestId);
    return await parseResponse<T>(response, parse, requestId);
  })();
  // The race below may be won by the timeout; `work` then rejects later
  // (the abort propagates through fetch). Keep it handled so that never
  // becomes an unhandled rejection.
  work.catch(() => {});

  if (!(timeoutMs > 0)) return work;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new ApiTimeoutError(
        `Request timed out after ${timeoutMs}ms: ${path}`,
        path,
        timeoutMs,
      );
      controller.abort(error);
      reject(error);
    }, timeoutMs);
  });

  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

function linkSignal(signal: AbortSignal | undefined, controller: AbortController): () => void {
  if (!signal) return () => {};
  const onAbort = () => controller.abort(signal.reason);
  signal.addEventListener('abort', onAbort);
  return () => signal.removeEventListener('abort', onAbort);
}

/** Non-de-duplicated request: mutations and anything not safe to share. */
async function executeOnce<T>(
  path: string,
  options: RequestOptions,
  parse: ParseMode,
  formData?: FormData,
): Promise<T> {
  const { method = 'GET', body, signal } = options;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (signal?.aborted) throw signal.reason;

  const requestId = options.requestId ?? createRequestId();
  const controller = new AbortController();
  const unlink = linkSignal(signal, controller);
  try {
    const init: RequestInit = {
      method,
      headers: buildHeaders(options, parse, formData !== undefined, requestId),
      credentials: 'include',
      body: formData ?? (body !== undefined ? JSON.stringify(body) : undefined),
    };
    return await withRetry(
      options,
      method,
      () => runFetch<T>(`${API_BASE_URL}${path}`, init, path, timeoutMs, controller, parse, requestId),
      controller,
    );
  } finally {
    unlink();
  }
}

function inflightKey(path: string, options: RequestOptions, parse: ParseMode): string {
  return [
    parse,
    `${API_BASE_URL}${path}`,
    options.accessToken ?? '',
    options.ifMatch ?? '',
    String(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
  ].join('\n');
}

/** GET de-duplication: concurrent identical GETs share one request and
 * one parsed result. Callers keep independent cancellation — aborting one
 * caller never fails the others; the shared request is only aborted when
 * its last caller goes away. */
async function executeDeduped<T>(path: string, options: RequestOptions, parse: ParseMode): Promise<T> {
  const { signal } = options;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (signal?.aborted) throw signal.reason;

  const key = inflightKey(path, options, parse);
  let entry = inflight.get(key);

  if (!entry) {
    const requestId = options.requestId ?? createRequestId();
    const controller = new AbortController();
    const init: RequestInit = {
      method: 'GET',
      headers: buildHeaders(options, parse, false, requestId),
      credentials: 'include',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    };
    const created: InflightEntry = { controller, refs: 0, promise: Promise.resolve() };
    created.promise = withRetry(
      options,
      'GET',
      () => runFetch<T>(`${API_BASE_URL}${path}`, init, path, timeoutMs, controller, parse, requestId),
      controller,
    ).finally(() => {
      if (inflight.get(key) === created) inflight.delete(key);
    });
    inflight.set(key, created);
    entry = created;
  }

  const current = entry;
  current.refs += 1;

  if (!signal) return (await current.promise) as T;

  let rejectExternal: (reason: unknown) => void;
  const cancelled = new Promise<never>((_, reject) => {
    rejectExternal = reject;
  });
  const onAbort = () => {
    current.refs -= 1;
    if (current.refs <= 0 && inflight.get(key) === current) {
      inflight.delete(key);
      current.controller.abort(signal!.reason);
    }
    rejectExternal(signal!.reason);
  };
  signal.addEventListener('abort', onAbort);
  try {
    return await Promise.race([current.promise as Promise<T>, cancelled]);
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}

export function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  // Never de-duplicate mutations: replaying a POST's response for a second
  // caller would hide the fact that two writes happened (or didn't).
  return withAuthRetry(options, (attemptOptions) =>
    method === 'GET'
      ? executeDeduped<T>(path, attemptOptions, 'json')
      : executeOnce<T>(path, attemptOptions, 'json'),
  );
}

/** A JSON body together with the `ETag` it was served with. */
export interface VersionedResponse<T> {
  data: T;
  /** The raw header. `null` when the server sent none, or when a cross-origin
   * response doesn't list `ETag` in `Access-Control-Expose-Headers`. */
  etag: string | null;
}

/** Like `apiFetch`, but also returns the response's `ETag`, for records that
 * are written back with `ifMatch`. */
export function apiFetchVersioned<T>(
  path: string,
  options: RequestOptions = {},
): Promise<VersionedResponse<T>> {
  const method = options.method ?? 'GET';
  return withAuthRetry(options, (attemptOptions) =>
    method === 'GET'
      ? executeDeduped<VersionedResponse<T>>(path, attemptOptions, 'versioned')
      : executeOnce<VersionedResponse<T>>(path, attemptOptions, 'versioned'),
  );
}

export interface FormRequestOptions {
  method?: 'POST' | 'PATCH';
  accessToken?: string | null;
  /** Same CSRF rules as `RequestOptions.csrfToken`. */
  csrfToken?: string | null;
  signal?: AbortSignal;
  /** Same budget rules as `RequestOptions.timeoutMs`. */
  timeoutMs?: number;
  idempotencyKey?: string;
  retry?: RetryOptions | false;
}

/** Multipart upload. Always a mutation, so it is never de-duplicated, and
 * it rides the same timeout/abort plumbing as every other request. */
export async function apiFetchForm<T>(
  path: string,
  formData: FormData,
  options: FormRequestOptions = {},
): Promise<T> {
  const request: RequestOptions = { ...options, method: options.method ?? 'POST' };
  return withAuthRetry(request, (attemptOptions) => executeOnce<T>(path, attemptOptions, 'json', formData));
}

export function apiFetchBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
  const method = options.method ?? 'GET';
  return withAuthRetry(options, (attemptOptions) =>
    method === 'GET'
      ? executeDeduped<Blob>(path, attemptOptions, 'blob')
      : executeOnce<Blob>(path, attemptOptions, 'blob'),
  );
}

/** A downloaded file and the name the server gave it, if any. */
export interface DownloadedFile {
  blob: Blob;
  /** From `Content-Disposition`; `null` when the server named none. */
  filename: string | null;
}

/**
 * The file name in a `Content-Disposition` header, preferring the RFC 5987
 * `filename*` form. Only the base name is kept: a path in it is dropped, so
 * the server can never choose a directory.
 */
export function filenameFromContentDisposition(header: string | null): string | null {
  if (!header) return null;
  let name: string | null = null;
  const extended = /filename\*\s*=\s*(?:utf-8)?''([^;]+)/i.exec(header);
  if (extended) {
    try {
      name = decodeURIComponent(extended[1].trim().replace(/^"|"$/g, ''));
    } catch {
      name = null;
    }
  }
  if (!name) {
    const plain = /filename\s*=\s*(?:"([^"]*)"|([^;]+))/i.exec(header);
    if (plain) name = (plain[1] ?? plain[2]).trim();
  }
  if (!name) return null;
  const base = name.split(/[\\/]/).pop()?.trim() ?? '';
  return base && base !== '.' && base !== '..' ? base : null;
}

/** Like `apiFetchBlob`, but also returns the server's file name, for
 * downloads that should be saved under it. */
export function apiFetchFile(path: string, options: RequestOptions = {}): Promise<DownloadedFile> {
  const method = options.method ?? 'GET';
  return withAuthRetry(options, (attemptOptions) =>
    method === 'GET'
      ? executeDeduped<DownloadedFile>(path, attemptOptions, 'file')
      : executeOnce<DownloadedFile>(path, attemptOptions, 'file'),
  );
}

export interface UploadOptions {
  accessToken?: string | null;
  signal?: AbortSignal;
  /** 0–100. Fired as the browser reports upload progress. */
  onProgress?: (percent: number) => void;
}

/** Raw-body upload for create-once endpoints. Uses XHR only here for upload
 * progress, sets the exact caller-provided content type, and deliberately
 * has no replay/retry behavior. */
export function apiUploadRaw<T>(
  path: string,
  body: Blob,
  contentType: string,
  options: UploadOptions = {},
): Promise<T> {
  const { accessToken, signal, onProgress } = options;
  const requestId = createRequestId();

  // Happy DOM and other non-browser runtimes do not implement XMLHttpRequest.
  // Preserve the shared-transport path and raw body semantics in those runtimes;
  // browser callers still get real upload progress.
  if (typeof XMLHttpRequest === 'undefined') {
    const controller = new AbortController();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener('abort', () => controller.abort(), { once: true });
    }
    return fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'Content-Type': contentType,
        [REQUEST_ID_HEADER]: requestId,
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body,
      signal: controller.signal,
    }).then(async (response) => {
      const payload = await response.json().catch(() => undefined);
      if (response.ok) return payload as T;
      const envelope = (payload ?? {}) as ApiErrorEnvelope;
      const source = (envelope.error && typeof envelope.error === 'object')
        ? (envelope.error as ApiErrorEnvelope)
        : envelope;
      throw new ApiError(
        asString(source.message) ?? response.statusText,
        response.status,
        payload,
        {
          code: asString(source.code),
          details: source.details,
          requestId:
            asString(source.requestId) ?? response.headers.get('x-request-id') ?? requestId,
        },
      );
    });
  }

  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new ApiError('Upload cancelled', 0, undefined, { cancelled: true }));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}${path}`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.setRequestHeader(REQUEST_ID_HEADER, requestId);
    if (accessToken) xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);

    if (onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
    }

    const handleAbort = () => xhr.abort();
    signal?.addEventListener('abort', handleAbort);
    const cleanup = () => signal?.removeEventListener('abort', handleAbort);

    xhr.onload = () => {
      cleanup();
      const isJson = xhr.getResponseHeader('content-type')?.includes('application/json');
      let payload: unknown;
      if (isJson) {
        try {
          payload = JSON.parse(xhr.responseText);
        } catch {
          payload = undefined;
        }
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(payload as T);
        return;
      }
      const envelope = (payload ?? {}) as ApiErrorEnvelope;
      const source = (envelope.error && typeof envelope.error === 'object')
        ? (envelope.error as ApiErrorEnvelope)
        : envelope;
      reject(new ApiError(
        asString(source.message) ?? xhr.statusText,
        xhr.status,
        payload,
        {
          code: asString(source.code),
          details: source.details,
          requestId:
            asString(source.requestId) ?? xhr.getResponseHeader('x-request-id') ?? requestId,
        },
      ));
    };
    xhr.onerror = () => {
      cleanup();
      reject(new ApiError('Network error during upload', 0, undefined, {
        code: NETWORK_ERROR_CODE,
        requestId,
      }));
    };
    xhr.onabort = () => {
      cleanup();
      reject(new ApiError('Upload cancelled', 0, undefined, { cancelled: true }));
    };

    xhr.send(body);
  });
}

/** Multipart upload with real progress + cancellation. `fetch()` can't
 * report upload progress, so this is the one deliberate exception to the
 * fetch-only rule above — XMLHttpRequest, still confined here so feature
 * code never touches HTTP details directly. Same base URL, auth header,
 * credentials and error envelope as `apiFetch`. */
export function apiUpload<T>(path: string, formData: FormData, options: UploadOptions = {}): Promise<T> {
  const { accessToken, signal, onProgress } = options;
  const requestId = createRequestId();

  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new ApiError('Upload cancelled', 0, undefined, { cancelled: true }));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}${path}`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.setRequestHeader(REQUEST_ID_HEADER, requestId);
    if (accessToken) xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);

    if (onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
    }

    const handleAbort = () => xhr.abort();
    signal?.addEventListener('abort', handleAbort);
    const cleanup = () => signal?.removeEventListener('abort', handleAbort);

    xhr.onload = () => {
      cleanup();
      const isJson = xhr.getResponseHeader('content-type')?.includes('application/json');
      let payload: unknown;
      if (isJson) {
        try {
          payload = JSON.parse(xhr.responseText);
        } catch {
          payload = undefined;
        }
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        markApiReachable();
        resolve(payload as T);
        return;
      }
      if (!isOffline() && xhr.status >= 500) {
        markApiUnreachable();
      }
      const envelope = (payload ?? {}) as ApiErrorEnvelope;
      const source = (envelope.error && typeof envelope.error === 'object')
        ? (envelope.error as ApiErrorEnvelope)
        : envelope;
      reject(new ApiError(
        asString(source.message) ?? xhr.statusText,
        xhr.status,
        payload,
        {
          code: asString(source.code),
          details: source.details,
          requestId:
            asString(source.requestId) ?? xhr.getResponseHeader('x-request-id') ?? requestId,
        },
      ));
    };
    xhr.onerror = () => {
      cleanup();
      if (!isOffline()) {
        markApiUnreachable();
      }
      reject(new ApiError('Network error during upload', 0, undefined, {
        code: NETWORK_ERROR_CODE,
        requestId,
      }));
    };
    xhr.onabort = () => {
      cleanup();
      reject(new ApiError('Upload cancelled', 0, undefined, { cancelled: true }));
    };

    xhr.send(formData);
  });
}

const transport: ApiTransport = {
  request<T>(path: string, options: TransportOptions = {}) {
    const request: RequestOptions = {
      method: options.method ?? 'GET',
      body: options.body,
      accessToken: options.accessToken,
      signal: options.signal,
      timeoutMs: options.timeoutMs,
      idempotencyKey: options.idempotencyKey,
    };
    return apiFetch<T>(path, request);
  },
  requestBlob(path: string, options: TransportOptions = {}) {
    return apiFetchBlob(path, {
      method: options.method ?? 'GET',
      body: options.body,
      accessToken: options.accessToken,
      signal: options.signal,
      timeoutMs: options.timeoutMs,
    });
  },
};

/** Typed client for every docforum-core endpoint this app uses. */
export const api = createApiClient(transport);
