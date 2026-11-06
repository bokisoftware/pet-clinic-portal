import {
  DashboardInsightsAgent,
  type FigureFacts,
  type InsightFinding,
  type InsightTone,
} from './agents/dashboard-insights.agent.js';
import type { ModelProvider } from '../../common/ai/provider.js';
import type { InvoiceSource, RevenueFacts } from '../../common/clients/billing-client.js';
import { errorMessage, ValidationError } from '../../common/http/errors.js';
import { silentLogger, type WarnLogger } from '../../common/observability/logger.js';
import { currentContext } from '../../common/http/request-context.js';
import { addDaysIso, DAY_MS, utcDateIso, type Clock } from '../../common/time.js';
import type {
  AnalyticsRepo,
  DailyCount,
  DailyStatusCount,
  DashboardRows,
  ReasonCount,
  SlotCount,
  SpeciesCount,
} from './analytics.repository.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { PetSpecies } from '../../db/schema/pets.js';
import type { ANALYTICS_PERIODS, KPI_UNITS } from './analytics.schema.js';

export type AnalyticsPeriod = (typeof ANALYTICS_PERIODS)[number];
export const PERIOD_DAYS: Record<AnalyticsPeriod, number> = { '30d': 30, '90d': 90, '12m': 365 };
const PERIOD_LABEL: Record<AnalyticsPeriod, string> = {
  '30d': '30 days',
  '90d': '90 days',
  '12m': '12 months',
};

export type KpiId =
  | 'appointments'
  | 'completion_rate'
  | 'no_show_rate'
  | 'new_patients'
  | 'active_owners'
  | 'revenue'
  | 'ai_requests';
export type ChartId =
  | 'appointments_by_week'
  | 'no_show_trend'
  | 'new_patients_trend'
  | 'visit_reasons'
  | 'species_mix'
  | 'busiest_times';
export type FigureId = KpiId | ChartId;

export type KpiUnit = (typeof KPI_UNITS)[number];
export type Kpi = {
  id: KpiId;
  label: string;
  unit: KpiUnit;
  value: number | null;
  previous: number | null;
  change: number | null;
  currency: string | null;
  platformWide: boolean;
};
export type WeekOutcomes = {
  start: string;
  end: string;
  completed: number;
  cancelled: number;
  noShow: number;
  open: number;
};
export type NoShowPoint = {
  start: string;
  end: string;
  noShows: number;
  finished: number;
  rate: number | null;
};
export type CountBucket = { start: string; end: string; count: number };
export type Share<T> = T & { count: number; share: number };
export type BusiestTimes = {
  cells: SlotCount[];
  byWeekday: { weekday: number; count: number }[];
  byHour: { hour: number; count: number }[];
};

export type Dashboard = {
  clinicId: string | null;
  clinicName: string | null;
  period: AnalyticsPeriod;
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  generatedAt: Date;
  kpis: Kpi[];
  appointmentsByWeek: WeekOutcomes[];
  noShowTrend: NoShowPoint[];
  newPatients: { unit: 'week' | 'month'; buckets: CountBucket[] };
  visitReasons: { total: number; other: number; items: Share<{ reason: string }>[] };
  speciesMix: { total: number; items: Share<{ species: PetSpecies }>[] };
  busiestTimes: BusiestTimes;
};

export type Insights = {
  clinicId: string | null;
  period: AnalyticsPeriod;
  generatedAt: Date;
  writtenBy: 'model' | 'rules';
  findings: InsightFinding[];
  followUps: string[];
};

export type PeriodDays = { from: string; to: string; previousFrom: string; previousTo: string; end: string };

const TOP_REASONS = 6;
const MIN_FINDINGS = 3;
const MAX_FINDINGS = 6;
const RULE_FINDINGS = 4;
const RELATIVE_WATCH = 0.05;
const POINTS_WATCH = 0.01;
const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SPECIES_LABEL: Record<PetSpecies, string> = {
  dog: 'Dogs',
  cat: 'Cats',
  rabbit: 'Rabbits',
  bird: 'Birds',
  reptile: 'Reptiles',
  other: 'Other species',
};
const UP_IS_GOOD: Record<KpiId, boolean | null> = {
  appointments: true,
  completion_rate: true,
  no_show_rate: false,
  new_patients: true,
  active_owners: true,
  revenue: true,
  ai_requests: null,
};

