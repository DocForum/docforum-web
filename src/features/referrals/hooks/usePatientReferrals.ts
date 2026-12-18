import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as patientReferralsService from '../../../services/patient-referrals-service';
import { ApiError } from '../../../services/api-client';
import { useAuthStore } from '../../../store/auth-store';
import { useProfileStore } from '../../../store/profile-store';
import type { AcceptReferralResult, PatientReferralList } from '../../../types/models';

export function patientReferralsKey(patientProfileId: string | null) {
  return ['patient', 'referrals', patientProfileId ?? 'me'] as const;
}

export function patientReferralKey(referralId: string, patientProfileId: string | null) {
  // Not under ['patient', 'referrals']: that prefix holds list-shaped data,
  // which the accept/decline mutations rewrite in place.
  return ['patient', 'referral-detail', patientProfileId ?? 'me', referralId] as const;
}

/**
 * One referral and its outcome (issue #527), read as the acting-for profile:
 * a guardian acting for a dependent sends that dependent's profile id, and
 * the patient's own profile sends none.
 */
export function usePatientReferral(referralId: string | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const selectedProfileId = useProfileStore((state) => state.selectedProfileId);
  const actingForOther = useProfileStore(
    (state) => state.profiles.find((profile) => profile.id === state.selectedProfileId)?.isSelf === false,
  );
  const patientProfileId = actingForOther ? (selectedProfileId ?? undefined) : undefined;

  return useQuery({
    queryKey: patientReferralKey(referralId ?? '', selectedProfileId),
    queryFn: ({ signal }) =>
      patientReferralsService.getReferral(referralId!, accessToken!, patientProfileId, signal),
    enabled: Boolean(accessToken && referralId),
    // A missing, foreign or handed-over referral will not appear on retry.
    retry: (failureCount, error) =>
      !(error instanceof ApiError && (error.status === 403 || error.status === 404)) && failureCount < 2,
  });
}

/** The patient's own referrals. Scoped by acting-for profile so a dependent's
 * referrals never appear under another profile's cache. */
export function usePatientReferrals() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const selectedProfileId = useProfileStore((state) => state.selectedProfileId);

  return useQuery({
    queryKey: patientReferralsKey(selectedProfileId),
    queryFn: ({ signal }) => patientReferralsService.listMyReferrals(accessToken!, signal),
    enabled: Boolean(accessToken),
  });
}

function replaceReferral(list: PatientReferralList, accepted: AcceptReferralResult): PatientReferralList {
  return {
    items: list.items.map((item) => (item.id === accepted.referral.id ? accepted.referral : item)),
  };
}

export function useAcceptReferral() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (referralId: string) => patientReferralsService.acceptReferral(referralId, accessToken!),
    onSuccess: (result) => {
      queryClient.setQueriesData<PatientReferralList>(
        { queryKey: ['patient', 'referrals'] },
        (current) => (current ? replaceReferral(current, result) : current),
      );
      void queryClient.invalidateQueries({ queryKey: ['patient', 'referrals'] });
      void queryClient.invalidateQueries({ queryKey: ['patient', 'referral-detail'] });
      // Accepting creates a real appointment — the appointments list must not
      // keep showing the pre-acceptance state.
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
  });
}

export function useDeclineReferral() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (referralId: string) => patientReferralsService.declineReferral(referralId, accessToken!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['patient', 'referrals'] });
      void queryClient.invalidateQueries({ queryKey: ['patient', 'referral-detail'] });
    },
  });
}
