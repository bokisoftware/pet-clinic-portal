import { useAiFeature } from '../../../../../lib/useAiFeature';
import './OverviewTab.css';
import Stack from '@mui/material/Stack';
import { BriefingPanel } from './BriefingPanel';
import { ForecastPanel } from './ForecastPanel';
import { NoShowPanel } from './NoShowPanel';
import { RecentActivity } from './RecentActivity';
import { RetentionPanel } from './RetentionPanel';
import { RevenuePanel } from './RevenuePanel';
import { WeeklyHours } from './WeeklyHours';
import type { Props } from './OverviewTab.types';

export function OverviewTab({ clinic }: Props) {
  const briefingOn = useAiFeature('briefing');
  return (
    <div className="overview-tab" data-testid="overview-tab">
      <Stack className="column">
        {briefingOn && <BriefingPanel clinicId={clinic.id} />}
        <RecentActivity clinicId={clinic.id} />
        <RevenuePanel clinicId={clinic.id} />
        <ForecastPanel clinicId={clinic.id} />
      </Stack>
      <Stack className="column">
        <WeeklyHours clinic={clinic} />
        <NoShowPanel clinicId={clinic.id} />
        <RetentionPanel clinicId={clinic.id} />
      </Stack>
    </div>
  );
}
