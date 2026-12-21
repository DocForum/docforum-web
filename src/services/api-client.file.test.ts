import { describe, expect, it } from 'vitest';
import { filenameFromContentDisposition } from './api-client';

describe('filenameFromContentDisposition (#524)', () => {
  it.each([
    ['attachment; filename="ledger.csv"', 'ledger.csv'],
    ['attachment; filename=ledger.csv', 'ledger.csv'],
    ["attachment; filename=\"fallback.csv\"; filename*=UTF-8''ledger%20Okt.csv", 'ledger Okt.csv'],
    ['attachment; filename="../../etc/ledger.csv"', 'ledger.csv'],
    ['attachment; filename="C:\\\\Users\\\\ledger.csv"', 'ledger.csv'],
  ])('reads %s', (header, expected) => {
    expect(filenameFromContentDisposition(header)).toBe(expected);
  });

  it.each([null, '', 'attachment', 'attachment; filename=""', 'attachment; filename=".."'])(
    'returns null for %s',
    (header) => {
      expect(filenameFromContentDisposition(header)).toBeNull();
    },
  );
});
