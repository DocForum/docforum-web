import { apiFetchVersioned, type VersionedResponse } from './api-client';
import type { PatientProfile, UpdatePatientProfileInput } from '../types/models';

/** The caller's profile plus the `If-Match` value its next write must send. */
export type VersionedPatientProfile = PatientProfile & { etag?: string | null };

const VERSION_ETAG = /^"[1-9]\d*"$/;

/**
 * The version to send back as `If-Match`. docforum-core accepts only its own
 * strong version ETag, and that ETag is exactly the body's `version` in
 * quotes. Its CORS policy doesn't expose the header to browsers yet, so the
 * body stands in when the header is hidden (or was weakened by a proxy).
 */
function withEtag({ data, etag }: VersionedResponse<PatientProfile>): VersionedPatientProfile {
  if (etag && VERSION_ETAG.test(etag)) return { ...data, etag };
  return { ...data, etag: data.version ? `"${data.version}"` : null };
}

/** Real: `GET /patients/me`. The client cannot scope `/patients/:profileId/...`
 * reads without knowing its own profile id, and `POST /auth/login` returns
 * only `{ user, accessToken }`. */
export async function getMyPatientProfile(
  accessToken: string,
  signal?: AbortSignal,
): Promise<VersionedPatientProfile> {
  return withEtag(await apiFetchVersioned<PatientProfile>('/patients/me', { accessToken, signal }));
}

/**
 * Real: `PATCH /patients/me`. `etag` is the version the edit was based on:
 * `412 VERSION_CONFLICT` if the profile changed since, `428 IF_MATCH_REQUIRED`
 * without one.
 */
export async function updateMyPatientProfile(
  input: UpdatePatientProfileInput,
  etag: string | null,
  accessToken: string,
): Promise<VersionedPatientProfile> {
  return withEtag(
    await apiFetchVersioned<PatientProfile>('/patients/me', {
      method: 'PATCH',
      body: input,
      ifMatch: etag,
      accessToken,
    }),
  );
}
