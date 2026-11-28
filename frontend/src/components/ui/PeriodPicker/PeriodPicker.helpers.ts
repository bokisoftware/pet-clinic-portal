import type { AnalyticsPeriod } from '../../../api/generated';
import { formatCalendarDate } from '../../../lib/format';
import { DEFAULT_PERIOD, PERIOD_DAYS, PERIODS } from './PeriodPicker.constants';
import type { PeriodDates } from './PeriodPicker.types';

const DAY_MS = 24 * 60 * 60 * 1000;

export function parsePeriod(
  value: string | null,
  fallback: AnalyticsPeriod = DEFAULT_PERIOD,
): AnalyticsPeriod {
  return PERIODS.find((period) => period.value === value)?.value ?? fallback;
}

export function periodLabel(period: AnalyticsPeriod): string {
  if (period === 'custom') return 'same number of days';
  return (PERIODS.find((option) => option.value === period)?.label ?? 'Last 30 days').replace('Last ', '');
}

export function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * DAY_MS).toISOString().slice(0, 10);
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

export function quickDates(key: string, maxDay: string): PeriodDates | null {
  const end = new Date(`${maxDay}T00:00:00Z`);
  const iso = (date: Date) => date.toISOString().slice(0, 10);
  const year = end.getUTCFullYear();
  const month = end.getUTCMonth();
  if (key === '7d') return { from: iso(new Date(end.getTime() - 6 * DAY_MS)), to: maxDay };
  if (key === 'this-month') return { from: iso(new Date(Date.UTC(year, month, 1))), to: maxDay };
  if (key === 'last-month')
    return { from: iso(new Date(Date.UTC(year, month - 1, 1))), to: iso(new Date(Date.UTC(year, month, 0))) };
  if (key === 'this-year') return { from: iso(new Date(Date.UTC(year, 0, 1))), to: maxDay };
  return null;
}

export function rangeText(dates: PeriodDates): string {
  return dates.from === dates.to
    ? formatCalendarDate(dates.from)
    : `${formatCalendarDate(dates.from)} – ${formatCalendarDate(dates.to)}`;
}

export function dayOf(iso: string): Date {
  const [year = 1970, month = 1, day = 1] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function isoOf(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
