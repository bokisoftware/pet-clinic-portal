import './AppointmentCard.css';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { Link } from 'react-router';
import { formatTime } from '../../../../../lib/format';
import type { Appointment } from '../../../../../api/generated/portal';
import { toShortId } from '../../../../../lib/ids';
import { appointmentStatusLabel, appointmentStatusTone, urgencyTone } from '../../../../../lib/status';
import { StatusDot } from '../../../../../components/StatusDot';
import { useClinicTimeZone } from '../../../../../lib/useClinicTimeZone';

type Props = { appointment: Appointment };

export function AppointmentCard({ appointment }: Props) {
  const timeZone = useClinicTimeZone();
  return (
    <Card
      className={clsx('appointment-card', appointment.status, appointment.urgency === 'urgent' && 'urgent')}
      data-testid="appointment-item"
      data-status={appointment.status}
      data-appointment-id={appointment.id}
    >
      <CardActionArea
        className="action"
        component={Link}
        to={`/clinic/appointments/${toShortId(appointment.id)}`}
        data-testid="appointment-link"
      >
        <div className="header">
          <Typography className="time" variant="subtitle2">
            {formatTime(appointment.startsAt, timeZone)} – {formatTime(appointment.endsAt, timeZone)}
          </Typography>
          <StatusDot
            label={appointmentStatusLabel(appointment.status)}
            tone={appointmentStatusTone(appointment.status)}
          />
          {appointment.urgency && appointment.urgency !== 'routine' && (
            <StatusDot
              label={appointment.urgency}
              tone={urgencyTone(appointment.urgency)}
              testId="appointment-urgency"
            />
          )}
        </div>
        <Typography className="title" variant="subtitle1">
          {appointment.petName} <span className="species">({appointment.petSpecies})</span>
        </Typography>
        <Typography className="meta" variant="body2">
          {appointment.ownerDisplayName} · {appointment.vetDisplayName}
        </Typography>
        <Typography className="reason" variant="body2">
          {appointment.reason}
        </Typography>
      </CardActionArea>
    </Card>
  );
}
