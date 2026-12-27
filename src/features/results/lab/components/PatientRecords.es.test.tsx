import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor, within } from '../../../../test/render';
import { LabResultsPage } from '../../../../pages/LabResultsPage';
import { LabResultDetailPage } from '../../../../pages/LabResultDetailPage';
import { AccessLogPage } from '../../../../pages/AccessLogPage';
import { SessionsSection } from '../../../account/components/SessionsSection';
import { CalendarSubscriptionSection } from '../../../settings/components/CalendarSubscriptionSection';
import { MessageComposer } from '../../../messaging/components/MessageComposer';
import * as labResultsService from '../../../../services/lab-results-service';
import * as authService from '../../../../services/auth-service';
import * as accessLogService from '../../../../services/access-log-service';
import * as calendarService from '../../../../services/calendar-service';
import * as messagingService from '../../../../services/messaging-service';
import type {
  AccessLogEvent,
  AccessLogPage as AccessLogPageData,
  ActiveSession,
  LabResultDetail,
  LabResultSummary,
} from '../../../../types/models';

vi.mock('../../../../services/lab-results-service');
vi.mock('../../../../services/auth-service');
vi.mock('../../../../services/access-log-service');
vi.mock('../../../../services/calendar-service');
vi.mock('../../../../services/messaging-service');

const SUMMARY: LabResultSummary = {
  id: 'lab-1',
  orderId: 'ord-1',
  testName: 'Full blood count',
  facilityName: 'Demo Diagnostics (fake)',
  resultedAt: '2026-10-17T10:05:00.000Z',
  status: 'available',
  flag: 'normal',
  summary: 'All values are in range.',
  requiresDoctorReview: false,
};

const DETAIL: LabResultDetail = {
  ...SUMMARY,
  patientProfileId: 'pp-1',
  doctorName: 'Dr. Demo',
  orderedAt: '2026-10-14T09:00:00.000Z',
  status: 'available',
  flag: 'abnormal',
  requiresDoctorReview: true,
  acknowledgement: { status: 'pending' },
  values: [
    {
      name: 'Haemoglobin',
      value: '9.1',
      unit: 'g/dL',
      referenceRange: '12–16',
      flag: 'abnormal',
    },
  ],
  file: {
    kind: 'pdf',
    fileName: 'result.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 1000,
    contentPath: '/lab-results/lab-1/file',
  },
};

const SESSIONS: ActiveSession[] = [
  {
    id: 'sess-current',
    device: 'Chrome on Linux',
    approximateLocation: 'Lagos, Nigeria',
    lastActiveAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    isCurrent: true,
  },
  {
    id: 'sess-kiosk',
    device: 'Clinic kiosk · Firefox',
    approximateLocation: 'Abuja, Nigeria',
    lastActiveAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    isCurrent: false,
  },
];

const ACCESS_EVENT: AccessLogEvent = {
  id: 'ev-1',
  occurredAt: '2026-10-14T09:12:00Z',
  actorRole: 'doctor',
  actorName: 'Dr Amara Bello',
  recordType: 'health_profile',
  reason: 'consultation',
};

const ACCESS_PAGE: AccessLogPageData = {
  events: [ACCESS_EVENT],
  nextCursor: 'cursor-2',
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(labResultsService.listMyLabResults).mockResolvedValue([SUMMARY]);
  vi.mocked(labResultsService.getLabResult).mockResolvedValue(DETAIL);
  vi.mocked(authService.listSessions).mockResolvedValue(SESSIONS);
  vi.mocked(authService.revokeOtherSessions).mockResolvedValue({ revokedCount: 1 });
  vi.mocked(accessLogService.listAccessLog).mockResolvedValue(ACCESS_PAGE);
  vi.mocked(calendarService.getCalendarFeed).mockResolvedValue({
    icsUrl: 'https://calendar.example.test/feed/doctor?token=secret-token',
  });
});

