import './DashboardView.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import clsx from 'clsx';
import { ErrorState } from '../../../../../components/ui/ErrorState';
import { usePhone } from '../../../../../lib/usePhone';
import { periodLabel } from '../AnalyticsPage.helpers';
import { KpiTile } from '../KpiTile';
import { BusiestTimesChart } from './BusiestTimesChart';
import { DashboardSkeleton } from './DashboardSkeleton';
import { NewPatientsChart } from './NewPatientsChart';
import { NoShowChart } from './NoShowChart';
import { SpeciesChart } from './SpeciesChart';
import { VisitReasonsChart } from './VisitReasonsChart';
import { WeeklyAppointmentsChart } from './WeeklyAppointmentsChart';
import type { Props } from './DashboardView.types';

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

  const span = periodLabel(dashboard.period);
  return (
    <Stack className={root} data-testid="analytics-dashboard">
      <Box className={clsx('tiles', dashboard.kpis.length % 3 !== 0 && 'quad')} data-testid="analytics-kpis">
        {dashboard.kpis.map((kpi) => (
          <KpiTile key={kpi.id} kpi={kpi} periodLabel={span} highlighted={highlight === kpi.id} />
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
