import { useAiFeature } from '../../../../hooks/useAiFeature';
import './SchedulePage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import { useNow } from '../../../../hooks/useNow';
import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import clsx from 'clsx';
import Stack from '@mui/material/Stack';
import { useNavigate, useSearchParams } from 'react-router';
import { dateIsoIn, todayIso } from '../../../../utils/format';
import { useAuth } from '../../../../auth/useAuth';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { VetBookingDialog } from '../../components/VetBookingDialog';
import { AgendaList } from './AgendaList';
import { ScheduleNavigation } from './ScheduleNavigation';
import { ScheduleSwitches } from './ScheduleSwitches';
import { CalendarGrid } from './CalendarGrid';
import { usePhone } from '../../../../hooks/usePhone';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  getClinicOptions,
  listAppointmentsOptions,
  listClinicStaffOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { appointmentRisksQuery } from '../../lib/queries';
import {
  windowFor,
  rangeLabel,
  isOpen,
  viewOf,
  scopeOf,
  vetColumns,
  dayColumns,
} from './SchedulePage.helpers';
import { vetPath } from '../../../../app/paths';
import { useSheet } from '../../../../hooks/useSheet';
import type { Appointment, StaffMember } from '../../../../api/generated';

export type CalendarWindow = { from: string; to: string; days: string[] };

export type View = 'day' | 'week';

export type Scope = 'mine' | 'clinic';

export type PlacedAppointment = {
  appointment: Appointment;
  startMinute: number;
  endMinute: number;
  lane: number;
  lanes: number;
};

export type VisibleRange = { start: number; end: number };

export type ColumnSource = {
  view: View;
  scope: Scope;
  date: string;
  today: string;
  days: string[];
  staff: StaffMember[];
  onDay: (day: string) => Appointment[];
};

export type ScheduleChange = Record<string, string | null>;

export function SchedulePage() {
  const now = useNow();
  const phone = usePhone();
  const [params, setParams] = useSearchParams();
  const view = viewOf(params.get('view'), phone);
  const scope = scopeOf(params.get('scope'));
  const { user } = useAuth();
  const navigate = useNavigate();
  const booking = useSheet();
  const clinicSlug = user?.clinicSlug ?? '';
  const clinic = useQuery({
    ...getClinicOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  const staff = useQuery({
    ...listClinicStaffOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  const timeZone = clinic.data?.timezone;
  const today = todayIso(timeZone);
  const date = params.get('date') ?? today;
  const range = windowFor(view, date);
  const appointments = useQuery({
    ...listAppointmentsOptions({ query: { mine: scope === 'mine', from: range.from, to: range.to } }),
    placeholderData: keepPreviousData,
  });
  const visible = (appointments.data ?? []).filter((appointment) =>
    range.days.includes(dateIsoIn(appointment.startsAt, timeZone)),
  );
  const risksOn = useAiFeature('no_show_risk');
  const risks = useQuery(
    appointmentRisksQuery(
      visible
        .filter((appointment) => isOpen(appointment) && Date.parse(appointment.startsAt) > now)
        .map((appointment) => appointment.id),
      risksOn,
    ),
  );

  function set(changes: ScheduleChange) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  }

  const onDay = (day: string) =>
    visible.filter((appointment) => dateIsoIn(appointment.startsAt, timeZone) === day);
  const source = { view, scope, date, today, days: range.days, staff: staff.data ?? [], onDay };
  const byVet = vetColumns(source);

  return (
    <Stack className="schedule-page" data-testid="schedule-page">
      <PageHeader
        title="Schedule"
        actions={<ScheduleSwitches scope={scope} view={view} onNew={booking.show} onChange={set} />}
      />
      <VetBookingDialog
        key={booking.key}
        open={booking.open}
        date={date}
        onClose={booking.hide}
        onBooked={(appointment) => void navigate(vetPath.appointment(appointment.id))}
      />
      <ScheduleNavigation view={view} date={date} days={range.days} today={today} onChange={set} />
      {appointments.isPlaceholderData && (
        <LinearProgress
          className="refreshing"
          aria-label="Loading the schedule"
          data-testid="schedule-refreshing"
        />
      )}
      <QueryView
        query={appointments}
        loading="Loading the schedule"
        error="The schedule could not be loaded."
      >
        {() => (
          <Box
            className={clsx('calendar-area', appointments.isPlaceholderData && 'stale')}
            aria-busy={appointments.isPlaceholderData}
          >
            {phone ? (
              <AgendaList
                days={range.days.map((day) => ({
                  date: day,
                  label: rangeLabel('day', [day]),
                  isToday: day === today,
                  appointments: onDay(day),
                }))}
              />
            ) : (
              <CalendarGrid
                columns={byVet.length > 0 ? byVet : dayColumns(source)}
                hours={clinic.data?.openingHours}
                timeZone={timeZone}
                risks={risks.data}
                showVet={scope === 'clinic' && view === 'week'}
                dayTestIdOnGrid={byVet.length > 0 ? date : undefined}
              />
            )}
          </Box>
        )}
      </QueryView>
    </Stack>
  );
}
