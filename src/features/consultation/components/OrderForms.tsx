import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../../components/Button';
import { TextField } from '../../../components/TextField';
import { ApiError } from '../../../services/api-client';
import type {
  IssuedLabOrder,
  IssuedPrescription,
  LabOrderUrgency,
  PrescriptionItemInput,
} from '../../../types/models';
import { useEligibleFacilities, useIssueLabOrder, useIssuePrescription } from '../hooks/useConsultationOrders';
import { useOrderPrice, type OrderPrice } from '../hooks/useOrderPrice';
import { amountLabel } from '../../payments/stroops';
import { useErrorText } from '../../../hooks/useErrorText';
import { EMPTY_MEDICATION, MedicationField, type MedicationValue } from './MedicationField';
import { useT } from '../../../i18n/useT';
import styles from './ConsultationOutcomePanel.module.css';
import { paths } from '../../../routes/paths';

export interface OrderFormProps {
  consultationId: string;
  onIssued: (order: IssuedPrescription | IssuedLabOrder) => void;
}

/** The price went away between loading the list and submitting the order. */
function isPriceGoneError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    (error.code === 'PRICE_ON_REQUEST' || error.code === 'ITEM_RETIRED')
  );
}

/** A 403 here is docforum-core's verified-doctor gate, not a permission bug. */
export function OrderErrorAlert({ error }: { error: unknown }) {
  const t = useT();
  const errorText = useErrorText();
  if (!error) return null;

  if (isPriceGoneError(error)) {
    return (
      <div className={styles.alert} role="alert">
        <p className={styles.alertTitle}>
          {t('consultation.order.priceGone.title', 'That item no longer has a published price')}
        </p>
        <p>
          {error.code === 'ITEM_RETIRED'
            ? t('consultation.order.priceGone.retired', 'The facility has stopped offering it.')
            : errorText(error)?.message}
        </p>
        <p>
          {t(
            'consultation.order.priceGone.body',
            'This order wasn’t issued. Pick another item or enter a manual price.',
          )}
        </p>
      </div>
    );
  }

  const isForbidden = error instanceof ApiError && error.status === 403;
  const message = error instanceof Error
    ? error.message
    : t('consultation.order.error.generic', 'The order could not be issued.');

  if (isForbidden) {
    return (
      <div className={styles.alert} role="alert">
        <p className={styles.alertTitle}>
          {t('consultation.order.error.title', 'Orders need a verified doctor profile')}
        </p>
        <p>
          {t(
            'consultation.order.error.body',
            'docforum-core rejected this order because this account isn’t verified to prescribe yet. Check your verification status before trying again.',
          )}
        </p>
        <Link className={styles.alertLink} to={paths.doctor.verification}>
          {t('consultation.order.error.checkStatus', 'Check verification status')}
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.alert} role="alert">
      {message}
    </div>
  );
}

function useFacilityOptions(type: 'lab' | 'pharmacy') {
  const query = useEligibleFacilities(type);
  const facilities = query.data ?? [];
  return {
    facilities,
    isLoading: query.isLoading,
    failed: query.isError,
  };
}

