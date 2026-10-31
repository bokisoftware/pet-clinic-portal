import './AppointmentPage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import Link from '@mui/material/Link'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import TextField from '@mui/material/TextField'
import { Link as RouterLink, useParams } from 'react-router'
import { ApiError } from '../../../../api/client'
import { formatDateTime, formatTime } from '../../../../api/format'
import { useClinicTimeZone } from '../../../../api/hooks/useClinics'
import {
  useAppointment,
  useCancelAppointment,
  useCompleteAppointment,
  useConfirmAppointment,
  useNoShowAppointment,
} from '../../../../api/hooks/useAppointments'
import { useAuth } from '../../../../auth/useAuth'
import { StatusDot } from '../../../../components/StatusDot'
import { appointmentStatusLabel, appointmentStatusTone, urgencyTone } from '../../../../lib/status'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'
import { BriefPanel } from './BriefPanel'
import { VisitNotesEditor } from './VisitNotesEditor'
import { toUuid } from '../../../../lib/ids'

export function AppointmentPage() {
  const { appointmentId: appointmentParam = '' } = useParams()
  const appointmentId = toUuid(appointmentParam)
  const { user } = useAuth()
  const appointment = useAppointment(appointmentId)
  const timeZone = useClinicTimeZone()
  const confirm = useConfirmAppointment()
  const complete = useCompleteAppointment()
  const noShow = useNoShowAppointment()
  const cancel = useCancelAppointment()
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<unknown>) {
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The action failed. Try again.')
    }
  }

  const a = appointment.data
  const busy = confirm.isPending || complete.isPending || noShow.isPending || cancel.isPending
  const isAssigned = a !== undefined && user !== null && a.vetUserId === user.id

  return (
    <section className="appointment-page" data-testid="appointment-page">
      <Link
        className="back"
        component={RouterLink}
        to={`/clinic/schedule`}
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
      {a && (
        <>
          <div className="header">
            <Typography variant="h4" component="h2" data-testid="appointment-pet-name">
              {a.petName}
            </Typography>
            <StatusDot
              label={appointmentStatusLabel(a.status)}
              tone={appointmentStatusTone(a.status)}
              testId="appointment-status"
            />
            {a.urgency && (
              <StatusDot label={a.urgency} tone={urgencyTone(a.urgency)} testId="appointment-urgency" />
            )}
          </div>
          <dl className="facts">
            <dt>When</dt>
            <dd data-testid="appointment-when">
              {formatDateTime(a.startsAt, timeZone)} – {formatTime(a.endsAt, timeZone)}
            </dd>
            <dt>Patient</dt>
            <dd>
              <Link component={RouterLink} to={`/clinic/patients/${a.petId}`} data-testid="patient-link">
                {a.petName} ({a.petSpecies})
              </Link>
            </dd>
            <dt>Owner</dt>
            <dd>{a.ownerDisplayName}</dd>
            <dt>Vet</dt>
            <dd>{a.vetDisplayName}</dd>
            <dt>Reason</dt>
            <dd data-testid="appointment-reason">{a.reason}</dd>
            {a.triageNote && (
              <>
                <dt>Triage</dt>
                <dd data-testid="appointment-triage-note">{a.triageNote}</dd>
              </>
            )}
            {a.cancelReason && (
              <>
                <dt>Cancelled</dt>
                <dd data-testid="appointment-cancel-reason">{a.cancelReason}</dd>
              </>
            )}
          </dl>
          <BriefPanel appointmentId={a.id} />

          {error && (
            <Alert severity="error" onClose={() => setError(null)} data-testid="appointment-error">
              {error}
            </Alert>
          )}

          <div className="actions">
            {a.status === 'requested' && (
              <Button
                variant="contained"
                disabled={busy}
                onClick={() => void run(() => confirm.mutateAsync({ id: a.id }))}
                data-testid="confirm-button"
              >
                Confirm
              </Button>
            )}
            {a.status === 'confirmed' && isAssigned && (
              <Button
                variant="contained"
                disabled={busy}
                onClick={() => void run(() => complete.mutateAsync({ id: a.id }))}
                data-testid="complete-button"
              >
                Complete
              </Button>
            )}
            {a.status === 'confirmed' && (
              <Button
                variant="outlined"
                color="warning"
                disabled={busy}
                onClick={() => void run(() => noShow.mutateAsync({ id: a.id }))}
                data-testid="no-show-button"
              >
                No-show
              </Button>
            )}
            {(a.status === 'requested' || a.status === 'confirmed') && (
              <Button
                variant="outlined"
                color="error"
                disabled={busy}
                onClick={() => setCancelOpen(true)}
                data-testid="cancel-button"
              >
                Cancel
              </Button>
            )}
          </div>
          {(a.status === 'confirmed' || a.status === 'completed') && isAssigned && (
            <VisitNotesEditor appointment={a} onSaved={() => undefined} />
          )}

          <Dialog
            open={cancelOpen}
            onClose={() => setCancelOpen(false)}
            fullWidth
            maxWidth="xs"
            data-testid="cancel-dialog"
          >
            <DialogTitle>Cancel this appointment?</DialogTitle>
            <DialogContent className="cancel-content">
              <TextField
                label="Reason (sent to the owner)"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                fullWidth
                multiline
                minRows={2}
                slotProps={{ htmlInput: { 'data-testid': 'cancel-reason-input' } }}
              />
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setCancelOpen(false)} data-testid="cancel-dialog-close-button">
                Keep it
              </Button>
              <Button
                color="error"
                variant="contained"
                disabled={!cancelReason.trim() || busy}
                onClick={() =>
                  void run(async () => {
                    await cancel.mutateAsync({ id: a.id, reason: cancelReason.trim() })
                    setCancelOpen(false)
                  })
                }
                data-testid="confirm-cancel-button"
              >
                Cancel appointment
              </Button>
            </DialogActions>
          </Dialog>
        </>
      )}
    </section>
  )
}
