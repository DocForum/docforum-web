import { useMemo } from 'react';
import { Combobox, type ComboboxOption } from '../../../components/Combobox';
import { MIN_MEDICATION_QUERY_LENGTH, useMedicationSearch } from '../hooks/useMedicationSearch';
import styles from './ConsultationOutcomePanel.module.css';

const UNLISTED_OPTION_ID = 'unlisted';

/** What the doctor committed to: nothing yet, a vocabulary entry, or their
 * own words. Typing alone never commits. */
export type MedicationChoice =
  | { kind: 'none' }
  | { kind: 'catalogue'; medicationId: string }
  | { kind: 'unlisted' };

export interface MedicationValue {
  text: string;
  choice: MedicationChoice;
}

export const EMPTY_MEDICATION: MedicationValue = { text: '', choice: { kind: 'none' } };

interface MedicationFieldProps {
  /** Unique per row ("Medication 2"), so each combobox has its own name. */
  label: string;
  value: MedicationValue;
  onChange: (value: MedicationValue) => void;
}

/** Medication autocomplete over core's vocabulary, with an explicit way out
 * for a drug that isn't in it (issue #426). */
export function MedicationField({ label, value, onChange }: MedicationFieldProps) {
  const { text, choice } = value;
  const typed = text.trim();
  // Once something is chosen the text is a name, not a query.
  const { medications, isSearching, isError } = useMedicationSearch(
    choice.kind === 'none' ? text : '',
  );

  const options = useMemo<ComboboxOption[]>(() => {
    if (choice.kind !== 'none' || isSearching || typed.length < MIN_MEDICATION_QUERY_LENGTH) {
      return [];
    }
    const matches = (medications ?? []).map((medication) => ({
      id: medication.id,
      label: medication.displayName,
      hint: `${medication.strength} · ${medication.form}`,
    }));
    let reason = 'Sent as you typed it';
    if (isError) reason = 'The medication list couldn’t be searched';
    else if (matches.length === 0) reason = 'Nothing in the list matches';
    return [
      ...matches,
      {
        id: UNLISTED_OPTION_ID,
        label: 'Use an unlisted medication',
        hint: `${reason}. The pharmacist will be asked to review it.`,
      },
    ];
  }, [choice.kind, isError, isSearching, medications, typed]);

  function handleSelect(optionId: string | null) {
    if (optionId === null) {
      onChange(EMPTY_MEDICATION);
    } else if (optionId === UNLISTED_OPTION_ID) {
      onChange({ text: typed, choice: { kind: 'unlisted' } });
    } else {
      const picked = medications?.find((medication) => medication.id === optionId);
      if (!picked) return;
      onChange({
        text: picked.displayName,
        choice: { kind: 'catalogue', medicationId: picked.id },
      });
    }
  }

  let selectedOptionId = '';
  if (choice.kind === 'catalogue') selectedOptionId = choice.medicationId;
  if (choice.kind === 'unlisted') selectedOptionId = UNLISTED_OPTION_ID;

  return (
    <div className={styles.field}>
      <Combobox
        id="medication"
        label={label}
        selectedOptionId={selectedOptionId}
        inputValue={text}
        // Editing the name drops the choice, so an id can never be sent with
        // text it doesn't belong to.
        onInputChange={(next) => onChange({ text: next, choice: { kind: 'none' } })}
        onSelect={handleSelect}
        options={options}
        loading={isSearching}
        emptyMessage=""
        placeholder="e.g. amoxicillin"
        helpText="Search by generic name, then pick from the list."
      />
      {choice.kind === 'unlisted' && (
        <p className={styles.reviewNote} role="status">
          Not in the medication list. This item will be flagged for the pharmacist to review.
        </p>
      )}
    </div>
  );
}
