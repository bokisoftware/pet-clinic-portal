import './OverviewTab.css'
import Stack from '@mui/material/Stack'
import type { Clinic } from '../../../../../api/types'
import { RecentActivity } from './RecentActivity'
import { WeeklyHours } from './WeeklyHours'

type Props = { clinic: Clinic }

export function OverviewTab({ clinic }: Props) {
  return (
    <Stack className="overview-tab" data-testid="overview-tab">
      <RecentActivity clinicId={clinic.id} />
      <WeeklyHours clinic={clinic} />
    </Stack>
  )
}
