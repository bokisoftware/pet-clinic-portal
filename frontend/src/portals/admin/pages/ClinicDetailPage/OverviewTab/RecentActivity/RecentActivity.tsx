import './RecentActivity.css';
import { useState } from 'react';
import { EmptyState } from '../../../../../../components/ui/EmptyState';
import { QueryView } from '../../../../../../components/ui/QueryView';
import { appointmentStatusLabel, appointmentStatusTone } from '../../../../../../lib/status';
import { countByStatus, countByVet, lastDaysRange } from './RecentActivity.helpers';
import { ActivityBars } from './ActivityBars';
import { OverviewPanel } from '../OverviewPanel';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { listAppointmentsOptions } from '../../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './RecentActivity.types';

export function RecentActivity({ clinicId, timeZone }: Props) {
  const [range] = useState(() => lastDaysRange(30, timeZone));
  const appointments = useQuery({
    ...listAppointmentsOptions({ query: { clinicId, ...range } }),
    placeholderData: keepPreviousData,
  });
  const items = appointments.data ?? [];

  return (
    <OverviewPanel
      title="Last 30 days, to yesterday"
      aside={appointments.isSuccess && items.length > 0 ? `${items.length} appointments` : undefined}
      testId="recent-activity"
    >
      <QueryView
        query={appointments}
        loading="Loading activity"
        error="Activity could not be loaded."
        isEmpty={(loaded) => loaded.length === 0}
        empty={<EmptyState message="No appointments in the last 30 days." testId="activity-empty" />}
      >
        {() => (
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
      </QueryView>
    </OverviewPanel>
  );
}