function FacilityField({
  type,
  value,
  onChange,
  onBlur,
}: {
  type: 'lab' | 'pharmacy';
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
}) {
  const t = useT();
  const id = useId();
  const { facilities, isLoading, failed } = useFacilityOptions(type);

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {t(
          'consultation.order.facility.label',
          '{type, select, pharmacy {Dispensing pharmacy} other {Fulfilling lab}}',
          { type },
        )}
      </label>
      <select
        id={id}
        className={styles.select}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        required
        disabled={isLoading}
      >
        <option value="">
          {isLoading
            ? t(
                'consultation.order.facility.loading',
                '{type, select, pharmacy {Loading pharmacy options…} other {Loading lab options…}}',
                { type },
              )
            : t(
                'consultation.order.facility.choose',
                '{type, select, pharmacy {Choose a pharmacy} other {Choose a lab}}',
                { type },
              )}
        </option>
        {facilities.map((facility) => (
          <option key={facility.id} value={facility.id}>
            {facility.priceOnRequest
              ? t('consultation.order.facility.priceOnRequest', '{name} — price on request', {
                  name: facility.name,
                })
              : facility.name}
          </option>
        ))}
      </select>
      {failed && (
        <p className={styles.hint} role="status">
          {t(
            'consultation.order.facility.loadFailed',
            '{type, select, pharmacy {Couldn’t load qualified pharmacy facilities. Pick one from the list once the connection recovers.} other {Couldn’t load qualified lab facilities. Pick one from the list once the connection recovers.}}',
            { type },
          )}
        </p>
      )}
      {!isLoading && !failed && facilities.length === 0 && (
        <p className={styles.hint}>
          {t(
            'consultation.order.facility.none',
            '{type, select, pharmacy {No pharmacy facility is qualified for this order kind yet.} other {No lab facility is qualified for this order kind yet.}}',
            { type },
          )}
        </p>
      )}
    </div>
  );
}

/**
 * docforum-core takes exactly ONE of `catalogItemCode` (the facility's
 * published price) or `amountStroops` (a manual price), never both.
 */
function PriceFields({
  price,
  facilityId,
  noun,
}: {
  price: OrderPrice;
  facilityId: string;
  noun: 'pharmacy' | 'lab';
}) {
  const t = useT();
  const groupName = useId();
  const itemId = useId();

  let placeholder = t('consultation.price.chooseItem', 'Choose an item');
  if (!facilityId) {
    placeholder = t(
      'consultation.price.chooseFacilityFirst',
      '{type, select, pharmacy {Choose a pharmacy first} other {Choose a lab first}}',
      { type: noun },
    );
  } else if (price.isLoading) placeholder = t('consultation.price.loading', 'Loading prices…');

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>{t('consultation.price.legend', 'Price')}</legend>
      <div className={styles.radioRow}>
        <label className={styles.radio}>
          <input
            type="radio"
            name={groupName}
            checked={price.mode === 'catalog'}
            disabled={price.hasNoPrices}
            onChange={() => price.setMode('catalog')}
          />
          {t('consultation.price.catalogMode', 'Facility price list')}
        </label>
        <label className={styles.radio}>
          <input
            type="radio"
            name={groupName}
            checked={price.mode === 'manual'}
            onChange={() => price.setMode('manual')}
          />
          {t('consultation.price.manualMode', 'Manual price')}
        </label>
      </div>

      {price.hasNoPrices && (
        <p className={styles.hint} role="status">
          {t(
            'consultation.price.none',
            '{type, select, pharmacy {This pharmacy has no published prices, enter an amount.} other {This lab has no published prices, enter an amount.}}',
            { type: noun },
          )}
        </p>
      )}

      {price.mode === 'catalog' ? (
        <div className={styles.field}>
          <label htmlFor={itemId} className={styles.label}>
            {t('consultation.price.itemLabel', 'Price list item')}
          </label>
          <select
            id={itemId}
            className={styles.select}
            value={price.catalogItemCode}
            onChange={(event) => price.setCatalogItemCode(event.target.value)}
            disabled={!facilityId || price.isLoading || price.isError}
          >
            <option value="">{placeholder}</option>
            {price.options.map((option) => (
              <option
                key={option.code}
                value={option.code}
                disabled={option.amountStroops === null}
              >
                {option.name} —{' '}
                {option.amountStroops === null
                  ? t('consultation.price.onRequest', 'price on request')
                  : amountLabel(option.amountStroops)}
              </option>
            ))}
          </select>
          {price.isError && (
            <div className={styles.priceError} role="alert">
              <p>
                {t(
                  'consultation.price.loadFailed',
                  '{type, select, pharmacy {Couldn’t load this pharmacy’s prices. Try again, or enter a manual price.} other {Couldn’t load this lab’s prices. Try again, or enter a manual price.}}',
                  { type: noun },
                )}
              </p>
              <Button type="button" variant="secondary" size="small" onClick={() => void price.refetch()}>
                {t('consultation.price.tryAgain', 'Try again')}
              </Button>
            </div>
          )}
        </div>
      ) : (
        <TextField
          label={t('consultation.price.amountLabel', 'Price (XLM)')}
          value={price.amountXlm}
          onChange={(event) => price.setAmountXlm(event.target.value)}
          placeholder={t('consultation.price.amountPlaceholder', 'e.g. 2.5')}
          inputMode="decimal"
          autoComplete="off"
        />
      )}
      <p className={styles.hint}>
        {price.mode === 'catalog'
          ? t(
              'consultation.price.catalogHint',
              'The patient is charged the facility’s published price at the moment you issue the order.',
            )
          : t(
              'consultation.price.manualHint',
              '1 XLM = 10,000,000 stroops. The amount is sent as integer stroops.',
            )}
      </p>
    </fieldset>
  );
}

