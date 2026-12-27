import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  NavLink as RRNavLink,
  useLocation,
  useNavigate,
  Outlet,
} from 'react-router-dom';
import { useAuthStore } from '../store/auth-store';
import { useT } from '../i18n/useT';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { ErrorBoundary } from './ErrorBoundary';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useLogout } from '../features/auth/hooks/useLogout';
import { ProfileSwitcher } from '../features/dependents/components/ProfileSwitcher';
import { Button } from './Button';
import { Logo } from './Logo';
import { useUnreadMessageCount } from '../features/messaging/hooks/useMessageThreads';
import { OfflineBanner } from './OfflineBanner';
import { paths } from '../routes/paths';
import { preloadOnIntent } from '../routes/lazy';
import { RateLimitNotice } from './RateLimitNotice';
import { RecordSearch } from '../features/search-records/components/RecordSearch';
import { NotificationBell } from '../features/notifications/components/NotificationBell';
import { PageHeader } from './PageHeader';
import { EmailVerificationBanner } from '../features/auth/components/EmailVerificationBanner';
import { pageTitleForPath } from '../navigation/breadcrumbs';
import { PUBLIC_PAGES } from '../pages/public-routes';
import { Flag } from './Flag';
import { useRealtimeCacheSync } from '../hooks/useRealtimeCacheSync';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import styles from './Layout.module.css';
import type { NavItem } from '../navigation/types';
import { adminNavItems } from '../navigation/admin';
import { doctorNavItems } from '../navigation/doctor';
import { facilityNavItems } from '../navigation/facility';
import { guestNavItems } from '../navigation/guest';
import { patientNavItems } from '../navigation/patient';

/** Roles a user may have. Mirrored from docforum-core's model. */
type Role = 'patient' | 'doctor' | 'facility' | 'admin';

/**
 * Role-aware navigation entries, one file per role in src/navigation/. Items
 * are gated by role so unbuilt or role-inappropriate screens never appear.
 * The active item is resolved by `NavLink`'s `end` matching against the
 * current location.
 */
const NAV_ITEMS: Record<Role, NavItem[]> = {
  patient: patientNavItems,
  doctor: doctorNavItems,
  facility: facilityNavItems,
  admin: adminNavItems,
};

function roleNavItems(userRole: Role | null): NavItem[] {
  if (!userRole) return guestNavItems;
  return NAV_ITEMS[userRole].filter((item) => !item.roles || item.roles.includes(userRole));
}

/**
 * Unread count on a nav entry (issue #235). The visible number is hidden from
 * assistive tech and the count is exposed as visually hidden text instead, so
 * the link's accessible name still contains its visible label — an `aria-label`
 * like "Messages, 6 new" would fail WCAG 2.5.3 (label in name).
 */
function UnreadCount({ count }: { count: number }) {
  const t = useT();
  if (count <= 0) return null;
  return (
    <>
      <span className={styles.badge} aria-hidden="true">
        {count > 99 ? '99+' : count}
      </span>
      <span className="srOnly">{t('shell.nav.unreadCount', '{count} new', { count })}</span>
    </>
  );
}

