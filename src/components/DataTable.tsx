import { useCallback, useMemo, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useOptionalT } from '../i18n/useOptionalT';
import { Spinner } from './Spinner';
import styles from './DataTable.module.css';

// ─── Types ──────────────────────────────────────────────────────────────

export type SortDirection = 'asc' | 'desc';

export interface SortState {
  key: string;
  direction: SortDirection;
}

export type FilterType = 'text' | 'select' | 'date';

export interface FilterDefinition {
  key: string;
  label: string;
  type: FilterType;
  options?: { value: string; label: string }[];
  placeholder?: string;
}

export interface ColumnDefinition<T> {
  key: string;
  header: string;
  sortable?: boolean;
  sortKey?: string;
  render: (row: T) => ReactNode;
  width?: string;
}

export interface DataTableProps<T> {
  /** Unique id for this table instance, used to namespace URL params. */
  id: string;
  /** Accessible table caption (visually hidden). */
  caption: string;
  columns: ColumnDefinition<T>[];
  filters?: FilterDefinition[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Show a loading spinner row when true and rows is empty. */
  isLoading?: boolean;
  /** Error message to display instead of rows. */
  error?: string | null;
  /** Current sort state (null = unsorted). */
  sort: SortState | null;
  onSortChange: (sort: SortState | null) => void;
  /** Current filter values keyed by filter key. */
  filterValues: Record<string, string>;
  onFilterChange: (key: string, value: string) => void;
  /** Whether a previous page exists (cursor trail is not empty). */
  hasPrev: boolean;
  /** Whether more entries exist beyond the current page. */
  hasNext: boolean;
  /** Go back to the previous page. */
  onPrev: () => void;
  /** Load the next page. */
  onNext: () => void;
  /** Total entries loaded across all pages (for the status bar). */
  totalLoaded?: number;
}

// ─── DataTable component ────────────────────────────────────────────────

export function DataTable<T>({
  id,
  caption,
  columns,
  filters,
  rows,
  rowKey,
  isLoading = false,
  error = null,
  sort,
  onSortChange,
  filterValues,
  onFilterChange,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  totalLoaded,
}: DataTableProps<T>) {
  const { t } = useOptionalT();
  const handleSort = useCallback(
    (col: ColumnDefinition<T>) => {
      if (!col.sortable) return;
      const key = col.sortKey ?? col.key;
      if (sort?.key === key) {
        if (sort.direction === 'asc') {
          onSortChange({ key, direction: 'desc' });
        } else {
          onSortChange(null);
        }
      } else {
        onSortChange({ key, direction: 'asc' });
      }
    },
    [sort, onSortChange],
  );

  const colCount = columns.length;
  const count = totalLoaded ?? rows.length;
  const sortableColumns = columns.filter((col) => col.sortable);
  const sortLabel = (header: string, descendingNext: boolean) =>
    descendingNext
      ? t('dataTable.sortDescending', '{header}. Activate to sort descending', { header })
      : t('dataTable.sortAscending', '{header}. Activate to sort ascending', { header });

  return (
    <div className={styles.root}>
      {filters && filters.length > 0 ? (
        <div className={styles.toolbar} role="search" aria-label={t('dataTable.filters', '{caption} filters', { caption })}>
          {filters.map((f) => (
            <div key={f.key} className={styles.filterGroup}>
              <label className={styles.filterLabel} htmlFor={`${id}-filter-${f.key}`}>
                {f.label}
              </label>
              {f.type === 'select' ? (
                <select
                  id={`${id}-filter-${f.key}`}
                  className={styles.filterSelect}
                  value={filterValues[f.key] ?? ''}
                  onChange={(e) => onFilterChange(f.key, e.target.value)}
                >
                  <option value="">{t('dataTable.all', 'All')}</option>
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={`${id}-filter-${f.key}`}
                  type={f.type === 'date' ? 'date' : 'text'}
                  className={styles.filterInput}
                  placeholder={f.placeholder ?? t('dataTable.filterBy', 'Filter by {label}', { label: f.label.toLowerCase() })}
                  value={filterValues[f.key] ?? ''}
                  onChange={(e) => onFilterChange(f.key, e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                />
              )}
            </div>
          ))}
        </div>
      ) : null}

      <div className={styles.statusBar} aria-live="polite">
        <span className={styles.statusCount}>
          {isLoading
            ? t('dataTable.loading', 'Loading…')
            : error
              ? t('dataTable.error', 'Error')
              : t('dataTable.loaded', '{count, plural, one {# entry} other {# entries}} loaded', { count })}
        </span>
        <span className={styles.sortHint}>
          {sort
            ? sort.direction === 'asc'
              ? t('dataTable.sortedAscending', 'Sorted by {key} ascending', { key: sort.key })
              : t('dataTable.sortedDescending', 'Sorted by {key} descending', { key: sort.key })
            : sortableColumns.length > 0
              ? t('dataTable.notSorted', 'Not sorted')
              : ''}
        </span>
      </div>

      {/*
       * At narrow widths the table head is hidden (each cell carries its own
       * label instead), so sorting needs a separate, visible control. This is
       * display:none on wide screens; only one set of sort buttons is ever
       * exposed to assistive tech at a given breakpoint.
       */}
      {sortableColumns.length > 0 && (
        <div className={styles.stackedSortBar} role="group" aria-label={t('dataTable.sortOptions', '{caption} sort options', { caption })}>
          <span className={styles.stackedSortLabel}>{t('dataTable.sortBy', 'Sort by')}</span>
          {sortableColumns.map((col) => {
            const sortKey = col.sortKey ?? col.key;
            const isSorted = sort?.key === sortKey;
            return (
              <button
                key={col.key}
                type="button"
                className={`${styles.sortButton} ${isSorted ? styles.stackedSortActive : ''}`}
                onClick={() => handleSort(col)}
                aria-label={sortLabel(col.header, isSorted && sort.direction === 'asc')}
              >
                {col.header}
                <span className={styles.sortIcon} aria-hidden="true">
                  {isSorted ? (sort.direction === 'asc' ? '\u2191' : '\u2193') : '\u2195'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className={styles.tableWrapper} aria-busy={isLoading}>
        <table className={styles.table}>
          <caption className={styles.caption}>{caption}</caption>
          <thead>
            <tr>
              {columns.map((col) => {
                const sortKey = col.sortKey ?? col.key;
                const isSorted = sort?.key === sortKey;
                const ariaSort = isSorted
                  ? sort.direction === 'asc'
                    ? 'ascending'
                    : 'descending'
                  : 'none';
                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={ariaSort as 'ascending' | 'descending' | 'none'}
                    style={col.width ? { width: col.width } : undefined}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        className={styles.sortButton}
                        onClick={() => handleSort(col)}
                        aria-label={sortLabel(col.header, isSorted && sort.direction === 'asc')}
                      >
                        {col.header}
                        <span className={styles.sortIcon} aria-hidden="true">
                          {isSorted ? (sort.direction === 'asc' ? '\u2191' : '\u2193') : '\u2195'}
                        </span>
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {isLoading && rows.length === 0 ? (
              <tr>
                <td colSpan={colCount} className={styles.spinnerCell}>
                  <Spinner size={20} />
                  <span>{t('dataTable.loading', 'Loading…')}</span>
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={colCount} className={styles.errorCell}>
                  {error}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={colCount} className={styles.emptyCell}>
                  {t('dataTable.empty', 'No entries found.')}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={rowKey(row)}>
                  {columns.map((col) => (
                    <td key={col.key} data-label={col.header}>
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <nav className={styles.pagination} aria-label={t('dataTable.pages', '{caption} pages', { caption })}>
        <div className={styles.pagerButtons}>
          <button
            type="button"
            className={styles.sortButton}
            disabled={!hasPrev}
            onClick={onPrev}
            aria-label={t('dataTable.newerEntries', 'Newer entries')}
          >
            <span aria-hidden="true">←</span> {t('dataTable.newer', 'Newer')}
          </button>
          <button
            type="button"
            className={styles.sortButton}
            disabled={!hasNext}
            onClick={onNext}
            aria-label={t('dataTable.olderEntries', 'Older entries')}
          >
            {t('dataTable.older', 'Older')} <span aria-hidden="true">→</span>
          </button>
        </div>
        <span className={styles.pageInfo}>
          {hasPrev && hasNext
            ? t('dataTable.midPage', 'Mid-page')
            : hasPrev
              ? t('dataTable.oldestPage', 'Oldest page')
              : hasNext
                ? t('dataTable.newestPage', 'Newest page')
                : ''}
        </span>
      </nav>
    </div>
  );
}

// ─── useTableUrlState ────────────────────────────────────────────────────
// Syncs filter values, sort state, and cursor to the URL query string so
// filtered/sorted views are shareable and survive reload.

const MAX_FILTER_LENGTH = 200;
const FILTER_KEY_PATTERN = /^[a-zA-Z0-9_-]+$/;

interface UseTableUrlStateOptions {
  id: string;
  filters: FilterDefinition[];
  defaultSort?: SortState | null;
}

export interface TableUrlState {
  sort: SortState | null;
  filterValues: Record<string, string>;
  cursor: string | null;
  setSort: (sort: SortState | null) => void;
  setFilter: (key: string, value: string) => void;
  resetFilters: () => void;
  setCursor: (cursor: string | null) => void;
}

export function useTableUrlState({ id, filters, defaultSort = null }: UseTableUrlStateOptions): TableUrlState {
  const [searchParams, setSearchParams] = useSearchParams();

  const prefix = `${id}-`;

  const sort = useMemo((): SortState | null => {
    const key = searchParams.get(`${prefix}sort`) ?? (id ? searchParams.get('sort') : null);
    const dir = searchParams.get(`${prefix}dir`) ?? (id ? searchParams.get('dir') : null);
    if (key && (dir === 'asc' || dir === 'desc')) {
      if (FILTER_KEY_PATTERN.test(key)) return { key, direction: dir };
    }
    return defaultSort;
  }, [searchParams, prefix, defaultSort, id]);

  const filterValues = useMemo((): Record<string, string> => {
    const values: Record<string, string> = {};
    for (const f of filters) {
      const raw = searchParams.get(`${prefix}f-${f.key}`) ?? (id ? searchParams.get(f.key) : null);
      if (raw !== null && raw.length <= MAX_FILTER_LENGTH) {
        if (f.type === 'select') {
          const allowed = f.options?.some((o) => o.value === raw);
          if (allowed) values[f.key] = raw;
        } else {
          values[f.key] = raw;
        }
      }
    }
    return values;
  }, [searchParams, prefix, filters, id]);

  const cursor = useMemo((): string | null => {
    const raw = searchParams.get(`${prefix}cursor`) ?? (id ? searchParams.get('cursor') : null);
    if (raw && raw.length <= 500) return raw;
    return null;
  }, [searchParams, prefix, id]);

  const setSort = useCallback(
    (newSort: SortState | null) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete(`${prefix}sort`);
          next.delete(`${prefix}dir`);
          if (id) {
            next.delete('sort');
            next.delete('dir');
          }
          if (newSort) {
            next.set(`${prefix}sort`, newSort.key);
            next.set(`${prefix}dir`, newSort.direction);
          }
          // Sort change resets the cursor
          next.delete(`${prefix}cursor`);
          if (id) next.delete('cursor');
          return next;
        },
        { replace: false },
      );
    },
    [setSearchParams, prefix, id],
  );

  const setFilter = useCallback(
    (key: string, value: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value && value.length <= MAX_FILTER_LENGTH) {
            next.set(`${prefix}f-${key}`, value);
          } else {
            next.delete(`${prefix}f-${key}`);
          }
          if (id) next.delete(key);
          // Filter change resets the cursor
          next.delete(`${prefix}cursor`);
          if (id) next.delete('cursor');
          return next;
        },
        { replace: false },
      );
    },
    [setSearchParams, prefix, id],
  );

  const resetFilters = useCallback(() => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const f of filters) {
          next.delete(`${prefix}f-${f.key}`);
          if (id) next.delete(f.key);
        }
        next.delete(`${prefix}cursor`);
        if (id) next.delete('cursor');
        return next;
      },
      { replace: false },
    );
  }, [setSearchParams, prefix, filters, id]);

  const setCursor = useCallback(
    (newCursor: string | null) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (newCursor && newCursor.length <= 500) {
            next.set(`${prefix}cursor`, newCursor);
          } else {
            next.delete(`${prefix}cursor`);
          }
          if (id) next.delete('cursor');
          return next;
        },
        { replace: false },
      );
    },
    [setSearchParams, prefix, id],
  );

  return { sort, filterValues, cursor, setSort, setFilter, resetFilters, setCursor };
}
