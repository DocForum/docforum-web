import { queryOptions, useQuery } from '@tanstack/react-query';
import * as doctorTodayService from '../../../services/doctor-today-service';
import * as queueService from '../../../services/queue-service';
import { useAuthStore } from '../../../store/auth-store';
import { appointmentKeys } from '../../../query-keys';

/** Shared by `useTodayAppointments` and the doctor dashboard loader (#112). */
export function todayAppointmentsQueryOptions(accessToken: string | null) {
  return queryOptions({
    queryKey: ['doctor', 'appointments', 'today'],
    queryFn: ({ signal }) => queueService.listTodayAppointments(accessToken!, signal),
    enabled: Boolean(accessToken),
  });
}

export function useTodayAppointments() {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery(todayAppointmentsQueryOptions(accessToken));
}

/** The doctor's appointments from `from` to `to` inclusive, both calendar
 * days in the doctor's profile zone. */
export function useDoctorAppointments(from: string, to: string) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: appointmentKeys.doctorRange(from, to),
    queryFn: ({ signal }) => queueService.listDoctorAppointments({ from, to }, accessToken!, signal),
    enabled: Boolean(accessToken),
  });
}

export function useAppointmentIntake(appointmentId: string, enabled: boolean) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: ['doctor', 'appointments', appointmentId, 'intake'],
    queryFn: ({ signal }) => doctorTodayService.getAppointmentIntake(appointmentId, accessToken!, signal),
    enabled: Boolean(accessToken && appointmentId && enabled),
  });
}
