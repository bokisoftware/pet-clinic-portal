import { zLetterheadBody } from '../../../../../api/generated/zod.gen';
import type { LetterheadField } from './LetterheadSection.types';

export const DEFAULT_ACCENT = zLetterheadBody.shape.accentColor.parse(undefined);

export const FIELDS: LetterheadField[] = [
  { name: 'clinicName', label: 'Name on documents' },
  { name: 'phone', label: 'Phone' },
  { name: 'email', label: 'Email' },
  { name: 'website', label: 'Website' },
];

export const LOGO_MAX_BYTES = 5 * 1024 * 1024;
