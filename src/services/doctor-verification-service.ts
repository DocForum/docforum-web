// Doctor verification calls to docforum-core. The doctor's own profile read
// lives in `doctor-service.ts` (`getMyDoctorProfile`) — one reader per real
// endpoint, so the availability manager and this flow never diverge.
//
// The credential calls are ASSUMED (docforum-core#52 is not landed) — see
// ARCHITECTURE_ESSENTIALS.md. The specialty calls are real (issue #417).
import { ApiError, apiFetch, apiUpload } from './api-client';
import { getMyDoctorProfile } from './doctor-profile-service';
import type {
  CredentialType,
  DoctorCredential,
  DoctorSpecialtyClaim,
  PublicDoctor,
  Specialty,
} from '../types/models';

/** Wired through to `apiUpload`, which is the only place XHR lives. */
export interface UploadHandlers {
  signal?: AbortSignal;
  onProgress?: (loadedBytes: number, totalBytes: number) => void;
}

export function listMyCredentials(accessToken: string): Promise<DoctorCredential[]> {
  return apiFetch<DoctorCredential[]>('/doctors/me/credentials', { accessToken });
}

export function uploadCredential(
  file: File,
  type: CredentialType,
  accessToken: string,
  handlers: UploadHandlers = {},
): Promise<DoctorCredential> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('type', type);
  return apiUpload<DoctorCredential>('/doctors/me/credentials', formData, {
    accessToken,
    signal: handlers.signal,
    // `apiUpload` reports a percentage; this flow renders real byte counts.
    onProgress: (percent) =>
      handlers.onProgress?.(Math.round((percent / 100) * file.size), file.size),
  });
}

export function resubmitCredential(
  credentialId: string,
  file: File,
  accessToken: string,
  handlers: UploadHandlers = {},
): Promise<DoctorCredential> {
  const formData = new FormData();
  formData.append('file', file);
  return apiUpload<DoctorCredential>(`/doctors/me/credentials/${credentialId}/resubmit`, formData, {
    accessToken,
    signal: handlers.signal,
    onProgress: (percent) =>
      handlers.onProgress?.(Math.round((percent / 100) * file.size), file.size),
  });
}

export function deleteCredential(credentialId: string, accessToken: string): Promise<void> {
  return apiFetch<void>(`/doctors/me/credentials/${credentialId}`, { method: 'DELETE', accessToken });
}

/** Controlled catalog — public on the backend, sent the token only because
 * every caller of it here is already an authenticated application flow. */
export function listSpecialties(accessToken?: string | null): Promise<Specialty[]> {
  return apiFetch<Specialty[]>('/specialties', { accessToken });
}

/**
 * The doctor's current specialty assignments, or `null` when core gives no way
 * to read them. `null` is not "none": `setMySpecialties` replaces the whole
 * set, so a caller must never treat an unreadable list as an empty one.
 *
 * Core's `GET /doctors/me` returns no `specialties` today. The field is read
 * when present (ASSUMED shape, see the docs.d fragment for issue #417);
 * otherwise a verified doctor's assignments come from their public profile,
 * which lists every one, reviewed or not, but carries no review status. An unverified doctor has no readable list.
 */
export async function getMySpecialties(
  accessToken: string,
  signal?: AbortSignal,
): Promise<DoctorSpecialtyClaim[] | null> {
  const profile = await getMyDoctorProfile(accessToken);
  if (profile.specialties) {
    return profile.specialties.map((row) => ({
      specialtyId: row.specialty.id,
      specialty: row.specialty,
      status: row.verificationStatus,
      rejectionReason: row.rejectionReason,
      reviewedAt: row.reviewDate,
    }));
  }
  if (profile.verificationStatus !== 'verified') return null;
  try {
    const doctor = await apiFetch<PublicDoctor>(`/doctors/${profile.id}`, { signal });
    return doctor.specialties.map((specialty) => ({
      specialtyId: specialty.id,
      specialty,
      status: null,
    }));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/**
 * Real: `PUT /doctors/me/specialties`. Replaces the whole set, so always send
 * every specialty the doctor should keep. Core leaves unchanged assignments
 * (and their review status) alone and adds new ones as `pending`. `400
 * UNKNOWN_SPECIALTIES` for an id outside the catalog, `400 RETIRED_SPECIALTY`
 * for newly assigning a retired one.
 */
export async function setMySpecialties(
  specialtyIds: readonly string[],
  accessToken: string,
): Promise<Specialty[]> {
  const { specialties } = await apiFetch<{ specialties: Specialty[] }>('/doctors/me/specialties', {
    method: 'PUT',
    body: { specialtyIds },
    accessToken,
  });
  return specialties;
}
