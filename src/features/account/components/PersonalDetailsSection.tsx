import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, FormProvider, useWatch } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '../../../components/Button';
import { DatePicker } from '../../../components/DatePicker';
import { FormError } from '../../../components/FormError';
import { FormField } from '../../../components/form/FormField';
import { InlineError } from '../../../components/states/InlineError';
import { Skeleton } from '../../../components/states/Skeleton';
import { useErrorMessage } from '../../../hooks/useErrorText';
import { useUnsavedChangesGuard } from '../../../hooks/useUnsavedChangesGuard';
import { useZodForm } from '../../../hooks/useZodForm';
import { useT, type Translate } from '../../../i18n/useT';
import { useOptionalT } from '../../../i18n/useOptionalT';
import { paths } from '../../../routes/paths';
import { describeError } from '../../../services/error-catalogue';
import type { VersionedPatientProfile } from '../../../services/patients-service';
import { useProfileStore } from '../../../store/profile-store';
import type { UpdatePatientProfileInput } from '../../../types/models';
import { addDays, formatLongDate, todayIn } from '../../../utils/date-input';
import { AGE_OF_MAJORITY_YEARS, isMinor } from '../../dependents/age';
import { useDependents } from '../../dependents/hooks/useDependents';
import { useMyPatientProfile, useUpdateMyPatientProfile } from '../../patients/hooks/useMyPatientProfile';
import styles from './PersonalDetailsSection.module.css';

interface DetailsValues {
  fullName: string;
  dateOfBirth: string;
}

/** The version being edited: what the form started from and its `If-Match`. */
interface BaseVersion {
  etag: string | null;
  values: DetailsValues;
}

const MAX_NAME_LENGTH = 200;

function toBase(profile: VersionedPatientProfile): BaseVersion {
  return {
    etag: profile.etag ?? null,
    // Core stores the birthday as UTC midnight; the calendar day is the value.
    values: { fullName: profile.fullName, dateOfBirth: profile.dateOfBirth?.slice(0, 10) ?? '' },
  };
}

function changedFields(values: DetailsValues, base: DetailsValues): UpdatePatientProfileInput {
  return {
    ...(values.fullName !== base.fullName ? { fullName: values.fullName } : {}),
    ...(values.dateOfBirth !== base.dateOfBirth ? { dateOfBirth: values.dateOfBirth } : {}),
  };
}

function createDetailsSchema(t: Translate, options: { isGuardian: boolean; hadDateOfBirth: boolean }) {
  return z.object({
    fullName: z
      .string()
      .trim()
      .min(1, t('account.details.nameRequired', 'Enter your full name.'))
      .max(
        MAX_NAME_LENGTH,
        t('account.details.nameTooLong', 'Use {max} characters or fewer.', { max: MAX_NAME_LENGTH }),
      ),
    dateOfBirth: z.string().superRefine((value, context) => {
      const fail = (message: string) => context.addIssue({ code: 'custom', message });
      if (!value) {
        // A profile may have no date recorded, but a recorded one can't be cleared.
        if (options.hadDateOfBirth) {
          fail(t('account.details.dobRequired', 'Enter your date of birth as a real date.'));
        }
        return;
      }
      // Core compares UTC midnight of the birthday with now, so use UTC's day.
      if (value > todayIn('UTC')) {
        fail(t('account.details.dobFuture', 'Your date of birth cannot be in the future.'));
      } else if (options.isGuardian && isMinor(value)) {
        fail(
          t(
            'account.details.dobGuardianMinor',
            'You look after a dependent, so your date of birth must make you at least {years} years old.',
            { years: AGE_OF_MAJORITY_YEARS },
          ),
        );
      }
    }),
  });
}

export function PersonalDetailsSection() {
  const t = useT();
  const errorMessage = useErrorMessage();
  const profile = useMyPatientProfile();
  const actingFor = useProfileStore((state) => state.selectedProfile());

  return (
    <section className={styles.section} aria-labelledby="personal-details-heading">
      <div>
        <h2 id="personal-details-heading" className={styles.title}>
          {t('account.details.title', 'Personal details')}
        </h2>
        <p className={styles.description}>
          {t(
            'account.details.description',
            'Doctors, pharmacies and labs use your name and date of birth to confirm who you are.',
          )}
        </p>
      </div>

      {actingFor && !actingFor.isSelf ? (
        <p className={styles.notice}>
          {t(
            'account.details.ownDetailsNotice',
            'These are your own details, not {name}’s, even while you are acting for them.',
            { name: actingFor.fullName },
          )}{' '}
          <Link to={paths.patient.dependents}>
            {t('account.details.dependentsLink', 'Edit a dependent’s details')}
          </Link>
        </p>
      ) : null}

      {profile.data ? (
        <PersonalDetailsForm
          key={profile.data.id}
          profile={profile.data}
          reload={async () => {
            const result = await profile.refetch();
            if (result.isError || !result.data) throw result.error;
            return result.data;
          }}
        />
      ) : profile.isError ? (
        <InlineError
          title={t('account.details.loadFailed', 'Your details couldn’t be loaded')}
          message={errorMessage(profile.error) ?? ''}
          onRetry={() => void profile.refetch()}
          retryLabel={t('common.tryAgain', 'Try again')}
        />
      ) : (
        <Skeleton lines={3} height="2rem" label={t('account.details.loading', 'Loading your details')} />
      )}
    </section>
  );
}

