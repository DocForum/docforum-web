// Flag/status copy for the patient lab results viewer (issue #24). Pure and
// testable without a DOM: every flag state has exactly one sentence, and the
// critical/abnormal states explain what happens next instead of printing
// alarming raw text.
import type {
  LabResultAcknowledgement,
  LabResultFlag,
  LabResultStatus,
} from '../../../types/models';
import { formatInstant } from '../../../i18n/format';
import { plainTranslate, type Translate } from '../../../i18n/useT';

export const FLAG_LABEL: Record<LabResultFlag, string> = {
  normal: 'In the usual range',
  abnormal: 'Outside the usual range',
  critical: 'Needs prompt attention',
};

export const FLAG_EXPLANATION: Record<LabResultFlag, string> = {
  normal: 'Every measured value is inside the reference range for you.',
  abnormal: 'At least one value is outside the usual range. This is common and is not automatically serious.',
  critical:
    'At least one value needs prompt attention. Your doctor has been notified — do not wait for a routine appointment.',
};

export const STATUS_LABEL: Record<LabResultStatus, string> = {
  pending: 'Waiting for the lab',
  held: 'Being reviewed by your doctor',
  available: 'Ready to view',
  reviewed: 'Reviewed by your doctor',
};

export function flagLabel(flag: LabResultFlag, t: Translate = plainTranslate): string {
  switch (flag) {
    case 'normal':
      return t('labResults.flag.normal', 'In the usual range');
    case 'abnormal':
      return t('labResults.flag.abnormal', 'Outside the usual range');
    case 'critical':
      return t('labResults.flag.critical', 'Needs prompt attention');
  }
}

export function flagExplanation(flag: LabResultFlag, t: Translate = plainTranslate): string {
  switch (flag) {
    case 'normal':
      return t(
        'labResults.explanation.normal',
        'Every measured value is inside the reference range for you.',
      );
    case 'abnormal':
      return t(
        'labResults.explanation.abnormal',
        'At least one value is outside the usual range. This is common and is not automatically serious.',
      );
    case 'critical':
      return t(
        'labResults.explanation.critical',
        'At least one value needs prompt attention. Your doctor has been notified — do not wait for a routine appointment.',
      );
  }
}

export function statusLabel(status: LabResultStatus, t: Translate = plainTranslate): string {
  switch (status) {
    case 'pending':
      return t('labResults.status.pending', 'Waiting for the lab');
    case 'held':
      return t('labResults.status.held', 'Being reviewed by your doctor');
    case 'available':
      return t('labResults.status.available', 'Ready to view');
    case 'reviewed':
      return t('labResults.status.reviewed', 'Reviewed by your doctor');
  }
}

export function valueFlagLabel(flag: LabResultFlag, t: Translate = plainTranslate): string {
  switch (flag) {
    case 'normal':
      return t('labResults.valueFlag.normal', 'In range');
    case 'abnormal':
      return t('labResults.valueFlag.abnormal', 'Outside range');
    case 'critical':
      return t('labResults.valueFlag.critical', 'Needs attention');
  }
}

/** A held result must not be readable or downloadable before review. */
export function canViewFile(status: LabResultStatus): boolean {
  return status === 'available' || status === 'reviewed';
}

export interface AcknowledgementCopy {
  tone: 'info' | 'warning' | 'critical';
  heading: string;
  body: string;
}

/**
 * What happens next for a flagged result. Returns null for a normal result
 * (there is nothing to escalate). The acknowledgement status comes from the
 * backend; this function never assumes a doctor has been notified.
 */
export function acknowledgementCopy(
  acknowledgement: LabResultAcknowledgement | null | undefined,
  flag: LabResultFlag,
  t: Translate = plainTranslate,
): AcknowledgementCopy | null {
  if (flag === 'normal') return null;
  const nextStep = acknowledgement?.nextStep?.trim();

  if (acknowledgement?.status === 'acknowledged') {
    return {
      tone: flag === 'critical' ? 'warning' : 'info',
      heading: t('labResults.ack.reviewed', '{doctor} has reviewed this result', {
        doctor: acknowledgement.acknowledgedBy ?? t('labResults.ack.yourDoctor', 'Your doctor'),
      }),
      body:
        nextStep ??
        (acknowledgement.acknowledgedAt
          ? t(
              'labResults.ack.reviewedOn',
              'Reviewed on {date}. If anything has changed, contact the clinic.',
              {
                date: formatInstant(acknowledgement.acknowledgedAt, {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                }),
              },
            )
          : t('labResults.ack.contactClinic', 'If anything has changed, contact the clinic.')),
    };
  }

  return {
    tone: flag === 'critical' ? 'critical' : 'warning',
    heading:
      flag === 'critical'
        ? t('labResults.ack.criticalHeading', 'Your doctor has been notified')
        : t('labResults.ack.abnormalHeading', 'Your doctor will see this result'),
    body:
      nextStep ??
      (flag === 'critical'
        ? t(
            'labResults.ack.criticalBody',
            'The clinic has been alerted and will contact you. If you feel very unwell, seek urgent care now.',
          )
        : t(
            'labResults.ack.abnormalBody',
            'Your doctor reviews flagged results and will contact you if anything needs following up.',
          )),
  };
}
