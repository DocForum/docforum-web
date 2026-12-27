import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor } from '../../../test/render';
import { AdminDashboardPage } from '../../../pages/AdminDashboardPage';
import { AdminUsersConsole } from './AdminUsersConsole';
import { AdminMetricsDashboard } from '../../admin-metrics/components/AdminMetricsDashboard';
import { CatalogConsole } from '../../admin-catalogs/components/CatalogConsole';
import * as overviewService from '../../../services/admin-overview-service';
import * as adminUsersService from '../../../services/admin-users-service';
import * as adminMetricsService from '../../../services/admin-metrics-service';
import * as catalogService from '../../../services/admin-catalogs-service';
import type {
  AdminCatalogPage,
  AdminSpecialty,
  AdminSymptom,
  AdminSuccessMetrics,
  AdminUser,
  OperationsOverview,
} from '../../../types/models';

vi.mock('../../../services/admin-overview-service');
vi.mock('../../../services/admin-users-service');
vi.mock('../../../services/admin-metrics-service');
vi.mock('../../../services/admin-catalogs-service');

const OVERVIEW: OperationsOverview = {
  generatedAt: '2026-11-19T12:00:00.000Z',
  queues: [
    {
      key: 'verifications',
      label: 'Doctor verifications',
      count: 3,
      oldestAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      href: '/admin/verifications',
      available: true,
    },
    {
      key: 'disputes',
      label: 'Disputes',
      count: 0,
      oldestAt: null,
      href: '/admin/disputes',
      available: false,
      detail: 'El servicio de disputas no está disponible.',
    },
  ],
};

const USER: AdminUser = {
  id: 'usr-admin-1',
  email: 'ada.admin@example.test',
  role: 'admin',
  emailVerifiedAt: '2026-01-08T09:05:00.000Z',
  createdAt: '2026-01-08T09:00:00.000Z',
  deactivatedAt: null,
  deleted: false,
  deletedAt: null,
  locale: 'en',
  updatedAt: '2026-01-08T09:00:00.000Z',
};

const METRICS: AdminSuccessMetrics = {
  window: {
    from: '2026-10-01T00:00:00.000Z',
    to: '2026-11-01T00:00:00.000Z',
    timeZone: 'UTC',
  },
  minimumCellCount: 5,
  metrics: {
    noShowRate: { status: 'suppressed', value: null, numerator: null, denominator: null },
    bookingLeadTimeDays: { status: 'available', value: 3.2, unit: 'days', denominator: 50 },
    timeFromSymptomToOrder: { status: 'not_yet_available', value: null },
    referralCompletionRate: { status: 'not_yet_available', value: null },
    ordersFulfilledWithinNDays: { status: 'not_yet_available', value: null },
  },
};

const SPECIALTIES: AdminSpecialty[] = [
  { id: 'spc-cardio', name: 'Cardiology', slug: 'cardiology', active: true },
  { id: 'spc-old', name: 'Old specialty', slug: 'old-specialty', active: false },
];
const SYMPTOMS: AdminSymptom[] = [
  { id: 'sym-rash', name: 'Rash', slug: 'rash', active: true },
];
const CATALOG_PAGE: AdminCatalogPage = { items: [], total: 0, page: 1, pageSize: 10 };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(overviewService.getOperationsOverview).mockResolvedValue(OVERVIEW);
  vi.mocked(adminUsersService.listAdminUsers).mockResolvedValue({
    items: [USER],
    nextCursor: null,
  });
  vi.mocked(adminUsersService.listAdminInvites).mockResolvedValue({ items: [], nextCursor: null });
  vi.mocked(adminMetricsService.getAdminSuccessMetrics).mockResolvedValue(METRICS);
  vi.mocked(catalogService.listSpecialties).mockResolvedValue(SPECIALTIES);
  vi.mocked(catalogService.listSymptoms).mockResolvedValue(SYMPTOMS);
  vi.mocked(catalogService.listCatalog).mockResolvedValue(CATALOG_PAGE);
  vi.mocked(catalogService.listSymptomMappings).mockResolvedValue([]);
});

