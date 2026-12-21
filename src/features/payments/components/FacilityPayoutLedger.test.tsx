import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '../../../test/render';
import { FacilityPayoutLedger } from './FacilityPayoutLedger';
import { useAuthStore } from '../../../store/auth-store';
import { formatStroops } from '../../../services/payments-service';
import * as paymentsService from '../../../services/payments-service';
import { ApiError } from '../../../services/api-client';
import type { FacilityLedgerPage } from '../../../types/models';

vi.mock('../../../services/payments-service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/payments-service')>();
  return {
    ...actual,
    getFacilityPayoutLedger: vi.fn(),
    downloadFacilityLedgerCsv: vi.fn(),
  };
});

/** An older backend without `GET /payments/facility/ledger.csv`. */
function csvRouteMissing() {
  vi.mocked(paymentsService.downloadFacilityLedgerCsv).mockRejectedValue(
    new ApiError('Not Found', 404, { message: 'Not Found' }),
  );
}

const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();

const MOCK_LEDGER_DATA: FacilityLedgerPage = {
  totals: [
    {
      asset: { type: 'native', code: 'XLM' },
      escrowed: '500000000', // 50 XLM
      released: '1250000000', // 125 XLM
      refunded: '100000000', // 10 XLM
    },
    {
      asset: { type: 'issued', code: 'USDC' },
      escrowed: '75000000', // 7.5 USDC
      released: '300000000', // 30 USDC
      refunded: '0',
    },
  ],
  items: [
    {
      id: 'ledg-urgent',
      orderType: 'prescription',
      orderId: 'ord-rx-urgent',
      status: 'escrowed',
      amount: '500000000',
      assetCode: 'XLM',
      asset: { type: 'native', code: 'XLM' },
      escrowId: 'esc-111',
      stellarTxHash: 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
      sorobanContractId: 'CDEMOCONTRACT',
      refundAfter: inHours(12),
      createdAt: '2026-10-17T08:00:00Z',
      updatedAt: '2026-10-17T08:00:00Z',
    },
    {
      id: 'ledg-safe',
      orderType: 'prescription',
      orderId: 'ord-rx-safe',
      status: 'escrowed',
      amount: '75000000',
      assetCode: 'USDC',
      asset: { type: 'issued', code: 'USDC' },
      escrowId: 'esc-222',
      stellarTxHash: '123456abcdef123456abcdef123456abcdef123456abcdef123456abcdef1234',
      sorobanContractId: 'CDEMOCONTRACT',
      refundAfter: inHours(160),
      createdAt: '2026-10-18T10:00:00Z',
      updatedAt: '2026-10-18T10:00:00Z',
    },
    {
      id: 'ledg-released',
      orderType: 'lab_order',
      orderId: 'ord-lab-done',
      status: 'released',
      amount: '300000000',
      assetCode: 'USDC',
      asset: { type: 'issued', code: 'USDC' },
      escrowId: 'esc-333',
      stellarTxHash: 'aaaabbbbccccddddaaaabbbbccccddddaaaabbbbccccddddaaaabbbbccccdddd',
      sorobanContractId: 'CDEMOCONTRACT',
      refundAfter: null,
      createdAt: '2026-10-14T12:00:00Z',
      updatedAt: '2026-10-15T15:00:00Z',
    },
  ],
  nextCursor: null,
};

