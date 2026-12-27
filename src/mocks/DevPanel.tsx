// Development-only panel for mock mode (issue #95): role switcher, scenario
// toggles (empty states / forced errors), artificial latency, and fixture
// reset. Rendered into its own React root from src/mocks/setup.ts — the
// application tree itself never imports anything under src/mocks/.
import { useEffect, useState } from 'react';
import { queryClient } from '../query-client';
import { db, resetDb } from './db';
import { notificationKeys } from '../query-keys';
import { resetMockSessions } from './handlers/auth';
import styles from './DevPanel.module.css';
import { useMockStore, type MockScenario } from './mock-store';
import { FLAG_DESCRIPTIONS, KNOWN_FLAGS } from '../features/feature-flags/flags';
import { activateMockRole, mockSignOut } from './roles';
import type { Role } from '../types/models';

const ROLES: Role[] = ['patient', 'doctor', 'facility', 'admin'];
const SCENARIOS: MockScenario[] = [
  'normal',
  'empty',
  'error',
  'network-once',
  'wallet_missing',
  'trustline_missing',
];

const SCENARIO_LABELS: Record<MockScenario, string> = {
  normal: 'normal',
  empty: 'empty states',
  error: 'errors',
  'network-once': 'network once',
  wallet_missing: 'no payout wallet',
  trustline_missing: 'missing trustline',
};

let simulatedCount = 0;

/**
 * Adds an unread notification to the mock inbox and refetches it, so the
 * bell's "new notification" announcement (issue #246) can be checked with a
 * screen reader without waiting for the 60s poll.
 */
function simulateNotification(): void {
  simulatedCount += 1;
  db.notifications.push({
    id: `ntf-simulated-${simulatedCount}`,
    kind: 'system_announcement',
    title: `Simulated notification ${simulatedCount} (fake)`,
    body: 'Added from the mock API panel to test new-notification announcements.',
    link: null,
    readAt: null,
    createdAt: new Date().toISOString(),
  });
  void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
}

