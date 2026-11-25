import { AiBadge } from '../../../../components/ai/AiBadge';
import { useAiFeature } from '../../../../lib/useAiFeature';
import './OverviewPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { ClinicBriefingCard } from './ClinicBriefingCard';
import { useQuery } from '@tanstack/react-query';
import { listAllClinicsOptions } from '../../../../api/generated/@tanstack/react-query.gen';

import { shownClinic, useDemoClinic } from '../../scope';
export function OverviewPage() {
  const clinics = useQuery(listAllClinicsOptions());
  const demoClinic = useDemoClinic();
  const briefingOn = useAiFeature('briefing');
  const shown = shownClinic(demoClinic);
  const active = (clinics.data ?? []).filter((clinic) => clinic.isActive && shown(clinic));
  const sandboxes = demoClinic ? 0 : (clinics.data ?? []).filter((clinic) => clinic.demoSandbox).length;
  return (
    <Box component="section" className="overview-page" data-testid="admin-overview-page">
      <PageHeader title="Overview" actions={<AiBadge feature="briefing" />} />
      {sandboxes > 0 && (
        <Typography variant="body2" className="note" data-testid="overview-sandbox-note">
          {sandboxes} demo clinics are left out of the overview.
        </Typography>
      )}
      {!briefingOn && (
        <EmptyState message="The weekly briefing is turned off. You can turn it on again in Settings, under AI features." />
      )}
      {briefingOn && (
        <QueryView
          query={clinics}
          loading="Loading clinics"
          error="Clinics could not be loaded."
          isEmpty={() => active.length === 0}
          empty={<EmptyState message="No active clinics" />}
        >
          {() => (
            <Box className="grid">
              {active.map((clinic) => (
                <ClinicBriefingCard key={clinic.id} clinic={clinic} />
              ))}
            </Box>
          )}
        </QueryView>
      )}
    </Box>
  );
}
