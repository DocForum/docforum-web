import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '../../../test/render';
import { SpecialtyClaimPicker } from './SpecialtyClaimPicker';
import { useAuthStore } from '../../../store/auth-store';
import { ApiError } from '../../../services/api-client';
import * as verificationService from '../../../services/doctor-verification-service';
import type { ClaimItemStatus, DoctorSpecialtyClaim, Specialty } from '../../../types/models';

vi.mock('../../../services/doctor-verification-service');

const CARDIOLOGY: Specialty = { id: 'sp-1', name: 'Cardiology', slug: 'cardiology' };
const DERMATOLOGY: Specialty = { id: 'sp-2', name: 'Dermatology', slug: 'dermatology' };
const CATALOG = [CARDIOLOGY, DERMATOLOGY];

function claim(overrides: Partial<DoctorSpecialtyClaim> = {}): DoctorSpecialtyClaim {
  return {
    specialtyId: CARDIOLOGY.id,
    specialty: CARDIOLOGY,
    status: 'pending',
    rejectionReason: null,
    ...overrides,
  };
}

const STATUS_ROWS: { status: ClaimItemStatus; label: string; rejected: boolean }[] = [
  { status: 'pending', label: 'Pending review', rejected: false },
  { status: 'verified', label: 'Verified', rejected: false },
  { status: 'rejected', label: 'Rejected', rejected: true },
];

function renderPicker(claims: readonly DoctorSpecialtyClaim[] | null, props: Partial<{ isLoading: boolean; error: string | null }> = {}) {
  return render(
    <SpecialtyClaimPicker
      catalog={CATALOG}
      claims={claims}
      isLoading={props.isLoading ?? false}
      error={props.error ?? null}
    />,
  );
}

