import { Button } from '../../../components/Button';
import { FormError } from '../../../components/FormError';
import { InlineError } from '../../../components/states/InlineError';
import { Skeleton } from '../../../components/states/Skeleton';
import { useFormat } from '../../../i18n/useFormat';
import { useT } from '../../../i18n/useT';
import { useErrorMessage } from '../../../hooks/useErrorText';
import { usePaymentIntent, useFundPaymentIntent, useReleasePaymentIntent, useRefundPaymentIntent } from '../hooks/usePaymentIntent';
import { contractUrl, transactionUrl } from '../explorer';
import type { PaymentIntentStatus } from '../../../types/models';

const NEXT_ACTION: Record<PaymentIntentStatus, string | null> = {
  created: 'fund',
  // Waiting on the patient's wallet signature (docforum-core#80) — nothing
  // an admin does here; if it expires, core returns it to `created`.
  awaiting_signature: null,
  escrowed: 'release-or-refund',
  released: null,
  refunded: null,
  failed: null,
};

/** Shows one PaymentIntent's real status (docforum-core, Phase 5.5) and
 * the admin action(s) valid from its current state. Every action here
 * triggers a real Stellar contract call on docforum-core's side — this
 * repo never touches Stellar directly (hard rule 1). */
export function PaymentIntentPanel({ intentId }: { intentId: string }) {
  const t = useT();
  const { formatAssetAmount } = useFormat();
  const intentQuery = usePaymentIntent(intentId);
  const fundMutation = useFundPaymentIntent();
  const releaseMutation = useReleasePaymentIntent();
  const refundMutation = useRefundPaymentIntent();
  const errorMessage = useErrorMessage();

  if (intentQuery.isLoading) {
    return <Skeleton lines={3} label={t('paymentIntentPanel.loading', 'Loading payment intent')} />;
  }
  if (intentQuery.isError) {
    return (
      <InlineError
        title={t(
          'paymentIntentPanel.loadErrorTitle',
          "This payment intent couldn't be loaded",
        )}
        message={
          errorMessage(intentQuery.error) ??
          t('paymentIntentPanel.loadErrorFallback', 'Could not load this payment intent.')
        }
        onRetry={() => void intentQuery.refetch()}
      />
    );
  }

  const intent = intentQuery.data;
  if (!intent) return null;

  const txUrl = transactionUrl(intent.stellarTxHash);
  const contractLink = contractUrl(intent.sorobanContractId);

  const pendingError = fundMutation.error ?? releaseMutation.error ?? refundMutation.error;
  const actionError = errorMessage(pendingError);
  const statusLabel = (status: PaymentIntentStatus): string => {
    switch (status) {
      case 'created':
        return t('payments.status.created', 'Not funded');
      case 'awaiting_signature':
        return t('payments.status.awaiting_signature', 'Waiting for your signature');
      case 'escrowed':
        return t('payments.status.escrowed', 'Held in escrow');
      case 'released':
        return t('payments.status.released', 'Released');
      case 'refunded':
        return t('payments.status.refunded', 'Refunded');
      case 'failed':
        return t('payments.status.failed', 'Failed');
      default:
        return status;
    }
  };
  const orderType =
    intent.orderType === 'prescription'
      ? t('payments.orderType.prescription', 'prescription')
      : t('payments.orderType.labOrder', 'lab order');

  return (
    <div className="card">
      <span className="statusPill" data-status={intent.status}>
        {statusLabel(intent.status)}
      </span>
      <dl>
        <dt>{t('paymentIntentPanel.order', 'Order')}</dt>
        <dd>
          {orderType} · {intent.orderId}
        </dd>
        <dt>{t('paymentIntentPanel.amount', 'Amount')}</dt>
        <dd>
          {formatAssetAmount(intent.amountStroops, 'XLM', { decimals: 7 })}{' '}
          <small>
            {t('paymentIntentPanel.stroops', '({amount} stroops)', {
              amount: intent.amountStroops,
            })}
          </small>
        </dd>
        {intent.escrowId && (
          <>
            <dt>{t('paymentIntentPanel.escrowId', 'On-chain escrow id')}</dt>
            <dd>{intent.escrowId}</dd>
          </>
        )}
        {intent.stellarTxHash && (
          <>
            <dt>{t('paymentIntentPanel.lastTransaction', 'Last transaction')}</dt>
            <dd>
              {txUrl ? (
                <a href={txUrl} target="_blank" rel="noopener noreferrer">
                  <code>{intent.stellarTxHash}</code>
                </a>
              ) : (
                <code>{intent.stellarTxHash}</code>
              )}
            </dd>
          </>
        )}
        {intent.sorobanContractId && (
          <>
            <dt>{t('paymentIntentPanel.sorobanContract', 'Soroban contract')}</dt>
            <dd>
              {contractLink ? (
                <a href={contractLink} target="_blank" rel="noopener noreferrer">
                  <code>{intent.sorobanContractId}</code>
                </a>
              ) : (
                <code>{intent.sorobanContractId}</code>
              )}
            </dd>
          </>
        )}
      </dl>

      <FormError message={actionError} />

      {NEXT_ACTION[intent.status] === 'fund' && (
        <Button onClick={() => fundMutation.mutate(intent.id)} loading={fundMutation.isPending}>
          {fundMutation.isPending
            ? t('paymentIntentPanel.funding', 'Funding on testnet…')
            : t('paymentIntentPanel.fund', 'Fund escrow')}
        </Button>
      )}
      {NEXT_ACTION[intent.status] === 'release-or-refund' && (
        <>
          <Button onClick={() => releaseMutation.mutate(intent.id)} loading={releaseMutation.isPending}>
            {releaseMutation.isPending
              ? t('paymentIntentPanel.releasing', 'Releasing…')
              : t('paymentIntentPanel.release', 'Release to facility')}
          </Button>
          <Button variant="secondary" onClick={() => refundMutation.mutate(intent.id)} loading={refundMutation.isPending}>
            {refundMutation.isPending
              ? t('paymentIntentPanel.refunding', 'Refunding…')
              : t('paymentIntentPanel.refund', 'Refund to platform')}
          </Button>
        </>
      )}
    </div>
  );
}
