import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DataTable,
  useTableUrlState,
  type ColumnDefinition,
  type FilterDefinition,
} from '../../../components/DataTable';
import { Button } from '../../../components/Button';
import { InlineError } from '../../../components/states/InlineError';
import { useTimeZone } from '../../../i18n/TimeZoneProvider';
import { formatDateTime } from '../../../i18n/time-zone';
import { useT } from '../../../i18n/useT';
import { useErrorMessage } from '../../../hooks/useErrorText';
import { ApiError } from '../../../services/api-client';
import { formatStroops } from '../../../services/payments-service';
import { transactionUrl } from '../explorer';
import { exportLedgerCsv } from '../ledger-csv';
import { useFacilityLedger } from '../hooks/useFacilityLedger';
import { useAuthStore } from '../../../store/auth-store';
import type {
  FacilityLedgerItem,
  FacilityLedgerStatus,
  FacilityLedgerTotals,
} from '../../../types/models';
import styles from './FacilityPayoutLedger.module.css';

interface FacilityPayoutLedgerProps {
  facilityId?: string;
}

const PAGE_SIZE = 50;

const LEDGER_STATUSES: FacilityLedgerStatus[] = [
  'created',
  'funding',
  'escrowed',
  'released',
  'refunded',
  'failed',
];

function statusClass(status: FacilityLedgerStatus): string {
  switch (status) {
    case 'released':
      return styles.statusReleased;
    case 'failed':
      return styles.statusFailed;
    case 'escrowed':
    case 'funding':
      return styles.statusHeld;
    default:
      return styles.statusRefunded;
  }
}

function hoursUntil(iso: string | null, now = Date.now()): number | null {
  if (!iso) return null;
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return null;
  return (at - now) / 3_600_000;
}

function totalFor(
  totals: FacilityLedgerTotals[],
  code: string,
  key: 'escrowed' | 'released' | 'refunded',
): string {
  return totals.find((total) => total.asset.code === code)?.[key] ?? '0';
}

