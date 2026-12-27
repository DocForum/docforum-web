import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, renderWithProviders, screen, waitFor, within } from '../../../test/render';
import * as doctorProfileService from '../../../services/doctor-profile-service';
import * as doctorTodayService from '../../../services/doctor-today-service';
import * as queueService from '../../../services/queue-service';
import type { DoctorAppointment, MyDoctorProfile } from '../../../types/models';
import { UpcomingAppointments } from './UpcomingAppointments';

vi.mock('../../../services/doctor-profile-service');
vi.mock('../../../services/doctor-today-service');
vi.mock('../../../services/queue-service');

function appointment(
  id: string,
  startTime: string | null,
  status: DoctorAppointment['status'] = 'scheduled',
): DoctorAppointment {
  return {
    id,
    status,
    origin: 'direct_booking',
    patient: { id: `p-${id}`, fullName: `Patient ${id}` },
    slot: startTime ? { id: `s-${id}`, startTime, endTime: startTime } : null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-15T00:00:00Z',
  };
}

/** The block under one day's heading. */
async function day(name: RegExp) {
  return (await screen.findByRole('heading', { level: 3, name })).parentElement!;
}

const ranges = () =>
  vi.mocked(queueService.listDoctorAppointments).mock.calls.map(([query]) => query);

beforeEach(() => {
  // 20:00Z on the 14th is already the 15th in Auckland, the doctor's zone.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-01-14T20:00:00Z') });
  vi.mocked(doctorProfileService.getMyDoctorProfile).mockResolvedValue({
    id: 'doc-1',
    userId: 'u-1',
    fullName: 'Dr. Example',
    verificationStatus: 'verified',
    timeZone: 'Pacific/Auckland',
    version: 1,
    createdAt: '',
    updatedAt: '',
  } satisfies MyDoctorProfile);
  vi.mocked(queueService.listDoctorAppointments).mockReset().mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('UpcomingAppointments', () => {
  it('groups by the doctor’s calendar day, in time order', async () => {
    vi.mocked(queueService.listDoctorAppointments).mockResolvedValue([
      appointment('b', '2026-01-15T22:00:00Z'), // 16 Jan 11:00 in Auckland
      appointment('a', '2026-01-15T10:30:00Z'), // 15 Jan 23:30
      appointment('c', '2026-01-15T11:30:00Z'), // 16 Jan 00:30
    ]);
    renderWithProviders(<UpcomingAppointments />, { role: 'doctor' });

    const thursday = await day(/January 15, 2026/);
    await within(thursday).findByText('Patient a');
    expect(within(thursday).getByText('23:30')).toBeInTheDocument();
    const friday = within(await day(/January 16, 2026/)).getAllByRole('listitem');
    expect(friday.map((row) => row.textContent)).toEqual([
      '00:30Patient cScheduled',
      '11:00Patient bScheduled',
    ]);
  });

  it('gives every day a heading and says when one is empty', async () => {
    renderWithProviders(<UpcomingAppointments />, { role: 'doctor' });
    await waitFor(() => expect(screen.getAllByText('No appointments')).toHaveLength(7));
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(7);
  });

  it('pages by week from the doctor’s today, seven days at a time', async () => {
    renderWithProviders(<UpcomingAppointments />, { role: 'doctor' });
    fireEvent.click(await screen.findByRole('button', { name: /next week/i }));
    await waitFor(() => expect(ranges()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: /previous week/i }));
    fireEvent.click(screen.getByRole('button', { name: /previous week/i }));
    await waitFor(() => expect(ranges()).toContainEqual({ from: '2026-01-08', to: '2026-01-14' }));

    expect(ranges().slice(0, 2)).toEqual([
      { from: '2026-01-15', to: '2026-01-21' },
      { from: '2026-01-22', to: '2026-01-28' },
    ]);
  });

  it('hides cancelled visits until asked, and never fetches intake', async () => {
    vi.mocked(queueService.listDoctorAppointments).mockResolvedValue([
      appointment('gone', null, 'cancelled'),
      appointment('kept', '2026-01-15T22:00:00Z'),
    ]);
    renderWithProviders(<UpcomingAppointments />, { role: 'doctor' });
    await screen.findByText('Patient kept');
    expect(screen.queryByText('Patient gone')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: /show cancelled/i }));
    expect(screen.getByText('Patient gone')).toBeInTheDocument();
    expect(doctorTodayService.getAppointmentIntake).not.toHaveBeenCalled();
  });

  it('offers a retry when the schedule fails to load', async () => {
    vi.mocked(queueService.listDoctorAppointments).mockRejectedValueOnce(new Error('boom'));
    renderWithProviders(<UpcomingAppointments />, { role: 'doctor' });
    fireEvent.click(await screen.findByRole('button', { name: /try again/i }));
    await waitFor(() => expect(screen.getAllByText('No appointments')).toHaveLength(7));
  });
});
