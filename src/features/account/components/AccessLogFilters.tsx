import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '../../../components/Button';
import { DatePicker } from '../../../components/DatePicker';
import { FILTER_OPTIONS, filterOptionLabel } from '../copy';
import type { AccessLogFilters } from '../../../services/access-log-service';
import type { AccessRecordType } from '../../../types/models';
import { useT } from '../../../i18n/useT';
import styles from './AccessLogFilters.module.css';

interface Props {
  onApply: (filters: AccessLogFilters) => void;
  busy: boolean;
}

const ANY_TYPE = '';

export function AccessLogFiltersForm({ onApply, busy }: Props) {
  const t = useT();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [recordType, setRecordType] = useState<AccessRecordType | typeof ANY_TYPE>(ANY_TYPE);
  const [rangeError, setRangeError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // A reversed range is a request that can only ever return nothing, so it
    // is corrected here rather than sent and reported as an empty log.
    if (from && to && new Date(from) > new Date(to)) {
      setRangeError(t('accessLog.filters.reversedRange', 'The first date must be before the second.'));
      return;
    }
    setRangeError(null);
    onApply({ from: from || undefined, to: to || undefined, recordType: recordType || undefined });
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <DatePicker
        label={t('accessLog.filters.from', 'From')}
        value={from}
        onChange={setFrom}
        max={to || undefined}
      />
      <DatePicker
        label={t('accessLog.filters.to', 'To')}
        value={to}
        onChange={setTo}
        min={from || undefined}
      />

      <div className={styles.field}>
        <label className={styles.label} htmlFor="access-log-type">
          {t('accessLog.filters.type', 'Type')}
        </label>
        <select
          id="access-log-type"
          className={styles.select}
          value={recordType}
          onChange={(event) => setRecordType(event.target.value as AccessRecordType | typeof ANY_TYPE)}
        >
          <option value={ANY_TYPE}>{t('accessLog.filters.everything', 'Everything')}</option>
          {FILTER_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {filterOptionLabel(option.value, t)}
            </option>
          ))}
        </select>
      </div>

      <Button type="submit" loading={busy}>
        {t('accessLog.filters.apply', 'Apply')}
      </Button>

      {rangeError && (
        <p className={styles.rangeError} role="alert">
          {rangeError}
        </p>
      )}
    </form>
  );
}
