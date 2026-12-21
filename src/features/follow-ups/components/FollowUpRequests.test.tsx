import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '../../../services/api-client';
import { renderWithProviders } from '../../../test/render';
import type { AvailabilitySlot, FollowUpRequest } from '../../../types/models';
import { followUpKeys } from '../../../query-keys';
import { FollowUpRequests } from './FollowUpRequests';
import * as appointmentsService from '../../../services/appointments-service';
import * as followUpsService from '../../../services/follow-ups-service';

vi.mock('../../../services/follow-ups-service', () => ({
  listMyFollowUps: vi.fn(),
  bookFollowUp: vi.fn(),
}));

vi.mock('../../../services/appointments-service', async (importOriginal) => ({
  ...(await importOriginal<typeof appointmentsService>()),
  getOpenSlots: vi.fn(),
}));

const now = Date.now();
const request: FollowUpRequest = {
  id: 'follow-up-1',
  consultationId: 'consultation-1',
  doctorProfileId: 'doctor-1',
  patientProfileId: 'patient-1',
  notesSnapshot: 'Please return to review the treatment.',
  intakeFormId: 'intake-1',
  windowStart: new Date(now + 60 * 60 * 1000).toISOString(),
  windowEnd: new Date(now + 14 * 24 * 60 * 60 * 1000).toISOString(),
  status: 'open',
  bookedAppointmentId: null,
  createdAt: new Date(now).toISOString(),
};

const slot: AvailabilitySlot = {
  id: 'slot-1',
  doctorProfileId: request.doctorProfileId,
  status: 'open',
  startTime: new Date(now + 3 * 24 * 60 * 60 * 1000).toISOString(),
  endTime: new Date(now + 3 * 24 * 60 * 60 * 1000 + 30 * 60 * 1000).toISOString(),
  createdAt: new Date(now).toISOString(),
  updatedAt: new Date(now).toISOString(),
};

const expiredRequest: FollowUpRequest = {
  ...request,
  id: 'follow-up-expired',
  status: 'expired',
  windowStart: new Date(now - 14 * 24 * 60 * 60 * 1000).toISOString(),
  windowEnd: new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString(),
};

const bookedRequest: FollowUpRequest = {
  ...request,
  id: 'follow-up-booked',
  status: 'booked',
  bookedAppointmentId: 'appointment-7',
};

