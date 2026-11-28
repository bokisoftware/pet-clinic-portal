import type { RangeOption, WeightRange } from './WeightRangeToggle.types';

export const RANGES: RangeOption[] = [
  { value: '6m', label: '6 months', days: 183 },
  { value: '1y', label: '1 year', days: 365 },
  { value: 'all', label: 'All', days: null },
];

export const DEFAULT_RANGE: WeightRange = '1y';
