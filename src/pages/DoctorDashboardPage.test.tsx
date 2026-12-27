import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '../test/render';
import { useAuthStore } from '../store/auth-store';
import { TIME_ZONE_STORAGE_KEY } from '../i18n/time-zone';
import * as doctorProfileService from '../services/doctor-profile-service';
import * as queueService from '../services/queue-service';
import type { Appointment, MyDoctorProfile, QueueEntry } from '../types/models';
import { DoctorDashboardPage } from './DoctorDashboardPage';

vi.mock('../services/doctor-profile-service');
vi.mock('../services/queue-service');

const DOCTOR_PROFILE: MyDoctorProfile = {
  id: 'doc-1',
  userId: 'usr-doc-1',
  fullName: 'Dr. Ada Lovelace',
  verificationStatus: 'verified',
  timeZone: 'Europe/London',
  version: 1,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const QUEUE: QueueEntry[] = [
  {
    appointmentId: 'apt-1',
    patientProfileId: 'pat-1',
    fullName: 'Ada Patient',
    checkedInAt: '2026-01-15T09:05:00Z',
    queuePosition: 1,
    status: 'checked_in',
  },
];

const APPOINTMENTS: Appointment[] = [
  {
    id: 'apt-1',
    doctorProfileId: 'doc-1',
    patientProfileId: 'pat-1',
    patientName: 'Ada Patient',
    startsAt: '2026-01-15T09:00:00Z',
    endsAt: '2026-01-15T09:30:00Z',
    status: 'checked_in',
  },
];

beforeEach(() => {
  useAuthStore.setState({ accessToken: 'test-token', user: null });
  vi.mocked(doctorProfileService.getMyDoctorProfile).mockResolvedValue(DOCTOR_PROFILE);
  vi.mocked(queueService.listQueue).mockResolvedValue(QUEUE);
  vi.mocked(queueService.listTodayAppointments).mockResolvedValue(APPOINTMENTS);
  vi.mocked(queueService.getRunningDelay).mockResolvedValue({
    computedDelayMin: 0,
    manualOverrideMin: null,
    effectiveDelayMin: 0,
  });
});

afterEach(() => {
  window.localStorage.removeItem(TIME_ZONE_STORAGE_KEY);
});

describe('DoctorDashboardPage schedule time zone', () => {
  it('names the schedule time zone and links to display time zone settings', async () => {
    window.localStorage.setItem(TIME_ZONE_STORAGE_KEY, 'Europe/London');

    render(<DoctorDashboardPage />);

    const banner = await screen.findByText(/Your schedule runs on/i);
    expect(banner).toHaveAttribute('title', 'Europe/London');
    expect(banner).toHaveTextContent(/\(Europe\/London\)/);

    const link = screen.getByRole('link', { name: /Change display time zone/i });
    expect(link).toHaveAttribute('href', '/doctor/settings');

    // Same zone: no dual-zone labels.
    expect(screen.queryByText(/Your time:/)).not.toBeInTheDocument();
  });

  it('shows dual times in the queue and today panel when the display zone differs', async () => {
    window.localStorage.setItem(TIME_ZONE_STORAGE_KEY, 'America/New_York');

    render(<DoctorDashboardPage />);

    await screen.findByText(/Your schedule runs on/i);
    const yourTimeLabels = await screen.findAllByText(/Your time:/);
    // Queue row checked-in time + today appointment start time.
    expect(yourTimeLabels.length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Schedule time/).length).toBeGreaterThanOrEqual(2);
  });
});
