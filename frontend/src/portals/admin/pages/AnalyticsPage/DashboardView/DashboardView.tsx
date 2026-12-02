import './DashboardView.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import clsx from 'clsx';
import { ErrorState } from '../../../../../components/ui/ErrorState';
import { usePhone } from '../../../../../hooks/usePhone';
import { KpiTile } from '../KpiTile';
import { BusiestTimesChart } from './BusiestTimesChart';
import { DashboardSkeleton } from './DashboardSkeleton';
import { NewPatientsChart } from './NewPatientsChart';
import { NoShowChart } from './NoShowChart';
import { SpeciesChart } from './SpeciesChart';
import { VisitReasonsChart } from './VisitReasonsChart';
import { WeeklyAppointmentsChart } from './WeeklyAppointmentsChart';
import type { ReactNode } from 'react';
import type { AnalyticsDashboard } from '../../../../../api/generated';

export const TILE_SKELETONS = 7;

export const CHART_SKELETONS = 4;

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

export function DashboardView({ dashboard, loading, error, stale, onRetry, highlight, insights }: Props) {
  const phone = usePhone();
  const root = clsx('dashboard-view', phone && 'phone', stale && 'stale');
  if (loading || error || !dashboard)
    return (
      <Stack className={root}>
        {loading ? (
          <DashboardSkeleton part="tiles" />
        ) : (
          <ErrorState message="The dashboard could not be loaded." onRetry={onRetry} />
        )}
        {insights}
        {loading && <DashboardSkeleton part="charts" />}
      </Stack>
    );
  return (
    <Stack className={root} data-testid="analytics-dashboard">
      <Box className={clsx('tiles', dashboard.kpis.length % 3 !== 0 && 'quad')} data-testid="analytics-kpis">
        {dashboard.kpis.map((kpi) => (
          <KpiTile key={kpi.id} kpi={kpi} highlighted={highlight === kpi.id} />
        ))}
      </Box>
      {insights}
      <Box className="charts">
        <WeeklyAppointmentsChart dashboard={dashboard} highlighted={highlight === 'appointments_by_week'} />
        <NoShowChart dashboard={dashboard} highlighted={highlight === 'no_show_trend'} />
        <NewPatientsChart dashboard={dashboard} highlighted={highlight === 'new_patients_trend'} />
        <VisitReasonsChart dashboard={dashboard} highlighted={highlight === 'visit_reasons'} />
        <SpeciesChart dashboard={dashboard} highlighted={highlight === 'species_mix'} />
        <BusiestTimesChart dashboard={dashboard} highlighted={highlight === 'busiest_times'} />
      </Box>
    </Stack>
  );
}
