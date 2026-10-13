import './AppointmentPage.css'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import Link from '@mui/material/Link'
import { Link as RouterLink, useParams } from 'react-router'
import { useAppointment } from '../../../../api/hooks/useAppointments'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'

// Vet view of one appointment. Step 13 adds the actions; step 19/20 the notes editor and brief.
export function AppointmentPage() {
  const { clinicSlug = '', appointmentId = '' } = useParams()
  const appointment = useAppointment(appointmentId)

  return (
    <section className="appointment-page" data-testid="appointment-page">
      <Link
        className="back"
        component={RouterLink}
        to={`/c/${clinicSlug}/vet/schedule`}
        data-testid="back-to-schedule-link"
      >
        ← Schedule
      </Link>
      {appointment.isPending && <LoadingState label="Loading appointment" />}
      {appointment.isError && (
        <ErrorState
          message="This appointment could not be loaded."
          onRetry={() => void appointment.refetch()}
        />
      )}
      {appointment.isSuccess && (
        <>
          <div className="header">
            <Typography variant="h4" component="h2" data-testid="appointment-pet-name">
              {appointment.data.petName}
            </Typography>
            <Chip label={appointment.data.status} size="small" data-testid="appointment-status" />
          </div>
          <dl className="facts">
            <dt>When</dt>
            <dd data-testid="appointment-when">{new Date(appointment.data.startsAt).toLocaleString()}</dd>
            <dt>Owner</dt>
            <dd>{appointment.data.ownerDisplayName}</dd>
            <dt>Vet</dt>
            <dd>{appointment.data.vetDisplayName}</dd>
            <dt>Reason</dt>
            <dd data-testid="appointment-reason">{appointment.data.reason}</dd>
          </dl>
        </>
      )}
    </section>
  )
}