describe('FollowUpRequests', () => {
  beforeEach(() => {
    vi.mocked(followUpsService.listMyFollowUps).mockReset();
    vi.mocked(followUpsService.bookFollowUp).mockReset();
    vi.mocked(appointmentsService.getOpenSlots).mockReset();
  });

  it('shows the request note and window, books a doctor slot without another intake step', async () => {
    vi.mocked(followUpsService.listMyFollowUps).mockResolvedValue([request]);
    vi.mocked(appointmentsService.getOpenSlots).mockResolvedValue([
      slot,
      { ...slot, id: 'slot-other-doctor', doctorProfileId: 'doctor-2' },
      {
        ...slot,
        id: 'slot-outside-window',
        startTime: new Date(Date.parse(request.windowEnd) + 60_000).toISOString(),
        endTime: new Date(Date.parse(request.windowEnd) + 31 * 60_000).toISOString(),
      },
    ]);
    vi.mocked(followUpsService.bookFollowUp).mockResolvedValue({
      appointment: {
        id: 'appointment-1',
        patientProfileId: request.patientProfileId,
        doctorProfileId: request.doctorProfileId,
        availabilitySlotId: slot.id,
        status: 'scheduled',
        origin: 'follow_up',
        availabilitySlot: { ...slot, status: 'booked' },
        createdAt: new Date(now).toISOString(),
        updatedAt: new Date(now).toISOString(),
      },
      followUp: { ...request, status: 'booked', bookedAppointmentId: 'appointment-1' },
    });

    const rendered = renderWithProviders(<FollowUpRequests />, { role: 'patient' });
    expect(await screen.findByText(request.notesSnapshot!)).toBeInTheDocument();
    expect(followUpsService.listMyFollowUps).toHaveBeenCalledWith(
      'test-patient-token',
      'open',
      expect.anything(),
      undefined,
    );

    // Seed both status caches and watch invalidation so we can check the
    // booking refreshes both the Open and Booked queries.
    rendered.queryClient.setQueryData(followUpKeys.mine('open', null), [request]);
    rendered.queryClient.setQueryData(followUpKeys.mine('booked', null), [bookedRequest]);
    const invalidate = vi.spyOn(rendered.queryClient, 'invalidateQueries');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Book follow-up' }));
    expect(await screen.findAllByRole('button', { name: / – / })).toHaveLength(1);
    await user.click(await screen.findByRole('button', { name: /, .* – .*/ }));
    expect(screen.getByText(/No new intake form is needed/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm follow-up booking' }));

    await waitFor(() => {
      expect(followUpsService.bookFollowUp).toHaveBeenCalledWith(
        request.id,
        slot.id,
        'test-patient-token',
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/Your previous intake is carried over/);
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: followUpKeys.all }),
    );
  });

  it('loads Open by default, exposes accessible tabs and keeps the chosen tab in the URL', async () => {
    vi.mocked(followUpsService.listMyFollowUps).mockImplementation(async (_token, status) =>
      status === 'booked' ? [bookedRequest] : status === 'expired' ? [expiredRequest] : [request],
    );
    const user = userEvent.setup();
    renderWithProviders(<FollowUpRequests />, { role: 'patient', route: '/' });

    const tablist = screen.getByRole('tablist', { name: 'Follow-up requests' });
    const openTab = screen.getByRole('tab', { name: 'Open' });
    expect(openTab).toHaveAttribute('aria-selected', 'true');
    expect(tablist).toContainElement(openTab);
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'follow-up-tab-open');

    await user.click(screen.getByRole('tab', { name: 'Booked' }));
    expect(await screen.findByText('Follow-up booked')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Booked' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('link', { name: 'View appointment' })).toHaveAttribute(
      'href',
      '/patient/appointments/appointment-7',
    );

    await user.click(screen.getByRole('tab', { name: 'Expired' }));
    expect(await screen.findByText(/The follow-up window passed/)).toBeInTheDocument();
    expect(screen.getByText(/Book the doctor normally/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Find another appointment' })).toHaveAttribute('href', '/patient/search');
    expect(followUpsService.listMyFollowUps).toHaveBeenCalledWith(
      'test-patient-token',
      'expired',
      expect.anything(),
      undefined,
    );
  });

  it('reads the chosen tab from the URL', async () => {
    vi.mocked(followUpsService.listMyFollowUps).mockResolvedValue([expiredRequest]);
    renderWithProviders(<FollowUpRequests />, { role: 'patient', route: '/?tab=expired' });
    expect(await screen.findByText(/The follow-up window passed/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Expired' })).toHaveAttribute('aria-selected', 'true');
  });

  it('supports arrow-key navigation between tabs', async () => {
    vi.mocked(followUpsService.listMyFollowUps).mockResolvedValue([]);
    const user = userEvent.setup();
    renderWithProviders(<FollowUpRequests />, { role: 'patient', route: '/' });
    const openTab = await screen.findByRole('tab', { name: 'Open' });
    openTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Booked' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Booked' })).toHaveFocus();
  });

  it('renders the Open empty state when there are no requests', async () => {
    vi.mocked(followUpsService.listMyFollowUps).mockResolvedValue([]);
    renderWithProviders(<FollowUpRequests />, { role: 'patient' });
    expect(await screen.findByText('Follow-up requests from your doctor will appear here.')).toBeInTheDocument();
  });

  it('explains a booking conflict and invites the patient to choose another time', async () => {
    vi.mocked(followUpsService.listMyFollowUps).mockResolvedValue([request]);
    vi.mocked(appointmentsService.getOpenSlots).mockResolvedValue([slot]);
    vi.mocked(followUpsService.bookFollowUp).mockRejectedValue(new ApiError('taken', 409));
    renderWithProviders(<FollowUpRequests />, { role: 'patient' });

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Book follow-up' }));
    await user.click(await screen.findByRole('button', { name: /, .* – .*/ }));
    await user.click(screen.getByRole('button', { name: 'Confirm follow-up booking' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/choose another time/i);
  });
});
