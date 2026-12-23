import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as patientsService from '../../../services/patients-service';
import { useAuthStore } from '../../../store/auth-store';
import { profileKeys } from '../../../query-keys';
import type { UpdatePatientProfileInput } from '../../../types/models';

/** The signed-in patient's own profile, cached together with its version. */
export function useMyPatientProfile() {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: profileKeys.me(),
    queryFn: ({ signal }) => patientsService.getMyPatientProfile(accessToken!, signal),
    enabled: Boolean(accessToken),
  });
}

export function useUpdateMyPatientProfile() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ input, etag }: { input: UpdatePatientProfileInput; etag: string | null }) =>
      patientsService.updateMyPatientProfile(input, etag, accessToken!),
    // The response is the new profile and its new version, so nothing needs
    // refetching: the next save starts from exactly what was just stored.
    onSuccess: (profile) => queryClient.setQueryData(profileKeys.me(), profile),
  });
}