export function Layout() {
  const t = useT();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const logoutMutation = useLogout();
  useRealtimeCacheSync();
  const location = useLocation();
  const navigate = useNavigate();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const isFirstRender = useRef(true);

  // One unread count, attached to the Messages nav entry (issue #235). It is
  // the same query the inbox uses, so a `message.created` event refreshes it.
  const unreadMessages = useUnreadMessageCount(user?.role === 'doctor');
  const items = useMemo(
    () =>
      roleNavItems(user?.role ?? null).map((item) =>
        item.badgeKey === 'unreadMessages' ? { ...item, badge: unreadMessages } : item,
      ),
    [user?.role, unreadMessages],
  );
  // Secondary entries (payments, settings) sit behind a divider so the
  // primary workflow stays on one line at 1280px. The drawer stays flat.
  const primaryItems = items.filter((item) => item.group !== 'secondary');
  const secondaryItems = items.filter((item) => item.group === 'secondary');
  const isPublicContent = PUBLIC_PAGES.some((page) => page.path === location.pathname);
  const pageTitle = useMemo(() => {
    const meta = pageTitleForPath(location.pathname);
    return meta.messageId ? t(meta.messageId, meta.label) : meta.label;
  }, [location.pathname, t]);

  // Every app route titles its tab with its own generic label (issue #237).
  // Public pages own their metadata (`usePageMeta`), so they opt out here.
  useDocumentTitle(isPublicContent ? null : pageTitle);

  // Close the drawer on route change.
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  // Keep the document's scroll offset in step with the sticky header, which
  // changes height when the actions wrap on narrow or translated layouts.
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const root = document.documentElement;
    const updateHeaderHeight = () => {
      const height = Math.ceil(header.getBoundingClientRect().height);
      root.style.setProperty('--header-height', `${height}px`);
    };

    updateHeaderHeight();
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateHeaderHeight);
    observer?.observe(header);
    window.addEventListener('resize', updateHeaderHeight);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateHeaderHeight);
      root.style.removeProperty('--header-height');
    };
  }, []);

  // SPA route changes otherwise leave focus on the clicked link. Move it
  // to the main landmark so keyboard/screen-reader users start at the new
  // content, without stealing focus on first paint.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    mainRef.current?.focus();
  }, [location.pathname]);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    toggleRef.current?.focus();
  }, []);

  // The open drawer is a modal dialog: focus moves inside, Tab is contained
  // (re-computed on every keypress, so links added later are covered), Escape
  // closes it and focus returns to the trigger. The closed drawer is inert, so
  // none of its links are reachable at all (issue #239).
  useFocusTrap(drawerRef, drawerOpen, closeDrawer);

  const logout = () => {
    logoutMutation.mutate(undefined, { onSuccess: () => navigate(paths.login, { replace: true }) });
    closeDrawer();
  };

  // Treat a half-restored session (user set, token still settling) as signed
  // out. During the boot refresh there must be no "Log out" control that can
  // flash and then disappear once the state resolves.
  const isSignedIn = Boolean(user && accessToken);

  return (
    <div className={styles.shell}>
      {/* Everything behind the drawer: inert while the drawer is open (issue #239). */}
      <div className={styles.page} inert={drawerOpen || undefined}>
      {/* Skip to content for keyboard users */}
      <a
        href="#main-content"
        className={styles.skipLink}
        onClick={(event) => {
          event.preventDefault();
          const main = mainRef.current;
          if (!main) return;
          main.focus({ preventScroll: true });
          main.scrollIntoView?.({ block: 'start' });
        }}
      >
        {t('shell.skipLink', 'Skip to content')}
      </a>

      <OfflineBanner />
      {/* Global, non-blocking 429 notice (issue #80). */}
      <RateLimitNotice />

      <header ref={headerRef} className={styles.header} role="banner">
        <div className={styles.brandBar}>
          <button
            ref={toggleRef}
            className={styles.menuToggle}
            aria-expanded={drawerOpen}
            aria-controls="mobile-drawer"
            aria-label={t('shell.menuToggle', 'Toggle navigation menu')}
            onClick={() => setDrawerOpen((open) => !open)}
          >
            <span className={styles.toggleBar} />
            <span className={styles.toggleBar} />
            <span className={styles.toggleBar} />
          </button>
          <Link to={paths.home} className={styles.brand} aria-label={t('shell.brandAria', 'DocForum home')}>
            <Logo size={24} />
            <span>DocForum</span>
          </Link>
        </div>

        <nav className={styles.desktopNav} role="navigation" aria-label={t('shell.nav.main', 'Main')}>
          {primaryItems.map((item) => (
            <RRNavLink
              key={item.to}
              to={item.to}
              {...preloadOnIntent(item.to)}
              className={({ isActive }) =>
                styles.navLink + (isActive ? ` ${styles.navLinkActive}` : '')
              }
              end={item.to === '/'}
            >
              {item.messageId ? t(item.messageId, item.label) : item.label}
              <UnreadCount count={item.badge ?? 0} />
            </RRNavLink>
          ))}
          {secondaryItems.length > 0 && (
            <span className={styles.navGroupDivider} aria-hidden="true" />
          )}
          {secondaryItems.map((item) => (
            <RRNavLink
              key={item.to}
              to={item.to}
              {...preloadOnIntent(item.to)}
              className={({ isActive }) =>
                styles.navLink + (isActive ? ` ${styles.navLinkActive}` : '')
              }
            >
              {item.messageId ? t(item.messageId, item.label) : item.label}
              <UnreadCount count={item.badge ?? 0} />
            </RRNavLink>
          ))}
          {user && (
            <Flag name="notification_preferences">
              <RRNavLink
                to={paths.notificationSettings}
                {...preloadOnIntent(paths.notificationSettings)}
                className={({ isActive }) =>
                  styles.navLink + (isActive ? ` ${styles.navLinkActive}` : '')
                }
              >
                {t('shell.nav.notifications', 'Notifications')}
              </RRNavLink>
            </Flag>
          )}
          {isSignedIn && user && (
            <>
              <span className={styles.userChip}>
                {user.email} <span className={styles.roleBadge} data-role={user.role}>{t(`roles.${user.role}`, user.role)}</span>
              </span>
            </>
          )}
        </nav>

        <div className={styles.headerActions}>
          <LanguageSwitcher />
          <RecordSearch />
          {/* In-app inbox (issue #107): unread badge + dropdown, then the
              full list at /notifications. Hidden while signed out. */}
          <NotificationBell />
          {isSignedIn && (
            <>
              <ProfileSwitcher />
              <Button variant="secondary" onClick={logout} loading={logoutMutation.isPending} size="small">
                {logoutMutation.isPending ? t('nav.loggingOut', 'Logging out…') : t('nav.logOut', 'Log out')}
              </Button>
            </>
          )}
        </div>
      </header>

      {isSignedIn && <EmailVerificationBanner />}

      <main
        ref={mainRef}
        className={styles.main}
        id="main-content"
        role="main"
        tabIndex={-1}
      >
        {/* The shell shows the breadcrumb trail (#234) but no heading: each
            page renders its own single <h1> (#238). Public information pages
            (#120) render their own <header> and get neither. */}
        {isPublicContent ? null : <PageHeader title={pageTitle} showTitle={false} />}
        <ErrorBoundary key={location.pathname} level="route">
          <Outlet context={{}} />
        </ErrorBoundary>
      </main>

      <footer className={styles.footer} role="contentinfo">
        <span>{t('app.footer', 'DocForum — care continuity, escrow-secured fulfillment.')}</span>
        <Link to={paths.accessibility} className={styles.navLink}>
          {t('app.accessibility', 'Accessibility')}
        </Link>
        {/* Router link, not a raw href: under the GitHub Pages base path a bare
            "/…" href leaves the app. The analytics disclosure moved to
            /privacy/analytics when /privacy became the public privacy page. */}
        <Link to={paths.privacyAnalytics} className={styles.footerMutedLink}>
          {t('shell.footer.privacy', 'Privacy & analytics')}
        </Link>
      </footer>
      </div>

      {/* Mobile drawer: a modal dialog while open, inert while closed (#239). */}
      <div
        ref={drawerRef}
        id="mobile-drawer"
        className={`${styles.drawer} ${drawerOpen ? styles.drawerOpen : ''}`}
        role={drawerOpen ? 'dialog' : 'navigation'}
        aria-modal={drawerOpen || undefined}
        aria-label={
          drawerOpen
            ? t('shell.drawer.dialogLabel', 'Mobile navigation menu')
            : t('shell.drawer.aria', 'Mobile navigation')
        }
        aria-hidden={drawerOpen ? undefined : true}
        inert={!drawerOpen}
        tabIndex={-1}
      >
        <div className={styles.drawerHeader}>
          <Logo size={24} />
          <span className={styles.drawerTitle}>DocForum</span>
          <button
            className={styles.drawerClose}
            aria-label={t('shell.drawer.close', 'Close navigation menu')}
            onClick={closeDrawer}
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {isSignedIn && user ? (
          <>
            <nav className={styles.drawerNav} aria-label={t('shell.drawer.aria', 'Mobile navigation')}>
              {items.map((item) => (
                <RRNavLink
                  key={item.to}
                  to={item.to}
                  {...preloadOnIntent(item.to)}
                  className={({ isActive }) =>
                    styles.drawerLink +
                    (isActive ? ` ${styles.drawerLinkActive}` : '')
                  }
                  end={item.to === '/'}
                  onClick={closeDrawer}
                >
                  {item.messageId ? t(item.messageId, item.label) : item.label}
                  <UnreadCount count={item.badge ?? 0} />
                </RRNavLink>
              ))}
              <RRNavLink
                to={paths.accountSecurity}
                {...preloadOnIntent(paths.accountSecurity)}
                className={({ isActive }) =>
                  styles.drawerLink + (isActive ? ` ${styles.drawerLinkActive}` : '')
                }
                onClick={closeDrawer}
              >
                {t('accountSecurity.nav', 'Account security')}
              </RRNavLink>
              <Flag name="notification_preferences">
                <RRNavLink
                  to={paths.notificationSettings}
                  {...preloadOnIntent(paths.notificationSettings)}
                  className={({ isActive }) =>
                    styles.drawerLink +
                    (isActive ? ` ${styles.drawerLinkActive}` : '')
                  }
                  onClick={closeDrawer}
                >
                  {t('shell.nav.notifications', 'Notifications')}
                </RRNavLink>
              </Flag>
            </nav>
            <div className={styles.drawerUser}>
              <span className={styles.drawerEmail}>{user.email}</span>
              <span className={styles.roleBadge} data-role={user.role}>{t(`roles.${user.role}`, user.role)}</span>
              <Button variant="secondary" onClick={logout} loading={logoutMutation.isPending} fullWidth>
                {logoutMutation.isPending ? t('nav.loggingOut', 'Logging out…') : t('nav.logOut', 'Log out')}
              </Button>
            </div>
          </>
        ) : (
          <>
            <nav className={styles.drawerNav} aria-label={t('shell.drawer.aria', 'Mobile navigation')}>
              {items.map((item) => (
                <RRNavLink
                  key={item.to}
                  to={item.to}
                  {...preloadOnIntent(item.to)}
                  className={({ isActive }) =>
                    styles.drawerLink +
                    (isActive ? ` ${styles.drawerLinkActive}` : '')
                  }
                  end={item.to === '/'}
                  onClick={closeDrawer}
                >
                  {item.messageId ? t(item.messageId, item.label) : item.label}
                </RRNavLink>
              ))}
            </nav>
          </>
        )}
      </div>

      {/* Overlay behind the drawer when open */}
      {drawerOpen && (
        <div className={styles.drawerOverlay} onClick={closeDrawer} aria-hidden="true" />
      )}

    </div>
  );
}
