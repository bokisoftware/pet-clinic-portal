import './TodayAppointmentRow.css';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { Link } from 'react-router';
import { formatTime } from '../../../../../lib/format';
import { StatusDot } from '../../../../../components/StatusDot';
import { toShortId } from '../../../../../lib/ids';
import { appointmentStatusLabel, appointmentStatusTone } from '../../../../../lib/status';
import { dateTimeFormat, displayZone } from '../../../../../lib/regional';
import type { Props } from './TodayAppointmentRow.types';

export function formatDayAndTime(iso: string, timeZone: string | undefined): string {
  return dateTimeFormat({
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: displayZone(timeZone),
  }).format(new Date(iso));
}

export function TodayAppointmentRow({ appointment, timeZone, withDate, aside, action }: Props) {
  return (
    <ListItem
      className={clsx('today-appointment-row', action !== undefined && 'with-action')}
      disablePadding
      secondaryAction={action}
      data-testid="today-item"
    >
      <ListItemButton
        component={Link}
        to={`/clinic/appointments/${toShortId(appointment.id)}`}
        className="row"
      >
        <Typography variant="body2" className="when">
          {withDate
            ? formatDayAndTime(appointment.startsAt, timeZone)
            : formatTime(appointment.startsAt, timeZone)}
        </Typography>
        <Stack className="what">
          <Typography variant="body2" className="pet">
            {appointment.petName}
            <Typography component="span" className="species">
              {appointment.petSpecies}
            </Typography>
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
