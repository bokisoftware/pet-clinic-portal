import { signOf, formatDate } from '../../../../lib/format';
import type { AnalyticsPeriod, Kpi } from '../../../../api/generated';
import { toShortId } from '../../../../lib/ids';
import { PERIODS, DEFAULT_PERIOD } from './AnalyticsPage.constants';
import type { ChangeTone } from './AnalyticsPage.types';

export function figureElement(figure: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    `.kpi-tile[data-figure="${figure}"], .chart-card[data-figure="${figure}"]`,
  );
}

export function parsePeriod(value: string | null): AnalyticsPeriod {
  return PERIODS.find((period) => period.value === value)?.value ?? DEFAULT_PERIOD;
}

export function periodLabel(period: AnalyticsPeriod): string {
  return PERIODS.find((option) => option.value === period)?.label ?? '30 days';
}

const UP_IS_GOOD: Record<Kpi['id'], boolean | null> = {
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

export function formatKpiValue(kpi: Kpi, value: number | null = kpi.value): string {
  if (value === null) return 'No data';
  if (kpi.unit === 'rate') return percent(value);
  if (kpi.unit === 'money') return formatMoney(value, kpi.currency ?? 'EUR');
  return formatCount(value);
}

export function formatChange(kpi: Kpi): string | null {
  if (kpi.change === null) return null;
  const sign = signOf(kpi.change);
  if (kpi.unit === 'rate') return `${sign}${(Math.round(Math.abs(kpi.change) * 1000) / 10).toFixed(1)} pts`;
  return `${sign}${Math.round(Math.abs(kpi.change) * 100)}%`;
}

export function changeTone(kpi: Kpi): ChangeTone {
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

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function toolLabel(name: string): string {
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function describe(value: unknown, clinicName: (id: string) => string | undefined): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return `${value.length} ${value.length === 1 ? 'row' : 'rows'}`;
  if (typeof value !== 'object') return String(value);
  const entries: [string, unknown][] = Object.entries(value);
  return entries
    .filter(([, entry]) => entry !== undefined && entry !== null)
    .map(([name, entry]) => {
      const key = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
      if (typeof entry === 'string' && UUID.test(entry))
        return `${key}: ${clinicName(entry) ?? toShortId(entry)}`;
      if (typeof entry === 'string' && ISO_DATE.test(entry)) return `${key}: ${formatDate(entry)}`;
      if (typeof entry === 'number' && name === 'rate') return `${key}: ${Math.round(entry * 1000) / 10}%`;
      if (Array.isArray(entry)) return `${key}: ${entry.length}`;
      if (typeof entry === 'object') return `${key}: ${describe(entry, clinicName)}`;
      return `${key}: ${String(entry)}`;
    })
    .join(', ');
}
