import './AppointmentCard.css'
import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import clsx from 'clsx'
import { Link } from 'react-router'
import { formatTime } from '../../../../../api/format'
import { useClinicTimeZone } from '../../../../../api/hooks/useClinics'
import type { Appointment, AppointmentStatus } from '../../../../../api/types'
import { toShortId } from '../../../../../lib/ids'

type Props = { appointment: Appointment }

const STATUS_COLOR: Record<AppointmentStatus, 'default' | 'primary' | 'success' | 'warning' | 'error'> = {
  requested: 'warning',
  confirmed: 'primary',
  completed: 'success',
  cancelled: 'default',
  no_show: 'error',
}

export function AppointmentCard({ appointment }: Props) {
  const timeZone = useClinicTimeZone()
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
          <Chip
            className="status"
            label={appointment.status.replace('_', ' ')}
            size="small"
            color={STATUS_COLOR[appointment.status]}
          />
          {appointment.urgency && (
            <Chip
              className="urgency"
              label={appointment.urgency}
              size="small"
              variant="outlined"
              color={
                appointment.urgency === 'urgent'
                  ? 'error'
                  : appointment.urgency === 'soon'
                    ? 'warning'
                    : 'default'
              }
              data-testid="appointment-urgency"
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
  )
}