describe('Admin consoles in Spanish (#445)', () => {
  it('renders the operations overview and translated queue labels in Spanish', async () => {
    renderWithProviders(<AdminDashboardPage />, { locale: 'es', route: '/admin', role: 'admin' });

    expect(await screen.findByRole('heading', { name: 'Resumen de operaciones' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Verificaciones de médicos' })).toBeInTheDocument();
    expect(screen.getByText('Más antiguo en espera: 2 días')).toBeInTheDocument();
    expect(
      screen.getByText(
        'No se está informando en este momento — El servicio de disputas no está disponible. Las demás colas no se ven afectadas.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir verificaciones de médicos' })).toHaveAttribute(
      'href',
      '/admin/verifications',
    );
    expect(screen.getByRole('link', { name: 'Abrir disputas de todos modos' })).toHaveAttribute(
      'href',
      '/admin/disputes',
    );
    expect(screen.getByRole('heading', { name: 'Ir a un panel' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Panel de pagos' })).toHaveAttribute('href', '/admin/payments/console');
    expect(screen.getByRole('link', { name: 'Métricas de éxito' })).toHaveAttribute('href', '/admin/metrics');
    expect(screen.queryByText('Operations overview')).not.toBeInTheDocument();
  });

  it('translates admin users, invites, role/status values and ICU plurals in Spanish', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminUsersConsole />, { locale: 'es', route: '/admin/users', role: 'admin' });

    expect(await screen.findByRole('heading', { name: 'Usuarios' })).toBeInTheDocument();
    expect(screen.getByLabelText('El correo empieza por')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Todos los roles' })).toBeInTheDocument();
    expect(await screen.findByRole('columnheader', { name: 'Correo' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Creado' })).toBeInTheDocument();
    expect(screen.getByText('Administrador')).toBeInTheDocument();
    expect(screen.getByText('Activo')).toBeInTheDocument();
    expect(await screen.findByText('No hay invitaciones de administrador pendientes.')).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'Invitar a un administrador' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Dirección de correo'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Enviar invitación' }));
    expect(
      screen.getByText('Introduce una dirección de correo válida, por ejemplo name@example.org.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Gestionar ada.admin@example.test' }));
    expect(screen.getByText('Correo verificado')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Desactivar esta cuenta cierra de inmediato todas las sesiones de la persona. No podrá iniciar sesión, pero sus registros se conservan.',
      ),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText('¿Por qué desactivas esta cuenta?'), 'short');
    await user.click(screen.getByRole('button', { name: 'Desactivar cuenta' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar desactivación' }));
    expect(
      await screen.findByText('Escribe al menos 10 caracteres explicando por qué se desactiva esta cuenta.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('All roles')).not.toBeInTheDocument();
  });

  it('translates metrics definitions, suppression and date controls in Spanish', async () => {
    renderWithProviders(<AdminMetricsDashboard />, { locale: 'es', route: '/admin/metrics', role: 'admin' });

    expect(await screen.findByRole('heading', { name: 'Métricas de éxito' })).toBeInTheDocument();
    expect(screen.getByLabelText('Desde')).toBeInTheDocument();
    expect(screen.getByLabelText('Hasta')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aplicar rango de fechas' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Tasa de ausencias de pacientes' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Suprimido: menos de 5 citas elegibles. El recuento subyacente se oculta para proteger la privacidad.',
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Aún no disponible')).toHaveLength(3);
    expect(screen.getByRole('img', { name: /Tiempo de reserva anticipada: 3[.,]2 días\./ })).toBeInTheDocument();
    expect(
      screen.getByRole('table', { name: 'Tiempo de reserva anticipada: datos del rango seleccionado' }),
    ).toBeInTheDocument();
  });

  it('translates the catalog console, item plurals and mapping labels in Spanish', async () => {
    const user = userEvent.setup();
    renderWithProviders(<CatalogConsole />, { locale: 'es', route: '/admin/catalogs', role: 'admin' });

    expect(await screen.findByRole('heading', { name: 'Gestión de catálogos' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Especialidades' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByRole('columnheader', { name: 'Nombre' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Estado' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Acciones' })).toBeInTheDocument();
    expect(await screen.findByText('Cardiology')).toBeInTheDocument();
    expect(screen.getByText('Retirado')).toBeInTheDocument();
    expect(screen.getByText('2 elementos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear especialidad' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Editar' })).toHaveLength(SPECIALTIES.length);

    await user.type(screen.getByPlaceholderText('Buscar por nombre o slug'), 'cardio');
    expect(await screen.findByText('1 elemento')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Asignaciones de síntomas' }));
    expect(screen.getByRole('heading', { name: 'Pesos de síntoma a especialidad' })).toBeInTheDocument();
    expect(screen.getByLabelText('Síntoma')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('option', { name: 'Rash' })).toBeInTheDocument());
    expect(screen.queryByText('Specialties')).not.toBeInTheDocument();
  });
});
