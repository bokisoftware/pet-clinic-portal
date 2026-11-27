import './OverviewPage.css';
import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import {
  getAnalyticsDashboardOptions,
  listAllClinicsOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { QueryView } from '../../../../components/ui/QueryView';
import { SettingsSection } from '../../../../components/ui/SettingsSection';
import { useAiFeature } from '../../../../lib/useAiFeature';
import { shownClinic, useDemoClinic } from '../../scope';
import { WeeklyAppointmentsChart } from '../AnalyticsPage/DashboardView/WeeklyAppointmentsChart';
import { KpiTile } from '../AnalyticsPage/KpiTile';
import { ClinicRow } from './ClinicRow';
import { OVERVIEW_PERIOD } from './OverviewPage.constants';

export function OverviewPage() {
  const clinics = useQuery(listAllClinicsOptions());
  const demoClinic = useDemoClinic();
  const figuresOn = useAiFeature('briefing');
  const dashboard = useQuery({
    ...getAnalyticsDashboardOptions({
      query: demoClinic ? { clinicId: demoClinic, period: OVERVIEW_PERIOD } : { period: OVERVIEW_PERIOD },
    }),
    staleTime: 5 * 60 * 1000,
  });
  const shown = shownClinic(demoClinic);
  const active = (clinics.data ?? []).filter((clinic) => clinic.isActive && shown(clinic));
  const sandboxes = demoClinic ? 0 : (clinics.data ?? []).filter((clinic) => clinic.demoSandbox).length;
  return (
    <Box component="section" className="overview-page" data-testid="admin-overview-page">
      <PageHeader title="Overview">
        <Typography variant="body2" className="lead">
          Last 30 days
          {sandboxes > 0 && (
            <span data-testid="overview-sandbox-note"> · {sandboxes} demo clinics left out</span>
          )}
        </Typography>
      </PageHeader>
      <Box className="tiles" data-testid="overview-kpis">
        {dashboard.data
          ? dashboard.data.kpis.map((kpi) => <KpiTile key={kpi.id} kpi={kpi} highlighted={false} />)
          : dashboard.isPending && <Skeleton variant="rounded" className="tiles-loading" />}
      </Box>
      <SettingsSection id="clinics" title="Clinics">
        <QueryView
          query={clinics}
          loading="Loading clinics"
          error="Clinics could not be loaded."
          isEmpty={() => active.length === 0}
          empty={<EmptyState message="No active clinics" />}
        >
          {() => (
            <ul className="clinics" data-testid="overview-clinics">
              {active.map((clinic) => (
                <ClinicRow key={clinic.id} clinic={clinic} withFigures={figuresOn} />
              ))}
            </ul>
          )}
        </QueryView>
      </SettingsSection>
      {dashboard.data && <WeeklyAppointmentsChart dashboard={dashboard.data} highlighted={false} />}
    </Box>
  );
}
