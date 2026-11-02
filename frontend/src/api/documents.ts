import createClient from 'openapi-fetch';
import type { components, paths } from './documents.generated';
import { authMiddleware } from './client';

export type StoredFile = components['schemas']['FileResponse'];
export type Letterhead = components['schemas']['LetterheadResponse'];
export type LetterheadInput = components['schemas']['LetterheadBody'];
export type DocumentTemplate = components['schemas']['TemplateResponse'];
export type DocumentTemplateInput = components['schemas']['TemplateBody'];
export type DocumentTemplatePatch = components['schemas']['TemplatePatch'];
export type TemplateKind = components['schemas']['TemplateKind'];

export const documentsApi = createClient<paths>({
  baseUrl: window.location.origin,
  credentials: 'same-origin',
  fetch: (request) => globalThis.fetch(request),
});
documentsApi.use(authMiddleware);

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const ACCEPTED_FILES = 'image/jpeg,image/png,application/pdf,application/dicom,.dcm';

export const SECTIONS: Record<TemplateKind, { value: string; label: string }[]> = {
  visit_report: [
    { value: 'reason', label: 'Reason for the visit' },
    { value: 'visit', label: 'Findings and diagnosis' },
    { value: 'medications', label: 'Medications' },
    { value: 'vaccinations', label: 'Vaccinations' },
    { value: 'labs', label: 'Lab results' },
    { value: 'imaging', label: 'Imaging' },
    { value: 'procedures', label: 'Procedures' },
    { value: 'weights', label: 'Weight' },
    { value: 'notes', label: 'Notes' },
    { value: 'summary', label: 'Summary for the owner' },
  ],
  invoice: [
    { value: 'lines', label: 'Invoice lines' },
    { value: 'payment', label: 'Payment details' },
  ],
};
