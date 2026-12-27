import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor } from '../../../test/render';
import { ConsultationOutcomePanel } from './ConsultationOutcomePanel';
import { useAuthStore } from '../../../store/auth-store';
import * as consultationService from '../../../services/consultation-service';
import * as prescriptionsService from '../../../services/prescriptions-service';
import * as doctorProfileService from '../../../services/doctor-profile-service';
import * as facilityService from '../../../services/facility-service';
import * as appointmentService from '../../../services/appointment-service';
import * as verificationService from '../../../services/doctor-verification-service';
import * as searchService from '../../../services/search-service';
import type { Consultation, MyDoctorProfile } from '../../../types/models';

vi.mock('../../../services/consultation-service');
vi.mock('../../../services/prescriptions-service');
vi.mock('../../../services/doctor-profile-service');
vi.mock('../../../services/facility-service');
vi.mock('../../../services/appointment-service');
vi.mock('../../../services/doctor-verification-service');
vi.mock('../../../services/search-service');

const CONSULTATION: Consultation = {
  id: 'con-1',
  appointmentId: 'apt-1',
  outcome: 'follow_up_needed',
  notes: null,
  createdAt: '2026-11-20T09:00:00.000Z',
  updatedAt: '2026-11-20T09:00:00.000Z',
};

const DOCTOR: MyDoctorProfile = {
  id: 'doc-1',
  userId: 'usr-doctor',
  fullName: 'Dr. Demo Doctor (fake)',
  verificationStatus: 'verified',
  timeZone: 'Europe/London',
  version: 1,
  createdAt: '2026-01-06T09:00:00.000Z',
  updatedAt: '2026-01-06T09:00:00.000Z',
};

beforeEach(() => {
  vi.resetAllMocks();
  useAuthStore.setState({ accessToken: 'test-token', user: null });

  vi.mocked(doctorProfileService.getMyDoctorProfile).mockResolvedValue(DOCTOR);
  vi.mocked(facilityService.listEligibleFacilities).mockResolvedValue([]);
  vi.mocked(appointmentService.getAppointmentById).mockResolvedValue({
    id: 'apt-1',
    doctorProfileId: 'doc-1',
    patientProfileId: 'prf-patient',
    patientName: 'Pat Placeholder (fake)',
    startsAt: '2026-11-20T08:00:00.000Z',
    endsAt: '2026-11-20T08:30:00.000Z',
    status: 'completed',
  });
  vi.mocked(consultationService.createConsultation).mockResolvedValue(CONSULTATION);
  vi.mocked(verificationService.listSpecialties).mockResolvedValue([]);
  vi.mocked(searchService.searchDoctors).mockResolvedValue([]);
  vi.mocked(prescriptionsService.issuePrescription).mockResolvedValue({} as never);
  vi.mocked(prescriptionsService.issueLabOrder).mockResolvedValue({} as never);
});

describe('ConsultationOutcomePanel in Spanish (#444)', () => {
  it('renders the outcome panel, closed state and order tabs in Spanish', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ConsultationOutcomePanel appointmentId="apt-1" />, {
      locale: 'es',
      route: '/doctor/consultations/apt-1',
    });

    expect(screen.getByRole('heading', { name: 'Resultado y pedidos' })).toBeInTheDocument();
    expect(screen.getByLabelText('Resultado de la consulta')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar consulta' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Requiere seguimiento' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Resultado de la consulta'), 'follow_up_needed');
    await user.click(screen.getByRole('button', { name: 'Cerrar consulta' }));

    expect(await screen.findByText('Consulta cerrada')).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'Tipo de pedido' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Receta' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Orden de laboratorio' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Emitir receta' })).toBeInTheDocument();
    expect(screen.queryByText('Outcome and orders')).not.toBeInTheDocument();
  });

  it('translates dynamic accessible names and the lab-order plural', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ConsultationOutcomePanel appointmentId="apt-1" />, {
      locale: 'es',
      route: '/doctor/consultations/apt-1',
    });

    await user.click(screen.getByRole('button', { name: 'Cerrar consulta' }));
    await screen.findByText('Consulta cerrada');
    await user.click(screen.getByRole('tab', { name: 'Orden de laboratorio' }));

    expect(screen.getByLabelText('Prueba 1')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Prueba 1'), 'Hemograma (fake)');
    await user.click(screen.getByRole('button', { name: 'Añadir otra prueba' }));
    expect(screen.getByLabelText('Prueba 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Eliminar prueba 2' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Prueba 2'), 'Perfil lipídico (fake)');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Emitir órdenes de laboratorio' })).toBeInTheDocument();
    });
  });
});
