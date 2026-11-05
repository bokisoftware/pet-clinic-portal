import './AppointmentPage.css';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Link from '@mui/material/Link';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import TextField from '@mui/material/TextField';
import { Link as RouterLink, useParams } from 'react-router';
import { errorMessage } from '../../../../api/problems';
import { formatDateTime, formatTime } from '../../../../lib/format';
import type { Appointment } from '../../../../api/generated';
import { useAuth } from '../../../../auth/useAuth';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { ObjectHeader } from '../../../../components/ui/ObjectHeader/ObjectHeader';
import type { ObjectFact } from '../../../../components/ui/ObjectHeader/ObjectHeader.types';
import { PetAvatar } from '../../../../components/pets/PetAvatar';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { TabBar } from '../../../../components/ui/TabBar';
import { useTab } from '../../../../components/ui/TabBar/TabBar.hooks';
import { FileGallery } from '../../../../components/files/FileGallery';
import { PdfButton } from '../../../../components/files/PdfButton';
import { toUuid } from '../../../../lib/ids';
import { speciesLabel } from '../../../../lib/pets';
import { appointmentStatusLabel, appointmentStatusTone, urgencyTone } from '../../../../lib/status';
import { AppointmentInvoice } from './AppointmentInvoice';
import { BriefPanel } from './BriefPanel';
import { HomeCareSheet } from './HomeCareSheet';
import { VisitNotesEditor } from './VisitNotesEditor';
import { useClinicTimeZone } from '../../../../lib/useClinicTimeZone';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  cancelAppointmentMutation,
  completeAppointmentMutation,
  confirmAppointmentMutation,
  getAppointmentOptions,
  getPatientOptions,
  markAppointmentNoShowMutation,
  getVisitReportPdfOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { tabsFor } from './AppointmentPage.helpers';
import { vetPath } from '../../../../app/paths';
import { useSheet } from '../../../../lib/useSheet';

