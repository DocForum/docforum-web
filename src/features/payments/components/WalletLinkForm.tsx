import { useEffect, useState } from 'react';
import { FormProvider } from 'react-hook-form';
import { Button } from '../../../components/Button';
import { FormError } from '../../../components/FormError';
import { FormField } from '../../../components/form/FormField';
import { useZodForm } from '../../../hooks/useZodForm';
import { mapServerErrors } from '../../../utils/form';
import { useErrorMessage } from '../../../hooks/useErrorText';
import { useT, type Translate } from '../../../i18n/useT';
import { useLinkWallet, useOwnWalletLink } from '../hooks/useWalletLink';
import { z } from 'zod';
import { ApiError } from '../../../services/api-client';
import { isValidStellarPublicKey } from '../strkey';
import { formatInstant } from '../../../i18n/format';

const STELLAR_PUBLIC_KEY_PATTERN = /^G[A-Z2-7]{55}$/;

function createWalletSchema(t: Translate) {
  return z.object({
    publicKey: z.string().trim().superRefine((value, ctx) => {
      // A lowercase key that is otherwise the right shape gets a specific hint
      // instead of being silently uppercased or rejected as malformed.
      if (/[a-z]/.test(value) && STELLAR_PUBLIC_KEY_PATTERN.test(value.toUpperCase())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: t(
            'walletLink.validation.uppercase',
            'Stellar addresses are uppercase — enter the key exactly as copied, without lowercasing.',
          ),
        });
        return;
      }
      if (!STELLAR_PUBLIC_KEY_PATTERN.test(value)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: t(
            'walletLink.validation.invalid',
            'Enter a valid Stellar public key (starts with G, 56 characters).',
          ),
        });
        return;
      }
      if (!isValidStellarPublicKey(value)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: t('walletLink.validation.typo', 'This address has a typo.'),
        });
      }
    }),
  });
}

type WalletFormData = z.infer<ReturnType<typeof createWalletSchema>>;

/**
 * Lets a signed-in facility user link the Stellar address docforum-core
 * pays out to on release — see docforum-core's docs/adr/0004. This repo
 * never talks to Stellar directly (hard rule 1); it only ever POSTs a
 * public key string to docforum-core's own API.
 */
export function WalletLinkForm() {
  const t = useT();
  const walletSchema = createWalletSchema(t);
  const form = useZodForm(walletSchema, { publicKey: '' });
  const walletQuery = useOwnWalletLink();
  const linkMutation = useLinkWallet();
  const errorMessage = useErrorMessage();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function onSubmit(data: WalletFormData) {
    setServerError(null);
    setSuccessMessage(null);
    try {
      const result = await linkMutation.mutateAsync(data.publicKey);
      const pending = Date.parse(result.effectiveAt) > Date.now();
      setSuccessMessage(
        pending
          ? `Wallet change pending until ${formatInstant(result.effectiveAt)}.`
          : 'Wallet linked.',
      );
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors = mapServerErrors(error.body);
        if (Object.keys(fieldErrors).length > 0) {
          Object.entries(fieldErrors).forEach(([field, message]) => {
            form.setError(field as keyof WalletFormData, { message });
          });
          return;
        }
      }
      setServerError(errorMessage(error));
    }
  }

  const currentWallet = walletQuery.data;
  const hasNoWalletYet = walletQuery.error instanceof ApiError && walletQuery.error.status === 404;
  const isPendingChange =
    Boolean(currentWallet) && Date.parse(currentWallet!.effectiveAt) > Date.now();
  const truncateMiddle = (value: string) =>
    value.length <= 12 ? value : `${value.slice(0, 6)}…${value.slice(-6)}`;

  // Refetch once the cool-down elapses so the pending note does not go stale.
  useEffect(() => {
    if (!currentWallet || !isPendingChange) return;
    const delay = Date.parse(currentWallet.effectiveAt) - Date.now();
    if (delay <= 0) return;
    const id = window.setTimeout(() => void walletQuery.refetch(), delay);
    return () => window.clearTimeout(id);
  }, [currentWallet, isPendingChange, walletQuery]);

  return (
    <div className="card">
      <h2>{t('walletLink.title', 'Payout wallet')}</h2>
      {currentWallet ? (
        isPendingChange ? (
          <p>
            Payout wallet change pending until{' '}
            <strong>{formatInstant(currentWallet.effectiveAt)}</strong>. The new address{' '}
            <code title={currentWallet.stellarPublicKey}>{truncateMiddle(currentWallet.stellarPublicKey)}</code>{' '}
            will become the payee after the cool-down; payments keep going to the current address until then.
          </p>
        ) : (
          <p>
            {t('walletLink.currentPrefix', 'Payments are released to')}{' '}
            <code title={currentWallet.stellarPublicKey}>{truncateMiddle(currentWallet.stellarPublicKey)}</code>
            {t(
              'walletLink.currentSuffix',
              '. Submitting a new key below replaces it.',
            )}
          </p>
        )
      ) : hasNoWalletYet ? (
        <p>
          {t(
            'walletLink.noWallet',
            "No payout wallet linked yet — you won't be able to receive released payments until one is set.",
          )}
        </p>
      ) : walletQuery.isLoading ? (
        <p>{t('walletLink.loading', 'Loading…')}</p>
      ) : null}

      <FormProvider {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FormError message={serverError} />
          {successMessage && <p role="status">{successMessage}</p>}
          <FormField
            name="publicKey"
            label={t('walletLink.publicKeyLabel', 'Stellar public key')}
            placeholder={t('walletLink.publicKeyPlaceholder', 'G...')}
          />
          <Button type="submit" loading={linkMutation.isPending}>
            {linkMutation.isPending
              ? t('walletLink.linking', 'Linking…')
              : currentWallet
                ? t('walletLink.updateWallet', 'Update wallet')
                : t('walletLink.linkWallet', 'Link wallet')}
          </Button>
        </form>
      </FormProvider>
    </div>
  );
}
