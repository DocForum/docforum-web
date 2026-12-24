import { useRef, type KeyboardEvent } from 'react';
import { useT } from '../../../i18n/useT';
import type { AvailabilityFilter as AvailabilityFilterValue } from '../../../types/models';
import { AVAILABILITY_OPTIONS } from '../search-params';
import styles from './DoctorSearch.module.css';

interface AvailabilityFilterProps {
  value: AvailabilityFilterValue;
  onChange: (value: AvailabilityFilterValue) => void;
}

/** Filter values are API identifiers: each one has its own static label call. */
function availabilityLabel(value: AvailabilityFilterValue, t: ReturnType<typeof useT>): string {
  switch (value) {
    case 'any':
      return t('search.availability.any', 'Any time');
    case 'week':
      return t('search.availability.week', 'This week');
    case 'today':
      return t('search.availability.today', 'Today');
  }
}

/**
 * Availability filter, combining with the symptom selection. Same
 * tab-as-filter treatment as the facility finder's type tabs — a small,
 * fully keyboard-operable set of toggles rather than a dropdown.
 */
export function AvailabilityFilter({ value, onChange }: AvailabilityFilterProps) {
  const t = useT();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % AVAILABILITY_OPTIONS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + AVAILABILITY_OPTIONS.length) % AVAILABILITY_OPTIONS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = AVAILABILITY_OPTIONS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextOption = AVAILABILITY_OPTIONS[nextIndex];
    onChange(nextOption);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div className={styles.availabilityFilter}>
      <span id="availability-filter-label" className={styles.filterLabel}>
        {t('search.availability.label', 'Availability')}
      </span>
      <div role="tablist" aria-labelledby="availability-filter-label" className={styles.filterTabs}>
        {AVAILABILITY_OPTIONS.map((option, index) => (
          <button
            key={option}
            ref={(node) => {
              tabRefs.current[index] = node;
            }}
            type="button"
            role="tab"
            aria-selected={value === option}
            tabIndex={value === option ? 0 : -1}
            className={`${styles.tabButton} ${value === option ? styles.tabActive : ''}`}
            onClick={() => onChange(option)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {availabilityLabel(option, t)}
          </button>
        ))}
      </div>
    </div>
  );
}
