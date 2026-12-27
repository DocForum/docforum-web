import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button';
import { useTableUrlState } from '../../../components/DataTable';
import { InlineError } from '../../../components/states/InlineError';
import { Skeleton } from '../../../components/states/Skeleton';
import { formatInstant } from '../../../i18n/format';
import { describeError } from '../../../services/error-catalogue';
import type { AdminUser, AdminUserState } from '../../../types/models';
import { useAdminUsers } from '../hooks/useAdminUsers';
import {
  ADMIN_USER_FILTERS,
  ADMIN_USERS_TABLE_ID,
  accountState,
  hasDroppedFilters,
  toAdminUserQuery,
} from '../query';
import { AdminInvitesPanel } from './AdminInvitesPanel';
import { AdminUserDialog } from './AdminUserDialog';
import styles from './AdminUsers.module.css';

const SELECT_FILTERS = ADMIN_USER_FILTERS.filter((filter) => filter.type === 'select');

const ALL_LABEL: Record<string, string> = { role: 'All roles', state: 'All statuses' };

const STATE_LABEL: Record<AdminUserState, string> = {
  active: 'Active',
  deactivated: 'Deactivated',
  deleted: 'Deleted',
};

/** Filterable, cursor-paged account directory with deactivate/reactivate
 * (issues #70, #424). Filters and the cursor live in the URL so a refresh or a
 * shared link lands on the same view; invalid values are dropped and said so. */
export function AdminUsersConsole() {
  const [searchParams] = useSearchParams();
  const { filterValues, cursor, setFilter, resetFilters, setCursor } = useTableUrlState({
    id: ADMIN_USERS_TABLE_ID,
    filters: ADMIN_USER_FILTERS,
  });
  const users = useAdminUsers(toAdminUserQuery(filterValues, cursor));
  const emailPrefix = filterValues.emailPrefix ?? '';
  const [emailInput, setEmailInput] = useState(emailPrefix);
  const [selected, setSelected] = useState<AdminUser | null>(null);
  // Cursors only point forward, so "Previous" needs the pages already visited.
  // The URL holds the current one; an unknown (bookmarked) one goes to the start.
  const [visited, setVisited] = useState<(string | null)[]>([null]);

  useEffect(() => {
    setEmailInput(emailPrefix);
  }, [emailPrefix]);

  function changeFilter(key: string, value: string) {
    setVisited([null]);
    setFilter(key, value);
  }

  function goNext() {
    const next = users.data?.nextCursor;
    if (!next) return;
    setVisited((pages) => {
      const index = pages.indexOf(cursor);
      return [...(index === -1 ? [null, cursor] : pages.slice(0, index + 1)), next];
    });
    setCursor(next);
  }

  function goPrevious() {
    const index = visited.indexOf(cursor);
    setCursor(index > 0 ? visited[index - 1] : null);
  }

  function retry() {
    // A stale cursor fails the same way every time; start over instead.
    if (cursor && describeError(users.error).code === 'INVALID_CURSOR') setCursor(null);
    else void users.refetch();
  }

  return (
    <div className={styles.page}>
      {hasDroppedFilters(searchParams, filterValues) && (
        <p className={styles.notice} role="status">
          Some of the filters in the link weren&apos;t recognised, so they were ignored.
        </p>
      )}

      <section className="card" aria-labelledby="admin-users-heading">
        <h1 id="admin-users-heading" className={styles.title}>
          Users
        </h1>
        <p className={styles.muted}>
          Find an account to deactivate or reactivate it. Lists show only the details needed to identify an account.
        </p>

        <form
          className={styles.filters}
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            changeFilter('emailPrefix', emailInput.trim());
          }}
        >
          <div className={styles.field}>
            <label htmlFor="user-search" className={styles.label}>
              Email starts with
            </label>
            <input
              id="user-search"
              type="search"
              className={styles.input}
              value={emailInput}
              onChange={(event) => setEmailInput(event.target.value)}
              placeholder="name@example.org"
              maxLength={200}
              autoComplete="off"
              spellCheck={false}
            />
          </div>

          {SELECT_FILTERS.map((filter) => (
            <div key={filter.key} className={styles.field}>
              <label htmlFor={`user-${filter.key}`} className={styles.label}>
                {filter.label}
              </label>
              <select
                id={`user-${filter.key}`}
                className={styles.input}
                value={filterValues[filter.key] ?? ''}
                onChange={(event) => changeFilter(filter.key, event.target.value)}
              >
                <option value="">{ALL_LABEL[filter.key]}</option>
                {filter.options?.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          ))}

          <div className={styles.filterActions}>
            <Button type="submit">Search</Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setEmailInput('');
                setVisited([null]);
                resetFilters();
              }}
            >
              Clear
            </Button>
          </div>
        </form>

        {users.isPending && <Skeleton lines={5} label="Loading users" />}

        {users.isError && (
          <InlineError
            title="We couldn't load users"
            message="Nothing has changed. Please try again."
            onRetry={retry}
          />
        )}

        {users.data && users.data.items.length === 0 && (
          <p className={styles.muted}>No accounts match those filters.</p>
        )}

        {users.data && users.data.items.length > 0 && (
          <table className={styles.table}>
            <caption className={styles.srOnly}>Users matching the current filters, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Email</th>
                <th scope="col">Role</th>
                <th scope="col">Status</th>
                <th scope="col">Created</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {users.data.items.map((user) => {
                const state = accountState(user);
                return (
                  <tr key={user.id}>
                    <th scope="row">{state === 'deleted' ? 'Deleted account' : user.email}</th>
                    <td className={styles.capitalise}>{user.role}</td>
                    <td>
                      <span className={state === 'active' ? styles.statusActive : styles.statusOff}>
                        {STATE_LABEL[state]}
                      </span>
                    </td>
                    <td>{formatInstant(user.createdAt, { dateStyle: 'medium' })}</td>
                    <td>
                      {state === 'deleted' ? (
                        <span className={styles.muted}>None</span>
                      ) : (
                        <Button
                          variant="secondary"
                          size="small"
                          aria-label={`Manage ${user.email}`}
                          onClick={() => setSelected(user)}
                        >
                          Manage
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {users.data && (cursor || users.data.nextCursor) && (
          <nav className={styles.pagination} aria-label="Users pages">
            <Button variant="secondary" size="small" disabled={!cursor} onClick={goPrevious}>
              Previous
            </Button>
            <Button
              variant="secondary"
              size="small"
              // While a page loads the previous one stays on screen, so its
              // cursor belongs to the wrong page.
              disabled={!users.data.nextCursor || users.isPlaceholderData}
              onClick={goNext}
            >
              Next
            </Button>
          </nav>
        )}
      </section>

      <AdminInvitesPanel />

      {selected && <AdminUserDialog user={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
