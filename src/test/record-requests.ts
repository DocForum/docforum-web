// Request recorder for service-layer tests (issues #522, #523).
//
// Installs one catch-all MSW handler on the shared test server that answers
// every request to docforum-core with a fixed response and keeps what was
// sent, so a test can pin the method, path, query string, body and
// Authorization header a service function produces. The handler is removed
// by the `server.resetHandlers()` in `src/test/setup.ts` after each test.
import { http, HttpResponse } from 'msw';
import { getApiBaseUrl } from '../services/api-client';
import { server } from './server';

export interface RecordedRequest {
  method: string;
  /** Path on docforum-core, without the base URL or query string. */
  path: string;
  /** The raw query string, without the leading `?` ('' when none). */
  query: string;
  authorization: string | null;
  /** Parsed JSON body, or `undefined` when none was sent. */
  body: unknown;
}

export interface RecordOptions {
  /** JSON body every request is answered with. Defaults to `{}`. */
  response?: unknown;
  /** HTTP status every request is answered with. Defaults to 200. */
  status?: number;
}

/**
 * Record every request made to docforum-core for the rest of the test.
 * Returns the live list; read it after awaiting the service call.
 */
export function recordRequests(options: RecordOptions = {}): RecordedRequest[] {
  const recorded: RecordedRequest[] = [];
  const base = getApiBaseUrl();
  server.use(
    http.all(`${base}/*`, async ({ request }) => {
      const url = new URL(request.url);
      const text = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search.replace(/^\?/, ''),
        authorization: request.headers.get('authorization'),
        body: text ? JSON.parse(text) : undefined,
      });
      const status = options.status ?? 200;
      if (status === 204) return new HttpResponse(null, { status });
      return HttpResponse.json(options.response ?? {}, { status });
    }),
  );
  return recorded;
}

/** An already-aborted signal: a service that forwards it never sends. */
export function abortedSignal(): AbortSignal {
  const controller = new AbortController();
  controller.abort(new DOMException('aborted by test', 'AbortError'));
  return controller.signal;
}
