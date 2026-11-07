import './SchedulePage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import { useNow } from '../../../../lib/useNow';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import clsx from 'clsx';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import AddIcon from '@mui/icons-material/Add';
import { useNavigate, useSearchParams } from 'react-router';
import { dateIsoIn } from '../../../../lib/format';
import { useAuth } from '../../../../auth/useAuth';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { VetBookingDialog } from '../../components/VetBookingDialog';
import { AgendaList } from './AgendaList';
import type { Scope, View } from './SchedulePage.types';
import { CalendarGrid } from './CalendarGrid';
import type { CalendarColumn } from './CalendarGrid/CalendarGrid.types';
import { usePhone } from '../../../../lib/usePhone';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  getClinicOptions,
  listAppointmentsOptions,
  listClinicStaffOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { appointmentRisksQuery } from '../../lib/queries';
import { shiftDays, windowFor, rangeLabel, dayTitle, isOpen } from './SchedulePage.helpers';
import { vetPath } from '../../../../app/paths';
import { useSheet } from '../../../../lib/useSheet';

export function SchedulePage() {
  const now = useNow();
  const phone = usePhone();
  const [params, setParams] = useSearchParams();
  const view: View =
    params.get('view') === 'day' || (phone && params.get('view') !== 'week') ? 'day' : 'week';
  const scope: Scope = params.get('scope') === 'clinic' ? 'clinic' : 'mine';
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
  const today = dateIsoIn(new Date().toISOString(), timeZone);
  const date = params.get('date') ?? today;
  const range = windowFor(view, date);
  const appointments = useQuery({
    ...listAppointmentsOptions({ query: { mine: scope === 'mine', from: range.from, to: range.to } }),
    placeholderData: keepPreviousData,
  });
  const visible = (appointments.data ?? []).filter((appointment) =>
    range.days.includes(dateIsoIn(appointment.startsAt, timeZone)),
  );
  const risks = useQuery(
    appointmentRisksQuery(
      visible
        .filter((appointment) => isOpen(appointment) && Date.parse(appointment.startsAt) > now)
        .map((appointment) => appointment.id),
    ),
  );

  function set(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  }

  const step = view === 'day' ? 1 : 7;
  const byDay = (day: string) =>
    visible.filter((appointment) => dateIsoIn(appointment.startsAt, timeZone) === day);

  const vetColumns: CalendarColumn[] =
    view === 'day' && scope === 'clinic'
      ? (staff.data ?? []).map((vet) => ({
          key: vet.id,
          title: vet.displayName,
          subtitle: vet.specialties.join(', '),
          date,
          isToday: date === today,
          appointments: byDay(date).filter((appointment) => appointment.vetUserId === vet.id),
          dayTestId: false,
        }))
      : [];
  const dayColumns: CalendarColumn[] = range.days.map((day) => ({
    key: day,
    title: dayTitle(day, view),
    date: day,
    isToday: day === today,
    appointments: byDay(day),
    dayTestId: true,
  }));
  const columns = vetColumns.length > 0 ? vetColumns : dayColumns;

  return (
    <Stack className="schedule-page" data-testid="schedule-page">
      <PageHeader
        title="Schedule"
        actions={
          <Stack direction="row" className="switches">
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={booking.show}
              data-testid="new-appointment-button"
            >
              New appointment
            </Button>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={scope}
              onChange={(_, value: Scope | null) => value && set({ scope: value === 'mine' ? null : value })}
              aria-label="Whose appointments"
            >
              <ToggleButton value="mine" data-testid="scope-mine-button">
                Mine
              </ToggleButton>
              <ToggleButton value="clinic" data-testid="scope-clinic-button">
                Clinic
              </ToggleButton>
            </ToggleButtonGroup>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={view}
              onChange={(_, value: View | null) => value && set({ view: value })}
              aria-label="Calendar view"
            >
              <ToggleButton value="day" data-testid="view-day-button">
                Day
              </ToggleButton>
              <ToggleButton value="week" data-testid="view-week-button">
                Week
              </ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        }
      />
      <VetBookingDialog
        key={booking.key}
        open={booking.open}
        date={date}
        onClose={booking.hide}
        onBooked={(appointment) => void navigate(vetPath.appointment(appointment.id))}
      />
      <Stack direction="row" className="navigation">
        <Button
          variant="outlined"
          size="small"
          onClick={() => set({ date: null })}
          disabled={range.days.includes(today)}
          data-testid="today-button"
        >
          Today
        </Button>
        <IconButton
          aria-label="Previous"
          onClick={() => set({ date: shiftDays(date, -step) })}
          data-testid="prev-button"
        >
          <ChevronLeftIcon />
        </IconButton>
        <IconButton
          aria-label="Next"
          onClick={() => set({ date: shiftDays(date, step) })}
          data-testid="next-button"
        >
          <ChevronRightIcon />
        </IconButton>
        <Typography variant="h6" component="p" className="range" data-testid="schedule-range">
          {rangeLabel(view, range.days)}
        </Typography>
        <TextField
          type="date"
          size="small"
          hiddenLabel
          className="date-field"
          value={date}
          onChange={(event) => event.target.value && set({ date: event.target.value })}
          slotProps={{ htmlInput: { 'aria-label': 'Go to date', 'data-testid': 'date-input' } }}
        />
      </Stack>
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
                  appointments: byDay(day),
                }))}
              />
            ) : (
              <CalendarGrid
                columns={columns}
                hours={clinic.data?.openingHours}
                timeZone={timeZone}
                risks={risks.data}
                showVet={scope === 'clinic' && view === 'week'}
                dayTestIdOnGrid={vetColumns.length > 0 ? date : undefined}
              />
            )}
          </Box>
        )}
      </QueryView>
    </Stack>
  );
}
