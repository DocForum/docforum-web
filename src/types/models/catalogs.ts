// --- Admin controlled vocabularies (Phase W6, issue #67; specialties and
// symptoms are real docforum-core admin routes since issue #483) -----------
export type CatalogKind = 'specialties' | 'symptoms' | 'medications' | 'lab-tests';

/** Real `GET /admin/specialties` item shape. Specialty slugs are immutable
 * after creation (core keeps them fixed). */
export interface AdminSpecialty {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** Real `GET /admin/symptoms` item shape. */
export interface AdminSymptom {
  id: string;
  name: string;
  slug: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminSpecialtyCreateInput {
  name: string;
  slug: string;
  description?: string;
}

/** Slug is deliberately absent: docforum-core keeps specialty slugs immutable. */
export interface AdminSpecialtyUpdateInput {
  name: string;
  description?: string;
}

export interface AdminSymptomCreateInput {
  name: string;
  slug: string;
}

/** PATCH /admin/symptoms/:id renames and/or retires/unretires a symptom. */
export interface AdminSymptomUpdateInput {
  name?: string;
  slug?: string;
  active?: boolean;
}

// --- Assumed generic catalog contract (medications and lab tests only) -----
export interface AdminCatalogItem {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  active: boolean;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCatalogPage {
  items: AdminCatalogItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminCatalogInput {
  name: string;
  slug: string;
  description?: string;
}

/** One specialty mapped to a symptom. Weights are integers 1–5 (docforum-core
 * replaces the whole mapping set on PUT). */
export interface AdminSymptomSpecialtyMapping {
  id: string;
  symptomId: string;
  specialtyId: string;
  specialtyName: string;
  weight: number;
}

export interface AdminSymptomMappingInput {
  specialtyId: string;
  weight: number;
}
