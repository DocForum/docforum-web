// Server-first ledger export (issue #524): the CSV comes from docforum-core's
// `GET /payments/facility/ledger.csv`, and the paged builder is only the
// fallback for a backend that answers that route with 404.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../test/server';
import { exportLedgerCsv } from './ledger-csv';

const TOKEN = 'facility-token';

function captureDownloads() {
  const files: { name: string; blob: Blob }[] = [];
  let pending: Blob | null = null;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    pending = blob as Blob;
    return 'blob:ledger';
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    files.push({ name: this.download, blob: pending! });
  });
  return files;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('exportLedgerCsv (#524)', () => {
  it("saves the server's file under its name, sending only status, from and to", async () => {
    const files = captureDownloads();
    const requests: URL[] = [];
    const csv = 'date,intent_id,status,asset,amount_smallest_unit,amount,transaction_hash\r\n';
    server.use(
      http.get('*/payments/facility/ledger.csv', ({ request }) => {
        requests.push(new URL(request.url));
        return new HttpResponse(csv, {
          headers: {
            'Content-Type': 'text/csv',
            'Content-Disposition': 'attachment; filename="facility-ledger-2026-10.csv"',
          },
        });
      }),
    );

    await expect(
      exportLedgerCsv(TOKEN, { status: 'released', from: '2026-10-01', to: '2026-10-31' }),
    ).resolves.toBe('server');

    expect(requests).toHaveLength(1);
    expect(requests[0].pathname).toBe('/payments/facility/ledger.csv');
    expect(requests[0].search).toBe('?status=released&from=2026-10-01&to=2026-10-31');
    expect(files).toHaveLength(1);
    expect(files[0].name).toBe('facility-ledger-2026-10.csv');
    // Byte for byte what the server sent: no BOM, no re-encoding.
    expect(await files[0].blob.text()).toBe(csv);
  });

  it('names the file itself when the server gives no name', async () => {
    const files = captureDownloads();
    server.use(http.get('*/payments/facility/ledger.csv', () => new HttpResponse('date\r\n')));

    await exportLedgerCsv(TOKEN, {});

    expect(files[0].name).toMatch(/^docforum-facility-payout-ledger-.*\.csv$/);
  });

  it('falls back to the paged builder on 404, and says so before counting rows', async () => {
    const files = captureDownloads();
    const events: string[] = [];
    server.use(
      http.get('*/payments/facility/ledger.csv', () =>
        HttpResponse.json({ message: 'Not Found' }, { status: 404 }),
      ),
    );

    await expect(
      exportLedgerCsv(TOKEN, {}, {
        onFallback: () => events.push('fallback'),
        onProgress: (count) => events.push(`rows:${count}`),
      }),
    ).resolves.toBe('client');

    expect(events[0]).toBe('fallback');
    expect(events.slice(1).every((event) => event.startsWith('rows:'))).toBe(true);
    expect(files).toHaveLength(1);
    expect(await files[0].blob.text()).toContain('Order reference');
  });

  it('throws on any other error, without falling back or downloading', async () => {
    const files = captureDownloads();
    const onFallback = vi.fn();
    server.use(
      http.get('*/payments/facility/ledger.csv', () =>
        HttpResponse.json({ message: 'Bad filter' }, { status: 400 }),
      ),
    );

    await expect(exportLedgerCsv(TOKEN, {}, { onFallback })).rejects.toMatchObject({ status: 400 });
    expect(onFallback).not.toHaveBeenCalled();
    expect(files).toHaveLength(0);
  });

  it('downloads nothing when cancelled', async () => {
    const files = captureDownloads();
    const controller = new AbortController();
    controller.abort();

    await expect(exportLedgerCsv(TOKEN, {}, { signal: controller.signal })).rejects.toBeTruthy();
    expect(files).toHaveLength(0);
  });
});

describe('mock GET /payments/facility/ledger.csv', () => {
  it('serves the fixed columns with a file name', async () => {
    const response = await fetch('http://localhost:4000/payments/facility/ledger.csv');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-disposition')).toContain('filename=');
    const [header] = (await response.text()).split('\r\n');
    expect(header).toBe('date,intent_id,status,asset,amount_smallest_unit,amount,transaction_hash');
  });

  it('rejects limit and cursor, as core does', async () => {
    for (const query of ['limit=10', 'cursor=abc']) {
      const response = await fetch(`http://localhost:4000/payments/facility/ledger.csv?${query}`);
      expect(response.status).toBe(400);
    }
  });
});
