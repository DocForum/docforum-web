import type { BookFollowUpResult, FollowUpRequest, FollowUpStatus } from '../types/models';
import { apiFetch } from './api-client';

export function listMyFollowUps(
  accessToken: string,
  status?: FollowUpStatus,
  signal?: AbortSignal,
  patientProfileId?: string,
): Promise<FollowUpRequest[]> {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (patientProfileId) params.set('patientProfileId', patientProfileId);
  const query = params.toString();
  return apiFetch(`/follow-ups/mine${query ? `?${query}` : ''}`, { accessToken, signal });
}

export function bookFollowUp(
  followUpId: string,
  availabilitySlotId: string,
  accessToken: string,
): Promise<BookFollowUpResult> {
  return apiFetch(`/follow-ups/${encodeURIComponent(followUpId)}/book`, {
    method: 'POST',
    body: { availabilitySlotId },
    accessToken,
  });
}
