import './DayView.css'
import Typography from '@mui/material/Typography'
import EventBusyIcon from '@mui/icons-material/EventBusy'
import clsx from 'clsx'
import type { Appointment } from '../../../../../api/types'
import { AppointmentCard } from '../AppointmentCard'

type Props = {
  dateIso: string
  appointments: Appointment[]
  variant: 'day' | 'week'
  isToday: boolean
}

/** One day of the schedule: a full-width list in day view, a row of the week table in week view. */
export function DayView({ dateIso, appointments, variant, isToday }: Props) {
  const at = new Date(`${dateIso}T12:00:00`)
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(at)
  const dayMonth = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(at)
  const empty = appointments.length === 0

  return (
    <section
      className={clsx('day-view', variant, isToday && 'today', empty && 'is-empty')}
      data-testid="day-view"
      data-date={dateIso}
      aria-label={`${weekday} ${dayMonth}`}
    >
      {variant === 'week' && (
        <header className="heading">
          <Typography className="weekday" variant="subtitle2" component="h3">
            {weekday}
          </Typography>
          <Typography className="date" variant="body2" component="p">
            {dayMonth}
          </Typography>
          {isToday && <span className="today-tag">Today</span>}
        </header>
      )}

      {empty && variant === 'day' && (
        <div className="empty-panel" data-testid="schedule-empty">
          <EventBusyIcon className="icon" />
          <Typography variant="body1">No appointments</Typography>
        </div>
      )}
      {empty && variant === 'week' && (
        <Typography className="empty" variant="body2">
          No appointments
        </Typography>
      )}
      {!empty && (
        <div className="list">
          {appointments.map((a) => (
            <AppointmentCard key={a.id} appointment={a} />
          ))}
        </div>
      )}
    </section>
  )
}
