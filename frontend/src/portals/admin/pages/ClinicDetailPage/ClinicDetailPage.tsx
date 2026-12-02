import { useEffect } from 'react';
import './ClinicDetailPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { useParams } from 'react-router';
import type { Clinic } from '../../../../api/generated';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { ObjectHeader } from '../../../../components/ui/ObjectHeader';
import type { ObjectFact } from '../../../../components/ui/ObjectHeader/ObjectHeader';
import { SaveBar } from '../../../../components/ui/SaveBar';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { TabBar } from '../../../../components/ui/TabBar';
import { useTab } from '../../../../components/ui/TabBar/TabBar';
import { todayKey } from '../../../../utils/clinic';
import { toUuid } from '../../../../utils/ids';
import { ClinicActions } from './ClinicActions';
import { OverviewTab } from './OverviewTab';
import { PatientsTab } from './PatientsTab';
import { SettingsTab } from './SettingsTab';
import { TeamTab } from './TeamTab';
import { useQuery } from '@tanstack/react-query';
import { listAllClinicsOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { adminPath } from '../../../../app/paths';
import { ownerPath } from '../../../../app/paths';

import { markScenarioStep } from '../../../../lib/scenarios';

const TABS = [
  { value: 'overview', label: 'Overview', testId: 'tab-overview' },
  { value: 'team', label: 'Team', testId: 'tab-team' },
  { value: 'patients', label: 'Patients', testId: 'tab-patients' },
  { value: 'settings', label: 'Settings', testId: 'tab-settings' },
] as const;

export function ClinicDetailPage() {
  function factsOf(clinic: Clinic): ObjectFact[] {
    const today = clinic.openingHours[todayKey(clinic.timezone)];
    return [
      {
        label: 'Portal',
        value: (
          <Link
            href={ownerPath.login(clinic.slug)}
            target="_blank"
            rel="noopener"
            data-testid="clinic-portal-link"
          >
            /portal/{clinic.slug}
          </Link>
        ),
      },
      { label: 'Address', value: clinic.address, testId: 'clinic-address' },
      { label: 'Time zone', value: clinic.timezone },
      { label: 'Today', value: today ? `${today.open}–${today.close}` : 'Closed', testId: 'clinic-today' },
    ];
  }

  const { clinicId: clinicParam = '' } = useParams();
  const clinicId = toUuid(clinicParam);
  const clinics = useQuery(listAllClinicsOptions());
  const tab = useTab(TABS);
  const clinic = clinics.data?.find((candidate) => candidate.id === clinicId);
  const found = clinic !== undefined;

  useEffect(() => {
    if (found && tab === 'team') markScenarioStep('admin.team');
    if (found && tab === 'settings') markScenarioStep('admin.settings');
  }, [found, tab]);

  return (
    <section className="clinic-detail-page" data-testid="clinic-detail-page">
      <QueryView query={clinics} loading="Loading clinic" error="The clinic could not be loaded.">
        {() => !clinic && <ErrorState message="No clinic with this id." />}
      </QueryView>
      {clinic && (
        <SaveBar>
          <ObjectHeader
            back={
              clinic.demoSandbox
                ? { to: adminPath.clinics('demo'), label: 'Demo clinics', testId: 'back-to-clinics-link' }
                : { to: adminPath.clinics(), label: 'Clinics', testId: 'back-to-clinics-link' }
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
