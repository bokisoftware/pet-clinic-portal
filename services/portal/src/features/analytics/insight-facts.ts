import type { FigureFacts, InsightFinding, InsightTone } from './agents/dashboard-insights.agent.js';
import type {
  BusiestTimes,
  ChartId,
  Dashboard,
  FigureId,
  Kpi,
  NoShowPoint,
  WeekOutcomes,
} from './analytics.types.js';
import { rangeLabel } from './analytics-range.js';
import {
  MAX_FINDINGS,
  MIN_FINDINGS,
  POINTS_WATCH,
  RELATIVE_WATCH,
  SPECIES_LABEL,
  UP_IS_GOOD,
  WEEKDAY_NAMES,
} from './dashboard-figures.js';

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

function kpiValue(metric: Kpi, value: number): string {
  if (metric.unit === 'rate') return percent(value);
  if (metric.unit === 'money') return money(value, metric.currency ?? 'EUR');
  return count(value);
}

function changeText(metric: Kpi): string {
  if (metric.change === null) return 'no comparison';
  if (metric.unit === 'rate')
    return `${signed((Math.round(Math.abs(metric.change) * 1000) / 10).toFixed(1), metric.change < 0)} points`;
  return `${signed(`${Math.round(Math.abs(metric.change) * 100)}%`, metric.change < 0)}`;
}

function kpiFacts(metric: Kpi, periodLabel: string): string | null {
  if (metric.value === null) return null;
  const scope = metric.platformWide ? ' across the whole platform' : '';
  const before =
    metric.previous === null
      ? 'nothing to compare with in the period before'
      : `${kpiValue(metric, metric.previous)} in the ${periodLabel} before (${changeText(metric)})`;
  return `${kpiValue(metric, metric.value)} in the last ${periodLabel}${scope}; ${before}.`;
}

function weekFacts(weeks: WeekOutcomes[]): string | null {
  if (weeks.length === 0) return null;
  const totals = weeks.map((week) => ({
    week,
    total: week.completed + week.cancelled + week.noShow + week.open,
  }));
  if (totals.every((weekday) => weekday.total === 0)) return null;
  const busiest = totals.reduce((best, candidate) => (candidate.total > best.total ? candidate : best));
  const quietest = totals.reduce((best, candidate) => (candidate.total < best.total ? candidate : best));
  const average =
    Math.round((totals.reduce((sum, weekday) => sum + weekday.total, 0) / totals.length) * 10) / 10;
  return `${weeks.length} full weeks. Busiest week: ${count(busiest.total)} appointments (week starting ${busiest.week.start}). Quietest week: ${count(quietest.total)} (week starting ${quietest.week.start}). Average ${average} a week.`;
}

function noShowTrendFacts(points: NoShowPoint[]): string | null {
  const rated = points.filter((point): point is NoShowPoint & { rate: number } => point.rate !== null);
  const first = rated[0];
  const last = rated[rated.length - 1];
  if (!first || !last || rated.length < 2) return null;
  const highest = rated.reduce((best, candidate) => (candidate.rate > best.rate ? candidate : best));
  return `Weekly no-show rate: ${percent(first.rate)} in the first week, ${percent(last.rate)} in the last week; highest ${percent(highest.rate)} (week starting ${highest.start}).`;
}

function newPatientFacts(series: Dashboard['newPatients']): string | null {
  if (series.buckets.length === 0) return null;
  const highest = series.buckets.reduce((best, candidate) =>
    candidate.count > best.count ? candidate : best,
  );
  return `New patients per ${series.unit}, oldest first: ${series.buckets.map((bucket) => count(bucket.count)).join(', ')}. Highest ${count(highest.count)} (${series.unit} starting ${highest.start}).`;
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
  const top = open.reduce((best, candidate) => (candidate.count > best.count ? candidate : best));
  const low = open.reduce((best, candidate) => (candidate.count < best.count ? candidate : best));
  const hour = times.byHour.reduce((best, candidate) => (candidate.count > best.count ? candidate : best));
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
  const periodLabel = rangeLabel(dashboard.period, dashboard.from, dashboard.to);
  const charts: [ChartId, string | null][] = [
    ['appointments_by_week', weekFacts(dashboard.appointmentsByWeek)],
    ['no_show_trend', noShowTrendFacts(dashboard.noShowTrend)],
    ['new_patients_trend', newPatientFacts(dashboard.newPatients)],
    ['visit_reasons', reasonFacts(dashboard.visitReasons)],
    ['species_mix', speciesFacts(dashboard.speciesMix)],
    ['busiest_times', busiestFacts(dashboard.busiestTimes)],
  ];
  const all: { id: FigureId; label: string; facts: string | null }[] = [
    ...dashboard.kpis.map((metric) => ({
      id: metric.id,
      label: metric.label,
      facts: kpiFacts(metric, periodLabel),
    })),
    ...charts.map(([id, facts]) => ({ id, label: CHART_LABEL[id], facts })),
  ];
  return all.flatMap(({ id, label, facts }) => (facts === null ? [] : [{ id, label, facts }]));
}

export function kpiTone(metric: Kpi): InsightTone {
  const upIsGood = UP_IS_GOOD[metric.id];
  if (metric.change === null || upIsGood === null) return 'watch';
  const threshold = metric.unit === 'rate' ? POINTS_WATCH : RELATIVE_WATCH;
  const better = upIsGood ? metric.change >= 0 : metric.change <= 0;
  if (better) return 'good';
  return Math.abs(metric.change) >= threshold ? 'bad' : 'watch';
}

const TONE_ORDER: Record<InsightTone, number> = { bad: 0, watch: 1, good: 2 };

export function ruleFindings(dashboard: Dashboard, figures: FigureFacts[]): InsightFinding[] {
  const facts = new Map(figures.map((figure) => [figure.id, figure.facts]));
  const fromKpis = dashboard.kpis
    .filter((metric) => metric.change !== null && facts.has(metric.id))
    .map((metric) => {
      const direction = changeDirection(metric.change ?? 0);
      return {
        headline: `${metric.label} ${direction}`,
        text: `${metric.label}: ${facts.get(metric.id) ?? ''}`,
        figure: metric.id,
        tone: kpiTone(metric),
      };
    })
    .sort((first, second) => TONE_ORDER[first.tone] - TONE_ORDER[second.tone]);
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

export function ruleFollowUps(periodLabel: string): string[] {
  return [
    `Which vet saw the most appointments in the last ${periodLabel}?`,
    'What is the no-show rate this year?',
  ];
}

export function topUp(findings: InsightFinding[], fallback: InsightFinding[]): InsightFinding[] {
  if (findings.length >= MIN_FINDINGS) return findings.slice(0, MAX_FINDINGS);
  const cited = new Set(findings.map((finding) => finding.figure));
  const extra = fallback.filter((finding) => !cited.has(finding.figure));
  return [...findings, ...extra.slice(0, MIN_FINDINGS - findings.length)];
}

function changeDirection(change: number): 'unchanged' | 'up' | 'down' {
  if (change === 0) return 'unchanged';
  return change > 0 ? 'up' : 'down';
}
