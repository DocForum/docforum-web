import { useRef } from 'react';
import { PrintLayout, usePrint } from '../../../components/PrintLayout';
import { Button } from '../../../components/Button';
import type { DataExport } from '../../../types/models';
import { ZonedTime } from '../../../i18n/components/ZonedTime';
import { useT } from '../../../i18n/useT';

interface Props {
  exportData: DataExport;
}

function formatBytes(bytes?: number | null): string {
  if (!bytes) return 'Unknown size';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}


/** Printable + PDF-exportable data export summary.  Patients can bring
 *  a printed summary to other providers as proof of their data export. */
export function DataExportSummaryDocument({ exportData }: Props) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const { onPrint, onExportPdf, isExporting, exportError } = usePrint();

  return (
    <div>
      <div className="noPrint" style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)' }}>
        <Button variant="secondary" onClick={onPrint} disabled={isExporting}>
          {t('account.dataExport.printSummary', 'Print summary')}
        </Button>
        <Button variant="secondary" onClick={() => ref.current && onExportPdf(ref.current, `export-summary-${exportData.id}.pdf`)} loading={isExporting}>
          {isExporting ? t('account.dataExport.generatingPdf', 'Generating…') : t('account.dataExport.exportPdf', 'Export as PDF')}
        </Button>
      </div>
      {exportError && <p role="alert" style={{ color: 'var(--color-danger)', fontSize: 'var(--text-sm)' }}>{exportError}</p>}

      <div ref={ref} aria-hidden="true">
        <PrintLayout title={t('account.dataExport.documentTitle', 'Export summary')}>
          <dl style={{ display: 'grid', gap: 'var(--space-2)', margin: 0 }}>
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <dt style={{ fontWeight: 600, minWidth: '8rem' }}>Export ID</dt>
              <dd style={{ margin: 0, fontFamily: 'monospace' }}>{exportData.id}</dd>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <dt style={{ fontWeight: 600, minWidth: '8rem' }}>Status</dt>
              <dd style={{ margin: 0 }}>{exportData.status}</dd>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <dt style={{ fontWeight: 600, minWidth: '8rem' }}>Requested</dt>
              <dd style={{ margin: 0 }}><ZonedTime value={exportData.createdAt} /></dd>
            </div>
            {exportData.generatedAt ? (
              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                <dt style={{ fontWeight: 600, minWidth: '8rem' }}>Ready</dt>
                <dd style={{ margin: 0 }}><ZonedTime value={exportData.generatedAt} /></dd>
              </div>
            ) : null}
            {exportData.expiresAt ? (
              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                <dt style={{ fontWeight: 600, minWidth: '8rem' }}>Expires</dt>
                <dd style={{ margin: 0 }}><ZonedTime value={exportData.expiresAt} /></dd>
              </div>
            ) : null}
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <dt style={{ fontWeight: 600, minWidth: '8rem' }}>File size</dt>
              <dd style={{ margin: 0 }}>{formatBytes(exportData.sizeBytes)}</dd>
            </div>
          </dl>

          <p style={{ marginTop: 'var(--space-4)', paddingTop: 'var(--space-3)', borderTop: '1px solid #ccc', fontSize: 'var(--text-sm)', color: '#555' }}>
            This summary confirms that a personal data export was requested and processed through the DocForum
            Health Platform. The full data bundle is available for download as a JSON file (FHIR-compatible)
            for 24 hours after it becomes ready.
          </p>
        </PrintLayout>
      </div>
    </div>
  );
}
