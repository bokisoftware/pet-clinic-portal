import { ValidationError } from '../../common/http/errors.js';
import { DAY_MS, addDaysIso } from '../../common/time.js';
import type { AnalyticsPeriod, AnalyticsRange, PeriodDays, PresetPeriod } from './analytics.types.js';

const PERIOD_DAYS: Record<PresetPeriod, number> = { '30d': 30, '90d': 90, '12m': 365 };
const PERIOD_LABEL: Record<PresetPeriod, string> = {
  '30d': '30 days',
  '90d': '90 days',
  '12m': '12 months',
};
const MAX_CUSTOM_DAYS = 731;
export const MONTHLY_FROM_DAYS = 180;

export function rangeLabel(period: AnalyticsPeriod, from: string, to: string): string {
  if (period !== 'custom') return PERIOD_LABEL[period];
  return `${String(daysBetween(from, to) + 1)} days`;
}

function badRange(path: string, message: string): ValidationError {
  return new ValidationError('Invalid date range', [{ path, message }]);
}

export function rangeDays(today: string, range: AnalyticsRange): PeriodDays {
  if (range.period !== 'custom') return periodDays(today, range.period);
  const { from, to } = range;
  if (!from) throw badRange('from', 'Required for a custom period');
  if (!to) throw badRange('to', 'Required for a custom period');
  if (from > to) throw badRange('from', 'Must not be after the end date');
  if (to >= today) throw badRange('to', 'Must be before today');
  const days = daysBetween(from, to) + 1;
  if (days > MAX_CUSTOM_DAYS) throw badRange('from', 'At most two years');
  return {
    from,
    to,
    end: addDaysIso(to, 1),
    previousFrom: addDaysIso(from, -days),
    previousTo: addDaysIso(from, -1),
  };
}

export function periodDays(today: string, period: PresetPeriod): PeriodDays {
  const days = PERIOD_DAYS[period];
  const from = addDaysIso(today, -days);
  return {
    from,
    to: addDaysIso(today, -1),
    end: today,
    previousFrom: addDaysIso(from, -days),
    previousTo: addDaysIso(from, -1),
  };
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}
