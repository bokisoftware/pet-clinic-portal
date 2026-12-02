import { useAuth } from '../../../../../auth/useAuth';
import { RescheduleDialog } from '../../../../../components/appointments/RescheduleDialog';
import { useClinicTimeZone } from '../../../../../hooks/useClinicTimeZone';
import { AddToCalendarButton } from '../../../../../components/appointments/AddToCalendarButton';
import SparkIcon from '@mui/icons-material/AutoAwesomeOutlined';
import { useAiFeature } from '../../../../../hooks/useAiFeature';
import './AppointmentActions.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { Link as RouterLink } from 'react-router';
import { getVisitReportPdfOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import { vetPath } from '../../../../../app/paths';
import { PdfButton } from '../../../../../components/files/PdfButton';
import type { Appointment } from '../../../../../api/generated';
import type { AppointmentActions } from '../AppointmentPage';

export type Props = {
  appointment: Appointment;
  isAssigned: boolean;
  actions: AppointmentActions;
  onHomeCare: () => void;
};

export function AppointmentActions({ appointment, isAssigned, actions, onHomeCare }: Props) {
  const [cancelOpen, setCancelOpen] = useState(false);
  const [moving, setMoving] = useState(false);
  const { user } = useAuth();
  const timeZone = useClinicTimeZone();
  const [cancelReason, setCancelReason] = useState('');
  const { status } = appointment;
  const open = status === 'requested' || status === 'confirmed';

  const homeCareOn = useAiFeature('home_care');
  return (
    <>
      <Button
        variant="outlined"
        component={RouterLink}
        to={vetPath.patient(appointment.petId)}
        data-testid="patient-link"
      >
        Patient
      </Button>
      {status === 'completed' && (
        <>
          <PdfButton
            label="Visit report"
            title={`Visit report: ${appointment.petName}`}
            filename={`visit-report-${appointment.petName.toLowerCase()}.pdf`}
            pdf={getVisitReportPdfOptions({ path: { appointment_id: appointment.id } })}
            testId="visit-report-button"
          />
          {homeCareOn && (
            <>
              <Button
                startIcon={<SparkIcon />}
                variant="outlined"
                onClick={onHomeCare}
                data-testid="home-care-button"
              >
                Home care
              </Button>
            </>
          )}
        </>
      )}
      {open && (
        <AddToCalendarButton
          visit={{
            id: appointment.id,
            petName: appointment.petName,
            reason: appointment.reason,
            vetName: appointment.vetDisplayName,
            startsAt: appointment.startsAt,
            endsAt: appointment.endsAt,
            confirmed: status === 'confirmed',
          }}
        />
      )}
      {open && (
        <>
          <Button variant="outlined" onClick={() => setMoving(true)} data-testid="reschedule-button">
            Move
          </Button>
          <RescheduleDialog
            open={moving}
            appointment={appointment}
            clinicSlug={user?.clinicSlug ?? ''}
            timeZone={timeZone}
            onClose={() => setMoving(false)}
          />
        </>
      )}
      {open && (
        <Button
          variant="outlined"
          color="error"
          disabled={actions.busy}
          onClick={() => setCancelOpen(true)}
          data-testid="cancel-button"
        >
          Cancel
        </Button>
      )}
      {status === 'confirmed' && (
        <Button
          variant="outlined"
          disabled={actions.busy}
          onClick={actions.noShow}
          data-testid="no-show-button"
        >
          No-show
        </Button>
      )}
      {status === 'requested' && (
        <Button
          variant="contained"
          disabled={actions.busy}
          onClick={actions.confirm}
          data-testid="confirm-button"
        >
          Confirm
        </Button>
      )}
      {status === 'confirmed' && isAssigned && (
        <Button
          variant="contained"
          disabled={actions.busy}
          onClick={actions.complete}
          data-testid="complete-button"
        >
          Complete
        </Button>
      )}
      <Dialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        fullWidth
        maxWidth="xs"
        className="cancel-dialog"
        data-testid="cancel-dialog"
      >
        <DialogTitle>Cancel this appointment?</DialogTitle>
        <DialogContent className="cancel-content">
          <TextField
            label="Reason (sent to the owner)"
            value={cancelReason}
            onChange={(event) => setCancelReason(event.target.value)}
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
            disabled={!cancelReason.trim() || actions.busy}
            onClick={() => actions.cancel(cancelReason.trim(), () => setCancelOpen(false))}
            data-testid="confirm-cancel-button"
          >
            Cancel appointment
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
