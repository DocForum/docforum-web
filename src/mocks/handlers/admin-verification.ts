// Specialty claim credential download (ASSUMED route, issue #65/#484) and the
// specialty filter catalog. The real queue and specialty decision live on
// `/admin/doctors/verification-queue` and
// `PATCH /doctors/:doctorProfileId/specialties/:specialtyId/verification`,
// handled in `verifications.ts`.
import { HttpResponse, http } from 'msw';
import { db } from '../db';
import { notFound, paramId, respond } from '../helpers';
import type { Specialty } from '../../types/models';

/** Catalog for the filter dropdown. */
const SPECIALTIES: Specialty[] = [
  { id: 'spec-cardiology', name: 'Cardiology', slug: 'cardiology' },
  { id: 'spec-neurology', name: 'Neurology', slug: 'neurology' },
  { id: 'spec-dermatology', name: 'Dermatology', slug: 'dermatology' },
  { id: 'spec-general', name: 'General practice', slug: 'general-practice' },
];

/** A tiny fake PDF, so "View document" has real bytes to open. */
const FAKE_PDF = new TextEncoder().encode(
  '%PDF-1.4\n% Demo fixture credential — obviously fake, not a real certificate.\n%%EOF\n',
);

export const adminVerificationHandlers = [
  http.get(
    '*/admin/specialty-verifications/:claimId/credential',
    respond('json', ({ params }) => {
      const claim = db.specialtyClaims.find((c) => c.id === paramId(params, 'claimId'));
      if (!claim) return notFound('claim');
      if (!claim.credential) return notFound('credential');
      return new HttpResponse(FAKE_PDF, {
        headers: { 'content-type': claim.credential.mimeType },
      });
    }),
  ),

  http.get('*/specialties', respond('list', () => SPECIALTIES)),
];
