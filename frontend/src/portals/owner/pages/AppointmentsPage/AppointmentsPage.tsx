import './AppointmentsPage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Chip from '@mui/material/Chip'
import { Link as RouterLink, useParams } from 'react-router'
import clsx from 'clsx'
import { formatDateTime } from '../../../../api/format'
import { useClinicTimeZone } from '../../../../api/hooks/useClinics'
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

export const OWNER_CANCEL_CUTOFF_MS = 2 * 60 * 60 * 1000

export function isOpenAppointment(a: Appointment): boolean {
  return a.status === 'requested' || a.status === 'confirmed'
}

export function isUpcoming(a: Appointment, now: number): boolean {
  return isOpenAppointment(a) && Date.parse(a.endsAt) > now
}

export function canOwnerCancel(a: Appointment, now: number): boolean {
  return isOpenAppointment(a) && Date.parse(a.startsAt) - now > OWNER_CANCEL_CUTOFF_MS
}

export function AppointmentsPage() {
  const { clinicSlug = '' } = useParams()
  const appointments = useAppointments()
  const timeZone = useClinicTimeZone()
  const cancel = useCancelAppointment()
  const [cancelling, setCancelling] = useState<Appointment | null>(null)

  async function onConfirmCancel() {
    if (!cancelling) return
    await cancel.mutateAsync({ id: cancelling.id })
    setCancelling(null)
  }

  const now = Date.now()
  const upcoming = (appointments.data ?? []).filter((a) => isUpcoming(a, now))
  const past = (appointments.data ?? []).filter((a) => !isUpcoming(a, now)).reverse()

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
            {formatDateTime(a.startsAt, timeZone)} · {a.vetDisplayName}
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
          {canOwnerCancel(a, now) && (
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
          to={`/portal/${clinicSlug}/appointments/new`}
          data-testid="new-appointment-button"
        >
          Book
        </Button>
      </div>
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
              Nothing booked
            </Typography>
          )}
          <div className="list" data-testid="appointments-upcoming">
            {upcoming.map(renderItem)}
          </div>
          {past.length > 0 && (
            <>
              <Typography variant="h6" component="h3">
                Past
              </Typography>
              <div className="list" data-testid="appointments-past">
                {past.map(renderItem)}
              </div>
            </>
          )}
        </>
      )}
      <ConfirmDialog
        open={cancelling !== null}
        title="Cancel this appointment?"
        confirmLabel="Cancel appointment"
        busy={cancel.isPending}
        onConfirm={onConfirmCancel}
        onClose={() => setCancelling(null)}
      />
    </section>
  )
}
