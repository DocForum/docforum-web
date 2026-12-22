import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button';
import { InlineError } from '../../../components/states/InlineError';
import { Skeleton } from '../../../components/states/Skeleton';
import type { AdminUser, AdminUserRoleFilter, AdminUserStatusFilter } from '../../../types/models';
import { useT } from '../../../i18n/useT';
import { useAdminUsers } from '../hooks/useAdminUsers';
import { adminRoleLabel, adminUserStatusLabel, parseAdminUserQuery, toAdminUserSearch } from '../query';
import { AdminInvitesPanel } from './AdminInvitesPanel';
import { AdminUserDialog } from './AdminUserDialog';
import styles from './AdminUsers.module.css';

/** Searchable, filterable, paginated user list with deactivate/reactivate
 * (issue #70). Search, role, status and page live in the URL so a refresh or a
 * shared link lands on the same view; invalid values are dropped and said so. */
export function AdminUsersConsole() {
  const t = useT();
  const [searchParams, setSearchParams] = useSearchParams();
  const { query, droppedInvalid } = parseAdminUserQuery(searchParams);
  const users = useAdminUsers(query);
  const [searchInput, setSearchInput] = useState(query.search);
  const [selected, setSelected] = useState<AdminUser | null>(null);

  const roleOptions: { value: AdminUserRoleFilter; label: string }[] = [
    { value: 'all', label: t('adminUsers.roleFilter.all', 'All roles') },
    { value: 'patient', label: t('adminUsers.roleFilter.patient', 'Patients') },
    { value: 'doctor', label: t('adminUsers.roleFilter.doctor', 'Doctors') },
    { value: 'facility', label: t('adminUsers.roleFilter.facility', 'Facility staff') },
    { value: 'admin', label: t('adminUsers.roleFilter.admin', 'Admins') },
  ];

  const statusOptions: { value: AdminUserStatusFilter; label: string }[] = [
    { value: 'all', label: t('adminUsers.statusFilter.all', 'All statuses') },
    { value: 'active', label: t('adminUsers.statusFilter.active', 'Active') },
    { value: 'deactivated', label: t('adminUsers.statusFilter.deactivated', 'Deactivated') },
  ];

  useEffect(() => {
    setSearchInput(query.search);
  }, [query.search]);

  function update(patch: Partial<typeof query>) {
    setSearchParams(toAdminUserSearch({ ...query, ...patch }));
  }

  const totalPages = users.data ? Math.max(1, Math.ceil(users.data.total / query.pageSize)) : 1;

  return (
    <div className={styles.page}>
      {droppedInvalid && (
        <p className={styles.notice} role="status">
          {t('adminUsers.invalidFilters', "Some of the filters in the link weren't recognised, so they were ignored.")}
        </p>
      )}

      <section className="card" aria-labelledby="admin-users-heading">
        <h1 id="admin-users-heading" className={styles.title}>
          {t('adminUsers.title', 'Users')}
        </h1>
        <p className={styles.muted}>
          {t(
            'adminUsers.subtitle',
            'Find an account to deactivate or reactivate it. Lists show only the details needed to identify an account.',
          )}
        </p>

        <form
          className={styles.filters}
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            update({ search: searchInput.trim(), page: 1 });
          }}
        >
          <div className={styles.field}>
            <label htmlFor="user-search" className={styles.label}>
              {t('adminUsers.searchLabel', 'Search by email or name')}
            </label>
            <input
              id="user-search"
              type="search"
              className={styles.input}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={t('adminUsers.searchPlaceholder', 'name@example.org')}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="user-role" className={styles.label}>
              {t('adminUsers.roleLabel', 'Role')}
            </label>
            <select
              id="user-role"
              className={styles.input}
              value={query.role}
              onChange={(event) => update({ role: event.target.value as AdminUserRoleFilter, page: 1 })}
            >
              {roleOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="user-status" className={styles.label}>
              {t('adminUsers.statusLabel', 'Status')}
            </label>
            <select
              id="user-status"
              className={styles.input}
              value={query.status}
              onChange={(event) =>
                update({ status: event.target.value as AdminUserStatusFilter, page: 1 })
              }
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.filterActions}>
            <Button type="submit">{t('adminUsers.search', 'Search')}</Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setSearchInput('');
                setSearchParams(new URLSearchParams());
              }}
            >
              {t('adminUsers.clear', 'Clear')}
            </Button>
          </div>
        </form>

        {users.isPending && <Skeleton lines={5} label={t('adminUsers.loading', 'Loading users')} />}

        {users.isError && (
          <InlineError
            title={t('adminUsers.errorTitle', "We couldn't load users")}
            message={t('adminUsers.errorMessage', 'Nothing has changed. Please try again.')}
            onRetry={() => users.refetch()}
          />
        )}

        {users.data && users.data.items.length === 0 && (
          <p className={styles.muted}>{t('adminUsers.empty', 'No accounts match those filters.')}</p>
        )}

        {users.data && users.data.items.length > 0 && (
          <>
            <table className={styles.table}>
              <caption className={styles.srOnly}>
                {t('adminUsers.caption', 'Users matching the current filters, page {page} of {totalPages}', {
                  page: users.data.page,
                  totalPages,
                })}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{t('adminUsers.col.name', 'Name')}</th>
                  <th scope="col">{t('adminUsers.col.email', 'Email')}</th>
                  <th scope="col">{t('adminUsers.col.role', 'Role')}</th>
                  <th scope="col">{t('adminUsers.col.status', 'Status')}</th>
                  <th scope="col" className={styles.numeric}>
                    {t('adminUsers.col.sessions', 'Sessions')}
                  </th>
                  <th scope="col">{t('adminUsers.col.action', 'Action')}</th>
                </tr>
              </thead>
              <tbody>
                {users.data.items.map((user) => (
                  <tr key={user.id}>
                    <th scope="row">{user.fullName}</th>
                    <td>{user.email}</td>
                    <td className={styles.capitalise}>{adminRoleLabel(user.role, t)}</td>
                    <td>
                      <span className={user.status === 'active' ? styles.statusActive : styles.statusOff}>
                        {adminUserStatusLabel(user.status, t)}
                      </span>
                    </td>
                    <td className={styles.numeric}>{user.activeSessionCount}</td>
                    <td>
                      <Button variant="secondary" size="small" onClick={() => setSelected(user)}>
                        {t('adminUsers.manage', 'Manage')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className={styles.pagination}>
              <Button
                variant="secondary"
                size="small"
                disabled={query.page <= 1}
                onClick={() => update({ page: query.page - 1 })}
              >
                {t('adminUsers.previous', 'Previous')}
              </Button>
              <span className={styles.muted}>
                {t(
                  'adminUsers.pagination',
                  'Page {page} of {totalPages} · {total, plural, one {# account} other {# accounts}}',
                  { page: users.data.page, totalPages, total: users.data.total },
                )}
              </span>
              <Button
                variant="secondary"
                size="small"
                disabled={query.page >= totalPages}
                onClick={() => update({ page: query.page + 1 })}
              >
                {t('adminUsers.next', 'Next')}
              </Button>
            </div>
          </>
        )}
      </section>

      <AdminInvitesPanel />

      {selected && <AdminUserDialog user={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
