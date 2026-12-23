import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { medicationKeys, STALE_TIME } from '../../../query-keys';
import { searchMedications } from '../../../services/prescriptions-service';
import { useAuthStore } from '../../../store/auth-store';

export const MEDICATION_SEARCH_DEBOUNCE_MS = 250;
/** Core answers `400 MEDICATION_QUERY_TOO_SHORT` below this. */
export const MIN_MEDICATION_QUERY_LENGTH = 2;
const MAX_MEDICATION_QUERY_LENGTH = 100;

/**
 * Debounced search of the medication vocabulary for one prescription row
 * (issue #426). React Query aborts the request when the row moves on to
 * another query or unmounts, because `queryFn` consumes its signal — so a
 * removed row can neither receive a late answer nor cancel another row's.
 */
export function useMedicationSearch(query: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const trimmed = query.trim();
  const [debounced, setDebounced] = useState(trimmed);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(trimmed), MEDICATION_SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [trimmed]);

  const isSearchable = (text: string) =>
    text.length >= MIN_MEDICATION_QUERY_LENGTH && text.length <= MAX_MEDICATION_QUERY_LENGTH;

  const result = useQuery({
    queryKey: medicationKeys.search(debounced),
    queryFn: ({ signal }) => searchMedications(debounced, accessToken!, signal),
    enabled: Boolean(accessToken) && isSearchable(debounced),
    staleTime: STALE_TIME.reference,
    retry: false,
  });

  const isSearching = isSearchable(trimmed) && (debounced !== trimmed || result.isFetching);
  return {
    /** Only ever the answer for the text on screen, never the previous one. */
    medications: isSearching ? undefined : result.data,
    isSearching,
    isError: !isSearching && result.isError,
  };
}
