import styles from './FormError.module.css';

interface FormErrorProps {
  message: string | null;
  /**
   * Id for the message element, so the field it belongs to can point at it
   * with `aria-describedby`. The `role="alert"` announcement is live, so the
   * error is heard once when it appears.
   */
  id?: string;
}

export function FormError({ message, id }: FormErrorProps) {
  if (!message) return null;
  return (
    <p className={styles.error} role="alert" id={id}>
      {message}
    </p>
  );
}
