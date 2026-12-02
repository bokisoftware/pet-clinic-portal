import './TodayAppointmentRow.css';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { Link } from 'react-router';
import { formatTime } from '../../../../../utils/format';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { appointmentStatusLabel, appointmentStatusTone } from '../../../../../utils/status';
import { vetPath } from '../../../../../app/paths';
import type { ReactNode } from 'react';
import type { Appointment } from '../../../../../api/generated';
import { dateTimeFormat, displayZone } from '../../../../../utils/regional';

function formatDayAndTime(iso: string, timeZone: string | undefined): string {
  return dateTimeFormat({
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: displayZone(timeZone),
  }).format(new Date(iso));
}

export type Props = {
  appointment: Appointment;
  timeZone: string | undefined;
  withDate?: boolean | undefined;
  aside?: ReactNode | undefined;
  action?: ReactNode | undefined;
};

export function TodayAppointmentRow({ appointment, timeZone, withDate, aside, action }: Props) {
  return (
    <ListItem
      className={clsx('today-appointment-row', action !== undefined && 'with-action')}
      disablePadding
      secondaryAction={action}
      data-testid="today-item"
    >
      <ListItemButton component={Link} to={vetPath.appointment(appointment.id)} className="row">
        <Typography variant="body2" className="when">
          {withDate
            ? formatDayAndTime(appointment.startsAt, timeZone)
            : formatTime(appointment.startsAt, timeZone)}
        </Typography>
        <Stack className="what">
          <Typography variant="body2" className="pet">
            {appointment.petName}
          </Typography>
          <Typography variant="caption" className="reason" noWrap>
            {appointment.ownerDisplayName} · {appointment.reason}
          </Typography>
        </Stack>
        {aside !== undefined ? (
          <Stack className="aside">{aside}</Stack>
        ) : (
          <StatusDot
            label={appointmentStatusLabel(appointment.status)}
            tone={appointmentStatusTone(appointment.status)}
          />
        )}
      </ListItemButton>
    </ListItem>
  );
}
