import './AppointmentsPage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Chip from '@mui/material/Chip'
import Alert from '@mui/material/Alert'
import { Link as RouterLink, useParams } from 'react-router'
import clsx from 'clsx'
import { ApiError } from '../../../../api/client'
import { formatDateTime } from '../../../../api/format'
import { useAppointments, useCancelAppointment } from '../../../../api/hooks/useAppointments'
import type { Appointment, AppointmentStatus } from '../../../../api/types'
import { ConfirmDialog } from '../../../../components/ConfirmDialog'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'

const STATUS_COLOR: Record<AppointmentStatus, 'default' | 'primary' | 'success' | 'warning' | 'error'> = {
  requested: 'warning',
  confirmed: 'primary',
  completed: 'success',
  cancelled: 'default',
  no_show: 'error',
}

export function isOpenAppointment(a: Appointment): boolean {
  return a.status === 'requested' || a.status === 'confirmed'
}

export function AppointmentsPage() {
  const { clinicSlug = '' } = useParams()
  const appointments = useAppointments()
  const cancel = useCancelAppointment()
  const [cancelling, setCancelling] = useState<Appointment | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function onConfirmCancel() {
    if (!cancelling) return
    setError(null)
    try {
      await cancel.mutateAsync({ id: cancelling.id })
      setCancelling(null)
    } catch (err) {
      setCancelling(null)
      setError(err instanceof ApiError ? err.message : 'Cancelling failed. Try again.')
    }
  }

  const upcoming = (appointments.data ?? []).filter(isOpenAppointment)
  const past = (appointments.data ?? []).filter((a) => !isOpenAppointment(a)).reverse()

  function renderItem(a: Appointment) {
    return (
      <Card
        key={a.id}
        className={clsx('item', a.status)}
        data-testid="appointment-item"
        data-status={a.status}
      >
        <div className="main">
          <Typography className="pet" variant="subtitle1" data-testid="appointment-pet">
            {a.petName}
          </Typography>
          <Typography className="when" variant="body2">
            {formatDateTime(a.startsAt)} · {a.vetDisplayName}
          </Typography>
          <Typography className="reason" variant="body2">
            {a.reason}
          </Typography>
        </div>
        <div className="side">
          <Chip
            label={a.status.replace('_', ' ')}
            size="small"
            color={STATUS_COLOR[a.status]}
            data-testid="appointment-status"
          />
          {isOpenAppointment(a) && (
            <Button
              size="small"
              color="error"
              onClick={() => setCancelling(a)}
              data-testid="cancel-appointment-button"
            >
              Cancel
            </Button>
          )}
        </div>
      </Card>
    )
  }

  return (
    <section className="appointments-page" data-testid="appointments-page">
      <div className="header">
        <Typography variant="h4" component="h2">
          Appointments
        </Typography>
        <Button
          variant="contained"
          component={RouterLink}
          to={`/c/${clinicSlug}/owner/appointments/new`}
          data-testid="new-appointment-button"
        >
          Book
        </Button>
      </div>
      {error && (
        <Alert severity="error" onClose={() => setError(null)} data-testid="appointments-error">
          {error}
        </Alert>
      )}
      {appointments.isPending && <LoadingState label="Loading appointments" />}
      {appointments.isError && (
        <ErrorState message="Appointments could not be loaded." onRetry={() => void appointments.refetch()} />
      )}
      {appointments.isSuccess && (
        <>
          <Typography variant="h6" component="h3">
            Upcoming
          </Typography>
          {upcoming.length === 0 && (
            <Typography className="empty" variant="body2" data-testid="appointments-empty">
              Nothing booked.
            </Typography>
          )}
          <div className="list" data-testid="appointments-upcoming">
            {upcoming.map(renderItem)}
          </div>
          <Typography variant="h6" component="h3">
            Past
          </Typography>
          <div className="list" data-testid="appointments-past">
            {past.map(renderItem)}
          </div>
        </>
      )}
      <ConfirmDialog
        open={cancelling !== null}
        title="Cancel this appointment?"
        message="You can cancel up to 2 hours before the start. The clinic will be told."
        confirmLabel="Cancel appointment"
        busy={cancel.isPending}
        onConfirm={() => void onConfirmCancel()}
        onClose={() => setCancelling(null)}
      />
    </section>
  )
}
