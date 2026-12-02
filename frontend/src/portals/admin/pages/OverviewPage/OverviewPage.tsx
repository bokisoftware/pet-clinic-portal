import './OverviewPage.css';
import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import {
  getAnalyticsDashboardOptions,
  listAllClinicsOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { PeriodPicker } from '../../../../components/ui/PeriodPicker';
import { toShortId, toUuid } from '../../../../utils/ids';
import { FilterMenu } from '../../components/FilterMenu';
import { analyticsScope } from '../AnalyticsPage/AnalyticsPage.helpers';
import { QueryView } from '../../../../components/ui/QueryView';
import { SettingsSection } from '../../../../components/ui/SettingsSection';
import { useAiFeature } from '../../../../hooks/useAiFeature';
import { shownClinic, useDemoClinic } from '../../scope';
import { WeeklyAppointmentsChart } from '../AnalyticsPage/DashboardView/WeeklyAppointmentsChart';
import { KpiTile } from '../AnalyticsPage/KpiTile';
import { ClinicRow } from './ClinicRow';

export function OverviewPage() {
  const clinics = useQuery(listAllClinicsOptions());
  const demoClinic = useDemoClinic();
  const figuresOn = useAiFeature('briefing');
  const [params] = useSearchParams();
  const chosen = toUuid(params.get('clinic') ?? '');
  const dashboard = useQuery({
    ...getAnalyticsDashboardOptions({ query: analyticsScope(params, demoClinic ?? (chosen || undefined)) }),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
  const shown = shownClinic(demoClinic);
  const active = (clinics.data ?? []).filter((clinic) => clinic.isActive && shown(clinic));
  const sandboxes = demoClinic ? 0 : (clinics.data ?? []).filter((clinic) => clinic.demoSandbox).length;
  return (
    <Box component="section" className="overview-page" data-testid="admin-overview-page">
      <PageHeader
        title="Overview"
        actions={
          <>
            {demoClinic === null && (
              <FilterMenu
                param="clinic"
                label="Clinic"
                allLabel="All clinics"
                options={active.map((choice) => ({ value: toShortId(choice.id), label: choice.name }))}
                testId="overview-clinic-filter"
              />
            )}
            <PeriodPicker testId="overview" />
          </>
        }
      >
        {sandboxes > 0 && (
          <Typography variant="body2" className="lead" data-testid="overview-sandbox-note">
            {sandboxes} demo clinics left out
          </Typography>
        )}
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
                <ClinicRow key={clinic.id} clinic={clinic} withFigures={figuresOn} params={params} />
              ))}
            </ul>
          )}
        </QueryView>
      </SettingsSection>
      {dashboard.data && <WeeklyAppointmentsChart dashboard={dashboard.data} highlighted={false} />}
    </Box>
  );
}
