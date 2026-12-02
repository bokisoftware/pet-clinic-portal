import './UpcomingVisitList.css';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { formatTime } from '../../../../../utils/format';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { appointmentStatusLabel, appointmentStatusTone } from '../../../../../utils/status';

import { DotList } from '../../../../../components/ui/DotList/DotList';
import type { Appointment } from '../../../../../api/generated';
import { dateTimeFormat, displayZone } from '../../../../../utils/regional';

function part(iso: string, options: Intl.DateTimeFormatOptions, timeZone: string | undefined): string {
  return dateTimeFormat({ ...options, timeZone: displayZone(timeZone) }).format(new Date(iso));
}

export type Props = { appointments: Appointment[]; timeZone: string | undefined };

export function UpcomingVisitList({ appointments, timeZone }: Props) {
  return (
    <List className="upcoming-visit-list" disablePadding>
      {appointments.map((appointment) => (
        <ListItem key={appointment.id} className="item" data-testid="home-appointment-item">
          <Stack className="date">
            <Typography component="span" className="day">
              {part(appointment.startsAt, { day: 'numeric' }, timeZone)}
            </Typography>
            <Typography component="span" variant="caption" className="month">
              {part(appointment.startsAt, { month: 'short' }, timeZone)}
            </Typography>
          </Stack>
          <Stack className="text">
            <Typography variant="body1" className="reason" noWrap>
              {appointment.reason}
            </Typography>
            <Typography variant="body2" className="meta" noWrap>
              <DotList
                items={[
                  formatTime(appointment.startsAt, timeZone),
                  appointment.petName,
                  appointment.vetDisplayName,
                ]}
              />
            </Typography>
          </Stack>
          <StatusDot
            label={appointmentStatusLabel(appointment.status)}
            tone={appointmentStatusTone(appointment.status)}
            className="status"
          />
        </ListItem>
      ))}
    </List>
  );
}
