import { AiBadge } from '../../../../../components/ai/AiBadge';
import { useAiFeature } from '../../../../../lib/useAiFeature';
import './AppointmentActions.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { Link as RouterLink } from 'react-router';
import { getVisitReportPdfOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import { vetPath } from '../../../../../app/paths';
import { PdfButton } from '../../../../../components/files/PdfButton';
import type { Props } from './AppointmentActions.types';

export function AppointmentActions({ appointment, isAssigned, actions, onHomeCare }: Props) {
  const [cancelOpen, setCancelOpen] = useState(false);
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
        Open patient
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
                variant="outlined"
                startIcon={<AutoAwesomeIcon />}
                onClick={onHomeCare}
                data-testid="home-care-button"
              >
                Write home-care instructions
              </Button>
              <AiBadge feature="home_care" />
            </>
          )}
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