interface ItemRow {
  key: number;
  medication: MedicationValue;
  dosage: string;
  frequency: string;
  duration: string;
}

let nextKey = 1;
function newMedicationRow(): ItemRow {
  return { key: nextKey++, medication: EMPTY_MEDICATION, dosage: '', frequency: '', duration: '' };
}

/** Exactly one of `medicationId` and `drugName`, never both. */
function toItemInput({ medication, dosage, frequency, duration }: ItemRow): PrescriptionItemInput {
  const regimen = {
    dosage: dosage.trim(),
    frequency: frequency.trim(),
    duration: duration.trim(),
  };
  return medication.choice.kind === 'catalogue'
    ? { medicationId: medication.choice.medicationId, ...regimen }
    : { drugName: medication.text.trim(), ...regimen };
}

export function PrescriptionForm({ consultationId, onIssued }: OrderFormProps) {
  const t = useT();
  const issuePrescription = useIssuePrescription();
  const [facilityProfileId, setFacilityProfileId] = useState('');
  const [items, setItems] = useState<ItemRow[]>([newMedicationRow()]);
  const price = useOrderPrice(facilityProfileId);
  const [error, setError] = useState<string | null>(null);

  const updateItem = (key: number, patch: Partial<Omit<ItemRow, 'key'>>) => {
    setItems((current) =>
      current.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  };

  const removeItem = (key: number) => {
    setItems((current) =>
      current.length === 1 ? current : current.filter((item) => item.key !== key),
    );
  };

  const addItem = () => {
    setItems((current) => (current.length >= 100 ? current : [...current, newMedicationRow()]));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!facilityProfileId) {
      setError(
        t(
          'consultation.prescription.error.pharmacyRequired',
          'Choose the pharmacy that should dispense this prescription.',
        ),
      );
      return;
    }

    const blankItem = items.some(
      (item) => !item.medication.text.trim() || !item.dosage.trim() || !item.frequency.trim() || !item.duration.trim(),
    );
    if (blankItem) {
      setError(
        t(
          'consultation.prescription.error.medicationRequired',
          'Every medication needs a name, dose, frequency and duration.',
        ),
      );
      return;
    }

    const uncommitted = items.findIndex((item) => item.medication.choice.kind === 'none');
    if (uncommitted !== -1) {
      setError(
        t(
          'consultation.prescription.error.medicationNotPicked',
          'Pick medication {number} from the list, or choose “Use an unlisted medication”.',
          { number: uncommitted + 1 },
        ),
      );
      return;
    }

    const tooLong = items.some((item) =>
      [item.medication.text, item.dosage, item.frequency, item.duration].some((value) => value.trim().length > 200),
    );
    if (tooLong) {
      setError(
        t(
          'consultation.prescription.error.maxLength',
          'Medication fields are at most 200 characters each.',
        ),
      );
      return;
    }

    const pricing = price.resolve();
    if (!pricing.ok) {
      setError(pricing.error);
      return;
    }

    try {
      const issued = await issuePrescription.mutateAsync({
        consultationId,
        input: {
          facilityProfileId,
          items: items.map(toItemInput),
          ...pricing.pricing,
        },
      });
      onIssued(issued);
      setItems([newMedicationRow()]);
      price.reset();
    } catch (failure) {
      // Rendered from the mutation's error below. A withdrawn price also means
      // the list on screen is out of date.
      if (isPriceGoneError(failure)) void price.refetch();
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <FacilityField
        type="pharmacy"
        value={facilityProfileId}
        onChange={setFacilityProfileId}
      />

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>
          {t('consultation.prescription.medicationsLegend', 'Medications')}
        </legend>
        {items.map((item, index) => (
          <div key={item.key} className={styles.itemCard}>
            <MedicationField
              label={t('consultation.prescription.medicationHeading', 'Medication {number}', { number: index + 1 })}
              value={item.medication}
              onChange={(medication) => updateItem(item.key, { medication })}
            />
            <div className={styles.itemGrid}>
              <TextField
                label={t('consultation.prescription.doseLabel', 'Dose')}
                value={item.dosage}
                onChange={(event) => updateItem(item.key, { dosage: event.target.value })}
                placeholder={t('consultation.prescription.dosePlaceholder', 'e.g. 500 mg')}
                maxLength={200}
                autoComplete="off"
                required
              />
              <TextField
                label={t('consultation.prescription.frequencyLabel', 'Frequency')}
                value={item.frequency}
                onChange={(event) => updateItem(item.key, { frequency: event.target.value })}
                placeholder={t('consultation.prescription.frequencyPlaceholder', 'e.g. every 8 hours')}
                maxLength={200}
                autoComplete="off"
                required
              />
              <TextField
                label={t('consultation.prescription.durationLabel', 'Duration')}
                value={item.duration}
                onChange={(event) => updateItem(item.key, { duration: event.target.value })}
                placeholder={t('consultation.prescription.durationPlaceholder', 'e.g. 5 days')}
                maxLength={200}
                autoComplete="off"
                required
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => removeItem(item.key)}
              disabled={items.length === 1}
            >
              {t('consultation.prescription.removeMedication', 'Remove medication {number}', {
                number: index + 1,
              })}
            </Button>
          </div>
        ))}
        <Button type="button" variant="secondary" onClick={addItem} disabled={items.length >= 100}>
          {t('consultation.prescription.addMedication', 'Add another medication')}
        </Button>
      </fieldset>

      <PriceFields price={price} facilityId={facilityProfileId} noun="pharmacy" />

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <OrderErrorAlert error={issuePrescription.error} />

      <Button type="submit" loading={issuePrescription.isPending}>
        {t('consultation.prescription.issue', 'Issue prescription')}
      </Button>
    </form>
  );
}

