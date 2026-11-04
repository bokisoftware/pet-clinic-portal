import type { ReactNode } from 'react';
import type { AnalyticsDashboard } from '../../../../../api/generated/portal';

export type Props = {
  dashboard: AnalyticsDashboard | undefined;
  loading: boolean;
  error: boolean;
  stale: boolean;
  onRetry: () => void;
  highlight: string | null;
  insights: ReactNode;
};

export type BusiestHour = { hour: number; count: number };
