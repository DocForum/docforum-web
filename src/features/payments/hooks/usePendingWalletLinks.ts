import { useQuery } from '@tanstack/react-query';
import * as paymentsService from '../../../services/payments-service';
import { useAuthStore } from '../../../store/auth-store';
import { paymentKeys } from '../../../query-keys';

export function usePendingWalletLinks() {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: paymentKeys.pendingWalletLinks(),
    queryFn: ({ signal }) => paymentsService.listPendingWalletLinks(accessToken!, signal),
    enabled: Boolean(accessToken),
    refetchInterval: 60_000,
  });
}
