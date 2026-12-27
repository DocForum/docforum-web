import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor, within } from '../../../test/render';
import { PatientReferralList } from './PatientReferralList';
import { ApiError } from '../../../services/api-client';
import * as patientReferralsService from '../../../services/patient-referrals-service';
import * as appointmentsService from '../../../services/appointments-service';
import { useProfileStore } from '../../../store/profile-store';
import type { AvailabilitySlot, PatientReferral } from '../../../types/models';

vi.mock('../../../services/patient-referrals-service');
vi.mock('../../../services/appointments-service', async (importOriginal) => ({
  ...(await importOriginal<typeof appointmentsService>()),
  getOpenSlots: vi.fn(),
}));

const DEPENDENT_ID = 'prf-dependent-1';

function slot(id = 'slot-9'): AvailabilitySlot {
  const start = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  start.setUTCHours(9, 0, 0, 0);
  return {
    id,
    doctorProfileId: 'doc-2',
    status: 'open',
    startTime: start.toISOString(),
    endTime: new Date(start.getTime() + 30 * 60 * 1000).toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

const PENDING: PatientReferral = {
  id: 'ref-1',
  sourceConsultationId: 'cons-1',
  referringDoctorId: 'doc-1',
  targetSpecialtyId: 'spec-cardio',
  targetDoctorId: 'doc-2',
  parentReferralId: null,
  status: 'pending',
  resultingAppointmentId: null,
  createdAt: '2026-10-01T09:00:00.000Z',
  updatedAt: '2026-10-01T09:00:00.000Z',
  targetSpecialty: { id: 'spec-cardio', name: 'Cardiology', slug: 'cardiology' },
  referringDoctor: { id: 'doc-1', fullName: 'Dr Amina Referrer' },
  targetDoctor: { id: 'doc-2', fullName: 'Dr Sam Specialist' },
  appointment: null,
  referralNote: 'Please assess the chest pain described in the consultation.',
};

const AWAITING_SPECIALIST: PatientReferral = {
  ...PENDING,
  id: 'ref-awaiting',
  sourceConsultationId: 'cons-awaiting',
  targetSpecialtyId: 'spec-neuro',
  targetSpecialty: { id: 'spec-neuro', name: 'Neurology', slug: 'neurology' },
  targetDoctorId: null,
  targetDoctor: null,
};

function accepted(): PatientReferral {
  return {
    ...PENDING,
    status: 'accepted',
    resultingAppointmentId: 'appt-9',
    appointment: {
      id: 'appt-9',
      startsAt: '2026-11-02T10:30:00.000Z',
      endsAt: '2026-11-02T11:00:00.000Z',
      doctorName: 'Dr Sam Specialist',
      status: 'scheduled',
      requiresIntake: true,
    },
  };
}

function listOf(referrals: PatientReferral[]) {
  const groups = new Map<string, PatientReferral[]>();
  for (const referral of referrals) {
    const group = groups.get(referral.sourceConsultationId);
    if (group) group.push(referral);
    else groups.set(referral.sourceConsultationId, [referral]);
  }
  return {
    referrals,
    groupedByConsultation: [...groups.entries()].map(([sourceConsultationId, items]) => ({
      sourceConsultationId,
      referrals: items,
    })),
  };
}

async function pickSlotAndConfirm() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: /accept and book appointment/i }));
  const dialog = screen.getByRole('dialog');
  const slotButton = await within(dialog).findByRole('button', { name: /–/ });
  await user.click(slotButton);
  await user.click(within(dialog).getByRole('button', { name: /accept and book appointment/i }));
  return user;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(patientReferralsService.listMyReferrals).mockResolvedValue(listOf([PENDING]));
  vi.mocked(appointmentsService.getOpenSlots).mockResolvedValue([slot()]);
  vi.mocked(patientReferralsService.acceptReferral).mockResolvedValue({
    referral: accepted(),
    appointment: accepted().appointment!,
  });
  vi.mocked(patientReferralsService.declineReferral).mockResolvedValue({
    referral: { ...PENDING, status: 'declined' },
  });
});

