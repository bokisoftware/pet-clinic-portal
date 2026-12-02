import type { ANALYTICS_PERIODS, DashboardResponse, InsightsResponse } from './analytics.schema.js';
import type { Static } from '@sinclair/typebox';

export type AnalyticsPeriod = (typeof ANALYTICS_PERIODS)[number];
export type PresetPeriod = Exclude<AnalyticsPeriod, 'custom'>;
export type AnalyticsRange = { period: AnalyticsPeriod; from?: string | undefined; to?: string | undefined };

export type KpiId = Kpi['id'];
export type ChartId =
  | 'appointments_by_week'
  | 'no_show_trend'
  | 'new_patients_trend'
  | 'visit_reasons'
  | 'species_mix'
  | 'busiest_times';
export type FigureId = KpiId | ChartId;

export type Kpi = Dashboard['kpis'][number];
export type WeekOutcomes = Dashboard['appointmentsByWeek'][number];
export type NoShowPoint = Dashboard['noShowTrend'][number];
export type BusiestTimes = Dashboard['busiestTimes'];

export type Dashboard = Static<typeof DashboardResponse>;

export type Insights = Static<typeof InsightsResponse>;

export type PeriodDays = { from: string; to: string; previousFrom: string; previousTo: string; end: string };
