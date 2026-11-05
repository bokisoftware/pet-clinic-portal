import type { TriStateOption } from './AudienceFields.types';

export const VACCINATION: TriStateOption[] = [
  { value: 'any', label: 'Any' },
  { value: 'yes', label: 'Due or overdue' },
  { value: 'no', label: 'Up to date' },
];

export const UPCOMING: TriStateOption[] = [
  { value: 'any', label: 'Any' },
  { value: 'yes', label: 'Booked' },
  { value: 'no', label: 'Not booked' },
];