export function AppointmentPage() {
  const { appointmentId: appointmentParam = '' } = useParams();
  const appointmentId = toUuid(appointmentParam);
  const { user } = useAuth();
  const appointment = useQuery(getAppointmentOptions({ path: { id: appointmentId } }));
  const a = appointment.data;
  const patient = useQuery({
    ...getPatientOptions({ path: { id: a?.petId ?? '' } }),
    enabled: a !== undefined,
  });
  const timeZone = useClinicTimeZone();
  const confirm = useMutation(confirmAppointmentMutation());
  const complete = useMutation(completeAppointmentMutation());
  const noShow = useMutation(markAppointmentNoShowMutation());
  const cancel = useMutation(cancelAppointmentMutation());
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const homeCare = useSheet();
  const [homeCareSent, setHomeCareSent] = useState(false);
  const isAssigned = a !== undefined && user !== null && a.vetUserId === user.id;
  const tabs = tabsFor(a, isAssigned);
  const tab = useTab(tabs);

  const actions = [confirm, complete, noShow, cancel];
  const busy = actions.some((action) => action.isPending);
  const failed = actions.find((action) => action.isError);
  const resetActions = () => actions.forEach((action) => action.reset());

  function factsOf(appointment: Appointment): ObjectFact[] {
    const owner = patient.data?.owner;
    const facts: ObjectFact[] = [
      {
        label: 'When',
        testId: 'appointment-when',
        value: `${formatDateTime(appointment.startsAt, timeZone)} – ${formatTime(appointment.endsAt, timeZone)}`,
      },
      { label: 'Vet', value: appointment.vetDisplayName },
      {
        label: 'Owner',
        value: (
          <Box component="span" className="owner">
            <Box component="span">{appointment.ownerDisplayName}</Box>
            {owner && (
              <Link href={`tel:${owner.phone.replace(/\s+/g, '')}`} className="contact">
                {owner.phone}
              </Link>
            )}
          </Box>
        ),
      },
      {
        label: 'Reason',
        value: (
          <Box component="span" data-testid="appointment-reason">
            {appointment.reason}
          </Box>
        ),
      },
    ];
    if (appointment.cancelReason) {
      facts.push({
        label: 'Cancellation reason',
        value: (
          <Box component="span" data-testid="appointment-cancel-reason">
            {appointment.cancelReason}
          </Box>
        ),
      });
    }
    return facts;
  }

  return (
    <Box component="section" className="appointment-page" data-testid="appointment-page">
      {appointment.isPending && <LoadingState label="Loading appointment" />}
      {appointment.isError && (
        <ErrorState
          message="This appointment could not be loaded."
          onRetry={() => void appointment.refetch()}
        />
      )}
      {a && (
        <>
          <ObjectHeader
            testId="appointment-header"
            back={{ to: vetPath.schedule(), label: 'Schedule', testId: 'back-to-schedule-link' }}
            avatar={
              <PetAvatar
                className="avatar"
                pet={
                  patient.data?.pet ?? {
                    id: a.petId,
                    name: a.petName,
                    species: patient.data?.pet.species ?? 'other',
                    photoUpdatedAt: null,
                  }
                }
              />
            }
            title={
              <Box component="span" data-testid="appointment-pet-name">
                {a.petName}
              </Box>
            }
            badges={
              <>
                <Chip label={speciesLabel(a.petSpecies)} size="small" variant="outlined" />
                <StatusDot
                  label={appointmentStatusLabel(a.status)}
                  tone={appointmentStatusTone(a.status)}
                  testId="appointment-status"
                />
                {a.urgency && (
                  <StatusDot label={a.urgency} tone={urgencyTone(a.urgency)} testId="appointment-urgency" />
                )}
              </>
            }
            facts={factsOf(a)}
            actions={
              <>
                <Button
                  variant="outlined"
                  component={RouterLink}
                  to={vetPath.patient(a.petId)}
                  data-testid="patient-link"
                >
                  Open patient
                </Button>
                {a.status === 'completed' && (
                  <PdfButton
                    label="Visit report"
                    title={`Visit report: ${a.petName}`}
                    filename={`visit-report-${a.petName.toLowerCase()}.pdf`}
                    pdf={getVisitReportPdfOptions({ path: { appointment_id: a.id } })}
                    testId="visit-report-button"
                  />
                )}
                {a.status === 'completed' && (
                  <Button
                    variant="outlined"
                    startIcon={<AutoAwesomeIcon />}
                    onClick={homeCare.show}
                    data-testid="home-care-button"
                  >
                    Write home-care instructions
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
                {a.status === 'confirmed' && (
                  <Button
                    variant="outlined"
                    disabled={busy}
                    onClick={() => {
                      resetActions();
                      noShow.mutate({ path: { id: a.id } });
                    }}
                    data-testid="no-show-button"
                  >
                    No-show
                  </Button>
                )}
                {a.status === 'requested' && (
                  <Button
                    variant="contained"
                    disabled={busy}
                    onClick={() => {
                      resetActions();
                      confirm.mutate({ path: { id: a.id } });
                    }}
                    data-testid="confirm-button"
                  >
                    Confirm
                  </Button>
                )}
                {a.status === 'confirmed' && isAssigned && (
                  <Button
                    variant="contained"
                    disabled={busy}
                    onClick={() => {
                      resetActions();
                      complete.mutate({ path: { id: a.id } });
                    }}
                    data-testid="complete-button"
                  >
                    Complete
                  </Button>
                )}
              </>
            }
            tabs={<TabBar tabs={tabs} label="Appointment sections" />}
          />

          {failed && (
            <Alert severity="error" className="error" onClose={resetActions} data-testid="appointment-error">
              {errorMessage(failed.error, 'The action failed. Try again.')}
            </Alert>
          )}
          {homeCareSent && (
            <Alert
              severity="success"
              className="error"
              onClose={() => setHomeCareSent(false)}
              data-testid="home-care-sent"
            >
              Home-care instructions sent to {a.ownerDisplayName} and filed in {a.petName}'s records.
            </Alert>
          )}

          {tab === 'brief' && <BriefPanel appointment={a} />}
          {tab === 'visit-notes' && <VisitNotesEditor appointment={a} />}
          {tab === 'invoice' && <AppointmentInvoice appointmentId={a.id} petId={a.petId} />}
          {tab === 'files' && (
            <FileGallery
              scope={{ petId: a.petId, appointmentId: a.id }}
              title="Files from this visit"
              canDelete={() => true}
            />
          )}

          {a.status === 'completed' && (
            <HomeCareSheet
              appointment={a}
              key={homeCare.key}
              open={homeCare.open}
              onClose={homeCare.hide}
              onSent={() => {
                homeCare.hide();
                setHomeCareSent(true);
              }}
            />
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
                onClick={() => {
                  resetActions();
                  cancel.mutate(
                    { path: { id: a.id }, body: { reason: cancelReason.trim() } },
                    { onSuccess: () => setCancelOpen(false) },
                  );
                }}
                data-testid="confirm-cancel-button"
              >
                Cancel appointment
              </Button>
            </DialogActions>
          </Dialog>
        </>
      )}
    </Box>
  );
}
