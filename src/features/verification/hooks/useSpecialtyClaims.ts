import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as verificationService from '../../../services/doctor-verification-service';
import { describeError } from '../../../services/error-catalogue';
import { doctorProfileKey, specialtyCatalogKey, specialtyClaimsKey } from './useVerification';
import { useAuthStore } from '../../../store/auth-store';
import type { DoctorSpecialtyClaim } from '../../../types/models';

/**
 * Saves the doctor's full specialty set. The response lists the new set but no
 * review status, so known statuses carry over (core leaves kept assignments
 * alone) and a newly added specialty is pending.
 */
export function useSetMySpecialties() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (specialtyIds: readonly string[]) =>
      verificationService.setMySpecialties(specialtyIds, accessToken!),
    onSuccess: async (specialties) => {
      // A read that started before the save must not overwrite its result.
      await queryClient.cancelQueries({ queryKey: specialtyClaimsKey });
      queryClient.setQueryData<DoctorSpecialtyClaim[] | null>(specialtyClaimsKey, (previous) =>
        specialties.map((specialty) => {
          const kept = previous?.find((claim) => claim.specialtyId === specialty.id);
          return {
            ...kept,
            specialtyId: specialty.id,
            specialty,
            // With no earlier list, "new" can't be told from "already there".
            status: kept ? kept.status : previous ? 'pending' : null,
          };
        }),
      );
      void queryClient.invalidateQueries({ queryKey: doctorProfileKey });
    },
    onError: (error) => {
      // The catalog moved on since this page loaded: offer the current one.
      const { code } = describeError(error);
      if (code === 'UNKNOWN_SPECIALTIES' || code === 'RETIRED_SPECIALTY') {
        void queryClient.invalidateQueries({ queryKey: specialtyCatalogKey });
      }
    },
  });
}
