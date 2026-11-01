import './OverviewPage.css'
import Box from '@mui/material/Box'
import { useAdminClinics } from '../../../../api/hooks/useAdmin'
import { EmptyState } from '../../../../components/EmptyState'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'
import { PageHeader } from '../../../../components/PageHeader'
import { ClinicBriefingCard } from './ClinicBriefingCard'

export function OverviewPage() {
  const clinics = useAdminClinics()
  const active = (clinics.data ?? []).filter((clinic) => clinic.isActive)
  return (
    <Box component="section" className="overview-page" data-testid="admin-overview-page">
      <PageHeader title="Overview" />
      {clinics.isPending && <LoadingState label="Loading clinics" />}
      {clinics.isError && (
        <ErrorState message="Clinics could not be loaded." onRetry={() => void clinics.refetch()} />
      )}
      {clinics.isSuccess && active.length === 0 && <EmptyState message="No active clinics" />}
      {active.length > 0 && (
        <Box className="grid">
          {active.map((clinic) => (
            <ClinicBriefingCard key={clinic.id} clinic={clinic} />
          ))}
        </Box>
      )}
    </Box>
  )
}
