import type { RevenueFacts } from '../../common/clients/billing-client.js';
import { DAY_MS, addDaysIso, utcDateIso } from '../../common/time.js';
import type {
  DailyCount,
  DailyStatusCount,
  DashboardRows,
  ReasonCount,
  SlotCount,
  SpeciesCount,
} from './analytics.repository.js';
import type { PetSpecies } from '../../db/schema/pets.js';
import type {
  BusiestTimes,
  Dashboard,
  Kpi,
  KpiId,
  NoShowPoint,
  PeriodDays,
  WeekOutcomes,
} from './analytics.types.js';
import { MONTHLY_FROM_DAYS, daysBetween } from './analytics-range.js';

export const TOP_REASONS = 6;
export const MIN_FINDINGS = 3;
export const MAX_FINDINGS = 6;
export const RULE_FINDINGS = 4;
export const RELATIVE_WATCH = 0.05;
export const POINTS_WATCH = 0.01;
export const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const SPECIES_LABEL: Record<PetSpecies, string> = {
  dog: 'Dogs',
  cat: 'Cats',
  rabbit: 'Rabbits',
  bird: 'Birds',
  reptile: 'Reptiles',
  other: 'Other species',
};
export const UP_IS_GOOD: Record<KpiId, boolean | null> = {
  appointments: true,
  completion_rate: true,
  no_show_rate: false,
  new_patients: true,
  active_owners: true,
  revenue: true,
  ai_requests: null,
};

function ratio(part: number, whole: number): number | null {
  return whole === 0 ? null : part / whole;
}

function relativeChange(value: number | null, previous: number | null): number | null {
  if (value === null || previous === null || previous === 0) return null;
  return (value - previous) / previous;
}

function pointsChange(value: number | null, previous: number | null): number | null {
  return value === null || previous === null ? null : value - previous;
}

type StatusTotals = { all: number; completed: number; cancelled: number; noShow: number };

function statusTotals(rows: DailyStatusCount[], from: string, end: string): StatusTotals {
  const totals: StatusTotals = { all: 0, completed: 0, cancelled: 0, noShow: 0 };
  for (const row of rows) {
    if (row.day < from || row.day >= end) continue;
    totals.all += row.count;
    if (row.status === 'completed') totals.completed += row.count;
    if (row.status === 'cancelled') totals.cancelled += row.count;
    if (row.status === 'no_show') totals.noShow += row.count;
  }
  return totals;
}

function sumDays(rows: DailyCount[], from: string, end: string): number {
  return rows.filter((row) => row.day >= from && row.day < end).reduce((sum, row) => sum + row.count, 0);
}

export function weekStarts(days: PeriodDays): string[] {
  const weeks = Math.floor(daysBetween(days.from, days.end) / 7);
  return Array.from({ length: weeks }, (_, index) => addDaysIso(days.end, -7 * (weeks - index)));
}

function weekIndex(day: string, end: string, weeks: number): number {
  const back = Math.floor((daysBetween(day, end) - 1) / 7);
  return weeks - 1 - back;
}

export function weeklyOutcomes(rows: DailyStatusCount[], days: PeriodDays): WeekOutcomes[] {
  const starts = weekStarts(days);
  const weeks = starts.map((start) => ({
    start,
    end: addDaysIso(start, 6),
    completed: 0,
    cancelled: 0,
    noShow: 0,
    open: 0,
  }));
  for (const row of rows) {
    if (row.day >= days.end) continue;
    const week = weeks[weekIndex(row.day, days.end, weeks.length)];
    if (!week) continue;
    if (row.status === 'completed') week.completed += row.count;
    else if (row.status === 'cancelled') week.cancelled += row.count;
    else if (row.status === 'no_show') week.noShow += row.count;
    else week.open += row.count;
  }
  return weeks;
}

export function noShowTrend(weeks: WeekOutcomes[]): NoShowPoint[] {
  return weeks.map((week) => {
    const finished = week.completed + week.noShow;
    return {
      start: week.start,
      end: week.end,
      noShows: week.noShow,
      finished,
      rate: ratio(week.noShow, finished),
    };
  });
}

export function fullMonths(days: PeriodDays): { start: string; end: string }[] {
  const months: { start: string; end: string }[] = [];
  const first = new Date(`${days.from}T00:00:00Z`);
  let cursor = Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + (first.getUTCDate() === 1 ? 0 : 1), 1);
  for (;;) {
    const start = new Date(cursor);
    const next = Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1);
    if (next > Date.parse(days.end)) return months;
    months.push({ start: utcDateIso(start), end: utcDateIso(new Date(next - DAY_MS)) });
    cursor = next;
  }
}

