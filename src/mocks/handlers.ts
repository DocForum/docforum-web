// All mock handlers, composed. Order matters only where paths could
// overlap — specific (`/patients/me/…`) before generic (`/patients/:id/…`).
import { accountHandlers } from './handlers/account';
import { adminOverviewHandlers } from './handlers/admin-overview';
import { adminUserHandlers } from './handlers/admin-users';
import { adminVerificationHandlers } from './handlers/admin-verification';
import { adminHandlers } from './handlers/admin';
import { adminMetricsHandlers } from './handlers/admin-metrics';
import { appointmentHandlers } from './handlers/appointments';
import { authHandlers } from './handlers/auth';
import { careThreadHandlers } from './handlers/care-thread';
import { consultationHandlers } from './handlers/consultation';
import { consultationOrderHandlers } from './handlers/consultation-orders';
import { disputesHandlers } from './handlers/disputes';
import { dependentHandlers } from './handlers/dependents';
import { doctorTodayHandlers } from './handlers/doctor-today';
import { facilityTeamHandlers } from './handlers/facility-team';
import { featureFlagHandlers } from './handlers/feature-flags';
import { eventHandlers } from './handlers/events';
import { facilityHandlers } from './handlers/facility';
import { facilitySettingsHandlers } from './handlers/facility-settings';
import { followUpHandlers } from './handlers/follow-ups';
import { healthProfileHandlers } from './handlers/health-profile';
import { insightsHandlers } from './handlers/insights';
import { integrationsHandlers } from './handlers/integrations';
import { labResultHandlers } from './handlers/lab-results';
import { messagingHandlers } from './handlers/messaging';
import { onboardingHandlers } from './handlers/onboarding';
import { notificationHandlers } from './handlers/notifications';
import { orderHandlers } from './handlers/orders';
import { paymentsHandlers } from './handlers/payments';
import { queueHandlers } from './handlers/queue';
import { searchHandlers } from './handlers/search';
import { adminClosuresHandlers } from './handlers/admin-closures';
import { verificationHandlers } from './handlers/verifications';

export const handlers = [
  ...authHandlers,
  ...accountHandlers,
  ...adminOverviewHandlers,
  ...adminUserHandlers,
  ...adminVerificationHandlers,
  ...adminMetricsHandlers,
  // `/appointments/doctor` must win over `/appointments/:id`.
  ...doctorTodayHandlers,
  ...appointmentHandlers,
  ...labResultHandlers,
  ...dependentHandlers,
  ...healthProfileHandlers,
  ...careThreadHandlers,
  ...consultationHandlers,
  ...consultationOrderHandlers,
  ...followUpHandlers,
  ...queueHandlers,
  ...messagingHandlers,
  ...notificationHandlers,
  ...insightsHandlers,
  ...orderHandlers,
  ...facilityHandlers,
  ...facilitySettingsHandlers,
  ...facilityTeamHandlers,
  ...onboardingHandlers,
  ...featureFlagHandlers,
  ...eventHandlers,
  ...integrationsHandlers,
  ...orderHandlers,
  ...paymentsHandlers,
  ...searchHandlers,
  ...adminClosuresHandlers,
  ...disputesHandlers,
  ...verificationHandlers,
  ...adminHandlers,
];
