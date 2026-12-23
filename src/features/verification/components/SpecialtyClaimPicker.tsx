import { useState, type FormEvent } from 'react';
import { Button } from '../../../components/Button';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { FormError } from '../../../components/FormError';
import { EmptyState } from '../../../components/states/EmptyState';
import { InlineError } from '../../../components/states/InlineError';
import { Skeleton } from '../../../components/states/Skeleton';
import { useErrorMessage } from '../../../hooks/useErrorText';
import { useSetMySpecialties } from '../hooks/useSpecialtyClaims';
import { useT } from '../../../i18n/useT';
import { claimItemStatusLabel, noRejectionReason } from '../requirements';
import type { DoctorSpecialtyClaim, Specialty } from '../../../types/models';
import styles from './SpecialtyClaimPicker.module.css';

interface Props {
  /** Controlled catalog from `GET /specialties` — claims are only ever made
   * against it, never typed free-form. */
  catalog: readonly Specialty[];
  /** Current assignments. `null` when core can't list them: every save
   * replaces the whole set, so that case needs an explicit confirmation. */
  claims: readonly DoctorSpecialtyClaim[] | null;
  isLoading: boolean;
  error: string | null;
  onRetry?: () => void;
}

type PendingConfirmation =
  | { kind: 'withdraw'; claim: DoctorSpecialtyClaim }
  | { kind: 'replace'; specialty: Specialty };

function StatusTag({ status }: { status: DoctorSpecialtyClaim['status'] }) {
  const t = useT();
  return (
    <span className={styles.status} data-status={status ?? 'unknown'}>
      {status
        ? claimItemStatusLabel(status, t)
        : t('verification.claims.statusUnknown', 'Review status not available')}
    </span>
  );
}

