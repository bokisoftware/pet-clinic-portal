import { useAiFeature } from '../../../../../hooks/useAiFeature';
import './OverviewTab.css';
import Stack from '@mui/material/Stack';
import { PeriodPicker } from '../../../../../components/ui/PeriodPicker';
import { BriefingPanel } from './BriefingPanel';
import { ForecastPanel } from './ForecastPanel';
import { NoShowPanel } from './NoShowPanel';
import { RecentActivity } from './RecentActivity';
import { RetentionPanel } from './RetentionPanel';
import { RevenuePanel } from './RevenuePanel';
import type { Clinic } from '../../../../../api/generated';

export type Props = { clinic: Clinic };

export function OverviewTab({ clinic }: Props) {
  const briefingOn = useAiFeature('briefing');
  return (
    <div className="overview-tab" data-testid="overview-tab">
      <div className="period">
        <PeriodPicker testId="clinic" />
      </div>
      <Stack className="column">
        {briefingOn && <BriefingPanel clinicId={clinic.id} />}
        <RecentActivity clinicId={clinic.id} timeZone={clinic.timezone} />
        <RevenuePanel clinicId={clinic.id} />
        <ForecastPanel clinicId={clinic.id} />
      </Stack>
      <Stack className="column">
        <NoShowPanel clinicId={clinic.id} />
        <RetentionPanel clinicId={clinic.id} />
      </Stack>
    </div>
  );
}
