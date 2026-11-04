import type { BarSeries } from '../../components/BarChart/BarChart.types';

export type Funnel = { recipients: number; delivered: number; opened: number; clicked: number };

export type Timeline = { categories: string[]; titles: string[]; series: BarSeries[] };
