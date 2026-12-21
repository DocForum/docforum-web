import { apiFetch } from './api-client';
import type {
  AdminCatalogInput,
  AdminCatalogItem,
  AdminCatalogPage,
  AdminSpecialty,
  AdminSpecialtyCreateInput,
  AdminSpecialtyUpdateInput,
  AdminSymptom,
  AdminSymptomCreateInput,
  AdminSymptomMappingInput,
  AdminSymptomSpecialtyMapping,
  AdminSymptomUpdateInput,
  CatalogKind,
} from '../types/models';

// --- Real docforum-core admin catalog routes (issue #483) -------------------

/** Real `GET /admin/specialties` — unpaged list; filter and page client-side. */
export function listSpecialties(accessToken: string, signal?: AbortSignal): Promise<AdminSpecialty[]> {
  return apiFetch<AdminSpecialty[]>('/admin/specialties', { accessToken, signal });
}

/** Real `POST /admin/specialties`. A duplicate name or slug answers `409`. */
export function createSpecialty(
  input: AdminSpecialtyCreateInput,
  accessToken: string,
): Promise<AdminSpecialty> {
  return apiFetch<AdminSpecialty>('/admin/specialties', {
    method: 'POST',
    body: input,
    accessToken,
  });
}

/** Real `PATCH /admin/specialties/:id` — slug is immutable in core. */
export function updateSpecialty(
  id: string,
  input: AdminSpecialtyUpdateInput,
  accessToken: string,
): Promise<AdminSpecialty> {
  return apiFetch<AdminSpecialty>(`/admin/specialties/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
    accessToken,
  });
}

/** Real `POST /admin/specialties/:id/retire` — specialties cannot be unretired. */
export function retireSpecialty(id: string, accessToken: string): Promise<AdminSpecialty> {
  return apiFetch<AdminSpecialty>(`/admin/specialties/${encodeURIComponent(id)}/retire`, {
    method: 'POST',
    body: {},
    accessToken,
  });
}

/** Real `GET /admin/symptoms` — unpaged list; filter and page client-side. */
export function listSymptoms(accessToken: string, signal?: AbortSignal): Promise<AdminSymptom[]> {
  return apiFetch<AdminSymptom[]>('/admin/symptoms', { accessToken, signal });
}

/** Real `POST /admin/symptoms`. A duplicate name or slug answers `409`. */
export function createSymptom(
  input: AdminSymptomCreateInput,
  accessToken: string,
): Promise<AdminSymptom> {
  return apiFetch<AdminSymptom>('/admin/symptoms', {
    method: 'POST',
    body: input,
    accessToken,
  });
}

/** Real `PATCH /admin/symptoms/:id` — rename and/or retire/unretire. */
export function updateSymptom(
  id: string,
  input: AdminSymptomUpdateInput,
  accessToken: string,
): Promise<AdminSymptom> {
  return apiFetch<AdminSymptom>(`/admin/symptoms/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
    accessToken,
  });
}

/** Real `PUT /admin/symptoms/:id/specialties` — replaces the whole set; each
 * weight must be an integer 1–5. A mapping left out of `mappings` is removed. */
export function saveSymptomMappings(
  symptomId: string,
  mappings: AdminSymptomMappingInput[],
  accessToken: string,
): Promise<AdminSymptomSpecialtyMapping[]> {
  return apiFetch<AdminSymptomSpecialtyMapping[]>(
    `/admin/symptoms/${encodeURIComponent(symptomId)}/specialties`,
    { method: 'PUT', body: { mappings }, accessToken },
  );
}

/**
 * Current symptom mappings. ASSUMED read companion to the real PUT route:
 * docforum-core #483 names only PUT `/admin/symptoms/:id/specialties`, so the
 * GET shape below is provisional — see docs.d/483-catalog-specialties-symptoms.md.
 */
export function listSymptomMappings(
  symptomId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<AdminSymptomSpecialtyMapping[]> {
  return apiFetch<AdminSymptomSpecialtyMapping[]>(
    `/admin/symptoms/${encodeURIComponent(symptomId)}/specialties`,
    { accessToken, signal },
  );
}

// --- Assumed generic catalog contract (medications and lab tests only) ------
// Kept on the provisional `/admin/catalogs/:kind` shape from issue #67.

export function listCatalog(
  catalog: CatalogKind,
  params: { search: string; page: number; pageSize: number },
  token: string,
  signal?: AbortSignal,
): Promise<AdminCatalogPage> {
  const query = new URLSearchParams({
    search: params.search,
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  return apiFetch<AdminCatalogPage>(`/admin/catalogs/${catalog}?${query}`, {
    accessToken: token,
    signal,
  });
}

export function createCatalogItem(
  catalog: CatalogKind,
  input: AdminCatalogInput,
  token: string,
): Promise<AdminCatalogItem> {
  return apiFetch<AdminCatalogItem>(`/admin/catalogs/${catalog}`, {
    method: 'POST',
    body: input,
    accessToken: token,
  });
}

export function updateCatalogItem(
  catalog: CatalogKind,
  id: string,
  input: AdminCatalogInput,
  token: string,
): Promise<AdminCatalogItem> {
  return apiFetch<AdminCatalogItem>(`/admin/catalogs/${catalog}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
    accessToken: token,
  });
}

export function getCatalogUsage(
  catalog: CatalogKind,
  id: string,
  token: string,
  signal?: AbortSignal,
): Promise<{ usageCount: number }> {
  return apiFetch<{ usageCount: number }>(
    `/admin/catalogs/${catalog}/${encodeURIComponent(id)}/usage`,
    { accessToken: token, signal },
  );
}

export function retireCatalogItem(
  catalog: CatalogKind,
  id: string,
  token: string,
): Promise<AdminCatalogItem> {
  return apiFetch<AdminCatalogItem>(`/admin/catalogs/${catalog}/${encodeURIComponent(id)}/retire`, {
    method: 'POST',
    body: {},
    accessToken: token,
  });
}
