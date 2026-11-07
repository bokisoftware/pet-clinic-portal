import type { ReactNode } from 'react';
import type { AnalyticsDashboard } from '../../../../../api/generated';

export type Props = {
  dashboard: AnalyticsDashboard | undefined;
  loading: boolean;
  error: boolean;
  stale: boolean;
  onRetry: () => void;
  highlight: string | null;
  insights: ReactNode;
};

export type ChartProps = { dashboard: AnalyticsDashboard; highlighted: boolean };

export type BusiestHour = { hour: number; count: number };

export type RankedItem = { key: string; label: string; count: number; share: number };

export type HourColumn = { key: number; label: string };