export function SpecialtyClaimPicker({ catalog, claims, isLoading, error, onRetry }: Props) {
  const t = useT();
  const errorMessage = useErrorMessage();
  const save = useSetMySpecialties();
  const [selectedId, setSelectedId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<PendingConfirmation | null>(null);

  const current = claims ?? [];
  const currentIds = current.map((claim) => claim.specialtyId);
  const available = catalog.filter(
    (specialty) => !specialty.isRetired && !currentIds.includes(specialty.id),
  );

  // Every save sends the full set, so a second edit made before the first one
  // lands would undo it. All controls stay disabled while a save is in flight.
  const busy = save.isPending;

  function claim(specialtyId: string) {
    save.mutate([...currentIds, specialtyId], {
      onSuccess: () => setSelectedId(''),
      onSettled: () => setConfirming(null),
    });
  }

  function withdraw(specialtyId: string) {
    save.mutate(
      currentIds.filter((id) => id !== specialtyId),
      { onSettled: () => setConfirming(null) },
    );
  }

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const specialty = available.find((entry) => entry.id === selectedId);
    if (!specialty) {
      setFormError(t('verification.claims.chooseToClaim', 'Choose a specialty to claim.'));
      return;
    }
    setFormError(null);
    if (claims === null) setConfirming({ kind: 'replace', specialty });
    else claim(specialty.id);
  }

  function handleWithdraw(target: DoctorSpecialtyClaim) {
    setFormError(null);
    // A verified specialty is live in search. An unknown status might be too.
    if (target.status === 'verified' || target.status === null) {
      setConfirming({ kind: 'withdraw', claim: target });
    } else {
      withdraw(target.specialtyId);
    }
  }

  if (isLoading) {
    return <Skeleton lines={3} label={t('verification.claims.loading', 'Loading the specialty catalog…')} />;
  }

  if (error) {
    return (
      <InlineError
        title={t('verification.claims.loadFailed', "Your specialties couldn't be loaded")}
        message={error}
        onRetry={onRetry}
        retryLabel={t('common.tryAgain', 'Try again')}
      />
    );
  }

  if (catalog.length === 0 && current.length === 0) {
    return (
      <EmptyState
        title={t(
          'verification.claims.catalogEmpty',
          'The specialty catalog is empty right now, so claims cannot be added. Reload this page in a moment.',
        )}
        action={{ label: t('common.tryAgain', 'Try again'), onClick: () => onRetry?.() }}
      />
    );
  }

  return (
    <div className={styles.root}>
      <form className={styles.form} onSubmit={handleAdd} noValidate>
        {claims === null && (
          <p className={styles.placeholder}>
            {t(
              'verification.claims.unreadable',
              'We can’t show the specialties already on your account until your profile is verified. Saving a claim here replaces that whole list.',
            )}
          </p>
        )}
        <div className={styles.field}>
          <label className={styles.label} htmlFor="specialty-claim-select">
            {t('verification.claims.specialty', 'Specialty')}
          </label>
          <select
            className={styles.select}
            id="specialty-claim-select"
            value={selectedId}
            onChange={(event) => setSelectedId(event.target.value)}
            disabled={busy || available.length === 0}
          >
            <option value="">{t('verification.claims.chooseSpecialty', 'Choose a specialty')}</option>
            {available.map((specialty) => (
              <option key={specialty.id} value={specialty.id}>
                {specialty.name}
              </option>
            ))}
          </select>
        </div>

        <FormError message={formError ?? errorMessage(save.error)} />

        <Button type="submit" loading={busy} disabled={available.length === 0}>
          {t('verification.claims.claim', 'Claim specialty')}
        </Button>

        {available.length === 0 && (
          <p className={styles.placeholder}>
            {t(
              'verification.claims.allClaimed',
              'Every cataloged specialty is already on your application.',
            )}
          </p>
        )}
      </form>

      {claims !== null && claims.length === 0 ? (
        <EmptyState
          title={t(
            'verification.claims.none',
            'No specialty claims yet. Claim the specialties you practise in — each one is reviewed against your specialty certificate.',
          )}
          action={{
            label: t('verification.claims.chooseSpecialty', 'Choose a specialty'),
            onClick: () => document.getElementById('specialty-claim-select')?.focus(),
          }}
        />
      ) : (
        <ul className={styles.list}>
          {current.map((item) => (
            <li key={item.specialtyId} className={styles.item} data-status={item.status ?? 'unknown'}>
              <div className={styles.itemHeader}>
                <span className={styles.specialtyName}>{item.specialty.name}</span>
                <StatusTag status={item.status} />
              </div>
              <span className={styles.slug}>{item.specialty.slug}</span>

              {item.specialty.isRetired && (
                <p className={styles.placeholder}>
                  {t(
                    'verification.claims.retired',
                    'This specialty has been retired. You keep it, but once withdrawn it can’t be claimed again.',
                  )}
                </p>
              )}

              {item.status === 'rejected' && (
                <>
                  <p className={styles.reason}>
                    <span className={styles.reasonLabel}>{t('verification.reason.label', 'Reason: ')}</span>
                    {item.rejectionReason || noRejectionReason(t)}
                  </p>
                  {!item.specialty.isRetired && (
                    <p className={styles.placeholder}>
                      {t(
                        'verification.claims.reviewAgain',
                        'To have it reviewed again, withdraw this specialty and then claim it once more.',
                      )}
                    </p>
                  )}
                </>
              )}

              <div className={styles.actions}>
                <Button
                  variant="secondary"
                  onClick={() => handleWithdraw(item)}
                  disabled={busy}
                  aria-label={t('verification.claims.withdrawNamed', 'Withdraw {name}', {
                    name: item.specialty.name,
                  })}
                >
                  {t('verification.claims.withdraw', 'Withdraw')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {confirming?.kind === 'withdraw' && (
        <ConfirmDialog
          title={t('verification.claims.withdrawTitle', 'Withdraw {name}?', {
            name: confirming.claim.specialty.name,
          })}
          description={t(
            'verification.claims.withdrawWarning',
            'Patients searching for this specialty will no longer find you. Claiming it again needs a new review.',
          )}
          confirmLabel={t('verification.claims.withdrawConfirm', 'Withdraw specialty')}
          cancelLabel={t('verification.claims.keep', 'Keep it')}
          confirmVariant="danger"
          busy={busy}
          onConfirm={() => withdraw(confirming.claim.specialtyId)}
          onClose={() => setConfirming(null)}
        />
      )}
      {confirming?.kind === 'replace' && (
        <ConfirmDialog
          title={t('verification.claims.replaceTitle', 'Replace your specialty list?')}
          description={t(
            'verification.claims.replaceWarning',
            'We can’t read the specialties already on your account. After this, {name} will be the only one; any others will be removed.',
            { name: confirming.specialty.name },
          )}
          confirmLabel={t('verification.claims.replaceConfirm', 'Replace list')}
          cancelLabel={t('common.cancel', 'Cancel')}
          confirmVariant="danger"
          busy={busy}
          onConfirm={() => claim(confirming.specialty.id)}
          onClose={() => setConfirming(null)}
        />
      )}
    </div>
  );
}
