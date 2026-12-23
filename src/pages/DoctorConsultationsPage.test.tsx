import { beforeEach, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { fireEvent, renderWithProviders, screen, server, waitFor } from '../test/render';
import { resetDb } from '../mocks/db';
import { DoctorConsultationsPage } from './DoctorConsultationsPage';

const rowCount = () => screen.getAllByRole('link', { name: /open the consultation/i }).length;

describe('DoctorConsultationsPage', () => {
  beforeEach(() => resetDb());

  it('lists consultations with their outcome and a link to the visit', async () => {
    renderWithProviders(<DoctorConsultationsPage />, { role: 'doctor' });

    const [first] = await screen.findAllByRole('link', { name: /consultation with Pat Placeholder/i });
    expect(first).toHaveAttribute('href', '/doctor/consultation/apt-demo-1');
    expect(screen.getAllByText('Follow-up needed').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Not recorded').length).toBeGreaterThan(0);
  });

  it('keeps the row of a patient who deleted their account', async () => {
    renderWithProviders(<DoctorConsultationsPage />, { role: 'doctor' });
    expect((await screen.findAllByText('Deleted patient')).length).toBeGreaterThan(0);
  });

  it('pages older and back to newer', async () => {
    renderWithProviders(<DoctorConsultationsPage />, { role: 'doctor' });
    await waitFor(() => expect(rowCount()).toBe(20));
    expect(screen.getByRole('button', { name: /newer entries/i })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /older entries/i }));
    await waitFor(() => expect(rowCount()).toBe(5));
    expect(screen.getByRole('button', { name: /older entries/i })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /newer entries/i }));
    await waitFor(() => expect(rowCount()).toBe(20));
  });

  it('starts over from a bookmarked cursor that is no longer valid', async () => {
    renderWithProviders(<DoctorConsultationsPage />, {
      role: 'doctor',
      route: '/doctor/consultations?consultations-cursor=stale',
    });
    fireEvent.click(await screen.findByRole('button', { name: /try again/i }));
    await waitFor(() => expect(rowCount()).toBe(20));
  });

  it('asks an unverified doctor to verify their email instead of failing', async () => {
    server.use(
      http.get('*/consultations/doctor', () =>
        HttpResponse.json({ message: 'nope', code: 'EMAIL_NOT_VERIFIED' }, { status: 403 }),
      ),
    );
    renderWithProviders(<DoctorConsultationsPage />, { role: 'doctor' });

    expect(await screen.findByRole('heading', { name: /verify your email/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /resend verification/i })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('translates the table around the rows', async () => {
    renderWithProviders(<DoctorConsultationsPage />, { role: 'doctor', locale: 'es' });
    expect((await screen.findAllByText('Seguimiento necesario')).length).toBeGreaterThan(0);
    expect(screen.queryByText(/entries loaded|Older|Newer/)).not.toBeInTheDocument();
  });
});
