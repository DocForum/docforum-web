import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../../components/Button';
import { Spinner } from '../../../components/Spinner';
import { useAuthStore } from '../../../store/auth-store';
import { catalogKeys } from '../../../query-keys';
import { ApiError } from '../../../services/api-client';
import * as service from '../../../services/admin-catalogs-service';
import type {
  AdminCatalogInput,
  CatalogKind,
} from '../../../types/models';
import styles from './CatalogConsole.module.css';
import { useT, type Translator } from '../../../i18n/useT';

const PAGE_SIZE = 10;
const blank = { name: '', slug: '', description: '' };

type RealTab = 'specialties' | 'symptoms';

interface Row {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  active: boolean;
  usageCount?: number;
}

interface FieldErrors {
  name?: string;
  slug?: string;
  form?: string;
}

/** Map a duplicate-name/slug 409 to the field the admin needs to change. */
function duplicateFieldErrors(error: unknown, t: Translator): FieldErrors {
  if (!(error instanceof ApiError) || error.status !== 409) return {};
  const code = (error.code ?? '').toUpperCase();
  const text = `${code} ${error.message}`.toLowerCase();
  if (code.includes('SLUG') || text.includes('slug')) {
    return { slug: t('adminCatalogs.error.slugTaken', 'That slug is already in use. Choose a different slug.') };
  }
  if (code.includes('NAME') || text.includes('name')) {
    return { name: t('adminCatalogs.error.nameTaken', 'That name is already in use. Choose a different name.') };
  }
  return {
    form:
      error.message || t('adminCatalogs.error.duplicate', 'An item with these details already exists.'),
  };
}

function isRealTab(tab: CatalogKind | 'mappings'): tab is RealTab {
  return tab === 'specialties' || tab === 'symptoms';
}

