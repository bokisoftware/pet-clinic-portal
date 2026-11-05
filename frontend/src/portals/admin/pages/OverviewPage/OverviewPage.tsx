import './OverviewPage.css';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { ClinicBriefingCard } from './ClinicBriefingCard';
import { useQuery } from '@tanstack/react-query';
import { listAllClinicsOptions } from '../../../../api/generated/@tanstack/react-query.gen';

export function OverviewPage() {
  const clinics = useQuery(listAllClinicsOptions());
  const active = (clinics.data ?? []).filter((clinic) => clinic.isActive && !clinic.demoSandbox);
  const sandboxes = (clinics.data ?? []).filter((clinic) => clinic.demoSandbox).length;
  return (
    <Box component="section" className="overview-page" data-testid="admin-overview-page">
      <PageHeader title="Overview" />
      {clinics.isPending && <LoadingState label="Loading clinics" />}
      {clinics.isError && (
        <ErrorState message="Clinics could not be loaded." onRetry={() => void clinics.refetch()} />
      )}
      {clinics.isSuccess && active.length === 0 && <EmptyState message="No active clinics" />}
      {sandboxes > 0 && (
        <Typography variant="body2" className="note" data-testid="overview-sandbox-note">
          {sandboxes} demo sandbox clinics are left out of the overview.
        </Typography>
      )}
      {active.length > 0 && (
        <Box className="grid">
          {active.map((clinic) => (
            <ClinicBriefingCard key={clinic.id} clinic={clinic} />
          ))}
        </Box>
      )}
    </Box>
  );
}
