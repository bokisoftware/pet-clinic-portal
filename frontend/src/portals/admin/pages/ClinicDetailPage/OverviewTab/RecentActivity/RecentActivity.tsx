import './RecentActivity.css';
import { useState } from 'react';
import { useAppointments } from '../../../../../../api/hooks/useAppointments';
import { EmptyState } from '../../../../../../components/EmptyState';
import { ErrorState } from '../../../../../../components/ErrorState';
import { LoadingState } from '../../../../../../components/LoadingState';
import { appointmentStatusLabel, appointmentStatusTone } from '../../../../../../lib/status';
import { countByStatus, countByVet, lastDaysRange } from './activity';
import { ActivityBars } from './ActivityBars';
import { OverviewPanel } from '../OverviewPanel';

type Props = { clinicId: string };

export function RecentActivity({ clinicId }: Props) {
  const [range] = useState(() => lastDaysRange(30));
  const appointments = useAppointments({ clinicId, ...range });
  const items = appointments.data ?? [];

  return (
    <OverviewPanel
      title="Last 30 days"
      aside={appointments.isSuccess && items.length > 0 ? `${items.length} appointments` : undefined}
      testId="recent-activity"
    >
      {appointments.isPending && <LoadingState label="Loading activity" />}
      {appointments.isError && (
        <ErrorState message="Activity could not be loaded." onRetry={() => void appointments.refetch()} />
      )}
      {appointments.isSuccess && items.length === 0 && (
        <EmptyState message="No appointments in the last 30 days." testId="activity-empty" />
      )}
      {appointments.isSuccess && items.length > 0 && (
        <div className="recent-activity">
          <ActivityBars
            title="By status"
            total={items.length}
            testId="activity-by-status"
            rows={countByStatus(items).map((entry) => ({
              id: entry.status,
              label: appointmentStatusLabel(entry.status),
              count: entry.count,
              tone: appointmentStatusTone(entry.status),
            }))}
          />
          <ActivityBars
            title="By vet"
            total={items.length}
            testId="activity-by-vet"
            rows={countByVet(items).map((entry) => ({
              id: entry.vetUserId,
              label: entry.name,
              count: entry.count,
            }))}
          />
        </div>
      )}
    </OverviewPanel>
  );
}