interface PersonalDetailsFormProps {
  profile: VersionedPatientProfile;
  /** Fetches the latest saved profile; rejects when it can't. */
  reload: () => Promise<VersionedPatientProfile>;
}

function PersonalDetailsForm({ profile, reload }: PersonalDetailsFormProps) {
  const t = useT();
  const { locale } = useOptionalT();
  const errorMessage = useErrorMessage();
  const dependents = useDependents();
  const update = useUpdateMyPatientProfile();
  const formRef = useRef<HTMLFormElement>(null);

  const [base, setBase] = useState(() => toBase(profile));
  const [saved, setSaved] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  /** The saved values that beat this edit, shown for review after a 412. */
  const [conflict, setConflict] = useState<{ message: string; latest: DetailsValues } | null>(null);

  // A claimed account is no longer looked after by this person.
  const isGuardian = (dependents.data ?? []).some((dependent) => dependent.handoverStatus !== 'claimed');
  const hadDateOfBirth = base.values.dateOfBirth !== '';
  const schema = useMemo(
    () => createDetailsSchema(t, { isGuardian, hadDateOfBirth }),
    // `t` is a new function each render; the locale is what changes its output.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale, isGuardian, hadDateOfBirth],
  );
  const form = useZodForm(schema, base.values);
  const { errors, isSubmitting } = form.formState;
  const [fullName, dateOfBirth] = useWatch({ control: form.control, name: ['fullName', 'dateOfBirth'] });
  const isDirty = Object.keys(changedFields({ fullName, dateOfBirth }, base.values)).length > 0;
  useUnsavedChangesGuard(isDirty);

  // A background refetch may bring a newer version. Take it only while nothing
  // is being edited: otherwise the edit would silently move onto a version the
  // person never saw, and the save would overwrite it instead of getting a 412.
  useEffect(() => {
    if (isDirty || isSubmitting) return;
    const next = toBase(profile);
    if (
      next.etag === base.etag &&
      next.values.fullName === base.values.fullName &&
      next.values.dateOfBirth === base.values.dateOfBirth
    ) {
      return;
    }
    setBase(next);
    form.reset(next.values);
  }, [profile, isDirty, isSubmitting, base, form]);

  // Move focus to the first problem after a failed submit.
  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [errors]);

  async function onSubmit(values: DetailsValues) {
    setSaved(false);
    setServerError(null);
    const input = changedFields(values, base.values);
    if (Object.keys(input).length === 0) {
      // Only surrounding spaces were typed, or the saved values already match.
      setConflict(null);
      form.reset(base.values);
      return;
    }

    try {
      const next = toBase(await update.mutateAsync({ input, etag: base.etag }));
      setBase(next);
      form.reset(next.values);
      setConflict(null);
      setSaved(true);
    } catch (error) {
      const { code } = describeError(error);
      if (code === 'INVALID_DATE_OF_BIRTH') {
        form.setError('dateOfBirth', { type: 'manual', message: errorMessage(error) ?? undefined });
        return;
      }
      if (code !== 'VERSION_CONFLICT' && code !== 'IF_MATCH_REQUIRED') {
        setServerError(errorMessage(error));
        return;
      }
      try {
        const latest = toBase(await reload());
        setBase(latest);
        // Keep what was edited; anything untouched follows the saved version.
        form.reset({ ...latest.values, ...input });
        setConflict({ message: errorMessage(error) ?? '', latest: latest.values });
      } catch (reloadError) {
        setServerError(errorMessage(reloadError));
      }
    }
  }

  return (
    <FormProvider {...form}>
      <form
        ref={formRef}
        className={styles.form}
        noValidate
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
      >
        <FormField<DetailsValues, 'fullName'>
          name="fullName"
          label={t('account.details.fullName', 'Full name')}
          autoComplete="name"
          required
        />
        <Controller
          control={form.control}
          name="dateOfBirth"
          render={({ field, fieldState }) => (
            <DatePicker
              name={field.name}
              label={t('account.details.dateOfBirth', 'Date of birth')}
              value={field.value}
              onChange={field.onChange}
              min={addDays(todayIn('UTC'), -365 * 150)}
              max={todayIn('UTC')}
              error={fieldState.error?.message}
              required={hadDateOfBirth}
            />
          )}
        />

        {conflict ? (
          <div className={styles.conflict} role="alert">
            <p>{conflict.message}</p>
            <dl className={styles.latest}>
              <div>
                <dt>{t('account.details.savedName', 'Saved name')}</dt>
                <dd>{conflict.latest.fullName}</dd>
              </div>
              <div>
                <dt>{t('account.details.savedDob', 'Saved date of birth')}</dt>
                <dd>
                  {conflict.latest.dateOfBirth
                    ? formatLongDate(conflict.latest.dateOfBirth, locale)
                    : t('account.details.notRecorded', 'Not recorded')}
                </dd>
              </div>
            </dl>
            <p>
              {t('account.details.conflictKept', 'Your edits are still in the form and have not been saved.')}
            </p>
          </div>
        ) : null}
        <FormError message={serverError} />
        <p className={styles.saved} role="status">
          {saved && !isDirty ? t('account.details.saved', 'Your details have been saved.') : ''}
        </p>

        <Button
          type="submit"
          className={styles.submit}
          loading={isSubmitting}
          // The guardian age rule needs the dependents list first.
          disabled={!isDirty || dependents.isLoading}
        >
          {t('account.details.save', 'Save details')}
        </Button>
      </form>
    </FormProvider>
  );
}
