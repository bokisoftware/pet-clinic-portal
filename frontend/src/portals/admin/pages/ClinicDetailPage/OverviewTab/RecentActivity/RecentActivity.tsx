import './RecentActivity.css';
import { useState } from 'react';
import { EmptyState } from '../../../../../../components/ui/EmptyState';
import { ErrorState } from '../../../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../../../components/ui/LoadingState';
import { appointmentStatusLabel, appointmentStatusTone } from '../../../../../../lib/status';
import { countByStatus, countByVet, lastDaysRange } from './RecentActivity.helpers';
import { ActivityBars } from './ActivityBars';
import { OverviewPanel } from '../OverviewPanel';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { listAppointmentsOptions } from '../../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './RecentActivity.types';

export function RecentActivity({ clinicId }: Props) {
  const [range] = useState(() => lastDaysRange(30));
  const appointments = useQuery({
    ...listAppointmentsOptions({ query: { clinicId, ...range } }),
    placeholderData: keepPreviousData,
  });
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
