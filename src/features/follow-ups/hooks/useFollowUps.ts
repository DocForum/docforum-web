import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appointmentKeys, followUpKeys } from '../../../query-keys';
import { useAuthStore } from '../../../store/auth-store';
import { useProfileStore } from '../../../store/profile-store';
import type { FollowUpStatus } from '../../../types/models';
import * as appointmentsService from '../../../services/appointments-service';
import * as followUpsService from '../../../services/follow-ups-service';

/** One status tab (issue #486); each status has its own cache entry. */
export function useFollowUps(status?: FollowUpStatus) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const patientProfileId = useProfileStore((state) => state.selectedProfileId);
  return useQuery({
    queryKey: followUpKeys.mine(status, patientProfileId),
    queryFn: ({ signal }) =>
      followUpsService.listMyFollowUps(
        accessToken!,
        status,
        signal,
        patientProfileId ?? undefined,
      ),
    enabled: Boolean(accessToken),
  });
}

/** Backwards-compatible alias for callers that still use the old name. */
export const useMyFollowUps = useFollowUps;

export function useFollowUpSlots(followUpId: string, doctorProfileId: string, enabled: boolean) {
  return useQuery({
    queryKey: followUpKeys.slots(followUpId, doctorProfileId),
    queryFn: () => appointmentsService.getOpenSlots(doctorProfileId),
    enabled,
  });
}

export function useBookFollowUp() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ followUpId, availabilitySlotId }: { followUpId: string; availabilitySlotId: string }) =>
      followUpsService.bookFollowUp(followUpId, availabilitySlotId, accessToken!),
    onSuccess: async () => {
      // Booking moves a request from Open to Booked, so refresh every status
      // tab (and the patient's appointments).
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: followUpKeys.all }),
        queryClient.invalidateQueries({ queryKey: appointmentKeys.all }),
      ]);
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: followUpKeys.all });
    },
  });
}
