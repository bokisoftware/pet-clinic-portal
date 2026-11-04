import './ClinicDetailPage.css';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { useParams } from 'react-router';
import type { Clinic } from '../../../../api/generated/portal';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { ObjectHeader } from '../../../../components/ObjectHeader';
import type { ObjectFact } from '../../../../components/ObjectHeader/ObjectHeader.types';
import { SaveBar } from '../../../../components/SaveBar';
import { StatusDot } from '../../../../components/StatusDot';
import { TabBar } from '../../../../components/TabBar';
import { useTab } from '../../../../components/TabBar/TabBar';
import { todayKey } from '../../../../lib/clinic';
import { toUuid } from '../../../../lib/ids';
import { ClinicActions } from './ClinicActions';
import { OverviewTab } from './OverviewTab';
import { PatientsTab } from './PatientsTab';
import { SettingsTab } from './SettingsTab';
import { TeamTab } from './TeamTab';
import { useQuery } from '@tanstack/react-query';
import { listAllClinicsOptions } from '../../../../api/generated/portal/@tanstack/react-query.gen';

const TABS = [
  { value: 'overview', label: 'Overview', testId: 'tab-overview' },
  { value: 'team', label: 'Team', testId: 'tab-team' },
  { value: 'patients', label: 'Patients', testId: 'tab-patients' },
  { value: 'settings', label: 'Settings', testId: 'tab-settings' },
] as const;

function factsOf(clinic: Clinic): ObjectFact[] {
  const today = clinic.openingHours[todayKey(clinic.timezone)];
  return [
    {
      label: 'Portal',
      value: (
        <Link href={`/portal/${clinic.slug}`} target="_blank" rel="noopener" data-testid="clinic-portal-link">
          /portal/{clinic.slug}
        </Link>
      ),
    },
    { label: 'Address', value: clinic.address, testId: 'clinic-address' },
    { label: 'Time zone', value: clinic.timezone },
    { label: 'Today', value: today ? `${today.open}–${today.close}` : 'Closed', testId: 'clinic-today' },
  ];
}

export function ClinicDetailPage() {
  const { clinicId: clinicParam = '' } = useParams();
  const clinicId = toUuid(clinicParam);
  const clinics = useQuery(listAllClinicsOptions());
  const tab = useTab(TABS);
  const clinic = clinics.data?.find((c) => c.id === clinicId);

  return (
    <section className="clinic-detail-page" data-testid="clinic-detail-page">
      {clinics.isPending && <LoadingState label="Loading clinic" />}
      {clinics.isError && (
        <ErrorState message="The clinic could not be loaded." onRetry={() => void clinics.refetch()} />
      )}
      {clinics.isSuccess && !clinic && <ErrorState message="No clinic with this id." />}
      {clinic && (
        <SaveBar>
          <ObjectHeader
            back={
              clinic.demoSandbox
                ? { to: '/admin/clinics?view=demo', label: 'Demo clinics', testId: 'back-to-clinics-link' }
                : { to: '/admin/clinics', label: 'Clinics', testId: 'back-to-clinics-link' }
            }
            title={
              <Box component="span" data-testid="clinic-name">
                {clinic.name}
              </Box>
            }
            badges={
              <StatusDot
                label={clinic.isActive ? 'active' : 'inactive'}
                tone={clinic.isActive ? 'success' : 'neutral'}
                testId="clinic-status"
              />
            }
            facts={factsOf(clinic)}
            actions={<ClinicActions clinic={clinic} />}
            tabs={<TabBar tabs={TABS} label="Clinic sections" />}
            testId="clinic-header"
          />
          {tab === 'overview' && <OverviewTab clinic={clinic} />}
          {tab === 'team' && <TeamTab clinic={clinic} />}
          {tab === 'patients' && <PatientsTab clinicId={clinic.id} />}
          <SettingsTab clinic={clinic} hidden={tab !== 'settings'} />
        </SaveBar>
      )}
    </section>
  );
}