export function periodDays(today: string, period: AnalyticsPeriod): PeriodDays {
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

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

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

export function newPatientBuckets(
  rows: DailyCount[],
  days: PeriodDays,
  period: AnalyticsPeriod,
): { unit: 'week' | 'month'; buckets: CountBucket[] } {
  const ranges =
    period === '12m'
      ? fullMonths(days)
      : weekStarts(days).map((start) => ({ start, end: addDaysIso(start, 6) }));
  return {
    unit: period === '12m' ? 'month' : 'week',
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
  const byHour = [...hours.entries()].sort(([a], [b]) => a - b).map(([hour, count]) => ({ hour, count }));
  return { cells, byWeekday, byHour };
}

function kpi(
  id: KpiId,
  label: string,
  unit: KpiUnit,
  value: number | null,
  previous: number | null,
  extra: Partial<Pick<Kpi, 'currency' | 'platformWide'>> = {},
): Kpi {
  return {
    id,
    label,
    unit,
    value,
    previous,
    change: unit === 'rate' ? pointsChange(value, previous) : relativeChange(value, previous),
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
  const settled = (t: StatusTotals) => t.completed + t.cancelled + t.noShow;
  const kpis: Kpi[] = [
    kpi('appointments', 'Appointments', 'count', now.all, before.all),
    kpi(
      'completion_rate',
      'Completion rate',
      'rate',
      ratio(now.completed, settled(now)),
      ratio(before.completed, settled(before)),
    ),
    kpi(
      'no_show_rate',
      'No-show rate',
      'rate',
      ratio(now.noShow, now.completed + now.noShow),
      ratio(before.noShow, before.completed + before.noShow),
    ),
    kpi(
      'new_patients',
      'New patients',
      'count',
      sumDays(rows.firstVisitsByDay, days.from, days.end),
      sumDays(rows.firstVisitsByDay, days.previousFrom, days.from),
    ),
    kpi('active_owners', 'Active owners', 'count', rows.activeOwners.current, rows.activeOwners.previous),
  ];
  if (revenue?.current.currency)
    kpis.push(
      kpi('revenue', 'Revenue invoiced', 'money', revenue.current.issuedCents, revenue.previous.issuedCents, {
        currency: revenue.current.currency,
      }),
    );
  kpis.push(
    kpi('ai_requests', 'AI requests', 'count', rows.aiRequests.current, rows.aiRequests.previous, {
      platformWide,
    }),
  );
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

const COUNT_FORMAT = new Intl.NumberFormat('en-US');

function count(value: number): string {
  return COUNT_FORMAT.format(value);
}

function percent(value: number): string {
  return `${(Math.round(value * 1000) / 10).toFixed(1)}%`;
}

function money(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(
    Math.round(cents / 100),
  );
}

function signed(text: string, negative: boolean): string {
  return `${negative ? '-' : '+'}${text}`;
}

function kpiValue(k: Kpi, value: number): string {
  if (k.unit === 'rate') return percent(value);
  if (k.unit === 'money') return money(value, k.currency ?? 'EUR');
  return count(value);
}

function changeText(k: Kpi): string {
  if (k.change === null) return 'no comparison';
  if (k.unit === 'rate')
    return `${signed((Math.round(Math.abs(k.change) * 1000) / 10).toFixed(1), k.change < 0)} points`;
  return `${signed(`${Math.round(Math.abs(k.change) * 100)}%`, k.change < 0)}`;
}

function kpiFacts(k: Kpi, periodLabel: string): string | null {
  if (k.value === null) return null;
  const scope = k.platformWide ? ' across the whole platform' : '';
  const before =
    k.previous === null
      ? 'nothing to compare with in the period before'
      : `${kpiValue(k, k.previous)} in the ${periodLabel} before (${changeText(k)})`;
  return `${kpiValue(k, k.value)} in the last ${periodLabel}${scope}; ${before}.`;
}

function weekFacts(weeks: WeekOutcomes[]): string | null {
  if (weeks.length === 0) return null;
  const totals = weeks.map((week) => ({
    week,
    total: week.completed + week.cancelled + week.noShow + week.open,
  }));
  if (totals.every((t) => t.total === 0)) return null;
  const busiest = totals.reduce((a, b) => (b.total > a.total ? b : a));
  const quietest = totals.reduce((a, b) => (b.total < a.total ? b : a));
  const average = Math.round((totals.reduce((sum, t) => sum + t.total, 0) / totals.length) * 10) / 10;
  return `${weeks.length} full weeks. Busiest week: ${count(busiest.total)} appointments (week starting ${busiest.week.start}). Quietest week: ${count(quietest.total)} (week starting ${quietest.week.start}). Average ${average} a week.`;
}

function noShowTrendFacts(points: NoShowPoint[]): string | null {
  const rated = points.filter((p): p is NoShowPoint & { rate: number } => p.rate !== null);
  const first = rated[0];
  const last = rated[rated.length - 1];
  if (!first || !last || rated.length < 2) return null;
  const highest = rated.reduce((a, b) => (b.rate > a.rate ? b : a));
  return `Weekly no-show rate: ${percent(first.rate)} in the first week, ${percent(last.rate)} in the last week; highest ${percent(highest.rate)} (week starting ${highest.start}).`;
}

function newPatientFacts(series: Dashboard['newPatients']): string | null {
  if (series.buckets.length === 0) return null;
  const highest = series.buckets.reduce((a, b) => (b.count > a.count ? b : a));
  return `New patients per ${series.unit}, oldest first: ${series.buckets.map((b) => count(b.count)).join(', ')}. Highest ${count(highest.count)} (${series.unit} starting ${highest.start}).`;
}

function reasonFacts(mix: Dashboard['visitReasons']): string | null {
  if (mix.total === 0) return null;
  return `Most common visit reasons out of ${count(mix.total)} visits: ${mix.items
    .map((item) => `${item.reason} ${count(item.count)} (${percent(item.share)})`)
    .join(', ')}.`;
}

function speciesFacts(mix: Dashboard['speciesMix']): string | null {
  if (mix.total === 0) return null;
  return `Visits by species: ${mix.items
    .map((item) => `${SPECIES_LABEL[item.species]} ${count(item.count)} (${percent(item.share)})`)
    .join(', ')}.`;
}

function busiestFacts(times: BusiestTimes): string | null {
  const open = times.byWeekday.filter((day) => day.count > 0);
  if (open.length === 0) return null;
  const top = open.reduce((a, b) => (b.count > a.count ? b : a));
  const low = open.reduce((a, b) => (b.count < a.count ? b : a));
  const hour = times.byHour.reduce((a, b) => (b.count > a.count ? b : a));
  return `Busiest weekday: ${WEEKDAY_NAMES[top.weekday - 1] ?? ''} with ${count(top.count)} visits; quietest open weekday: ${WEEKDAY_NAMES[low.weekday - 1] ?? ''} with ${count(low.count)}. Busiest hour: ${String(hour.hour).padStart(2, '0')}:00 with ${count(hour.count)} visits (clinic local time).`;
}

const CHART_LABEL: Record<ChartId, string> = {
  appointments_by_week: 'Appointments per week by outcome',
  no_show_trend: 'No-show rate per week',
  new_patients_trend: 'New patients over time',
  visit_reasons: 'Visit reasons',
  species_mix: 'Species mix',
  busiest_times: 'Busiest weekdays and hours',
};

export function figureFacts(dashboard: Dashboard): FigureFacts[] {
  const periodLabel = PERIOD_LABEL[dashboard.period];
  const charts: [ChartId, string | null][] = [
    ['appointments_by_week', weekFacts(dashboard.appointmentsByWeek)],
    ['no_show_trend', noShowTrendFacts(dashboard.noShowTrend)],
    ['new_patients_trend', newPatientFacts(dashboard.newPatients)],
    ['visit_reasons', reasonFacts(dashboard.visitReasons)],
    ['species_mix', speciesFacts(dashboard.speciesMix)],
    ['busiest_times', busiestFacts(dashboard.busiestTimes)],
  ];
  const all: { id: FigureId; label: string; facts: string | null }[] = [
    ...dashboard.kpis.map((k) => ({ id: k.id, label: k.label, facts: kpiFacts(k, periodLabel) })),
    ...charts.map(([id, facts]) => ({ id, label: CHART_LABEL[id], facts })),
  ];
  return all.flatMap(({ id, label, facts }) => (facts === null ? [] : [{ id, label, facts }]));
}

export function kpiTone(k: Kpi): InsightTone {
  const upIsGood = UP_IS_GOOD[k.id];
  if (k.change === null || upIsGood === null) return 'watch';
  const threshold = k.unit === 'rate' ? POINTS_WATCH : RELATIVE_WATCH;
  const better = upIsGood ? k.change >= 0 : k.change <= 0;
  if (better) return 'good';
  return Math.abs(k.change) >= threshold ? 'bad' : 'watch';
}

const TONE_ORDER: Record<InsightTone, number> = { bad: 0, watch: 1, good: 2 };

export function ruleFindings(dashboard: Dashboard, figures: FigureFacts[]): InsightFinding[] {
  const facts = new Map(figures.map((figure) => [figure.id, figure.facts]));
  const fromKpis = dashboard.kpis
    .filter((k) => k.change !== null && facts.has(k.id))
    .map((k) => {
      const direction = changeDirection(k.change ?? 0);
      return {
        headline: `${k.label} ${direction}`,
        text: `${k.label}: ${facts.get(k.id) ?? ''}`,
        figure: k.id,
        tone: kpiTone(k),
      };
    })
    .sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]);
  const fromCharts = (['busiest_times', 'visit_reasons', 'species_mix'] as const)
    .filter((id) => facts.has(id))
    .map((id) => ({
      headline: CHART_LABEL[id],
      text: facts.get(id) ?? '',
      figure: id,
      tone: 'watch' as const,
    }));
  return [...fromKpis, ...fromCharts];
}

export function ruleFollowUps(period: AnalyticsPeriod): string[] {
  return [
    `Which vet saw the most appointments in the last ${PERIOD_LABEL[period]}?`,
    'What is the no-show rate this year?',
  ];
}

export function topUp(findings: InsightFinding[], fallback: InsightFinding[]): InsightFinding[] {
  if (findings.length >= MIN_FINDINGS) return findings.slice(0, MAX_FINDINGS);
  const cited = new Set(findings.map((finding) => finding.figure));
  const extra = fallback.filter((finding) => !cited.has(finding.figure));
  return [...findings, ...extra.slice(0, MIN_FINDINGS - findings.length)];
}

export class AnalyticsService {
  private readonly agent: DashboardInsightsAgent;
  private readonly cache = new Map<string, Promise<Insights>>();

  constructor(
    private readonly analytics: AnalyticsRepo,
    private readonly clinics: ClinicsRepo,
    private readonly invoices: InvoiceSource,
    provider: ModelProvider,
    private readonly clock: Clock,
    private readonly log: WarnLogger = silentLogger,
  ) {
    this.agent = new DashboardInsightsAgent(provider);
  }

  async dashboard(clinicId: string | undefined, period: AnalyticsPeriod): Promise<Dashboard> {
    const clinic = clinicId ? await this.requireClinic(clinicId) : null;
    const now = this.clock.now();
    const days = periodDays(utcDateIso(now), period);
    const at = (day: string) => new Date(`${day}T00:00:00Z`);
    const [rows, revenue] = await Promise.all([
      this.analytics.dashboardForAdmin(
        {
          clinicId: clinic?.id ?? null,
          previousFrom: at(days.previousFrom),
          from: at(days.from),
          to: at(days.end),
        },
        TOP_REASONS,
      ),
      this.revenue(clinic?.id ?? null, days),
    ]);
    const weeks = weeklyOutcomes(rows.appointmentsByDay, days);
    return {
      clinicId: clinic?.id ?? null,
      clinicName: clinic?.name ?? null,
      period,
      from: days.from,
      to: days.to,
      previousFrom: days.previousFrom,
      previousTo: days.previousTo,
      generatedAt: now,
      kpis: buildKpis(rows, days, revenue, clinic !== null),
      appointmentsByWeek: weeks,
      noShowTrend: noShowTrend(weeks),
      newPatients: newPatientBuckets(rows.firstVisitsByDay, days, period),
      visitReasons: reasonMix(rows.reasons, rows.reasonTotal),
      speciesMix: speciesMix(rows.species),
      busiestTimes: busiestTimes(rows.slots),
    };
  }

  async insights(clinicId: string | undefined, period: AnalyticsPeriod, refresh = false): Promise<Insights> {
    const clinic = clinicId ? await this.requireClinic(clinicId) : null;
    const day = utcDateIso(this.clock.now());
    const key = `${clinic?.id ?? 'all'}:${period}:${day}`;
    const cached = this.cache.get(key);
    if (cached && !refresh) return cached;
    for (const old of this.cache.keys()) if (!old.endsWith(`:${day}`)) this.cache.delete(old);
    const pending = this.analyse(clinic?.id, clinic?.name ?? null, period).then(
      ({ insights, keep }) => {
        if (!keep) this.cache.delete(key);
        return insights;
      },
      (error: unknown) => {
        this.cache.delete(key);
        throw error;
      },
    );
    this.cache.set(key, pending);
    return pending;
  }

  private async analyse(
    clinicId: string | undefined,
    clinicName: string | null,
    period: AnalyticsPeriod,
  ): Promise<{ insights: Insights; keep: boolean }> {
    const dashboard = await this.dashboard(clinicId, period);
    const figures = figureFacts(dashboard);
    const rules = ruleFindings(dashboard, figures);
    const base = { clinicId: dashboard.clinicId, period, generatedAt: this.clock.now() };
    if (figures.length === 0)
      return {
        insights: { ...base, writtenBy: 'rules', findings: [], followUps: ruleFollowUps(period) },
        keep: true,
      };
    try {
      const draft = await this.agent.analyse({
        scope: clinicName ?? 'all clinics',
        periodLabel: PERIOD_LABEL[period],
        figures,
      });
      return {
        insights: {
          ...base,
          writtenBy: 'model',
          findings: topUp(draft.findings, rules),
          followUps: draft.followUps.length ? draft.followUps : ruleFollowUps(period),
        },
        keep: !currentContext()?.aiFallback,
      };
    } catch (error) {
      this.log.warn(
        { err: errorMessage(error), clinicId: dashboard.clinicId },
        'dashboard analysis fell back to rules',
      );
      return {
        insights: {
          ...base,
          writtenBy: 'rules',
          findings: rules.slice(0, RULE_FINDINGS),
          followUps: ruleFollowUps(period),
        },
        keep: false,
      };
    }
  }

  private async revenue(
    clinicId: string | null,
    days: PeriodDays,
  ): Promise<{ current: RevenueFacts; previous: RevenueFacts } | null> {
    const ids = clinicId
      ? [clinicId]
      : (await this.clinics.listAll()).filter((clinic) => !clinic.demoSandbox).map((clinic) => clinic.id);
    const [current, previous] = await Promise.all([
      Promise.all(ids.map((id) => this.invoices.summary(id, days.from, days.to))).then(combineRevenue),
      Promise.all(ids.map((id) => this.invoices.summary(id, days.previousFrom, days.previousTo))).then(
        combineRevenue,
      ),
    ]);
    return current && previous ? { current, previous } : null;
  }

  private async requireClinic(clinicId: string) {
    const clinic = await this.clinics.findById(clinicId);
    if (!clinic)
      throw new ValidationError('Unknown clinic', [{ path: 'clinicId', message: 'No clinic with this id' }]);
    return clinic;
  }
}

function changeDirection(change: number): 'unchanged' | 'up' | 'down' {
  if (change === 0) return 'unchanged';
  return change > 0 ? 'up' : 'down';
}