describe('PatientReferralList', () => {
  it('lists referrals grouped by visit with both actions and makes clear nothing is booked yet', async () => {
    render(<PatientReferralList />, { role: 'patient' });

    expect(await screen.findByText('Cardiology')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /from your visit on/i })).toBeInTheDocument();
    expect(screen.getByText(/Referred by Dr Amina Referrer/)).toBeInTheDocument();
    expect(screen.getByText(PENDING.referralNote!)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /accept and book appointment/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^decline$/i })).toBeInTheDocument();
    expect(patientReferralsService.listMyReferrals).toHaveBeenCalledWith(
      'test-patient-token',
      undefined,
      expect.anything(),
    );
  });

  it('groups several referrals from one visit together', async () => {
    const second: PatientReferral = {
      ...PENDING,
      id: 'ref-2',
      targetSpecialty: { id: 'spec-gp', name: 'General practice', slug: 'general-practice' },
      targetSpecialtyId: 'spec-gp',
    };
    vi.mocked(patientReferralsService.listMyReferrals).mockResolvedValue(listOf([PENDING, second]));
    render(<PatientReferralList />, { role: 'patient' });

    expect(await screen.findByText('Cardiology')).toBeInTheDocument();
    expect(screen.getByText('General practice')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: /from your visit on/i })).toHaveLength(1);
  });

  it('opens a slot picker for the target doctor, books the chosen slot and reports the appointment', async () => {
    render(<PatientReferralList />, { role: 'patient' });

    await pickSlotAndConfirm();

    await waitFor(() => expect(appointmentsService.getOpenSlots).toHaveBeenCalledWith('doc-2'));
    await waitFor(() =>
      expect(patientReferralsService.acceptReferral).toHaveBeenCalledWith(
        'ref-1',
        expect.objectContaining({ availabilitySlotId: 'slot-9' }),
        'test-patient-token',
      ),
    );

    const panel = (await screen.findByText('Appointment booked')).closest('[role="status"]');
    expect(panel).not.toBeNull();
    expect(within(panel as HTMLElement).getByText(/Dr Sam Specialist/)).toBeInTheDocument();
    expect(within(panel as HTMLElement).getByRole('link', { name: /view the appointment/i })).toHaveAttribute(
      'href',
      '/appointments/appt-9',
    );
    expect(within(panel as HTMLElement).getByRole('link', { name: /finish your intake/i })).toHaveAttribute(
      'href',
      '/patient/appointments/appt-9/intake',
    );
  });

  it('declines without booking anything', async () => {
    const user = userEvent.setup();
    render(<PatientReferralList />, { role: 'patient' });

    await user.click(await screen.findByRole('button', { name: /^decline$/i }));
    expect(screen.getByRole('dialog')).toHaveTextContent(/no appointment is booked/i);
    await user.click(screen.getByRole('button', { name: /decline referral/i }));

    await waitFor(() =>
      expect(patientReferralsService.declineReferral).toHaveBeenCalledWith(
        'ref-1',
        'test-patient-token',
        undefined,
      ),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(/referral declined/i);
    expect(patientReferralsService.acceptReferral).not.toHaveBeenCalled();
  });

  it('says a specialist is being found instead of showing an empty picker for a specialty-only referral', async () => {
    vi.mocked(patientReferralsService.listMyReferrals).mockResolvedValue(
      listOf([AWAITING_SPECIALIST]),
    );
    render(<PatientReferralList />, { role: 'patient' });

    expect(await screen.findByText(/we’re finding a specialist/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /accept and book appointment/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^decline$/i })).toBeInTheDocument();
  });

  it('explains a slot taken by someone else (409 SLOT_TAKEN) and refreshes the times', async () => {
    vi.mocked(patientReferralsService.acceptReferral).mockRejectedValue(
      new ApiError('That time is no longer available', 409, undefined, { code: 'SLOT_TAKEN' }),
    );
    render(<PatientReferralList />, { role: 'patient' });

    await pickSlotAndConfirm();

    expect(
      await screen.findByText(/that time was just booked by someone else/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await waitFor(() => expect(appointmentsService.getOpenSlots).toHaveBeenCalledTimes(2));
    expect(screen.queryByText('Appointment booked')).not.toBeInTheDocument();
  });

  it('explains a conflict when someone already answered the referral', async () => {
    vi.mocked(patientReferralsService.acceptReferral).mockRejectedValue(
      new ApiError('Already answered', 409),
    );
    render(<PatientReferralList />, { role: 'patient' });

    await pickSlotAndConfirm();

    expect(await screen.findByText(/already answered this referral/i)).toBeInTheDocument();
    expect(screen.queryByText('Appointment booked')).not.toBeInTheDocument();
  });

  it('explains 403 GUARDIANSHIP_INACTIVE when the dependent has been handed over', async () => {
    useProfileStore.setState({
      profiles: [
        { id: 'prf-self', fullName: 'Pat (fake)', isSelf: true },
        { id: DEPENDENT_ID, fullName: 'Tyke (fake)', isSelf: false },
      ],
      selectedProfileId: DEPENDENT_ID,
    });
    vi.mocked(patientReferralsService.acceptReferral).mockRejectedValue(
      new ApiError('Forbidden', 403, {}, { code: 'GUARDIANSHIP_INACTIVE' }),
    );
    render(<PatientReferralList />, { role: 'patient' });

    await pickSlotAndConfirm();

    expect(await screen.findByText(/no longer act for this person/i)).toBeInTheDocument();
    expect(screen.queryByText('Appointment booked')).not.toBeInTheDocument();
  });

  it('sends the dependent patientProfileId as a guardian on list and accept', async () => {
    useProfileStore.setState({
      profiles: [
        { id: 'prf-self', fullName: 'Pat (fake)', isSelf: true },
        { id: DEPENDENT_ID, fullName: 'Tyke (fake)', isSelf: false },
      ],
      selectedProfileId: DEPENDENT_ID,
    });
    render(<PatientReferralList />, { role: 'patient' });

    await screen.findByText('Cardiology');
    expect(patientReferralsService.listMyReferrals).toHaveBeenCalledWith(
      'test-patient-token',
      DEPENDENT_ID,
      expect.anything(),
    );

    await pickSlotAndConfirm();
    await waitFor(() =>
      expect(patientReferralsService.acceptReferral).toHaveBeenCalledWith(
        'ref-1',
        expect.objectContaining({ availabilitySlotId: 'slot-9', patientProfileId: DEPENDENT_ID }),
        'test-patient-token',
      ),
    );
  });

  it('sends the dependent patientProfileId as a guardian on decline', async () => {
    useProfileStore.setState({
      profiles: [
        { id: 'prf-self', fullName: 'Pat (fake)', isSelf: true },
        { id: DEPENDENT_ID, fullName: 'Tyke (fake)', isSelf: false },
      ],
      selectedProfileId: DEPENDENT_ID,
    });
    const user = userEvent.setup();
    render(<PatientReferralList />, { role: 'patient' });

    await user.click(await screen.findByRole('button', { name: /^decline$/i }));
    await user.click(screen.getByRole('button', { name: /decline referral/i }));
    await waitFor(() =>
      expect(patientReferralsService.declineReferral).toHaveBeenCalledWith(
        'ref-1',
        'test-patient-token',
        DEPENDENT_ID,
      ),
    );
  });

  it('shows a way forward when there are no referrals', async () => {
    vi.mocked(patientReferralsService.listMyReferrals).mockResolvedValue(listOf([]));
    render(<PatientReferralList />, { role: 'patient' });

    expect(await screen.findByText(/no referrals waiting/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /find a doctor/i })).toHaveAttribute(
      'href',
      '/patient/search',
    );
  });
});