describe('Patient records screens in Spanish (#447)', () => {
  it('renders the lab results list in Spanish', async () => {
    renderWithProviders(<LabResultsPage />, {
      locale: 'es',
      route: '/patient/results',
      role: 'patient',
    });

    expect(
      await screen.findByRole('heading', { name: 'Resultados de laboratorio' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('En el rango habitual')).toBeInTheDocument();
    expect(
      screen.getByText('Listo para ver — Ábrelo para ver el informe completo y qué significa.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← Resumen de tu atención' })).toHaveAttribute(
      'href',
      '/patient',
    );
    expect(screen.queryByText('Lab results')).not.toBeInTheDocument();
  });

  it('renders the lab result detail, value table and viewer button in Spanish', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/patient/results/:resultId" element={<LabResultDetailPage />} />
      </Routes>,
      { locale: 'es', route: '/patient/results/lab-1', role: 'patient' },
    );

    expect(await screen.findByRole('heading', { name: 'Full blood count' })).toBeInTheDocument();
    expect(screen.getByText('Estado')).toBeInTheDocument();
    expect(screen.getByText('Qué significa esto')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Al menos un valor está fuera del rango habitual. Es frecuente y no es grave automáticamente.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Tu médico verá este resultado')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Prueba' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Rango de referencia' })).toBeInTheDocument();
    expect(screen.getByText('Fuera de rango')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver informe (PDF)' })).toBeInTheDocument();
    expect(screen.queryByText('Lab result')).not.toBeInTheDocument();
  });

  it('renders the access log and filters in Spanish', async () => {
    renderWithProviders(<AccessLogPage />, {
      locale: 'es',
      route: '/account/access-log',
      role: 'patient',
    });

    expect(
      await screen.findByRole('heading', { name: 'Quién ha visto mis historiales' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Desde')).toBeInTheDocument();
    expect(screen.getByLabelText('Hasta')).toBeInTheDocument();
    expect(screen.getByLabelText('Tipo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aplicar' })).toBeInTheDocument();
    expect(await screen.findByText(/abrió tu perfil de salud/i)).toBeInTheDocument();
    expect(screen.getByText('Profesional clínico')).toBeInTheDocument();
    expect(
      screen.getByText('Abierto mientras te atendía en una visita.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mostrar entradas anteriores' })).toBeInTheDocument();
    expect(screen.queryByText('Who viewed my records')).not.toBeInTheDocument();
  });

  it('renders sessions in Spanish and pluralises the signed-out count', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SessionsSection />, {
      locale: 'es',
      route: '/account/security',
      role: 'patient',
    });

    expect(await screen.findByRole('heading', { name: 'Sesiones activas' })).toBeInTheDocument();
    expect(await screen.findByText('Este dispositivo')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Cerrar sesión en este dispositivo' }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Cerrar sesión en todos los demás dispositivos' }),
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('¿Cerrar sesión en todos los demás dispositivos?');
    await user.click(within(dialog).getByRole('button', { name: 'Cerrar sesión' }));

    expect(await screen.findByText('Se cerró la sesión en 1 otra sesión.')).toBeInTheDocument();
    await waitFor(() => expect(authService.revokeOtherSessions).toHaveBeenCalledWith('test-patient-token'));
    expect(screen.queryByText('Active sessions')).not.toBeInTheDocument();
  });

  it('renders the calendar feed controls in Spanish', async () => {
    renderWithProviders(<CalendarSubscriptionSection />, {
      locale: 'es',
      route: '/settings',
      role: 'doctor',
    });

    expect(
      await screen.findByRole('heading', { name: 'Sincronización con el calendario' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('URL de la fuente de calendario')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mostrar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rotar el token de la fuente' })).toBeInTheDocument();
    expect(screen.queryByText('Calendar sync')).not.toBeInTheDocument();
  });

  it('renders the message composer labels and buttons in Spanish', async () => {
    renderWithProviders(<MessageComposer threadId="thread-1" />, {
      locale: 'es',
      route: '/patient/messages/thread-1',
      role: 'patient',
    });

    expect(screen.getByLabelText('Mensaje')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Adjuntar archivo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hacer una foto' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled();
    expect(messagingService.uploadAttachment).not.toHaveBeenCalled();
  });
});
