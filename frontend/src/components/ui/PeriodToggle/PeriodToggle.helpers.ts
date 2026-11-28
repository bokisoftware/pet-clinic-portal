import type { AnalyticsPeriod } from '../../../api/generated';
import { DEFAULT_PERIOD, PERIOD_DAYS, PERIODS } from './PeriodToggle.constants';
import type { PeriodDates } from './PeriodToggle.types';

export function parsePeriod(
  value: string | null,
  fallback: AnalyticsPeriod = DEFAULT_PERIOD,
): AnalyticsPeriod {
  return PERIODS.find((period) => period.value === value)?.value ?? fallback;
}

export function periodLabel(period: AnalyticsPeriod): string {
  if (period === 'custom') return 'same number of days';
  return PERIODS.find((option) => option.value === period)?.label ?? '30 days';
}

export function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function periodDates(
  params: URLSearchParams,
  fallback: AnalyticsPeriod = DEFAULT_PERIOD,
  endDaysAgo = 1,
): PeriodDates {
  const period = parsePeriod(params.get('period'), fallback);
  const from = params.get('from');
  const to = params.get('to');
  if (period === 'custom' && from && to) return { from, to };
  const days = PERIOD_DAYS[period === 'custom' ? '30d' : period];
  return { from: isoDaysAgo(days + endDaysAgo - 1), to: isoDaysAgo(endDaysAgo) };
}
