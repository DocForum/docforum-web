import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '../../../test/render';
import { FacilityPayoutLedger } from './FacilityPayoutLedger';
import { WalletLinkForm } from './WalletLinkForm';
import { PaymentIntentPanel } from './PaymentIntentPanel';
import { CreatePaymentIntentForm } from './CreatePaymentIntentForm';
import { useAuthStore } from '../../../store/auth-store';
import { ApiError } from '../../../services/api-client';
import * as paymentsService from '../../../services/payments-service';
import type { Schemas } from '@docforum/api-client';
import type { FacilityLedgerPage } from '../../../types/models';

vi.mock('../../../services/payments-service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/payments-service')>();
  return {
    ...actual,
    getFacilityPayoutLedger: vi.fn(),
    downloadFacilityLedgerCsv: vi.fn(),
    getOwnWalletLink: vi.fn(),
    linkWallet: vi.fn(),
    getPaymentIntent: vi.fn(),
    createPaymentIntent: vi.fn(),
  };
});

const ledgerItem = (id: string): FacilityLedgerPage['items'][number] => ({
  id,
  orderType: 'prescription',
  orderId: `ord-${id}`,
  status: 'escrowed',
  amount: '500000000',
  assetCode: 'XLM',
  asset: { type: 'native', code: 'XLM' },
  escrowId: `esc-${id}`,
  stellarTxHash: null,
  sorobanContractId: null,
  refundAfter: null,
  createdAt: '2026-10-17T08:00:00Z',
  updatedAt: '2026-10-17T08:00:00Z',
});

const ledgerData: FacilityLedgerPage = {
  totals: [],
  items: [ledgerItem('one'), ledgerItem('two'), ledgerItem('three')],
  nextCursor: null,
};

const intent: Schemas['PaymentIntent'] = {
  id: 'intent-1',
  orderType: 'lab_order',
  orderId: 'order-1',
  status: 'created',
  patientProfileId: 'patient-1',
  facilityId: 'facility-1',
  amountStroops: '500000',
  escrowId: null,
  stellarTxHash: null,
  sorobanContractId: null,
  createdAt: '2026-09-15T00:00:00.000Z',
  updatedAt: '2026-09-15T00:00:00.000Z',
};

describe('payout tools in Spanish', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({ accessToken: 'test-token', user: null });
    vi.mocked(paymentsService.getFacilityPayoutLedger).mockResolvedValue(ledgerData);
    vi.mocked(paymentsService.getOwnWalletLink).mockRejectedValue(new ApiError('Not found', 404));
    vi.mocked(paymentsService.getPaymentIntent).mockResolvedValue(intent);
  });

  it('renders the payout ledger headings, actions, statuses and export plural in Spanish', async () => {
    vi.mocked(paymentsService.downloadFacilityLedgerCsv).mockRejectedValue(
      new ApiError('Not Found', 404),
    );
    vi.mocked(paymentsService.getFacilityPayoutLedger).mockImplementation(
      (_token, params = {}) => {
        if (params.limit === 100) {
          if (params.cursor === 'next-page') return new Promise(() => undefined);
          return Promise.resolve({ ...ledgerData, nextCursor: 'next-page' });
        }
        return Promise.resolve(ledgerData);
      },
    );
    const user = userEvent.setup();

    render(<FacilityPayoutLedger facilityId="fac-1" />, { locale: 'es' });

    expect(
      await screen.findByRole('heading', { name: 'Libro de pagos de la instalación' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exportar CSV del libro de pagos filtrado' })).toBeInTheDocument();
    expect(screen.getByText('Fondos retenidos:', { exact: false })).toBeInTheDocument();
    expect(
      (await screen.findAllByText('No hay pagos en este intervalo')).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText('En depósito en garantía').length).toBeGreaterThan(0);

    const exportButton = screen.getByRole('button', {
      name: 'Exportar CSV del libro de pagos filtrado',
    });
    await waitFor(() => expect(exportButton).toBeEnabled());
    await user.click(exportButton);

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Exportando todas las páginas de este filtro… 3 filas cargadas',
      ),
    );
  });

  it('renders the wallet form and its validation messages in Spanish', async () => {
    const user = userEvent.setup();

    render(<WalletLinkForm />, { locale: 'es' });

    expect(await screen.findByRole('heading', { name: 'Cartera de pagos' })).toBeInTheDocument();
    expect(
      await screen.findByText(/Aún no hay una cartera de pagos vinculada/),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText('Clave pública de Stellar'), 'not-a-real-key');
    await user.click(screen.getByRole('button', { name: 'Vincular cartera' }));

    expect(
      await screen.findByText(
        'Introduce una clave pública de Stellar válida (empieza por G y tiene 56 caracteres).',
      ),
    ).toBeInTheDocument();
    expect(paymentsService.linkWallet).not.toHaveBeenCalled();
  });

  it('renders the payment intent panel status and actions in Spanish', async () => {
    render(<PaymentIntentPanel intentId="intent-1" />, { locale: 'es' });

    expect(await screen.findByText('Sin financiar')).toBeInTheDocument();
    expect(screen.getByText('Pedido')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Financiar depósito en garantía' })).toBeInTheDocument();
  });

  it('renders the create payment intent form and validation in Spanish', async () => {
    const user = userEvent.setup();

    render(<CreatePaymentIntentForm onCreated={vi.fn()} />, { locale: 'es' });

    expect(
      screen.getByRole('heading', { name: 'Crear intención de pago' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Crear' }));

    expect(await screen.findByText('El id del pedido es obligatorio.')).toBeInTheDocument();
    expect(
      screen.getByText('El id del perfil del paciente es obligatorio.'),
    ).toBeInTheDocument();
    expect(screen.getByText('El id de la instalación es obligatorio.')).toBeInTheDocument();
    expect(screen.getByText('La cantidad (stroops) es obligatoria.')).toBeInTheDocument();
  });
});
