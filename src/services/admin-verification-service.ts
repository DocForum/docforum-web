// Admin verification screens.
//
// Two queues share this service, both issue-tracked in Phase W6:
//
// — Doctor verification review queue (issue #64). The decision itself goes
//   through `PATCH /doctors/:doctorProfileId/verification` — that endpoint is
//   REAL (docforum-core's `doctors` module, admin-only, writes its AuditEvent
//   in the same transaction). Everything else is assumed: docforum-core has no
//   admin doctor listing or credential-document endpoints today, and document
//   storage is tracked there in issue #52.
//
// — Per-specialty claims review (issue #65, PRD §8.1.5). Every endpoint here
//   is assumed, pending docforum-core#51 (per-specialty credential
//   verification); the specialty catalog is assumed from docforum-core#23.
//
// Assumed shapes for both are documented in ARCHITECTURE_ESSENTIALS.md
// "Known assumptions — Phase W6".
import { apiFetch, apiFetchBlob } from './api-client';
import type {
  CredentialDocumentUrl,
  CursorPage,
  DoctorProfile,
  ReviewSpecialtyClaimInput,
  Specialty,
  SpecialtyClaim,
  VerificationDecisionInput,
  VerificationDetail,
  VerificationQueueItem,
} from '../types/models';

export type VerificationQueueKind = 'profile' | 'specialty';

export interface VerificationQueueQuery {
  /** `profile` (default) for doctor applications, `specialty` for claims. */
  kind?: VerificationQueueKind;
  /** Specialty id filter; core accepts it for either kind. */
  specialtyId?: string | null;
  cursor?: string | null;
}

/** Real `GET /admin/doctors/verification-queue`, oldest first server-side —
 * the console trusts core's order and never re-sorts loaded pages. */
export function listVerifications(
  query: VerificationQueueQuery,
  accessToken: string,
  signal?: AbortSignal,
): Promise<CursorPage<VerificationQueueItem>> {
  const params = new URLSearchParams({ kind: query.kind ?? 'profile' });
  if (query.specialtyId) params.set('specialty', query.specialtyId);
  if (query.cursor) params.set('cursor', query.cursor);
  return apiFetch<CursorPage<VerificationQueueItem>>(
    `/admin/doctors/verification-queue?${params.toString()}`,
    { accessToken, signal },
  );
}

export function getVerification(
  doctorProfileId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<VerificationDetail> {
  return apiFetch<VerificationDetail>(`/admin/verifications/${doctorProfileId}`, { accessToken, signal });
}

/** Fresh short-lived URL for one credential document — minted per click, kept
 * in component state only, never cached (mirrors the disputes console). */
export function requestDocumentUrl(
  doctorProfileId: string,
  documentId: string,
  accessToken: string,
): Promise<CredentialDocumentUrl> {
  return apiFetch<CredentialDocumentUrl>(
    `/admin/verifications/${doctorProfileId}/documents/${documentId}/signed-url`,
    { method: 'POST', accessToken },
  );
}

/**
 * Approve or reject. The `status` half is the real contract; `reason` and
 * `expectedUpdatedAt` are sent alongside it so the decision is auditable and
 * conflict-safe the moment docforum-core persists them (its zod schema strips
 * unknown keys today — see the Known assumptions note). A `409`/`404` means
 * another admin decided first or the doctor is gone; the UI reloads instead of
 * overwriting.
 */
export function decideVerification(
  doctorProfileId: string,
  input: VerificationDecisionInput,
  accessToken: string,
): Promise<DoctorProfile> {
  return apiFetch<DoctorProfile>(`/doctors/${doctorProfileId}/verification`, {
    method: 'PATCH',
    body: input,
    accessToken,
  });
}

// --- Per-specialty claims review (issue #65) --------------------------------

/** Pending-age thresholds the claims queue offers, in the same duration
 * syntax docforum-core#68 uses for the stuck-referral queue. */
export type ClaimAge = '24h' | '72h' | '168h';

export interface SpecialtyClaimQuery {
  /** Server-side specialty filter; omitted means every specialty. */
  specialtyId?: string | null;
  /** Legacy age filter no longer sent to core (the real queue has no
   * older-than parameter); kept on the type for existing callers. */
  olderThan?: ClaimAge | null;
  cursor?: string | null;
}

/** Real `GET /admin/doctors/verification-queue?kind=specialty`, oldest
 * first, with the specialty filter passed through as `specialty=`. The
 * console groups the flat rows by doctor client-side. */
export function listSpecialtyClaims(
  query: SpecialtyClaimQuery,
  accessToken: string,
  signal?: AbortSignal,
): Promise<CursorPage<SpecialtyClaim>> {
  const params = new URLSearchParams({ kind: 'specialty' });
  if (query.specialtyId) params.set('specialty', query.specialtyId);
  if (query.cursor) params.set('cursor', query.cursor);
  return apiFetch<CursorPage<SpecialtyClaim>>(
    `/admin/doctors/verification-queue?${params.toString()}`,
    { accessToken, signal },
  );
}

/** The supporting document behind one claim, as the file itself. ASSUMED
 * route: core's queue does not expose a credential download yet. Fetched as
 * a blob so the bearer token never lands in a link href. */
export function fetchClaimCredential(claimId: string, accessToken: string, signal?: AbortSignal): Promise<Blob> {
  return apiFetchBlob(`/admin/specialty-verifications/${encodeURIComponent(claimId)}/credential`, {
    accessToken,
    signal,
  });
}

/** Real `PATCH /doctors/:doctorProfileId/specialties/:specialtyId/verification`.
 * The body is `{ status, rejectionReason? }`; a rejection reason is required
 * (up to 200 characters) and shown to the doctor. */
export function reviewSpecialtyClaim(
  doctorProfileId: string,
  specialtyId: string,
  input: ReviewSpecialtyClaimInput,
  accessToken: string,
): Promise<SpecialtyClaim> {
  const body: { status: 'verified' | 'rejected'; rejectionReason?: string } = {
    status: input.decision === 'approve' ? 'verified' : 'rejected',
  };
  if (input.decision === 'reject' && input.reason) body.rejectionReason = input.reason;
  return apiFetch<SpecialtyClaim>(
    `/doctors/${encodeURIComponent(doctorProfileId)}/specialties/${encodeURIComponent(specialtyId)}/verification`,
    { method: 'PATCH', body, accessToken },
  );
}

/** Specialty catalog for the filter dropdown (assumed — docforum-core#23's
 * specialty catalog hasn't landed; see ARCHITECTURE_ESSENTIALS.md). */
export function listSpecialties(accessToken: string, signal?: AbortSignal): Promise<Specialty[]> {
  return apiFetch<Specialty[]>('/specialties', { accessToken, signal });
}
