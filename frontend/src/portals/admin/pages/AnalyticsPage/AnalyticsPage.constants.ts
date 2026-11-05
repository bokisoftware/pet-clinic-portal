import type { AnalyticsPeriod, PetSpecies } from '../../../../api/generated';
import type { PeriodOption } from './AnalyticsPage.types';

export const PERIODS: PeriodOption[] = [
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: '12m', label: '12 months' },
];

export const DEFAULT_PERIOD: AnalyticsPeriod = '30d';

export const WEEKDAYS = [
  { key: 1, label: 'Mon', title: 'Monday' },
  { key: 2, label: 'Tue', title: 'Tuesday' },
  { key: 3, label: 'Wed', title: 'Wednesday' },
  { key: 4, label: 'Thu', title: 'Thursday' },
  { key: 5, label: 'Fri', title: 'Friday' },
  { key: 6, label: 'Sat', title: 'Saturday' },
  { key: 7, label: 'Sun', title: 'Sunday' },
];

export const SPECIES_LABEL: Record<PetSpecies, string> = {
  dog: 'Dogs',
  cat: 'Cats',
  rabbit: 'Rabbits',
  bird: 'Birds',
  reptile: 'Reptiles',
  other: 'Other',
};