interface TestRow {
  key: number;
  testType: string;
}

function newTestRow(): TestRow {
  return { key: nextKey++, testType: '' };
}

export function LabOrderForm({ consultationId, onIssued }: OrderFormProps) {
  const t = useT();
  const issueLabOrder = useIssueLabOrder();
  const [facilityProfileId, setFacilityProfileId] = useState('');
  const [tests, setTests] = useState<TestRow[]>([newTestRow()]);
  const [urgency, setUrgency] = useState<LabOrderUrgency>('routine');
  const [notes, setNotes] = useState('');
  const price = useOrderPrice(facilityProfileId);
  const [error, setError] = useState<string | null>(null);

  const updateTest = (key: number, testType: string) => {
    setTests((current) =>
      current.map((test) => (test.key === key ? { ...test, testType } : test)),
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!facilityProfileId) {
      setError(t('consultation.labOrder.error.labRequired', 'Choose the lab that should run these tests.'));
      return;
    }

    const requested = tests.filter((test) => test.testType.trim());
    if (requested.length === 0) {
      setError(t('consultation.labOrder.error.testRequired', 'Add at least one test.'));
      return;
    }
    if (tests.some((test) => test.testType.trim().length > 200)) {
      setError(t('consultation.labOrder.error.maxLength', 'Test names are at most 200 characters.'));
      return;
    }

    const pricing = price.resolve();
    if (!pricing.ok) {
      setError(pricing.error);
      return;
    }

    // docforum-core creates one lab order per test, so a multi-test form is
    // submitted as one request per test and each result is shown as issued.
    let remaining = [...tests];
    for (const test of requested) {
      try {
        const issued = await issueLabOrder.mutateAsync({
          consultationId,
          input: {
            facilityProfileId,
            testType: test.testType.trim(),
            urgency,
            ...(notes.trim() ? { notes: notes.trim() } : {}),
            ...pricing.pricing,
          },
        });
        onIssued(issued);
        remaining = remaining.filter((row) => row.key !== test.key);
        setTests(remaining.length > 0 ? remaining : [newTestRow()]);
      } catch (failure) {
        if (isPriceGoneError(failure)) void price.refetch();
        setTests(remaining);
        return;
      }
    }

    setNotes('');
    price.reset();
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <FacilityField type="lab" value={facilityProfileId} onChange={setFacilityProfileId} />

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>{t('consultation.labOrder.testsLegend', 'Tests')}</legend>
        {tests.map((test, index) => (
          <div key={test.key} className={styles.itemCard}>
            <TextField
              label={t('consultation.labOrder.testLabel', 'Test {number}', { number: index + 1 })}
              value={test.testType}
              onChange={(event) => updateTest(test.key, event.target.value)}
              placeholder={t('consultation.labOrder.testPlaceholder', 'e.g. Full blood count')}
              maxLength={200}
              autoComplete="off"
              required
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                setTests((current) =>
                  current.length === 1 ? current : current.filter((row) => row.key !== test.key),
                )
              }
              disabled={tests.length === 1}
            >
              {t('consultation.labOrder.removeTest', 'Remove test {number}', { number: index + 1 })}
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="secondary"
          onClick={() => setTests((current) => (current.length >= 100 ? current : [...current, newTestRow()]))}
          disabled={tests.length >= 100}
        >
          {t('consultation.labOrder.addTest', 'Add another test')}
        </Button>
      </fieldset>

      <div className={styles.field}>
        <label htmlFor="lab-order-urgency" className={styles.label}>
          {t('consultation.labOrder.urgencyLabel', 'Urgency')}
        </label>
        <select
          id="lab-order-urgency"
          className={styles.select}
          value={urgency}
          onChange={(event) => setUrgency(event.target.value as LabOrderUrgency)}
        >
          <option value="routine">{t('consultation.labOrder.urgency.routine', 'Routine')}</option>
          <option value="urgent">{t('consultation.labOrder.urgency.urgent', 'Urgent')}</option>
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor="lab-order-notes" className={styles.label}>
          {t(
            'consultation.labOrder.instructionsLabel',
            'Instructions for the lab (clinical, stored encrypted)',
          )}
        </label>
        <textarea
          id="lab-order-notes"
          className={styles.textarea}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          maxLength={20000}
          rows={3}
          placeholder={t(
            'consultation.labOrder.instructionsPlaceholder',
            'Optional clinical instructions (PHI — kept out of logs and analytics)',
          )}
        />
      </div>

      <PriceFields price={price} facilityId={facilityProfileId} noun="lab" />

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <OrderErrorAlert error={issueLabOrder.error} />

      <Button type="submit" loading={issueLabOrder.isPending}>
        {t(
          'consultation.labOrder.issue',
          '{count, plural, one {Issue lab order} other {Issue lab orders}}',
          { count: tests.filter((test) => test.testType.trim()).length },
        )}
      </Button>
    </form>
  );
}

