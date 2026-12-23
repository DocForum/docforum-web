import { describe, expect, it } from 'vitest';
import { vi, beforeEach } from 'vitest';
import { axe } from 'jest-axe';
import { render, screen } from '../../../test/render';
import userEvent from '@testing-library/user-event';
import type * as PrintLayoutModule from '../../../components/PrintLayout';
import { PaymentReceipt } from './PaymentReceipt';
import { makePaymentIntent } from '../../../test/factories';
import type { PaymentHistoryEntry } from '../../../types/models';

const printControls = vi.hoisted(() => ({
  onPrint: vi.fn(),
  onExportPdf: vi.fn(async () => undefined),
  isExporting: false,
  exportError: null as string | null,
}));

vi.mock('../../../components/PrintLayout', async (importOriginal) => {
  const actual = await importOriginal<typeof PrintLayoutModule>();
  return { ...actual, usePrint: () => printControls };
});

const NOW = new Date('2026-10-20T12:00:00.000Z');

function entry(overrides: Partial<PaymentHistoryEntry> = {}): PaymentHistoryEntry {
  return {
    ...makePaymentIntent({
      id: 'pin-receipt-1',
      status: 'released',
      amountStroops: '500000000',
      stellarTxHash: 'tx-demo-hash',
      sorobanContractId: 'CD-DEMO-CONTRACT',
    }),
    facilityName: 'Demo Pharmacy (fake)',
    refundDeadlineAt: '2026-10-25T12:00:00.000Z',
    ...overrides,
  } as PaymentHistoryEntry;
}

describe('PaymentReceipt', () => {
  beforeEach(() => {
    printControls.onPrint.mockClear();
    printControls.onExportPdf.mockClear();
    printControls.exportError = null;
  });

  it('wires print and PDF actions to the printable receipt and shows export errors', async () => {
    const user = userEvent.setup();
    render(<PaymentReceipt entry={entry()} now={NOW} />);

    await user.click(screen.getByRole('button', { name: /print receipt/i }));
    await user.click(screen.getByRole('button', { name: /export as pdf/i }));
    expect(printControls.onPrint).toHaveBeenCalledOnce();
    expect(printControls.onExportPdf).toHaveBeenCalledWith(expect.any(HTMLElement), 'receipt-pin-receipt-1.pdf');

    printControls.exportError = 'PDF rendering failed';
    render(<PaymentReceipt entry={entry()} now={NOW} />);
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent('PDF rendering failed');
  });

  it('shows the verifiable payment facts and explorer links', () => {
    render(<PaymentReceipt entry={entry()} now={NOW} />);

    expect(screen.getByRole('heading', { name: 'Payment receipt' })).toBeInTheDocument();
    expect(screen.getAllByText('Demo Pharmacy (fake)')[0]).toBeInTheDocument();
    expect(screen.getAllByText('50 XLM')[0]).toBeInTheDocument();
    expect(screen.getAllByText('Released')[0]).toBeInTheDocument();
    expect(screen.getAllByText('tx-demo-hash')[0]).toBeInTheDocument();
    expect(screen.getAllByText('CD-DEMO-CONTRACT')[0]).toBeInTheDocument();
    expect(screen.getAllByText(/can still be refunded until/)[0]).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'transaction' })).toHaveAttribute(
      'href',
      'https://testnet.stellar.expert/explorer/public/transaction/tx-demo-hash',
    );
    expect(screen.getByRole('link', { name: 'escrow contract' })).toHaveAttribute(
      'href',
      'https://testnet.stellar.expert/explorer/public/contract/CD-DEMO-CONTRACT',
    );
  });

  it('says there is nothing to verify before the payment is funded', () => {
    render(
      <PaymentReceipt
        entry={entry({ status: 'created', stellarTxHash: null, sorobanContractId: null, refundDeadlineAt: null })}
        now={NOW}
      />,
    );

    expect(screen.getAllByText(/No on-chain transaction yet/)[0]).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getAllByText(/set up but never funded/)[0]).toBeInTheDocument();
  });

  it('describes an expired refund window in the past tense', () => {
    render(<PaymentReceipt entry={entry({ refundDeadlineAt: '2026-10-01T12:00:00.000Z' })} now={NOW} />);

    expect(screen.getAllByText(/The refund window closed on/)[0]).toBeInTheDocument();
  });

  it('omits the facility row when no name is known', () => {
    render(<PaymentReceipt entry={entry({ facilityName: undefined })} now={NOW} />);

    expect(screen.queryByText('Facility')).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<PaymentReceipt entry={entry()} now={NOW} />);

    expect(await axe(container)).toHaveNoViolations();
  });
});
