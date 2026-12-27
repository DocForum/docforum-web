import { describe, expect, it } from 'vitest';
import type { FacilityPrice } from '../../types/models';
import { currentPriceOptions, resolvePricing, xlmToStroops } from './pricing';

describe('xlmToStroops', () => {
  it('converts whole and fractional XLM to integer stroops', () => {
    expect(xlmToStroops('2')).toBe('20000000');
    expect(xlmToStroops('1.5')).toBe('15000000');
    expect(xlmToStroops('0.0000001')).toBe('1');
    expect(xlmToStroops(' 12.3456789 ')).toBe('123456789');
  });

  it('rejects zero, negatives, non-numeric input and excess precision', () => {
    expect(xlmToStroops('0')).toBeNull();
    expect(xlmToStroops('0.0')).toBeNull();
    expect(xlmToStroops('-1')).toBeNull();
    expect(xlmToStroops('abc')).toBeNull();
    expect(xlmToStroops('1.12345678')).toBeNull();
    expect(xlmToStroops('1,5')).toBeNull();
    expect(xlmToStroops('')).toBeNull();
  });
});

describe('resolvePricing', () => {
  it('sends only a catalog code in catalog mode', () => {
    expect(resolvePricing('catalog', ' amox-500-cap ', '9')).toEqual({
      ok: true,
      pricing: { catalogItemCode: 'amox-500-cap' },
    });
  });

  it('sends only stroops in manual mode', () => {
    expect(resolvePricing('manual', 'ignored', '2.5')).toEqual({
      ok: true,
      pricing: { amountStroops: '25000000' },
    });
  });

  it('explains missing or invalid values instead of guessing', () => {
    expect(resolvePricing('catalog', '   ', '')).toMatchObject({ ok: false });
    expect(resolvePricing('manual', '', 'nope')).toMatchObject({ ok: false });
  });
});

describe('currentPriceOptions (#427)', () => {
  const NOW = Date.parse('2026-12-01T00:00:00.000Z');
  const price = (
    catalogItemCode: string,
    amountStroops: string,
    effectiveFrom: string,
    overrides: Partial<FacilityPrice> = {},
  ): FacilityPrice => ({
    id: `${catalogItemCode}-${effectiveFrom}`,
    facilityId: 'fac-1',
    catalogItemCode,
    catalogItemName: `${catalogItemCode} name`,
    asset: 'XLM',
    amountStroops,
    effectiveFrom,
    createdAt: effectiveFrom,
    ...overrides,
  });

  it('offers the version in force, never a scheduled one', () => {
    expect(
      currentPriceOptions(
        [
          price('A', '30000000', '2027-01-01T00:00:00.000Z'),
          price('A', '20000000', '2026-11-01T00:00:00.000Z'),
          price('A', '10000000', '2026-01-01T00:00:00.000Z'),
        ],
        NOW,
      ),
    ).toEqual([{ code: 'A', name: 'A name', amountStroops: '20000000' }]);
  });

  it('marks items without an XLM price in force as price on request', () => {
    const options = currentPriceOptions(
      [
        price('SOON', '30000000', '2027-01-01T00:00:00.000Z'),
        price('USDC', '30000000', '2026-01-01T00:00:00.000Z', { asset: 'USDC' }),
      ],
      NOW,
    );
    expect(options.map((option) => option.amountStroops)).toEqual([null, null]);
  });

  it('leaves out retired items, which core publishes with a zero amount', () => {
    expect(
      currentPriceOptions(
        [
          price('OLD', '0', '2026-11-01T00:00:00.000Z'),
          price('OLD', '10000000', '2026-01-01T00:00:00.000Z'),
        ],
        NOW,
      ),
    ).toEqual([]);
  });

  it('accepts core\'s "native" asset and falls back to the code for a name', () => {
    const native = price('A', '9007199254740993', '2026-01-01T00:00:00.000Z', {
      asset: 'native' as FacilityPrice['asset'],
      catalogItemName: undefined,
    });
    expect(currentPriceOptions([native], NOW)).toEqual([
      { code: 'A', name: 'A', amountStroops: '9007199254740993' },
    ]);
  });
});
