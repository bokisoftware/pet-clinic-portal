import './AppointmentCard.css';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { Link } from 'react-router';
import { formatTime } from '../../../../../utils/format';
import { appointmentStatusLabel, appointmentStatusTone, urgencyTone } from '../../../../../utils/status';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { useClinicTimeZone } from '../../../../../hooks/useClinicTimeZone';
import { vetPath } from '../../../../../app/paths';

import { DotList } from '../../../../../components/ui/DotList/DotList';
import type { Appointment } from '../../../../../api/generated';

export type Props = { appointment: Appointment };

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
        to={vetPath.appointment(appointment.id)}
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
          <DotList items={[appointment.ownerDisplayName, appointment.vetDisplayName]} />
        </Typography>
        <Typography className="reason" variant="body2">
          {appointment.reason}
        </Typography>
      </CardActionArea>
    </Card>
  );
}
