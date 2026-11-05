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
import { errorMessage } from '../../../../api/apiError';
import { formatDateTime, formatTime } from '../../../../lib/format';
import type { Appointment } from '../../../../api/generated/portal';
import { useAuth } from '../../../../auth/useAuth';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { ObjectHeader } from '../../../../components/ObjectHeader/ObjectHeader';
import type { ObjectFact } from '../../../../components/ObjectHeader/ObjectHeader.types';
import { PetAvatar } from '../../../../components/PetAvatar';
import { StatusDot } from '../../../../components/StatusDot';
import { TabBar, useTab } from '../../../../components/TabBar/TabBar';
import type { TabItem } from '../../../../components/TabBar/TabBar.types';
import { FileGallery } from '../../../../components/FileGallery';
import { PdfButton } from '../../../../components/PdfButton';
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
} from '../../../../api/generated/portal/@tanstack/react-query.gen';
import { getVisitReportPdf } from '../../../../api/generated/documents';
import type { AppointmentTab } from './AppointmentPage.types';

const BRIEF_TAB: TabItem<AppointmentTab> = { value: 'brief', label: 'Brief', testId: 'tab-brief' };
const NOTES_TAB: TabItem<AppointmentTab> = {
  value: 'visit-notes',
  label: 'Visit notes',
  testId: 'tab-visit-notes',
};
const INVOICE_TAB: TabItem<AppointmentTab> = { value: 'invoice', label: 'Invoice', testId: 'tab-invoice' };
const FILES_TAB: TabItem<AppointmentTab> = { value: 'files', label: 'Files', testId: 'tab-files' };

function tabsFor(appointment: Appointment | undefined, isAssigned: boolean): TabItem<AppointmentTab>[] {
  const tabs = [BRIEF_TAB];
  if (!appointment) return tabs;
  const visited = appointment.status === 'confirmed' || appointment.status === 'completed';
  if (visited && isAssigned) tabs.push(NOTES_TAB);
  if (appointment.status === 'completed' || appointment.status === 'no_show') tabs.push(INVOICE_TAB);
  tabs.push(FILES_TAB);
  return tabs;
}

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
  const [homeCareOpen, setHomeCareOpen] = useState(false);
  const [homeCareSent, setHomeCareSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isAssigned = a !== undefined && user !== null && a.vetUserId === user.id;
  const tabs = tabsFor(a, isAssigned);
  const tab = useTab(tabs);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err, 'The action failed. Try again.'));
    }
  }

  const busy = confirm.isPending || complete.isPending || noShow.isPending || cancel.isPending;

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
            back={{ to: '/clinic/schedule', label: 'Schedule', testId: 'back-to-schedule-link' }}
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
                  to={`/clinic/patients/${a.petId}`}
                  data-testid="patient-link"
                >
                  Open patient
                </Button>
                {a.status === 'completed' && (
                  <PdfButton
                    label="Visit report"
                    title={`Visit report: ${a.petName}`}
                    filename={`visit-report-${a.petName.toLowerCase()}.pdf`}
                    load={async () => (await getVisitReportPdf({ path: { appointment_id: a.id } })).data}
                    testId="visit-report-button"
                  />
                )}
                {a.status === 'completed' && (
                  <Button
                    variant="outlined"
                    startIcon={<AutoAwesomeIcon />}
                    onClick={() => setHomeCareOpen(true)}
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
                    onClick={() => void run(() => noShow.mutateAsync({ path: { id: a.id } }))}
                    data-testid="no-show-button"
                  >
                    No-show
                  </Button>
                )}
                {a.status === 'requested' && (
                  <Button
                    variant="contained"
                    disabled={busy}
                    onClick={() => void run(() => confirm.mutateAsync({ path: { id: a.id } }))}
                    data-testid="confirm-button"
                  >
                    Confirm
                  </Button>
                )}
                {a.status === 'confirmed' && isAssigned && (
                  <Button
                    variant="contained"
                    disabled={busy}
                    onClick={() => void run(() => complete.mutateAsync({ path: { id: a.id } }))}
                    data-testid="complete-button"
                  >
                    Complete
                  </Button>
                )}
              </>
            }
            tabs={<TabBar tabs={tabs} label="Appointment sections" />}
          />

          {error && (
            <Alert
              severity="error"
              className="error"
              onClose={() => setError(null)}
              data-testid="appointment-error"
            >
              {error}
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
              open={homeCareOpen}
              onClose={() => setHomeCareOpen(false)}
              onSent={() => {
                setHomeCareOpen(false);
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
                onClick={() =>
                  void run(async () => {
                    await cancel.mutateAsync({ path: { id: a.id }, body: { reason: cancelReason.trim() } });
                    setCancelOpen(false);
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
    </Box>
  );
}