describe('SpecialtyClaimPicker', () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: 'test-token', user: null });
    vi.mocked(verificationService.setMySpecialties).mockReset().mockResolvedValue([]);
  });

  it('only offers catalog specialties that are not claimed yet', () => {
    renderPicker([claim()]);

    const select = screen.getByLabelText(/^specialty$/i);
    expect(screen.getByRole('option', { name: 'Dermatology' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Cardiology' })).not.toBeInTheDocument();
    expect(select).toBeInTheDocument();
  });

  it('claims a specialty by sending the full set, not just the new one', async () => {
    const user = userEvent.setup();
    renderPicker([claim({ status: 'verified' })]);

    await user.selectOptions(screen.getByLabelText(/^specialty$/i), DERMATOLOGY.id);
    await user.click(screen.getByRole('button', { name: /claim specialty/i }));

    await waitFor(() =>
      expect(verificationService.setMySpecialties).toHaveBeenCalledWith(
        [CARDIOLOGY.id, DERMATOLOGY.id],
        'test-token',
      ),
    );
  });

  it('locks every control while a save is in flight, so two edits cannot drop each other', async () => {
    let finish!: (value: Specialty[]) => void;
    vi.mocked(verificationService.setMySpecialties).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const user = userEvent.setup();
    renderPicker([claim()]);

    await user.click(screen.getByRole('button', { name: /withdraw cardiology/i }));

    expect(screen.getByRole('button', { name: /withdraw cardiology/i })).toBeDisabled();
    expect(screen.getByLabelText(/^specialty$/i)).toBeDisabled();
    expect(screen.getByRole('button', { name: /claim specialty/i })).toBeDisabled();
    expect(verificationService.setMySpecialties).toHaveBeenCalledTimes(1);

    finish([]);
    await waitFor(() => expect(screen.getByLabelText(/^specialty$/i)).toBeEnabled());
  });

  it('never offers a retired specialty but keeps showing an assigned one', () => {
    const homeopathy: Specialty = { id: 'sp-3', name: 'Homeopathy', slug: 'homeopathy', isRetired: true };
    render(
      <SpecialtyClaimPicker
        catalog={[...CATALOG, homeopathy]}
        claims={[claim({ specialtyId: 'sp-old', specialty: { ...homeopathy, id: 'sp-old', name: 'Phrenology' } })]}
        isLoading={false}
        error={null}
      />,
    );

    expect(screen.queryByRole('option', { name: 'Homeopathy' })).not.toBeInTheDocument();
    expect(screen.getByText('Phrenology')).toBeInTheDocument();
    expect(screen.getByText(/has been retired/i)).toBeInTheDocument();
  });

  it('confirms before replacing a list core cannot show', async () => {
    const user = userEvent.setup();
    renderPicker(null);

    await user.selectOptions(screen.getByLabelText(/^specialty$/i), DERMATOLOGY.id);
    await user.click(screen.getByRole('button', { name: /claim specialty/i }));
    expect(verificationService.setMySpecialties).not.toHaveBeenCalled();

    await user.click(await screen.findByRole('button', { name: /replace list/i }));
    await waitFor(() =>
      expect(verificationService.setMySpecialties).toHaveBeenCalledWith([DERMATOLOGY.id], 'test-token'),
    );
  });

  it('asks for a selection instead of claiming nothing', async () => {
    const user = userEvent.setup();
    renderPicker([]);

    await user.click(screen.getByRole('button', { name: /claim specialty/i }));

    expect(await screen.findByText(/choose a specialty to claim/i)).toBeInTheDocument();
    expect(verificationService.setMySpecialties).not.toHaveBeenCalled();
  });

  it.each(STATUS_ROWS)('renders the $status claim state as "$label"', ({ status, label, rejected }) => {
    const { container } = renderPicker([claim({ status })]);

    expect(screen.getByText(label)).toBeInTheDocument();
    expect(container.querySelector(`[data-status="${status}"]`)).not.toBeNull();

    expect(screen.queryAllByText(/reason:/i)).toHaveLength(rejected ? 1 : 0);
    expect(screen.getByRole('button', { name: /withdraw cardiology/i })).toBeInTheDocument();
  });

  it('shows the reason recorded against a rejected claim', () => {
    renderPicker([claim({ status: 'rejected', rejectionReason: 'The certificate is for nursing, not cardiology.' })]);

    expect(screen.getByText(/certificate is for nursing/i)).toBeInTheDocument();
  });

  it('falls back to next steps when a rejection has no reason', () => {
    renderPicker([claim({ status: 'rejected', rejectionReason: null })]);

    expect(screen.getByText(/no reason was recorded/i)).toBeInTheDocument();
  });

  it('withdraws an unverified claim by sending the rest of the set', async () => {
    const user = userEvent.setup();
    renderPicker([claim(), claim({ specialtyId: DERMATOLOGY.id, specialty: DERMATOLOGY })]);

    await user.click(screen.getByRole('button', { name: /withdraw cardiology/i }));

    await waitFor(() =>
      expect(verificationService.setMySpecialties).toHaveBeenCalledWith([DERMATOLOGY.id], 'test-token'),
    );
  });

  it.each(['verified', null] as const)('confirms before withdrawing a claim with status %s', async (status) => {
    const user = userEvent.setup();
    renderPicker([claim({ status })]);

    await user.click(screen.getByRole('button', { name: /withdraw cardiology/i }));
    expect(await screen.findByText(/will no longer find you/i)).toBeInTheDocument();
    expect(verificationService.setMySpecialties).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /withdraw specialty/i }));
    await waitFor(() => expect(verificationService.setMySpecialties).toHaveBeenCalledWith([], 'test-token'));
  });

  it('says so when nothing is claimed yet', () => {
    renderPicker([]);
    expect(screen.getByText(/no specialty claims yet/i)).toBeInTheDocument();
  });

  it('disables claiming once the catalog is exhausted', () => {
    renderPicker([claim(), claim({ specialtyId: DERMATOLOGY.id, specialty: DERMATOLOGY })]);

    expect(screen.getByRole('button', { name: /claim specialty/i })).toBeDisabled();
    expect(screen.getByText(/already on your application/i)).toBeInTheDocument();
  });

  it('shows a loading skeleton while the catalog is fetched', () => {
    renderPicker([], { isLoading: true });
    expect(screen.getByRole('status')).toHaveTextContent(/loading the specialty catalog/i);
  });

  it('shows an empty catalog with a retry instead of a broken select', () => {
    const onRetry = vi.fn();
    render(
      <SpecialtyClaimPicker catalog={[]} claims={[]} isLoading={false} error={null} onRetry={onRetry} />,
    );
    expect(screen.getByRole('heading', { name: /catalog is empty/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });

  it('shows the catalogue message with a retry when the catalog cannot be read', async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    render(
      <SpecialtyClaimPicker
        catalog={[]}
        claims={[]}
        isLoading={false}
        error="The specialty catalog is offline."
        onRetry={onRetry}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('The specialty catalog is offline.');
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('gives the claims empty state a next action', () => {
    renderPicker([]);
    expect(screen.getByRole('heading', { name: /no specialty claims yet/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /choose a specialty/i })).toBeInTheDocument();
  });

  it('explains a refused claim in the app’s own words', async () => {
    vi.mocked(verificationService.setMySpecialties).mockRejectedValue(
      new ApiError('raw server text', 400, undefined, { code: 'RETIRED_SPECIALTY' }),
    );
    const user = userEvent.setup();
    renderPicker([]);

    await user.selectOptions(screen.getByLabelText(/^specialty$/i), DERMATOLOGY.id);
    await user.click(screen.getByRole('button', { name: /claim specialty/i }));

    expect(await screen.findByText(/has been retired and cannot be claimed/i)).toBeInTheDocument();
    expect(screen.queryByText(/raw server text/i)).not.toBeInTheDocument();
  });
});
