import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import * as adminUsersService from '../../../services/admin-users-service';
import { ApiError } from '../../../services/api-client';
import { useAuthStore } from '../../../store/auth-store';
import { invalidateFor } from '../../../invalidations';
import { adminUserKeys } from '../../../query-keys';
import type {
  AdminInviteStatus,
  AdminUser,
  AdminUserQuery,
  DeactivateAdminUserInput,
  SendAdminInviteInput,
} from '../../../types/models';

export const ADMIN_INVITES_PAGE_SIZE = 10;

function shouldRetry(failureCount: number, error: Error): boolean {
  if (error instanceof ApiError && error.status < 500) return false;
  return failureCount < 1;
}

export function useAdminUsers(query: AdminUserQuery) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: adminUserKeys.page(query),
    queryFn: ({ signal }) => adminUsersService.listAdminUsers(query, accessToken!, signal),
    enabled: Boolean(accessToken),
    // Keep the previous page on screen while the next one loads, so the table
    // never collapses to an empty frame on pagination.
    placeholderData: keepPreviousData,
    retry: shouldRetry,
  });
}

export function useDeactivateAdminUser(userId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation<AdminUser, Error, DeactivateAdminUserInput>({
    mutationFn: (input) => adminUsersService.deactivateAdminUser(userId, input, accessToken!),
    onSuccess: async (user) => {
      queryClient.setQueryData(adminUserKeys.detail(userId), user);
      await invalidateFor(queryClient, 'admin.user.write', userId);
    },
  });
}

export function useReactivateAdminUser(userId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation<AdminUser, Error, void>({
    mutationFn: () => adminUsersService.reactivateAdminUser(userId, accessToken!),
    onSuccess: async (user) => {
      queryClient.setQueryData(adminUserKeys.detail(userId), user);
      await invalidateFor(queryClient, 'admin.user.write', userId);
    },
  });
}

export function useAdminInvites(status: AdminInviteStatus) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useInfiniteQuery({
    queryKey: adminUserKeys.inviteList(status),
    queryFn: ({ pageParam, signal }) =>
      adminUsersService.listAdminInvites(
        { status, cursor: pageParam, limit: ADMIN_INVITES_PAGE_SIZE },
        accessToken!,
        signal,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: Boolean(accessToken),
    retry: shouldRetry,
  });
}

export function useSendAdminInvite() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SendAdminInviteInput) => adminUsersService.sendAdminInvite(input, accessToken!),
    onSuccess: () => invalidateFor(queryClient, 'admin.invites.write'),
  });
}

export function useRevokeAdminInvite() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (inviteId: string) => adminUsersService.revokeAdminInvite(inviteId, accessToken!),
    // Settled, not success: a 409 means the invite was accepted meanwhile, so
    // the pending list on screen is out of date too.
    onSettled: () => invalidateFor(queryClient, 'admin.invites.write'),
  });
}
