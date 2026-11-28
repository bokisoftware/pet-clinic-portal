import { useAiFeature } from '../../../../../lib/useAiFeature';
import './OverviewTab.css';
import Stack from '@mui/material/Stack';
import { PeriodToggle } from '../../../../../components/ui/PeriodToggle';
import { BriefingPanel } from './BriefingPanel';
import { ForecastPanel } from './ForecastPanel';
import { NoShowPanel } from './NoShowPanel';
import { RecentActivity } from './RecentActivity';
import { RetentionPanel } from './RetentionPanel';
import { RevenuePanel } from './RevenuePanel';
import type { Props } from './OverviewTab.types';

export function OverviewTab({ clinic }: Props) {
  const briefingOn = useAiFeature('briefing');
  return (
    <div className="overview-tab" data-testid="overview-tab">
      <div className="period">
        <PeriodToggle testId="clinic" />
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
