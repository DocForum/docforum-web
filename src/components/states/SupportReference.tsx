import { useRef, useState } from 'react';
import styles from './SupportReference.module.css';

export interface SupportReferenceProps {
  /** Full request id. The first 8 characters are shown; the copy button
   * copies the full id. */
  reference: string;
  /** Builds the visible label from the short reference. */
  formatLabel?: (short: string) => string;
}

/**
 * A short, copyable support reference for server errors (issue #472).
 * Shows the first 8 characters of the request id and copies the full id.
 * Without the Clipboard API it selects the reference text instead.
 */
export function SupportReference({ reference, formatLabel }: SupportReferenceProps) {
  const [status, setStatus] = useState('');
  const copyTargetRef = useRef<HTMLInputElement>(null);
  const short = reference.slice(0, 8);
  const label = formatLabel ? formatLabel(short) : `Reference: ${short}`;

  const selectFullReference = () => {
    const target = copyTargetRef.current;
    if (!target) return;
    target.focus();
    target.select();
    target.setSelectionRange(0, target.value.length);
    setStatus('Reference selected. Press Ctrl+C to copy.');
  };

  const handleCopy = async () => {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(reference);
        setStatus('Copied');
        return;
      } catch {
        // Permission denied or insecure context: select the full id instead.
      }
    }
    selectFullReference();
  };

  return (
    <span className={styles.reference}>
      <span className={styles.label}>{label}</span>
      <button
        type="button"
        className={styles.copy}
        aria-label="Copy support reference"
        onClick={() => void handleCopy()}
      >
        Copy
      </button>
      <span role="status" aria-live="polite" className={styles.copied}>
        {status}
      </span>
      <input
        ref={copyTargetRef}
        className={styles.copyTarget}
        type="text"
        aria-label="Full support reference"
        readOnly
        tabIndex={-1}
        value={reference}
      />
    </span>
  );
}
