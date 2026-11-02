import type { AnalyticsKpi, AnalyticsPeriod } from '../../../../api/types';

export const PERIODS: { value: AnalyticsPeriod; label: string }[] = [
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: '12m', label: '12 months' },
];

export const DEFAULT_PERIOD: AnalyticsPeriod = '30d';

export function parsePeriod(value: string | null): AnalyticsPeriod {
  return PERIODS.find((period) => period.value === value)?.value ?? DEFAULT_PERIOD;
}

export function periodLabel(period: AnalyticsPeriod): string {
  return PERIODS.find((p) => p.value === period)?.label ?? '30 days';
}

export const WEEKDAYS = [
  { key: 1, label: 'Mon', title: 'Monday' },
  { key: 2, label: 'Tue', title: 'Tuesday' },
  { key: 3, label: 'Wed', title: 'Wednesday' },
  { key: 4, label: 'Thu', title: 'Thursday' },
  { key: 5, label: 'Fri', title: 'Friday' },
  { key: 6, label: 'Sat', title: 'Saturday' },
  { key: 7, label: 'Sun', title: 'Sunday' },
];

const UP_IS_GOOD: Record<AnalyticsKpi['id'], boolean | null> = {
  appointments: true,
  completion_rate: true,
  no_show_rate: false,
  new_patients: true,
  active_owners: true,
  revenue: true,
  ai_requests: null,
};

export function percent(value: number): string {
  return `${(Math.round(value * 1000) / 10).toFixed(1)}%`;
}

export function wholePercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const full = new Intl.NumberFormat('en-US');

export function formatCount(value: number): string {
  return value >= 10_000 ? compact.format(value) : full.format(value);
}

export function formatMoney(cents: number, currency: string): string {
  const units = Math.round(cents / 100);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: units >= 10_000 ? 1 : 0,
    notation: units >= 10_000 ? 'compact' : 'standard',
  }).format(units);
}

export function formatKpiValue(kpi: AnalyticsKpi, value: number | null = kpi.value): string {
  if (value === null) return 'No data';
  if (kpi.unit === 'rate') return percent(value);
  if (kpi.unit === 'money') return formatMoney(value, kpi.currency ?? 'EUR');
  return formatCount(value);
}

export function formatChange(kpi: AnalyticsKpi): string | null {
  if (kpi.change === null) return null;
  const sign = kpi.change > 0 ? '+' : kpi.change < 0 ? '−' : '';
  if (kpi.unit === 'rate') return `${sign}${(Math.round(Math.abs(kpi.change) * 1000) / 10).toFixed(1)} pts`;
  return `${sign}${Math.round(Math.abs(kpi.change) * 100)}%`;
}

export type ChangeTone = 'good' | 'bad' | 'flat';

export function changeTone(kpi: AnalyticsKpi): ChangeTone {
  const upIsGood = UP_IS_GOOD[kpi.id];
  if (kpi.change === null || upIsGood === null || Math.abs(kpi.change) < 0.0005) return 'flat';
  return kpi.change > 0 === upIsGood ? 'good' : 'bad';
}

const DAY_MONTH = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
const MONTH = new Intl.DateTimeFormat(undefined, { month: 'short', timeZone: 'UTC' });
const MONTH_YEAR = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });

function utc(dateIso: string): Date {
  return new Date(`${dateIso}T00:00:00Z`);
}

export function dayLabel(dateIso: string): string {
  return DAY_MONTH.format(utc(dateIso));
}

export function rangeLabel(start: string, end: string): string {
  return `${dayLabel(start)} – ${dayLabel(end)}`;
}

export function monthLabel(dateIso: string): string {
  return MONTH.format(utc(dateIso));
}

export function monthTitle(dateIso: string): string {
  return MONTH_YEAR.format(utc(dateIso));
}

export function hourLabel(hour: number): string {
  return String(hour).padStart(2, '0');
}

export const SPECIES_LABEL: Record<string, string> = {
  dog: 'Dogs',
  cat: 'Cats',
  rabbit: 'Rabbits',
  bird: 'Birds',
  reptile: 'Reptiles',
  other: 'Other',
};
