import type { LabResultFlag } from '../../../../types/models';
import { flagLabel } from '../flags';
import { useT } from '../../../../i18n/useT';
import styles from './LabResults.module.css';

export function ResultFlagBadge({ flag }: { flag: LabResultFlag }) {
  const t = useT();
  return (
    <span className={`${styles.flag} ${styles[`flag_${flag}`]}`} data-flag={flag}>
      {flagLabel(flag, t)}
    </span>
  );
}
