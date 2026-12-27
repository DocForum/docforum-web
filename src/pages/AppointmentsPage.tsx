import { Link } from 'react-router-dom';
import { ActingForBanner } from '../features/dependents/components/ActingForBanner';
import { AppointmentList } from '../features/appointments/components/AppointmentList';
import styles from './AppointmentsPage.module.css';

export function AppointmentsPage() {
  return (
    <div className={`container ${styles.page}`}>
      <ActingForBanner />
      <header className={styles.header}>
        <h1 className={styles.title}>My appointments</h1>
        <p className={styles.subtitle}>
          Every visit on your record, newest bookings first — open one to check in, reschedule or read your intake.
        </p>
      </header>
      <AppointmentList />
      <p className={styles.footer}>
        <Link to="/patient/doctors">Find another doctor</Link>
      </p>
    </div>
  );
}
