import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import * as patientReferralsService from '../services/patient-referrals-service';
import { ApiError } from '../services/api-client';
import { useProfileStore } from '../store/profile-store';
import type { PatientReferral } from '../types/models';
import { render, screen } from '../test/render';
import { PatientReferralDetailPage } from './PatientReferralDetailPage';

vi.mock('../services/patient-referrals-service');

function referral(overrides: Partial<PatientReferral> = {}): PatientReferral {
  return {
    id: 'ref-1',
    sourceConsultationId: 'con-1',
    referringDoctorId: 'doc-ref',
    targetSpecialtyId: 'spc-derm',
    targetDoctorId: 'doc-target',
    parentReferralId: null,
    status: 'pending',
    resultingAppointmentId: null,
    createdAt: '2026-10-01T09:00:00.000Z',
    updatedAt: '2026-10-01T09:00:00.000Z',
    targetSpecialty: { id: 'spc-derm', name: 'Dermatology', slug: 'dermatology' },
    referringDoctor: { id: 'doc-ref', fullName: 'Dr. Ada Referrer' },
    targetDoctor: { id: 'doc-target', fullName: 'Dr. Tim Target' },
    appointment: null,
    referralNote: null,
    expiredAt: null,
    expiredReason: null,
    cancelledReason: null,
    ...overrides,
  };
}

function renderPage() {
  return render(
    <Routes>
      <Route path="/patient/referrals/:referralId" element={<PatientReferralDetailPage />} />
    </Routes>,
    { route: '/patient/referrals/ref-1', role: 'patient' },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  useProfileStore.getState().clearProfiles();
});

describe('PatientReferralDetailPage (#527)', () => {
  it('shows who referred, to whom, when and the status', async () => {
    vi.mocked(patientReferralsService.getReferral).mockResolvedValue(referral());
    renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: 'Referral to Dermatology' })).toBeInTheDocument();
    expect(screen.getByText('Dr. Ada Referrer')).toBeInTheDocument();
    expect(screen.getByText('Dr. Tim Target, Dermatology')).toBeInTheDocument();
    expect(screen.getByText('Waiting for your answer')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /accept or decline it/i })).toHaveAttribute('href', '/patient/referrals');
  });

  it('explains an expired referral with its reason', async () => {
    vi.mocked(patientReferralsService.getReferral).mockResolvedValue(
      referral({
        status: 'expired',
        expiredAt: '2026-11-01T09:00:00.000Z',
        expiredReason: 'No appointment was booked within 30 days.',
      }),
    );
    renderPage();

    expect(await screen.findByText(/This referral expired on .*2026 without an appointment/)).toBeInTheDocument();
    expect(screen.getByText('No appointment was booked within 30 days.')).toBeInTheDocument();
  });

  it("shows the doctor's withdrawal reason as plain text", async () => {
    const reason = '<b>No longer needed</b> after your follow-up.';
    vi.mocked(patientReferralsService.getReferral).mockResolvedValue(
      referral({ status: 'cancelled', cancelledReason: reason }),
    );
    const { container } = renderPage();

    expect(await screen.findByText(/Dr. Ada Referrer withdrew this referral/)).toBeInTheDocument();
    // Rendered as written, never as markup.
    expect(screen.getByText(reason)).toBeInTheDocument();
    expect(container.querySelector('article b')).toBeNull();
  });

  it('links an accepted referral to the booked appointment', async () => {
    vi.mocked(patientReferralsService.getReferral).mockResolvedValue(
      referral({
        status: 'accepted',
        resultingAppointmentId: 'apt-9',
        appointment: {
          id: 'apt-9',
          startsAt: '2026-10-18T08:00:00.000Z',
          endsAt: '2026-10-18T08:30:00.000Z',
          doctorName: 'Dr. Tim Target',
          status: 'scheduled',
          requiresIntake: false,
        },
      }),
    );
    renderPage();

    expect(await screen.findByRole('link', { name: 'View the booked appointment' })).toHaveAttribute(
      'href',
      '/appointments/apt-9',
    );
  });

  it('shows a not-found state for a 404, without a retry', async () => {
    vi.mocked(patientReferralsService.getReferral).mockRejectedValue(
      new ApiError('Not found', 404, { message: 'Not found' }),
    );
    renderPage();

    expect(await screen.findByRole('heading', { name: 'We couldn’t find that referral' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All referrals' })).toHaveAttribute('href', '/patient/referrals');
  });

  it('shows the handover notice for 403 GUARDIANSHIP_INACTIVE', async () => {
    vi.mocked(patientReferralsService.getReferral).mockRejectedValue(
      new ApiError('Forbidden', 403, {}, { code: 'GUARDIANSHIP_INACTIVE' }),
    );
    renderPage();

    expect(
      await screen.findByRole('heading', { name: 'You can no longer view this referral' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/account has been handed over/i)).toBeInTheDocument();
  });

  it("reads the referral as the acting-for dependent's profile", async () => {
    vi.mocked(patientReferralsService.getReferral).mockResolvedValue(referral());
    useProfileStore.getState().setProfiles([
      { id: 'pp-self', isSelf: true, fullName: 'Pat Guardian' },
      { id: 'pp-child', isSelf: false, fullName: 'Kid Dependent' },
    ] as never);
    useProfileStore.getState().selectProfile('pp-child');
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(patientReferralsService.getReferral).toHaveBeenCalledWith(
      'ref-1',
      expect.any(String),
      'pp-child',
      expect.any(AbortSignal),
    );
  });

  it("sends no profile id for the patient's own profile", async () => {
    vi.mocked(patientReferralsService.getReferral).mockResolvedValue(referral());
    useProfileStore.getState().setProfiles([{ id: 'pp-self', isSelf: true, fullName: 'Pat' }] as never);
    renderPage();

    await screen.findByRole('heading', { level: 1 });
    expect(patientReferralsService.getReferral).toHaveBeenCalledWith(
      'ref-1',
      expect.any(String),
      undefined,
      expect.any(AbortSignal),
    );
  });
});