export function CatalogConsole() {
  const t = useT();
  const tabs: { key: CatalogKind | 'mappings'; label: string }[] = [
    { key: 'specialties', label: t('adminCatalogs.tab.specialties', 'Specialties') },
    { key: 'symptoms', label: t('adminCatalogs.tab.symptoms', 'Symptoms') },
    { key: 'medications', label: t('adminCatalogs.tab.medications', 'Medications') },
    { key: 'lab-tests', label: t('adminCatalogs.tab.labTests', 'Lab tests') },
    { key: 'mappings', label: t('adminCatalogs.tab.mappings', 'Symptom mappings') },
  ];
  const token = useAuthStore((s) => s.accessToken)!;
  const client = useQueryClient();
  const [tab, setTab] = useState<CatalogKind | 'mappings'>('specialties');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<AdminCatalogInput>(blank);
  const [editing, setEditing] = useState<Row | null>(null);
  const [retiring, setRetiring] = useState<Row | null>(null);
  const [selectedSymptomId, setSelectedSymptomId] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const realTab: RealTab | null = isRealTab(tab) ? tab : null;
  const genericTab: CatalogKind | null =
    tab === 'medications' || tab === 'lab-tests' ? tab : null;

  const specialtiesQuery = useQuery({
    queryKey: catalogKeys.collection('specialties'),
    queryFn: ({ signal }) => service.listSpecialties(token, signal),
    enabled: Boolean(token),
  });
  const symptomsQuery = useQuery({
    queryKey: catalogKeys.collection('symptoms'),
    queryFn: ({ signal }) => service.listSymptoms(token, signal),
    enabled: Boolean(token),
  });
  const genericQuery = useQuery({
    queryKey: catalogKeys.page(genericTab ?? 'medications', search, page, PAGE_SIZE),
    queryFn: ({ signal }) =>
      service.listCatalog(genericTab!, { search, page, pageSize: PAGE_SIZE }, token, signal),
    enabled: Boolean(token && genericTab),
  });

  const realQuery = realTab === 'specialties' ? specialtiesQuery : realTab === 'symptoms' ? symptomsQuery : null;
  const realRows: Row[] = (realQuery?.data ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    slug: item.slug,
    description: 'description' in item && typeof item.description === 'string' ? item.description : undefined,
    active: item.active,
  }));
  const filteredRealRows = realRows.filter((item) => {
    const q = search.trim().toLowerCase();
    return !q || item.name.toLowerCase().includes(q) || item.slug.toLowerCase().includes(q);
  });
  const total = realTab ? filteredRealRows.length : (genericQuery.data?.total ?? 0);
  const visibleRows: Row[] = realTab
    ? filteredRealRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    : (genericQuery.data?.items ?? []);
  const listLoading = realTab ? Boolean(realQuery?.isLoading) : genericQuery.isLoading;
  const listError = realTab ? Boolean(realQuery?.error) : Boolean(genericQuery.error);
  const refetchList = () => {
    if (realTab) void realQuery?.refetch();
    else void genericQuery.refetch();
  };

  const usage = useQuery({
    queryKey: retiring && genericTab ? catalogKeys.usage(genericTab, retiring.id) : catalogKeys.all,
    queryFn: ({ signal }) => service.getCatalogUsage(genericTab!, retiring!.id, token, signal),
    enabled: Boolean(retiring && genericTab),
  });

  const refresh = () => client.invalidateQueries({ queryKey: catalogKeys.all });

  const save = useMutation({
    mutationFn: () => {
      if (tab === 'specialties') {
        return editing
          ? service.updateSpecialty(
              editing.id,
              { name: draft.name, description: draft.description || undefined },
              token,
            )
          : service.createSpecialty(
              { name: draft.name, slug: draft.slug, description: draft.description || undefined },
              token,
            );
      }
      if (tab === 'symptoms') {
        return editing
          ? service.updateSymptom(editing.id, { name: draft.name, slug: draft.slug }, token)
          : service.createSymptom({ name: draft.name, slug: draft.slug }, token);
      }
      return editing
        ? service.updateCatalogItem(genericTab!, editing.id, draft, token)
        : service.createCatalogItem(genericTab!, draft, token);
    },
    onMutate: () => {
      setFieldErrors({});
      setFormError(null);
    },
    onSuccess: () => {
      setDraft(blank);
      setEditing(null);
      setNotice(
        tab === 'symptoms'
          ? t('adminCatalogs.notice.symptomSaved', 'Symptom saved.')
          : tab === 'specialties'
            ? t('adminCatalogs.notice.specialtySaved', 'Specialty saved.')
            : t('adminCatalogs.notice.itemSaved', 'Catalog item saved.'),
      );
      void refresh();
    },
    onError: (error) => {
      const mapped = duplicateFieldErrors(error, t);
      if (mapped.name || mapped.slug || mapped.form) {
        setFieldErrors(mapped);
      } else {
        setFormError(t('adminCatalogs.error.save', 'Could not save this item. Refresh and try again.'));
      }
    },
  });

  const retire = useMutation({
    mutationFn: (row: Row) => {
      if (tab === 'specialties') return service.retireSpecialty(row.id, token);
      if (tab === 'symptoms') return service.updateSymptom(row.id, { active: !row.active }, token);
      return service.retireCatalogItem(genericTab!, row.id, token);
    },
    onSuccess: (_data, row) => {
      setRetiring(null);
      if (tab === 'symptoms') {
        setNotice(
          row.active
            ? t('adminCatalogs.notice.symptomRetired', 'Symptom retired. You can unretire it at any time.')
            : t('adminCatalogs.notice.symptomUnretired', 'Symptom unretired.'),
        );
      } else if (tab === 'specialties') {
        setNotice(
          t(
            'adminCatalogs.notice.specialtyRetired',
            'Specialty retired. Retired items stay listed so existing records keep their snapshot.',
          ),
        );
      } else {
        setNotice(
          t('adminCatalogs.notice.itemRetired', 'Item retired. Existing records keep their saved snapshots.'),
        );
      }
      void refresh();
    },
    onError: () => setFormError(t('adminCatalogs.error.update', 'Could not update this item. Refresh and try again.')),
  });

  const startEdit = (item: Row) => {
    setEditing(item);
    setDraft({ name: item.name, slug: item.slug, description: item.description ?? '' });
    setFieldErrors({});
    setFormError(null);
  };

  const resetForm = () => {
    setEditing(null);
    setDraft(blank);
    setFieldErrors({});
    setFormError(null);
  };

  const slugReadOnly = tab === 'specialties' && Boolean(editing);
  const realKindLabel =
    tab === 'symptoms'
      ? t('adminCatalogs.kind.symptom', 'symptom')
      : tab === 'specialties'
        ? t('adminCatalogs.kind.specialty', 'specialty')
        : tab === 'medications'
          ? t('adminCatalogs.kind.medication', 'medication')
          : t('adminCatalogs.kind.labTest', 'lab test');

  return (
    <div className={styles.page}>
      <header>
        <p className={styles.eyebrow}>{t('adminCatalogs.eyebrow', 'ADMIN')}</p>
        <h1>{t('adminCatalogs.title', 'Catalog management')}</h1>
        <p>{t('adminCatalogs.subtitle', 'Curate the controlled vocabularies used for search, routing and fulfilment.')}</p>
      </header>
      <div className={styles.tabs} role="tablist" aria-label={t('adminCatalogs.tabsLabel', 'Catalogs')}>
        {tabs.map((item) => (
          <button
            key={item.key}
            role="tab"
            aria-selected={tab === item.key}
            className={tab === item.key ? styles.activeTab : ''}
            onClick={() => {
              setTab(item.key);
              setPage(1);
              resetForm();
              setNotice('');
              setRetiring(null);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      {notice && <p role="status" className={styles.notice}>{notice}</p>}
      {tab === 'mappings' ? (
        <section className={styles.mapping}>
          <h2>{t('adminCatalogs.mappings.title', 'Symptom to specialty weights')}</h2>
          <p>{t('adminCatalogs.mappings.description', 'Choose a symptom to review its specialty routing weights (1–5).')}</p>
          <label>
            {t('adminCatalogs.mappings.symptomLabel', 'Symptom')}
            <select
              value={selectedSymptomId}
              onChange={(e) => setSelectedSymptomId(e.target.value)}
            >
              <option value="">{t('adminCatalogs.mappings.selectSymptom', 'Select a symptom')}</option>
              {(symptomsQuery.data ?? []).map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </label>
          {selectedSymptomId && (() => {
            const symptom = (symptomsQuery.data ?? []).find((item) => item.id === selectedSymptomId);
            return symptom ? (
              <MappingEditor
                key={symptom.id}
                symptom={symptom}
                token={token}
                onSaved={() => {
                  setNotice(t('adminCatalogs.notice.mappingsSaved', 'Symptom mappings saved.'));
                }}
              />
            ) : null;
          })()}
        </section>
      ) : (
        <>
          <div className={styles.toolbar}>
            <label>
              {t('adminCatalogs.searchLabel', 'Search')}
              <input
                type="search"
                value={search}
                placeholder={t('adminCatalogs.searchPlaceholder', 'Search name or slug')}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <span>
              {realTab || genericQuery.data
                ? t('adminCatalogs.itemCount', '{count, plural, one {# item} other {# items}}', { count: total })
                : ''}
            </span>
          </div>
          <form
            className={styles.form}
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <h2>
              {editing
                ? t('adminCatalogs.form.editTitle', 'Edit {name}', { name: editing.name })
                : t('adminCatalogs.form.addTitle', 'Add {kind}', { kind: realKindLabel })}
            </h2>
            <div className={styles.fields}>
              <label>
                {t('adminCatalogs.field.name', 'Name')}
                <input
                  required
                  maxLength={120}
                  value={draft.name}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? 'catalog-name-error' : undefined}
                  onChange={(e) => {
                    setDraft({ ...draft, name: e.target.value });
                    if (fieldErrors.name) setFieldErrors({ ...fieldErrors, name: undefined });
                  }}
                />
                {fieldErrors.name && (
                  <span id="catalog-name-error" role="alert" className={styles.warning}>
                    {fieldErrors.name}
                  </span>
                )}
              </label>
              <label>
                {t('adminCatalogs.field.slug', 'Slug')}
                <input
                  required
                  maxLength={120}
                  value={draft.slug}
                  readOnly={slugReadOnly}
                  aria-readonly={slugReadOnly || undefined}
                  aria-invalid={Boolean(fieldErrors.slug)}
                  aria-describedby={fieldErrors.slug ? 'catalog-slug-error' : undefined}
                  onChange={(e) => {
                    setDraft({ ...draft, slug: e.target.value });
                    if (fieldErrors.slug) setFieldErrors({ ...fieldErrors, slug: undefined });
                  }}
                />
                {slugReadOnly && (
                  <span className={styles.fieldHint}>
                    {t('adminCatalogs.field.slugHint', 'Specialty slugs cannot be changed after creation.')}
                  </span>
                )}
                {fieldErrors.slug && (
                  <span id="catalog-slug-error" role="alert" className={styles.warning}>
                    {fieldErrors.slug}
                  </span>
                )}
              </label>
              {!isRealTab(tab) && (
                <label>
                  {t('adminCatalogs.field.description', 'Description')}
                  <input
                    maxLength={500}
                    value={draft.description ?? ''}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  />
                </label>
              )}
            </div>
            <div className={styles.formActions}>
              <Button type="submit" loading={save.isPending}>
                {save.isPending
                  ? t('adminCatalogs.form.saving', 'Saving…')
                  : editing
                    ? t('adminCatalogs.form.saveChanges', 'Save changes')
                    : t('adminCatalogs.form.create', 'Create {kind}', { kind: realKindLabel })}
              </Button>
              {editing && (
                <Button type="button" variant="secondary" onClick={resetForm}>
                  {t('adminCatalogs.form.cancelEdit', 'Cancel edit')}
                </Button>
              )}
            </div>
            {(fieldErrors.form || formError) && (
              <p role="alert" className={styles.warning}>
                {fieldErrors.form ?? formError}
              </p>
            )}
          </form>

          {listLoading ? (
            <p className={styles.loading}>
              <Spinner size={20} /> {t('adminCatalogs.loading', 'Loading catalog…')}
            </p>
          ) : listError ? (
            <p role="alert" className={styles.warning}>
              {t('adminCatalogs.error.unavailable', 'Catalog unavailable.')}{' '}
              <button type="button" onClick={refetchList}>
                {t('adminCatalogs.tryAgain', 'Try again')}
              </button>
            </p>
          ) : (
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr>
                    <th>{t('adminCatalogs.col.name', 'Name')}</th>
                    <th>{t('adminCatalogs.col.slug', 'Slug')}</th>
                    {!realTab && <th>{t('adminCatalogs.col.usage', 'Usage')}</th>}
                    <th>{t('adminCatalogs.col.status', 'Status')}</th>
                    <th>{t('adminCatalogs.col.actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((item) => (
                    <tr key={item.id}>
                      <td>{item.name}</td>
                      <td>
                        <code>{item.slug}</code>
                      </td>
                      {!realTab && <td><bdi dir="ltr">{item.usageCount}</bdi></td>}
                      <td>
                        {item.active
                          ? t('adminCatalogs.status.active', 'Active')
                          : t('adminCatalogs.status.retired', 'Retired')}
                      </td>
                      <td className={styles.actions}>
                        <button type="button" onClick={() => startEdit(item)}>
                          {t('adminCatalogs.action.edit', 'Edit')}
                        </button>
                        {tab === 'symptoms' ? (
                          <button
                            type="button"
                            onClick={() => retire.mutate(item)}
                            disabled={retire.isPending}
                          >
                            {item.active
                              ? t('adminCatalogs.action.retire', 'Retire')
                              : t('adminCatalogs.action.unretire', 'Unretire')}
                          </button>
                        ) : (
                          item.active && (
                            <button
                              type="button"
                              onClick={() => {
                                if (realTab) retire.mutate(item);
                                else setRetiring(item);
                              }}
                              disabled={retire.isPending}
                            >
                              {t('adminCatalogs.action.retire', 'Retire')}
                            </button>
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {visibleRows.length === 0 && (
                <p className={styles.empty}>{t('adminCatalogs.empty', 'No catalog items found.')}</p>
              )}
            </div>
          )}
          <nav className={styles.pager} aria-label={t('adminCatalogs.pager.label', 'Catalog pages')}>
            <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
              {t('adminCatalogs.pager.previous', 'Previous')}
            </button>
            <span>
              {t('adminCatalogs.pager.page', 'Page {page} of {totalPages}', {
                page,
                totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
              })}
            </span>
            <button
              type="button"
              disabled={page * PAGE_SIZE >= total}
              onClick={() => setPage((value) => value + 1)}
            >
              {t('adminCatalogs.pager.next', 'Next')}
            </button>
          </nav>
        </>
      )}
      {retiring && genericTab && (
        <div className={styles.backdrop}>
          <section
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="retire-title"
          >
            <h2 id="retire-title">
              {t('adminCatalogs.retire.title', 'Retire {name}?', { name: retiring.name })}
            </h2>
            {usage.isLoading ? (
              <p>{t('adminCatalogs.retire.checking', 'Checking usage…')}</p>
            ) : usage.error ? (
              <p role="alert">
                {t(
                  'adminCatalogs.retire.usageError',
                  'Usage count could not be verified before retiring.',
                )}{' '}
                <button type="button" onClick={() => void usage.refetch()}>
                  {t('adminCatalogs.tryAgain', 'Try again')}
                </button>
              </p>
            ) : (
              <p>
                {t(
                  'adminCatalogs.retire.usage',
                  'This item is used by {count, plural, one {# record} other {# records}}. Retiring prevents new use; existing records keep their saved snapshots.',
                  { count: usage.data?.usageCount ?? retiring.usageCount },
                )}
              </p>
            )}
            {retire.error && (
              <p role="alert" className={styles.warning}>
                {t('adminCatalogs.retire.failed', 'Retirement failed. Refresh the catalog and try again.')}
              </p>
            )}
            <div className={styles.formActions}>
              <Button
                disabled={usage.isLoading || Boolean(usage.error)}
                loading={retire.isPending}
                onClick={() => retire.mutate(retiring)}
              >
                {t('adminCatalogs.retire.confirm', 'Confirm retirement')}
              </Button>
              <Button variant="secondary" onClick={() => setRetiring(null)}>
                {t('adminCatalogs.cancel', 'Cancel')}
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

interface MappingRow {
  specialtyId: string;
  weight: string;
}

function MappingEditor({
  symptom,
  token,
  onSaved,
}: {
  symptom: { id: string; name: string };
  token: string;
  onSaved: () => void;
}) {
  const t = useT();
  const [rows, setRows] = useState<MappingRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const weightsError = t('adminCatalogs.mappings.error.weights', 'Weights must be whole numbers from 1 to 5.');
  const mappings = useQuery({
    queryKey: catalogKeys.mappings(symptom.id),
    queryFn: ({ signal }) => service.listSymptomMappings(symptom.id, token, signal),
  });
  const specialties = useQuery({
    queryKey: catalogKeys.collection('specialties'),
    queryFn: ({ signal }) => service.listSpecialties(token, signal),
  });
  const specialtyList = specialties.data ?? [];

  useEffect(() => {
    if (mappings.data && rows === null) {
      setRows(
        mappings.data.map((mapping) => ({
          specialtyId: mapping.specialtyId,
          weight: String(mapping.weight),
        })),
      );
    }
  }, [mappings.data, rows]);

  const current = rows ?? [];
  const used = new Set(current.map((row) => row.specialtyId));
  const available = specialtyList.filter((item) => !used.has(item.id));

  const save = useMutation({
    mutationFn: () => {
      const payload = current.map((row) => ({
        specialtyId: row.specialtyId,
        weight: Number(row.weight),
      }));
      for (const entry of payload) {
        if (!Number.isInteger(entry.weight) || entry.weight < 1 || entry.weight > 5) {
          throw new Error(weightsError);
        }
      }
      return service.saveSymptomMappings(symptom.id, payload, token);
    },
    onSuccess: () => {
      setError(null);
      onSaved();
      void mappings.refetch();
    },
    onError: (cause) => {
      setError(
        cause instanceof Error && cause.message === weightsError
          ? cause.message
          : t(
              'adminCatalogs.mappings.error.save',
              'Could not save mappings. Check the weights (1–5) and try again.',
            ),
      );
    },
  });

  const nameFor = (specialtyId: string) =>
    specialtyList.find((item) => item.id === specialtyId)?.name ?? specialtyId;

  return (
    <div>
      <h3>{t('adminCatalogs.mappings.forSymptom', 'Mappings for {name}', { name: symptom.name })}</h3>
      <p className={styles.warning} role="note">
        {t(
          'adminCatalogs.mappings.note',
          'Saving replaces the whole set of specialties for this symptom. Any mapping row you remove here is left out of the request and removed from this symptom.',
        )}
      </p>
      {mappings.isLoading ? (
        <p>{t('adminCatalogs.mappings.loading', 'Loading mappings…')}</p>
      ) : mappings.error ? (
        <p role="alert" className={styles.warning}>
          {t('adminCatalogs.mappings.loadError', 'Mappings could not be loaded.')}{' '}
          <button type="button" onClick={() => void mappings.refetch()}>
            {t('adminCatalogs.tryAgain', 'Try again')}
          </button>
        </p>
      ) : (
        <>
          {current.length === 0 && (
            <p>{t('adminCatalogs.mappings.empty', 'No mappings are configured for this symptom.')}</p>
          )}
          {current.map((row) => {
            const label = nameFor(row.specialtyId);
            const inputId = `mapping-weight-${row.specialtyId}`;
            return (
              <div className={styles.weight} key={row.specialtyId}>
                <label htmlFor={inputId}>{label}</label>
                <input
                  id={inputId}
                  aria-label={t('adminCatalogs.mappings.weightAria', '{specialty} weight', { specialty: label })}
                  type="number"
                  min={1}
                  max={5}
                  step={1}
                  value={row.weight}
                  onChange={(e) => {
                    const weight = e.target.value;
                    setRows(current.map((entry) =>
                      entry.specialtyId === row.specialtyId ? { ...entry, weight } : entry,
                    ));
                  }}
                />
                <button
                  type="button"
                  onClick={() => setRows(current.filter((entry) => entry.specialtyId !== row.specialtyId))}
                >
                  {t('adminCatalogs.mappings.remove', 'Remove {specialty}', { specialty: label })}
                </button>
              </div>
            );
          })}
          <label>
            {t('adminCatalogs.mappings.addSpecialty', 'Add specialty')}
            <select
              aria-label={t('adminCatalogs.mappings.addSpecialty', 'Add specialty')}
              value=""
              onChange={(e) => {
                if (e.target.value) {
                  setRows([...current, { specialtyId: e.target.value, weight: '3' }]);
                }
              }}
            >
              <option value="">{t('adminCatalogs.mappings.chooseSpecialty', 'Choose specialty…')}</option>
              {available.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </label>
          <Button
            disabled={Boolean(mappings.error) || save.isPending || rows === null}
            loading={save.isPending}
            onClick={() => save.mutate()}
          >
            {t('adminCatalogs.mappings.save', 'Save mappings')}
          </Button>
        </>
      )}
      {error && <p role="alert" className={styles.warning}>{error}</p>}
    </div>
  );
}