describe('FacilityPayoutLedger & formatStroops', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      accessToken: 'facility-access-token',
      user: {
        id: 'usr-fac',
        email: 'owner@pharma.org',
        role: 'facility',
        emailVerifiedAt: null,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    });
  });

  describe('formatStroops BigInt helper', () => {
    it('accurately formats stroop values without floating point errors', () => {
      expect(formatStroops('10000000', 'XLM')).toBe('1 XLM');
      expect(formatStroops('500000000', 'XLM')).toBe('50 XLM');
      expect(formatStroops('75000000', 'USDC')).toBe('7.50 USDC');
      expect(formatStroops('123456789012345678', 'XLM')).toBe('12345678901.2345678 XLM');
      expect(formatStroops('0', 'XLM')).toBe('0 XLM');
    });
  });

  describe('server totals', () => {
    it('renders the totals docforum-core returned, per asset', async () => {
      vi.mocked(paymentsService.getFacilityPayoutLedger).mockResolvedValue(MOCK_LEDGER_DATA);

      render(<FacilityPayoutLedger facilityId="fac-1" />);

      await waitFor(() => {
        expect(screen.getByTestId('held-xlm')).toHaveTextContent('50 XLM');
        expect(screen.getByTestId('held-usdc')).toHaveTextContent('7.50 USDC');
        expect(screen.getByTestId('released-xlm')).toHaveTextContent('125 XLM');
        expect(screen.getByTestId('released-usdc')).toHaveTextContent('30 USDC');
        expect(screen.getByTestId('refunded-xlm')).toHaveTextContent('10 XLM');
      });
    });

    it('never invents data when the real endpoint fails', async () => {
      vi.mocked(paymentsService.getFacilityPayoutLedger).mockRejectedValue(
        new ApiError('Bad Request', 400),
      );

      render(<FacilityPayoutLedger facilityId="fac-1" />);

      expect(
        await screen.findByText(/payout ledger couldn't be loaded/i),
      ).toBeInTheDocument();
      expect(screen.queryByTestId('held-xlm')).not.toBeInTheDocument();
    });
  });

  describe('rendering and warnings', () => {
    it('highlights escrows approaching their refund deadline', async () => {
      vi.mocked(paymentsService.getFacilityPayoutLedger).mockResolvedValue(MOCK_LEDGER_DATA);

      render(<FacilityPayoutLedger facilityId="fac-1" />);

      expect(await screen.findByText(/deadline within 48h/i)).toBeInTheDocument();
    });

    it('links each transaction to Stellar Expert for auditability', async () => {
      vi.mocked(paymentsService.getFacilityPayoutLedger).mockResolvedValue(MOCK_LEDGER_DATA);

      render(<FacilityPayoutLedger facilityId="fac-1" />);

      const links = await screen.findAllByRole('link', { name: /view transaction/i });
      expect(links[0]).toHaveAttribute(
        'href',
        `https://testnet.stellar.expert/explorer/public/transaction/${MOCK_LEDGER_DATA.items[0].stellarTxHash}`,
      );
      expect(links[0]).toHaveAttribute('target', '_blank');
      expect(links).toHaveLength(3);
    });

    it("downloads the server's CSV file under the server's name (#524)", async () => {
      vi.mocked(paymentsService.getFacilityPayoutLedger).mockResolvedValue(MOCK_LEDGER_DATA);
      const serverFile = new Blob(['date,intent_id\r\n2026-10-17T08:00:00Z,pi-1\r\n'], { type: 'text/csv' });
      vi.mocked(paymentsService.downloadFacilityLedgerCsv).mockResolvedValue({
        blob: serverFile,
        filename: 'ledger-2026-10.csv',
      });
      const blobs: Blob[] = [];
      const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
        blobs.push(blob as Blob);
        return 'blob:ledger';
      });
      const downloads: string[] = [];
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
        downloads.push(this.download);
      });
      const user = userEvent.setup();

      render(<FacilityPayoutLedger facilityId="fac-1" />);
      await screen.findByText('ord-rx-urgent');
      vi.mocked(paymentsService.getFacilityPayoutLedger).mockClear();

      await user.click(screen.getByRole('button', { name: /export csv of the filtered payout ledger/i }));

      await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
      expect(paymentsService.downloadFacilityLedgerCsv).toHaveBeenCalledWith(
        'facility-access-token',
        { status: undefined, from: undefined, to: undefined },
        expect.any(AbortSignal),
      );
      // The server's bytes, untouched, under its name; no paging at all.
      expect(blobs[0]).toBe(serverFile);
      expect(downloads).toEqual(['ledger-2026-10.csv']);
      expect(paymentsService.getFacilityPayoutLedger).not.toHaveBeenCalled();

      createObjectUrl.mockRestore();
      click.mockRestore();
    });

    it('shows indeterminate progress while the server prepares the file, and cancels it', async () => {
      vi.mocked(paymentsService.getFacilityPayoutLedger).mockResolvedValue(MOCK_LEDGER_DATA);
      vi.mocked(paymentsService.downloadFacilityLedgerCsv).mockImplementation(
        (_token, _filter, signal) =>
          new Promise((_resolve, reject) => {
            signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
          }),
      );
      const createObjectUrl = vi.spyOn(URL, 'createObjectURL');
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
      const user = userEvent.setup();

      render(<FacilityPayoutLedger facilityId="fac-1" />);
      await screen.findByText('ord-rx-urgent');

      await user.click(screen.getByRole('button', { name: /export csv of the filtered payout ledger/i }));
      expect(await screen.findByRole('status')).toHaveTextContent('Preparing your file…');
      expect(screen.queryByText(/rows? loaded/i)).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /cancel export/i }));

      await waitFor(() =>
        expect(screen.getByRole('button', { name: /export csv of the filtered payout ledger/i })).toBeInTheDocument(),
      );
      expect(createObjectUrl).not.toHaveBeenCalled();
      expect(click).not.toHaveBeenCalled();
      expect(screen.queryByText(/CSV export failed/i)).not.toBeInTheDocument();

      createObjectUrl.mockRestore();
      click.mockRestore();
    });

    it('reports a failed server export without falling back or downloading', async () => {
      vi.mocked(paymentsService.getFacilityPayoutLedger).mockResolvedValue(MOCK_LEDGER_DATA);
      vi.mocked(paymentsService.downloadFacilityLedgerCsv).mockRejectedValue(
        new ApiError('Server error', 500, { message: 'Server error' }),
      );
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
      const user = userEvent.setup();

      render(<FacilityPayoutLedger facilityId="fac-1" />);
      await screen.findByText('ord-rx-urgent');
      vi.mocked(paymentsService.getFacilityPayoutLedger).mockClear();

      await user.click(screen.getByRole('button', { name: /export csv of the filtered payout ledger/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent(/CSV export failed/i);
      expect(paymentsService.getFacilityPayoutLedger).not.toHaveBeenCalled();
      expect(click).not.toHaveBeenCalled();

      click.mockRestore();
    });

    it('falls back to exporting every page when the server has no CSV route', async () => {
      csvRouteMissing();
      const pageTwo = { ...MOCK_LEDGER_DATA, items: [MOCK_LEDGER_DATA.items[2]], nextCursor: null };
      vi.mocked(paymentsService.getFacilityPayoutLedger).mockImplementation(async (_token, params = {}) => {
        if (params.cursor === 'page-2') return pageTwo;
        return { ...MOCK_LEDGER_DATA, nextCursor: 'page-2' };
      });
      const blobs: Blob[] = [];
      const createObjectUrl = vi
        .spyOn(URL, 'createObjectURL')
        .mockImplementation((blob) => {
          blobs.push(blob as Blob);
          return 'blob:ledger';
        });
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
      const user = userEvent.setup();

      render(<FacilityPayoutLedger facilityId="fac-1" />);
      await screen.findByText('ord-rx-urgent');

      await user.click(screen.getByRole('button', { name: /export csv of the filtered payout ledger/i }));

      await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
      expect(paymentsService.getFacilityPayoutLedger).toHaveBeenCalledWith(
        'facility-access-token',
        expect.objectContaining({ cursor: 'page-2', limit: 100 }),
        expect.any(AbortSignal),
      );

      const csv = await blobs[0].text();
      // Every page, not just the visible one: 3 rows from page one + 1 from page two.
      expect(csv).toContain('ord-rx-urgent');
      expect(csv).toContain('ord-lab-done');
      expect(csv.trim().split('\r\n')).toHaveLength(5);

      createObjectUrl.mockRestore();
      click.mockRestore();
    });

    it('cancels a running fallback export without downloading anything', async () => {
      csvRouteMissing();
      vi.mocked(paymentsService.getFacilityPayoutLedger).mockImplementation((_token, params = {}, signal) => {
        if (params.cursor) {
          // A real aborted fetch rejects with the abort reason.
          return new Promise((_resolve, reject) => {
            signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
          });
        }
        return Promise.resolve({ ...MOCK_LEDGER_DATA, nextCursor: 'slow-page' });
      });
      const createObjectUrl = vi.spyOn(URL, 'createObjectURL');
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
      const user = userEvent.setup();

      render(<FacilityPayoutLedger facilityId="fac-1" />);
      await screen.findByText('ord-rx-urgent');

      await user.click(screen.getByRole('button', { name: /export csv of the filtered payout ledger/i }));
      expect(await screen.findByText(/exporting every page of this filter/i)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /cancel export/i }));

      await waitFor(() =>
        expect(screen.getByRole('button', { name: /export csv of the filtered payout ledger/i })).toBeInTheDocument(),
      );
      expect(createObjectUrl).not.toHaveBeenCalled();
      expect(click).not.toHaveBeenCalled();
      expect(screen.queryByText(/CSV export failed/i)).not.toBeInTheDocument();

      createObjectUrl.mockRestore();
      click.mockRestore();
    });

    it('sends the status filter to the server instead of filtering rows locally', async () => {
      vi.mocked(paymentsService.getFacilityPayoutLedger).mockResolvedValue(MOCK_LEDGER_DATA);
      const user = userEvent.setup();

      render(<FacilityPayoutLedger facilityId="fac-1" />);
      await screen.findByText('ord-rx-urgent');

      await user.selectOptions(screen.getByLabelText('Status'), 'escrowed');

      await waitFor(() => {
        expect(paymentsService.getFacilityPayoutLedger).toHaveBeenCalledWith(
          'facility-access-token',
          expect.objectContaining({ status: 'escrowed', limit: 50 }),
          expect.any(AbortSignal),
        );
      });
    });
  });
});
