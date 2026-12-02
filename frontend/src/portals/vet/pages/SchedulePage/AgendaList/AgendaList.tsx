import './AgendaList.css';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { EmptyState } from '../../../../../components/ui/EmptyState';
import { AppointmentCard } from '../AppointmentCard';
import type { Appointment } from '../../../../../api/generated';

type AgendaDay = { date: string; label: string; isToday: boolean; appointments: Appointment[] };

export type Props = { days: AgendaDay[] };

export function AgendaList({ days }: Props) {
  const total = days.reduce((sum, day) => sum + day.appointments.length, 0);
  if (total === 0)
    return (
      <Paper variant="outlined">
        <EmptyState message="No appointments" testId="schedule-empty" />
      </Paper>
    );
  const shown = days.length > 1 ? days.filter((day) => day.appointments.length > 0 || day.isToday) : days;
  return (
    <Stack className="agenda-list">
      {shown.map((day) => (
        <Stack key={day.date} className="day" data-testid="day-view" data-date={day.date}>
          {days.length > 1 && (
            <Typography variant="subtitle2" className={clsx('day-label', day.isToday && 'today')}>
              {day.label}
            </Typography>
          )}
          {day.appointments.length === 0 ? (
            <Typography variant="body2" className="none">
              No appointments
            </Typography>
          ) : (
            day.appointments.map((appointment) => (
              <AppointmentCard key={appointment.id} appointment={appointment} />
            ))
          )}
        </Stack>
      ))}
    </Stack>
  );
}