export function newPatientBuckets(rows: DailyCount[], days: PeriodDays): Dashboard['newPatients'] {
  const monthly = daysBetween(days.from, days.end) > MONTHLY_FROM_DAYS;
  const ranges = monthly
    ? fullMonths(days)
    : weekStarts(days).map((start) => ({ start, end: addDaysIso(start, 6) }));
  return {
    unit: monthly ? 'month' : 'week',
    buckets: ranges.map((range) => ({
      ...range,
      count: sumDays(rows, range.start, addDaysIso(range.end, 1)),
    })),
  };
}

function withShares<T extends { count: number }>(rows: T[], total: number): (T & { share: number })[] {
  return rows.map((row) => ({ ...row, share: total === 0 ? 0 : row.count / total }));
}

export function reasonMix(rows: ReasonCount[], total: number): Dashboard['visitReasons'] {
  const listed = rows.reduce((sum, row) => sum + row.count, 0);
  return { total, other: Math.max(0, total - listed), items: withShares(rows, total) };
}

export function speciesMix(rows: SpeciesCount[]): Dashboard['speciesMix'] {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return { total, items: withShares(rows, total) };
}

export function busiestTimes(cells: SlotCount[]): BusiestTimes {
  const byWeekday = Array.from({ length: 7 }, (_, index) => ({ weekday: index + 1, count: 0 }));
  const hours = new Map<number, number>();
  for (const cell of cells) {
    const day = byWeekday[cell.weekday - 1];
    if (day) day.count += cell.count;
    hours.set(cell.hour, (hours.get(cell.hour) ?? 0) + cell.count);
  }
  const byHour = [...hours.entries()]
    .sort(([first], [second]) => first - second)
    .map(([hour, total]) => ({ hour, count: total }));
  return { cells, byWeekday, byHour };
}

const KPI_SHAPE: Record<KpiId, Pick<Kpi, 'label' | 'unit'>> = {
  appointments: { label: 'Appointments', unit: 'count' },
  completion_rate: { label: 'Completion rate', unit: 'rate' },
  no_show_rate: { label: 'No-show rate', unit: 'rate' },
  new_patients: { label: 'New patients', unit: 'count' },
  active_owners: { label: 'Active owners', unit: 'count' },
  revenue: { label: 'Revenue invoiced', unit: 'money' },
  ai_requests: { label: 'AI requests', unit: 'count' },
};

type Compared = { current: number | null; previous: number | null };

function kpi(
  id: KpiId,
  { current, previous }: Compared,
  extra: Partial<Pick<Kpi, 'currency' | 'platformWide'>> = {},
): Kpi {
  const { label, unit } = KPI_SHAPE[id];
  return {
    id,
    label,
    unit,
    value: current,
    previous,
    change: unit === 'rate' ? pointsChange(current, previous) : relativeChange(current, previous),
    currency: extra.currency ?? null,
    platformWide: extra.platformWide ?? false,
  };
}

export function buildKpis(
  rows: DashboardRows,
  days: PeriodDays,
  revenue: { current: RevenueFacts; previous: RevenueFacts } | null,
  platformWide: boolean,
): Kpi[] {
  const now = statusTotals(rows.appointmentsByDay, days.from, days.end);
  const before = statusTotals(rows.appointmentsByDay, days.previousFrom, days.from);
  const settled = (totals: StatusTotals) => totals.completed + totals.cancelled + totals.noShow;
  const kpis: Kpi[] = [
    kpi('appointments', { current: now.all, previous: before.all }),
    kpi('completion_rate', {
      current: ratio(now.completed, settled(now)),
      previous: ratio(before.completed, settled(before)),
    }),
    kpi('no_show_rate', {
      current: ratio(now.noShow, now.completed + now.noShow),
      previous: ratio(before.noShow, before.completed + before.noShow),
    }),
    kpi('new_patients', {
      current: sumDays(rows.firstVisitsByDay, days.from, days.end),
      previous: sumDays(rows.firstVisitsByDay, days.previousFrom, days.from),
    }),
    kpi('active_owners', rows.activeOwners),
  ];
  if (revenue?.current.currency)
    kpis.push(
      kpi(
        'revenue',
        { current: revenue.current.issuedCents, previous: revenue.previous.issuedCents },
        { currency: revenue.current.currency },
      ),
    );
  kpis.push(kpi('ai_requests', rows.aiRequests, { platformWide }));
  return kpis;
}

export function combineRevenue(parts: (RevenueFacts | null)[]): RevenueFacts | null {
  if (parts.length === 0 || parts.some((part) => part === null)) return null;
  const known = parts.filter((part): part is RevenueFacts => part !== null);
  const currencies = new Set(known.map((part) => part.currency).filter((currency) => currency !== null));
  if (currencies.size > 1) return null;
  return {
    currency: [...currencies][0] ?? null,
    issuedCents: known.reduce((sum, part) => sum + part.issuedCents, 0),
    outstandingCents: known.reduce((sum, part) => sum + part.outstandingCents, 0),
    drafts: known.reduce((sum, part) => sum + part.drafts, 0),
  };
}
