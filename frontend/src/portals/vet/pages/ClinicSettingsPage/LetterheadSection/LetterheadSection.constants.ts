import type { LetterheadField } from './LetterheadSection.types';

export const HEX = /^#[0-9a-fA-F]{6}$/;

export const FIELDS: LetterheadField[] = [
  { name: 'clinicName', label: 'Name on documents', required: true },
  { name: 'phone', label: 'Phone' },
  { name: 'email', label: 'Email' },
  { name: 'website', label: 'Website' },
];
