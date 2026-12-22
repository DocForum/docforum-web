import { useRef } from 'react';
import { PrintLayout, usePrint } from '../../../components/PrintLayout';
import { amountLabel } from '../stroops';
import { formatDay, orderTypeLabel, refundDeadlineCopy, statusCopy, statusLabel } from '../status';
import { transactionUrl } from '../explorer';
import type { PaymentHistoryEntry } from '../../../types/models';
import { Button } from '../../../components/Button';
import { useFormatters } from '../../../i18n/formatters';
import { useT } from '../../../i18n/useT';

interface Props {
  entry: PaymentHistoryEntry;
  now: Date;
}

/** Printable + PDF-exportable payment receipt, wrapped in PrintLayout.
 *  Reuses the same data shape as the on-screen PaymentReceipt component. */
export function PaymentReceiptDocument({ entry, now }: Props) {
  const t = useT();
  const { date: formatDate } = useFormatters();
  const ref = useRef<HTMLDivElement>(null);
  const { onPrint, onExportPdf, isExporting, exportError } = usePrint();

  const txLink = transactionUrl(entry.stellarTxHash);
  const refund = refundDeadlineCopy(entry.refundDeadlineAt, now, t, formatDate);

  return (
    <div>
      <div className="noPrint" style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)' }}>
        <Button variant="secondary" onClick={onPrint} disabled={isExporting}>
          {t('payments.detail.print', 'Print receipt')}
        </Button>
        <Button variant="secondary" onClick={() => ref.current && onExportPdf(ref.current, `receipt-${entry.id}.pdf`)} loading={isExporting}>
          {isExporting
            ? t('payments.receipt.generatingPdf', 'Generating…')
            : t('payments.receipt.exportPdf', 'Export as PDF')}
        </Button>
      </div>
      {exportError && <p role="alert" style={{ color: 'var(--color-danger)', fontSize: 'var(--text-sm)' }}>{exportError}</p>}

      <div ref={ref} aria-hidden="true">
        <PrintLayout title={t('payments.receipt.title', 'Payment receipt')}>
          <dl style={{ display: 'grid', gap: 'var(--space-2)', margin: 0 }}>
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <dt style={{ fontWeight: 600, minWidth: '8rem' }}>{t('payments.receipt.paidOn', 'Paid on')}</dt>
              <dd style={{ margin: 0 }}>{formatDay(entry.createdAt, formatDate)}</dd>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <dt style={{ fontWeight: 600, minWidth: '8rem' }}>{t('payments.receipt.for', 'For')}</dt>
              <dd style={{ margin: 0 }}>{orderTypeLabel(entry.orderType, t)}</dd>
            </div>
            {entry.facilityName ? (
              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                <dt style={{ fontWeight: 600, minWidth: '8rem' }}>{t('payments.receipt.facility', 'Facility')}</dt>
                <dd style={{ margin: 0 }}>{entry.facilityName}</dd>
              </div>
            ) : null}
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <dt style={{ fontWeight: 600, minWidth: '8rem' }}>{t('payments.receipt.amount', 'Amount')}</dt>
              <dd style={{ margin: 0, fontWeight: 700 }}>{amountLabel(entry.amountStroops)}</dd>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <dt style={{ fontWeight: 600, minWidth: '8rem' }}>{t('payments.receipt.status', 'Status')}</dt>
              <dd style={{ margin: 0 }}>{statusLabel(entry.status, t)}</dd>
            </div>
            {refund ? (
              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                <dt style={{ fontWeight: 600, minWidth: '8rem' }}>{t('payments.receipt.refundWindow', 'Refund window')}</dt>
                <dd style={{ margin: 0 }}>{refund}</dd>
              </div>
            ) : null}
            {entry.stellarTxHash ? (
              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                <dt style={{ fontWeight: 600, minWidth: '8rem' }}>{t('payments.receipt.transactionHash', 'Transaction hash')}</dt>
                <dd style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.85em', wordBreak: 'break-all' }}>{entry.stellarTxHash}</dd>
              </div>
            ) : null}
            {entry.sorobanContractId ? (
              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                <dt style={{ fontWeight: 600, minWidth: '8rem' }}>{t('payments.receipt.escrowContract', 'Escrow contract')}</dt>
                <dd style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.85em', wordBreak: 'break-all' }}>{entry.sorobanContractId}</dd>
              </div>
            ) : null}
          </dl>

          {entry.stellarTxHash && (
            <div className="qrPlaceholder" style={{ marginTop: 'var(--space-4)', textAlign: 'center' }}>
              <p style={{ fontSize: 'var(--text-sm)', color: '#555', marginBottom: 'var(--space-1)' }}>
                {t('payments.receipt.verifyStellarExpert', 'Verify on Stellar Expert:')}
              </p>
              <p style={{ fontFamily: 'monospace', fontSize: '0.8em', wordBreak: 'break-all' }}>
                {txLink ?? entry.stellarTxHash}
              </p>
            </div>
          )}

          <p style={{ marginTop: 'var(--space-4)', paddingTop: 'var(--space-3)', borderTop: '1px solid #ccc', fontSize: 'var(--text-sm)', color: '#555' }}>
            {statusCopy(entry.status, t)}
          </p>
        </PrintLayout>
      </div>
    </div>
  );
}
