import './RecentActivity.css';
import { useState } from 'react';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useSearchParams } from 'react-router';
import { periodDates } from '../../../../../../components/ui/PeriodPicker/PeriodPicker.helpers';
import { EmptyState } from '../../../../../../components/ui/EmptyState';
import { QueryView } from '../../../../../../components/ui/QueryView';
import { appointmentStatusLabel, appointmentStatusTone } from '../../../../../../utils/status';
import { ActivityBars } from './ActivityBars';
import { OverviewPanel } from '../OverviewPanel';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { listAppointmentsOptions } from '../../../../../../api/generated/@tanstack/react-query.gen';
import { AppointmentStatus, type ListAppointmentsData } from '../../../../../../api/generated';
import { minutesIn } from '../../../../../../utils/format';
import type { Appointment } from '../../../../../../api/generated';
import type { PeriodDates } from '../../../../../../components/ui/PeriodPicker/PeriodPicker';

const STATUS_ORDER = Object.values(AppointmentStatus);

export function countByStatus(items: readonly Pick<Appointment, 'status'>[]): StatusCount[] {
  return STATUS_ORDER.map((status) => ({
    status,
    count: items.filter((item) => item.status === status).length,
  })).filter((entry) => entry.count > 0);
}

export function countByVet(items: readonly Pick<Appointment, 'vetUserId' | 'vetDisplayName'>[]): VetCount[] {
  const byVet = new Map<string, VetCount>();
  for (const item of items) {
    const entry = byVet.get(item.vetUserId) ?? {
      vetUserId: item.vetUserId,
      name: item.vetDisplayName,
      count: 0,
    };
    entry.count += 1;
    byVet.set(item.vetUserId, entry);
  }
  return [...byVet.values()].sort(
    (first, second) => second.count - first.count || first.name.localeCompare(second.name),
  );
}

export function instantRange(dates: PeriodDates, timeZone?: string): DateRange {
  const offsetMs = minutesIn(`${dates.from}T00:00:00.000Z`, timeZone) * 60_000;
  const shift = offsetMs > 12 * 60 * 60_000 ? offsetMs - 24 * 60 * 60_000 : offsetMs;
  const start = Date.parse(`${dates.from}T00:00:00.000Z`) - shift;
  const end = Date.parse(`${dates.to}T00:00:00.000Z`) - shift + 24 * 60 * 60_000;
  return { from: new Date(start).toISOString(), to: new Date(end).toISOString() };
}

export type Props = { clinicId: string; timeZone?: string | undefined };

export type StatusCount = { status: AppointmentStatus; count: number };

export type VetCount = { vetUserId: string; name: string; count: number };

export type DateRange = Required<Pick<NonNullable<ListAppointmentsData['query']>, 'from' | 'to'>>;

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
