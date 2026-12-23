// Admin operations overview (issue #68). `GET /admin/overview` is now in
// core's OpenAPI (checked at docforum-core@584634c, issue #525); the `OperationsOverview`
// response shape is still ASSUMED from docforum-core#123 — see
// ARCHITECTURE_ESSENTIALS.md "Known assumptions — Phase W6".
//
// The backend aggregates the queues; this client only reads counts, oldest
// ages and drill-down links. It never totals queue sizes from other endpoints.
import { apiFetch } from './api-client';
import type { OperationsOverview } from '../types/models';

export function getOperationsOverview(
  accessToken: string,
  signal?: AbortSignal,
): Promise<OperationsOverview> {
  return apiFetch<OperationsOverview>('/admin/overview', { accessToken, signal });
}
