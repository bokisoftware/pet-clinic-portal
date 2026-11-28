import type { AnalyticsPeriod } from '../../../api/generated';
import type { PeriodOption, QuickRange } from './PeriodPicker.types';

export const PERIODS: PeriodOption[] = [
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '12m', label: 'Last 12 months' },
  { value: 'custom', label: 'Custom' },
];

export const QUICK_RANGES: QuickRange[] = [
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days', period: '30d' },
  { key: '90d', label: 'Last 90 days', period: '90d' },
  { key: 'this-month', label: 'This month' },
  { key: 'last-month', label: 'Last month' },
  { key: '12m', label: 'Last 12 months', period: '12m' },
  { key: 'this-year', label: 'This year' },
];

export const PERIOD_DAYS: Record<Exclude<AnalyticsPeriod, 'custom'>, number> = {
  '30d': 30,
  '90d': 90,
  '12m': 365,
};

export const DEFAULT_PERIOD: AnalyticsPeriod = '30d';
