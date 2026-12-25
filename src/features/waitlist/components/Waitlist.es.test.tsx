// Spanish render test for the waitlist (issue #443).
//
// The shared `render` helper always mounts an English intl provider. This test
// builds the same provider stack with the Spanish catalogue instead, so a
// string that never reached `t()` (or a missing `es` key, which would fall
// back to the English defaultMessage) fails here.
import { act } from 'react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render as rtlRender } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { loadMessages, type Messages } from '../../../i18n';
import { TimeZoneProvider } from '../../../i18n/TimeZoneProvider';
import { useAuthStore } from '../../../store/auth-store';
import { useLocaleStore } from '../../../store/locale-store';
import { makeUser } from '../../../test/factories';
import * as waitlistService from '../../../services/waitlist-service';
import type { WaitlistEntry, WaitlistOffer } from '../../../types/models';
import { JoinWaitlistDialog } from './JoinWaitlistDialog';
import { WaitlistManager } from './WaitlistManager';
import { WaitlistOfferBanner } from './WaitlistOfferBanner';

vi.mock('../../../services/waitlist-service');

const SERVER_AHEAD_MS = 60 * 60_000;

function offer(overrides: Partial<WaitlistOffer> = {}): WaitlistOffer {
  const serverNow = new Date(Date.now() + SERVER_AHEAD_MS);
  return {
    id: 'offer-1',
    entryId: 'entry-1',
    doctorName: 'Dr Sam Specialist',
    specialtyName: 'Cardiology',
    startsAt: new Date(serverNow.getTime() + 24 * 60 * 60_000).toISOString(),
    endsAt: new Date(serverNow.getTime() + 24 * 60 * 60_000 + 30 * 60_000).toISOString(),
    expiresAt: new Date(serverNow.getTime() + 5_000).toISOString(),
    serverNow: serverNow.toISOString(),
    ...overrides,
  };
}

function entry(overrides: Partial<WaitlistEntry> = {}): WaitlistEntry {
  return {
    id: 'entry-1',
    patientProfileId: 'pat-1',
    doctorId: 'doc-1',
    doctorName: 'Dr Sam Specialist',
    specialtyId: 'spec-cardio',
    specialtyName: 'Cardiology',
    preferredWindow: 'anytime',
    status: 'waiting',
    joinedAt: '2026-10-01T09:00:00.000Z',
    updatedAt: '2026-10-01T09:00:00.000Z',
    offer: null,
    ...overrides,
  };
}

let esMessages: Messages = {};

/** Same provider stack as `test/render`, with Spanish messages. */
function renderEs(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, staleTime: 0 },
      mutations: { retry: false },
    },
  });
  return rtlRender(
    <IntlProvider locale="es" defaultLocale="en" messages={esMessages} onError={() => undefined}>
      <QueryClientProvider client={queryClient}>
        <TimeZoneProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </TimeZoneProvider>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

beforeAll(async () => {
  esMessages = await loadMessages('es');
});

beforeEach(() => {
  vi.clearAllMocks();
  act(() => {
    useLocaleStore.getState().setLocale('es');
  });
  useAuthStore.getState().setSession(makeUser({ role: 'patient' }), 'test-patient-token');
  vi.mocked(waitlistService.listMyWaitlist).mockResolvedValue({
    items: [entry()],
    serverNow: new Date().toISOString(),
  });
  vi.mocked(waitlistService.updateWaitlistEntry).mockResolvedValue(entry());
  vi.mocked(waitlistService.joinWaitlist).mockResolvedValue(entry());
});

afterEach(() => {
  act(() => {
    useLocaleStore.getState().setLocale('en');
  });
});

describe('Waitlist in Spanish (#443)', () => {
  it('renders the manager headings, buttons and preferred-time labels in Spanish', async () => {
    renderEs(<WaitlistManager />);

    expect(await screen.findByText('Dr Sam Specialist')).toBeInTheDocument();
    expect(screen.getByText('En espera')).toBeInTheDocument();
    expect(screen.getByText('Hora preferida')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Dejar la lista de espera' })).toBeInTheDocument();

    // Window labels are translated and the hours use the Spanish clock.
    const options = within(screen.getByLabelText('Hora preferida')).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      'Cualquier hora',
      'Mañanas (antes de las 12:00)',
      'Tardes (12:00–17:00)',
      'Noches (después de las 17:00)',
    ]);
  });

  it('renders the empty state in Spanish', async () => {
    vi.mocked(waitlistService.listMyWaitlist).mockResolvedValue({
      items: [],
      serverNow: new Date().toISOString(),
    });

    renderEs(<WaitlistManager />);

    expect(await screen.findByText('No estás en ninguna lista de espera')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buscar un médico' })).toBeInTheDocument();
  });

  it('renders the offer banner with a plural countdown in Spanish', async () => {
    vi.mocked(waitlistService.listMyWaitlist).mockResolvedValue({
      items: [entry({ status: 'offer_pending', offer: offer() })],
      serverNow: new Date().toISOString(),
    });

    renderEs(<WaitlistOfferBanner />);

    expect(await screen.findByText('Se liberó un hueco')).toBeInTheDocument();
    expect(screen.getByText('Reservado para ti')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aceptar este hueco' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rechazar' })).toBeInTheDocument();

    // ICU plural: "Quedan 0 minutos y 5 segundos".
    await waitFor(() => {
      expect(screen.getByRole('timer')).toHaveAttribute(
        'aria-label',
        expect.stringMatching(/^Quedan 0 minutos y \d+ segundos$/),
      );
    });
  });

  it('renders the join dialog in Spanish', async () => {
    renderEs(<JoinWaitlistDialog specialty={{ id: 'spec-cardio', name: 'Cardiología' }} />);

    await act(async () => {
      screen.getByRole('button', { name: 'Unirme a la lista de espera' }).click();
    });

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText('Únete a la lista de espera de Cardiología'),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Hora preferida')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Unirme a la lista de espera' }),
    ).toBeInTheDocument();
  });
});
