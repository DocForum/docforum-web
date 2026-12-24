import { useQuery } from '@tanstack/react-query';
import * as consultationService from '../../../services/consultation-service';
import { useAuthStore } from '../../../store/auth-store';
import { consultationKeys } from '../../../query-keys';

/** One page of the doctor's own past consultations; `null` is the newest. */
export function useMyConsultations(cursor: string | null) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: consultationKeys.mine(cursor),
    queryFn: ({ signal }) => consultationService.listMyConsultations({ cursor }, accessToken!, signal),
    enabled: Boolean(accessToken),
  });
}
