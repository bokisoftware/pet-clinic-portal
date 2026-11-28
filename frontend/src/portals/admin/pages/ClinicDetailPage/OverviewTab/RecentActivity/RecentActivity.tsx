import './RecentActivity.css';
import { useState } from 'react';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useSearchParams } from 'react-router';
import { periodDates } from '../../../../../../components/ui/PeriodToggle/PeriodToggle.helpers';
import { EmptyState } from '../../../../../../components/ui/EmptyState';
import { QueryView } from '../../../../../../components/ui/QueryView';
import { appointmentStatusLabel, appointmentStatusTone } from '../../../../../../lib/status';
import { countByStatus, countByVet, instantRange } from './RecentActivity.helpers';
import { ActivityBars } from './ActivityBars';
import { OverviewPanel } from '../OverviewPanel';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { listAppointmentsOptions } from '../../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './RecentActivity.types';

export function RecentActivity({ clinicId, timeZone }: Props) {
  const [params] = useSearchParams();
  const dates = periodDates(params);
  const range = instantRange(dates, timeZone);
  const [vet, setVet] = useState('');
  const appointments = useQuery({
    ...listAppointmentsOptions({ query: { clinicId, ...range } }),
    placeholderData: keepPreviousData,
  });
  const all = appointments.data ?? [];
  const vets = countByVet(all);
  const items = vet ? all.filter((item) => item.vetUserId === vet) : all;

  return (
    <OverviewPanel
      title="Appointments"
      aside={appointments.isSuccess && items.length > 0 ? `${items.length} in the period` : undefined}
      testId="recent-activity"
    >
      {vets.length > 1 && (
        <TextField
          select
          size="small"
          className="vet-filter"
          label="Vet"
          value={vet}
          onChange={(event) => setVet(event.target.value)}
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          data-testid="activity-vet-filter"
        >
          <MenuItem value="">All vets</MenuItem>
          {vets.map((entry) => (
            <MenuItem key={entry.vetUserId} value={entry.vetUserId}>
              {entry.name}
            </MenuItem>
          ))}
        </TextField>
      )}
      <QueryView
        query={appointments}
        loading="Loading activity"
        error="Activity could not be loaded."
        isEmpty={(loaded) => loaded.length === 0}
        empty={<EmptyState message="No appointments in this period." testId="activity-empty" />}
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
