import type { AnalyticsPeriod } from '../../../api/generated';
import type { PeriodOption } from './PeriodToggle.types';

export const PERIODS: PeriodOption[] = [
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: '12m', label: '12 months' },
  { value: 'custom', label: 'Custom' },
];

export const PERIOD_DAYS: Record<Exclude<AnalyticsPeriod, 'custom'>, number> = {
  '30d': 30,
  '90d': 90,
  '12m': 365,
};

export const CUSTOM_DEFAULT_DAYS = 14;

export const DEFAULT_PERIOD: AnalyticsPeriod = '30d';
