import { useMemo, useState } from 'react';
import { useFacilityPriceHistory } from '../../orders/hooks/useFacilitySearch';
import { useT } from '../../../i18n/useT';
import { currentPriceOptions, resolvePricing, type PriceMode } from '../pricing';

/**
 * Price state shared by the prescription and lab order forms (issue #427):
 * the chosen facility's current prices plus the manual amount, resolved to
 * exactly one of the two on submit.
 */
export function useOrderPrice(facilityId: string) {
  const t = useT();
  const prices = useFacilityPriceHistory(facilityId || undefined);
  const [preferredMode, setMode] = useState<PriceMode>('manual');
  const [picked, setPicked] = useState({ facilityId: '', code: '' });
  const [amountXlm, setAmountXlm] = useState('');

  const options = useMemo(() => currentPriceOptions(prices.data ?? []), [prices.data]);
  const hasNoPrices =
    prices.isSuccess && options.every((option) => option.amountStroops === null);
  const mode: PriceMode = hasNoPrices ? 'manual' : preferredMode;

  // Derived, not reset in an effect: a pick only counts for the facility it was
  // made at, and only while that facility still publishes a price for it.
  const catalogItemCode =
    picked.facilityId === facilityId &&
    options.some((option) => option.code === picked.code && option.amountStroops !== null)
      ? picked.code
      : '';

  return {
    mode,
    setMode,
    options,
    hasNoPrices,
    isLoading: prices.isLoading,
    isError: prices.isError,
    refetch: prices.refetch,
    catalogItemCode,
    setCatalogItemCode: (code: string) => setPicked({ facilityId, code }),
    amountXlm,
    setAmountXlm,
    resolve: () => resolvePricing(mode, catalogItemCode, amountXlm, t),
    reset: () => {
      setPicked({ facilityId: '', code: '' });
      setAmountXlm('');
    },
  };
}

export type OrderPrice = ReturnType<typeof useOrderPrice>;