function TotalCard({
  title,
  tone,
  totals,
  field,
  badge,
}: {
  title: string;
  tone: string;
  totals: FacilityLedgerTotals[];
  field: 'escrowed' | 'released' | 'refunded';
  badge?: string;
}) {
  const t = useT();

  return (
    <div className={`${styles.totalCard} ${tone}`}>
      <div className={styles.totalCardHeader}>
        <span className={styles.totalLabel}>{title}</span>
        {badge ? <span className={styles.approachingBadge}>{badge}</span> : null}
      </div>
      <div className={styles.assetBreakdown}>
        {totals.length === 0 ? (
          <div className={styles.assetRow}>
            <span className={styles.assetName}>
              {t('facilityPayments.totals.empty', 'No payments in this range')}
            </span>
          </div>
        ) : (
          totals.map((total) => (
            <div key={total.asset.code} className={styles.assetRow}>
              <span className={styles.assetName}>{total.asset.code}</span>
              <span
                className={styles.assetAmount}
                data-testid={`${field === 'escrowed' ? 'held' : field}-${total.asset.code.toLowerCase()}`}
              >
                {formatStroops(totalFor(totals, total.asset.code, field), total.asset.code)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function FacilityPayoutLedger({ facilityId = 'fac-main' }: FacilityPayoutLedgerProps) {
  const t = useT();
  const errorMessage = useErrorMessage();
  const { timeZone } = useTimeZone();
  const statusLabel = (status: FacilityLedgerStatus): string => {
    switch (status) {
      case 'created':
        return t('facilityPayments.status.created', 'Unfunded');
      case 'funding':
        return t('facilityPayments.status.funding', 'Funding');
      case 'escrowed':
        return t('facilityPayments.status.escrowed', 'Held in escrow');
      case 'released':
        return t('facilityPayments.status.released', 'Released to facility');
      case 'refunded':
        return t('facilityPayments.status.refunded', 'Refunded to patient');
      case 'failed':
        return t('facilityPayments.status.failed', 'Failed');
      default:
        return status;
    }
  };
  const ledgerFilters: FilterDefinition[] = [
    {
      key: 'status',
      label: t('facilityPayments.filter.status', 'Status'),
      type: 'select',
      options: LEDGER_STATUSES.map((status) => ({
        value: status,
        label: statusLabel(status),
      })),
    },
    { key: 'from', label: t('facilityPayments.filter.from', 'From'), type: 'date' },
    { key: 'to', label: t('facilityPayments.filter.to', 'To'), type: 'date' },
  ];
  const { filterValues, setFilter, resetFilters, cursor, setCursor } = useTableUrlState({
    id: 'ledger',
    filters: ledgerFilters,
  });

  // Cursor trail for the "Newer" button. The cursor itself lives in the URL
  // (useTableUrlState), and a filter change clears both.
  const [trail, setTrail] = useState<(string | null)[]>([]);
  const filterSignature = [filterValues.status, filterValues.from, filterValues.to].join('|');

  useEffect(() => {
    setTrail([]);
  }, [filterSignature]);

  const filters = useMemo(
    () => ({
      status: filterValues.status || undefined,
      from: filterValues.from || undefined,
      to: filterValues.to || undefined,
      cursor: cursor ?? undefined,
      limit: PAGE_SIZE,
    }),
    [filterValues.status, filterValues.from, filterValues.to, cursor],
  );

  const { data, isLoading, error, refetch } = useFacilityLedger(facilityId, filters);
  const items = data?.items ?? [];
  const totals = data?.totals ?? [];

  // CSV export (issues #278, #524): the whole filtered ledger, not just this
  // page. The server builds the file; its size is unknown until it arrives,
  // so progress is indeterminate. Only an older backend without the CSV route
  // falls back to paging here, which can count rows as they load. Either way
  // nothing is downloaded until the whole file is in, so a cancelled or
  // failed export can never leave a partial file that looks complete.
  const accessToken = useAuthStore((state) => state.accessToken);
  const [exporting, setExporting] = useState(false);
  const [exportedRows, setExportedRows] = useState(0);
  const [exportPaging, setExportPaging] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportController = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => exportController.current?.abort();
  }, []);

  const startExport = async () => {
    if (!accessToken || exporting) return;
    const controller = new AbortController();
    exportController.current = controller;
    setExporting(true);
    setExportedRows(0);
    setExportPaging(false);
    setExportError(null);
    try {
      await exportLedgerCsv(
        accessToken,
        { status: filterValues.status || undefined, from: filterValues.from || undefined, to: filterValues.to || undefined },
        {
          signal: controller.signal,
          onFallback: () => {
            if (!controller.signal.aborted) setExportPaging(true);
          },
          onProgress: (count) => {
            if (!controller.signal.aborted) setExportedRows(count);
          },
        },
      );
    } catch {
      // A cancel is a normal outcome, not a failure to report.
      if (!controller.signal.aborted) {
        setExportError(
          t(
            'facilityPayments.export.failed',
            'The CSV export failed and nothing was downloaded. Try again.',
          ),
        );
      }
    } finally {
      if (exportController.current === controller) exportController.current = null;
      setExporting(false);
    }
  };

  const cancelExport = () => exportController.current?.abort();

  const invalidCursor = error instanceof ApiError && error.code === 'INVALID_CURSOR';

  // A cursor from a previous filter selection (e.g. a bookmarked URL) is no
  // longer valid. Reset to the newest page rather than showing an error the
  // admin cannot act on.
  useEffect(() => {
    if (!invalidCursor || !cursor) return;
    setTrail([]);
    setCursor(null);
  }, [invalidCursor, cursor, setCursor]);

  const hasActiveFilters = Boolean(filterValues.status || filterValues.from || filterValues.to);
  const hasApproachingDeadline = items.some((item) => {
    const hours = hoursUntil(item.refundAfter);
    return item.status === 'escrowed' && hours !== null && hours >= 0 && hours < 48;
  });

  const goNext = () => {
    const next = data?.nextCursor;
    if (!next) return;
    setTrail((previous) => [...previous, cursor]);
    setCursor(next);
  };

  const goPrev = () => {
    if (trail.length === 0) return;
    const previous = trail[trail.length - 1];
    setTrail((previousTrail) => previousTrail.slice(0, -1));
    setCursor(previous);
  };

  const columns: ColumnDefinition<FacilityLedgerItem>[] = [
    {
      key: 'order',
      header: t('facilityPayments.column.order', 'Order'),
      render: (item) => (
        <div>
          <div className={styles.orderTitle}>
            {item.orderType === 'prescription'
              ? t('facilityPayments.orderType.prescription', 'Prescription')
              : t('facilityPayments.orderType.labOrder', 'Lab order')}
          </div>
          <div className={styles.orderMeta}>
            {t('facilityPayments.orderReferenceLabel', 'Order')} <code>{item.orderId}</code>
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: t('facilityPayments.column.status', 'Status'),
      render: (item) => (
        <span className={`${styles.statusPill} ${statusClass(item.status)}`}>
          {statusLabel(item.status)}
        </span>
      ),
    },
    {
      key: 'amount',
      header: t('facilityPayments.column.amount', 'Amount'),
      render: (item) => (
        <span className={styles.amount}>{formatStroops(item.amount, item.assetCode)}</span>
      ),
    },
    {
      key: 'escrow',
      header: t('facilityPayments.column.escrow', 'Escrow'),
      render: (item) => (
        <div className={styles.escrowCell}>
          <span>
            {item.escrowId
              ? t('facilityPayments.escrowId', 'Escrow {escrowId}', { escrowId: item.escrowId })
              : t('facilityPayments.notFunded', 'Not funded')}
          </span>
          {item.status === 'escrowed' && item.refundAfter ? (
            <span className={styles.termsText}>
              {t('facilityPayments.refundableAfter', 'Refundable after {date}', {
                date: formatDateTime(item.refundAfter, timeZone),
              })}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'transaction',
      header: t('facilityPayments.column.transaction', 'Transaction'),
      render: (item) =>
        item.stellarTxHash ? (
          <a
            href={transactionUrl(item.stellarTxHash) ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.explorerLink}
            title={t(
              'facilityPayments.transaction.title',
              'View this transaction on Stellar Expert',
            )}
          >
            {t('facilityPayments.transaction.view', 'View transaction ↗')}
          </a>
        ) : (
          <span className={styles.mutedCell}>—</span>
        ),
    },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>
            {t('facilityPayments.title', 'Facility payout ledger')}
          </h1>
          <p className={styles.subtitle}>
            {t(
              'facilityPayments.subtitle',
              'Every escrow payment routed to this facility, with the lifecycle totals for the selected range. Only order references are shown — patient details stay out of the payout ledger.',
            )}
          </p>
        </div>
        <div className={styles.exportGroup}>
          {exporting ? (
            <Button variant="secondary" size="small" onClick={cancelExport}>
              {t('facilityPayments.export.cancel', 'Cancel export')}
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="small"
              onClick={() => void startExport()}
              disabled={isLoading || !accessToken}
              // WCAG 2.5.3: the accessible name must contain the visible
              // label ("Export CSV"), so a screen reader and a sighted user
              // asking for the same button get the same words.
              aria-label={t(
                'facilityPayments.export.ariaLabel',
                'Export CSV of the filtered payout ledger',
              )}
            >
              {t('facilityPayments.export.action', 'Export CSV')}
            </Button>
          )}
        </div>
      </div>

      {exporting ? (
        <p className={styles.exportStatus} role="status" aria-live="polite">
          {exportPaging
            ? t(
                'facilityPayments.export.paging',
                'Exporting every page of this filter… {count, plural, one {# row loaded} other {# rows loaded}}',
                { count: exportedRows },
              )
            : t('facilityPayments.export.preparing', 'Preparing your file…')}
        </p>
      ) : null}

      {exportError ? (
        <p className={styles.exportError} role="alert">
          {exportError}
        </p>
      ) : null}

      <div className={styles.threatNotice} role="note">
        <strong>{t('facilityPayments.heldFunds.title', 'Held funds')}:</strong>{' '}
        {t(
          'facilityPayments.heldFunds.body',
          "payments stay in escrow until docforum-core's release rule for the order is met. Fulfil orders before the refund deadline shown against each escrow.",
        )}
      </div>

      {data ? (
        <div
          className={styles.totalsGrid}
          aria-label={t('facilityPayments.totals.ariaLabel', 'Payout totals for the selected range')}
        >
          <TotalCard
            title={t('facilityPayments.totals.held', 'Held in escrow')}
            tone={styles.totalCardHeld}
            totals={totals}
            field="escrowed"
            badge={
              hasApproachingDeadline
                ? t('facilityPayments.totals.deadlineBadge', '⚠️ Deadline within 48h')
                : undefined
            }
          />
          <TotalCard
            title={t('facilityPayments.totals.released', 'Released to facility')}
            tone={styles.totalCardReleased}
            totals={totals}
            field="released"
          />
          <TotalCard
            title={t('facilityPayments.totals.refunded', 'Refunded to patient')}
            tone={styles.totalCardRefunded}
            totals={totals}
            field="refunded"
          />
        </div>
      ) : null}

      {invalidCursor ? (
        <p className={styles.staleNote} role="status">
          {t(
            'facilityPayments.invalidCursor',
            'That page is no longer valid for these filters. Showing the newest page instead.',
          )}
        </p>
      ) : null}

      {error && !invalidCursor ? (
        <InlineError
          title={t('facilityPayments.loadError', "The payout ledger couldn't be loaded")}
          message={
            errorMessage(error) ??
            t('facilityPayments.loadErrorFallback', 'Something went wrong. Try again.')
          }
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <DataTable
            id="ledger"
            caption={t('facilityPayments.title', 'Facility payout ledger')}
            columns={columns}
            filters={ledgerFilters}
            rows={items}
            rowKey={(item) => item.id}
            isLoading={isLoading}
            sort={null}
            onSortChange={() => undefined}
            filterValues={filterValues}
            onFilterChange={setFilter}
            hasPrev={trail.length > 0}
            hasNext={Boolean(data?.nextCursor)}
            onPrev={goPrev}
            onNext={goNext}
            totalLoaded={items.length}
          />
          {hasActiveFilters ? (
            <div>
              <Button variant="secondary" size="small" onClick={resetFilters}>
                {t('facilityPayments.clearFilters', 'Clear filters')}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