export function DevPanel() {
  const [open, setOpen] = useState(true);
  const [pseudo, setPseudo] = useState(false);
  const scenario = useMockStore((s) => s.scenario);
  const latencyMs = useMockStore((s) => s.latencyMs);
  const activeRole = useMockStore((s) => s.activeRole);
  const flagOverrides = useMockStore((s) => s.flagOverrides);
  const setScenario = useMockStore((s) => s.setScenario);
  const setLatencyMs = useMockStore((s) => s.setLatencyMs);
  const setFlagOverride = useMockStore((s) => s.setFlagOverride);
  const resetFlagOverrides = useMockStore((s) => s.resetFlagOverrides);

  // Dev-only pseudo-locale toggle (issue #515). The dynamic import lives
  // behind `import.meta.env.DEV` so preview builds (mocks enabled, DEV false)
  // and production never include the pseudo module.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    void import('../i18n/pseudo').then((mod) => {
      if (cancelled) return;
      setPseudo(mod.isPseudoLocaleEnabled());
      unsubscribe = mod.subscribePseudoLocale(setPseudo);
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  if (!open) {
    return (
      <button type="button" className={styles.pill} onClick={() => setOpen(true)}>
        MOCK API
      </button>
    );
  }

  return (
    <aside className={styles.panel} aria-label="Mock API development panel">
      <div className={styles.header}>
        <span className={styles.title}>Mock API</span>
        <button type="button" className={styles.close} onClick={() => setOpen(false)}>
          Hide
        </button>
      </div>

      <p className={styles.warning}>
        All data is fake (example.test emails, demo personas). Nothing is persisted —
        fixtures reset on reload.
      </p>

      <div className={styles.group}>
        <span className={styles.groupLabel} id="mock-role-label">
          Signed in as
        </span>
        <div className={styles.segmented} role="group" aria-labelledby="mock-role-label">
          {ROLES.map((role) => (
            <button
              key={role}
              type="button"
              className={`${styles.option} ${activeRole === role ? styles.optionActive : ''}`}
              aria-pressed={activeRole === role}
              onClick={() => {
                activateMockRole(role);
                queryClient.invalidateQueries();
              }}
            >
              {role}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.group}>
        <span className={styles.groupLabel} id="mock-scenario-label">
          Scenario
        </span>
        <div className={styles.segmented} role="group" aria-labelledby="mock-scenario-label">
          {SCENARIOS.map((s) => (
            <button
              key={s}
              type="button"
              className={`${styles.option} ${scenario === s ? styles.optionActive : ''}`}
              aria-pressed={scenario === s}
              onClick={() => {
                setScenario(s);
                // Drop cached responses so the new scenario is visible
                // immediately instead of waiting for staleness.
                queryClient.invalidateQueries();
              }}
            >
              {SCENARIO_LABELS[s]}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.group}>
        <span className={styles.groupLabel} id="mock-flags-label">
          Feature flags (evaluated client view)
        </span>
        <div className={styles.flagList} role="group" aria-labelledby="mock-flags-label">
          {KNOWN_FLAGS.map((flag) => {
            const checked = flagOverrides[flag] ?? flag === 'notification_preferences';
            return (
              // eslint-disable-next-line jsx-a11y/label-has-associated-control -- label wraps checkbox and nested flag name/description spans (https://github.com/DocForum/docforum-web/issues/458)
              <label key={flag} htmlFor={`mock-flag-${flag}`} className={styles.flagRow} title={FLAG_DESCRIPTIONS[flag]}>
                <input
                  id={`mock-flag-${flag}`}
                  type="checkbox"
                  checked={checked}
                  onChange={(event) => {
                    setFlagOverride(flag, event.target.checked);
                    queryClient.invalidateQueries({ queryKey: ['me', 'flags'] });
                  }}
                />
                <span>
                  <code>{flag}</code>
                  <small>{FLAG_DESCRIPTIONS[flag]}</small>
                </span>
              </label>
            );
          })}
        </div>
        <button
          type="button"
          className={styles.action}
          onClick={() => {
            resetFlagOverrides();
            queryClient.invalidateQueries({ queryKey: ['me', 'flags'] });
          }}
        >
          Reset flags
        </button>
      </div>

      {import.meta.env.DEV ? (
        <div className={styles.group}>
          <span className={styles.groupLabel} id="mock-locale-label">
            Locale preview
          </span>
          <div className={styles.segmented} role="group" aria-labelledby="mock-locale-label">
            <button
              type="button"
              className={`${styles.option} ${pseudo ? styles.optionActive : ''}`}
              aria-pressed={pseudo}
              onClick={() => {
                void import('../i18n/pseudo').then((mod) =>
                  mod.setPseudoLocale(!mod.isPseudoLocaleEnabled()),
                );
              }}
            >
              Pseudo-locale
            </button>
          </div>
        </div>
      ) : null}

      <div className={styles.group}>
        <label className={styles.groupLabel} htmlFor="mock-latency">
          Response latency
        </label>
        <div className={styles.latencyRow}>
          <input
            id="mock-latency"
            type="range"
            min={0}
            max={3000}
            step={250}
            value={latencyMs}
            onChange={(e) => setLatencyMs(Number(e.target.value))}
          />
          <output className={styles.latencyValue} htmlFor="mock-latency">
            {latencyMs === 0 ? 'none' : `${latencyMs} ms`}
          </output>
        </div>
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.action}
          onClick={() => {
            resetDb();
            resetMockSessions();
            queryClient.invalidateQueries();
          }}
        >
          Reset data
        </button>
        <button type="button" className={styles.action} onClick={simulateNotification}>
          Simulate a new notification
        </button>
        <button type="button" className={styles.action} onClick={mockSignOut}>
          Sign out
        </button>
      </div>
    </aside>
  );
}
