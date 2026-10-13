import './DayView.css'
import Typography from '@mui/material/Typography'
import type { Appointment } from '../../../../../api/types'
import { AppointmentCard } from '../AppointmentCard'

type Props = { dateIso: string; appointments: Appointment[] }

/** Groups a day's appointments under a heading; used once in day view and seven times in week view. */
export function DayView({ dateIso, appointments }: Props) {
  const label = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date(`${dateIso}T12:00:00`),
  )
  return (
    <section className="day-view" data-testid="day-view" data-date={dateIso}>
      <Typography className="heading" variant="h6" component="h3">
        {label}
      </Typography>
      {appointments.length === 0 && (
        <Typography className="empty" variant="body2">
          Nothing scheduled.
        </Typography>
      )}
      <div className="list">
        {appointments.map((a) => (
          <AppointmentCard key={a.id} appointment={a} />
        ))}
      </div>
    </section>
  )
}
