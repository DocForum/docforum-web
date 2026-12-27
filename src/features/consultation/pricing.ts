// Price helpers for order issuance. docforum-core charges in stroops (1 XLM =
// 10,000,000 stroops) and requires EXACTLY ONE of a manual amount or a
// facility catalog code, so the conversion and the "exactly one" rule live
// here and are unit-tested.
import type { FacilityPrice, OrderPricingInput } from '../../types/models';
import { priceInForce } from '../orders/facility-price';
import { plainTranslate, type Translate } from '../../i18n/useT';

const STROOPS_PER_UNIT = 10_000_000n;
const XLM_PATTERN = /^\d+(\.\d{1,7})?$/;

/** `1.5` → `"15000000"`; null when not a positive amount with ≤ 7 decimals. */
export function xlmToStroops(value: string): string | null {
  const trimmed = value.trim();
  if (!XLM_PATTERN.test(trimmed)) return null;
  const [whole, fraction = ''] = trimmed.split('.');
  const stroops =
    BigInt(whole) * STROOPS_PER_UNIT +
    BigInt(fraction.padEnd(7, '0') || '0');
  return stroops > 0n ? stroops.toString() : null;
}

export interface PriceOption {
  code: string;
  name: string;
  /** `null` means price on request: listed, but it can't be ordered at. */
  amountStroops: string | null;
}

/** Orders are paid in native XLM, which core stores as the asset `native`. */
const isNative = (price: FacilityPrice) => ['XLM', 'native'].includes(price.asset);

/** Core retires an item by publishing a version with amount 0 — a real price is
 * always positive — and the public list carries no separate flag. */
const isRetired = (price: FacilityPrice) => /^0+$/.test(price.amountStroops);

/**
 * What a doctor can pick from a facility's price history at `now` (issue
 * #427). Retired items are left out. An item with no XLM price in force (only
 * a scheduled one, or one in another asset) is "price on request", because
 * that is what core would answer.
 */
export function currentPriceOptions(
  prices: FacilityPrice[],
  now: number = Date.now(),
): PriceOption[] {
  const native = prices.filter(isNative);
  return [...new Set(prices.map((price) => price.catalogItemCode))]
    .flatMap((code): PriceOption[] => {
      const inForce = priceInForce(native, code, now);
      const latest = inForce ?? priceInForce(prices, code, now);
      if (latest && isRetired(latest)) return [];
      // Core's list has codes but no names, so the code is the fallback.
      const name = prices.find((price) => price.catalogItemCode === code)?.catalogItemName || code;
      const amountStroops =
        inForce && /^\d+$/.test(inForce.amountStroops) ? inForce.amountStroops : null;
      return [{ code, name, amountStroops }];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export type PriceMode = 'catalog' | 'manual';

export type PricingResult =
  | { ok: true; pricing: OrderPricingInput }
  | { ok: false; error: string };

/** Builds the one pricing field the order body carries. */
export function resolvePricing(
  mode: PriceMode,
  catalogItemCode: string,
  amountXlm: string,
  t: Translate = plainTranslate,
): PricingResult {
  if (mode === 'catalog') {
    const code = catalogItemCode.trim();
    if (!code) {
      return {
        ok: false,
        error: t('consultation.pricing.catalogRequired', 'Choose an item from the facility’s price list.'),
      };
    }
    if (code.length > 100) {
      return {
        ok: false,
        error: t('consultation.pricing.catalogMaxLength', 'Catalog item codes are at most 100 characters.'),
      };
    }
    return { ok: true, pricing: { catalogItemCode: code } };
  }

  const stroops = xlmToStroops(amountXlm);
  if (!stroops) {
    return {
      ok: false,
      error: t(
        'consultation.pricing.amountInvalid',
        'Enter a positive amount in XLM with at most 7 decimal places.',
      ),
    };
  }
  return { ok: true, pricing: { amountStroops: stroops } };
}
