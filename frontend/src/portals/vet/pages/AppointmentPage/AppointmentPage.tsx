import './AppointmentPage.css';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { errorMessage } from '../../../../api/problems';
import {
  getAppointmentOptions,
  getPatientOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../../auth/useAuth';
import { FileGallery } from '../../../../components/files/FileGallery';
import { QueryView } from '../../../../components/ui/QueryView';
import { TabBar } from '../../../../components/ui/TabBar';
import { useTab } from '../../../../components/ui/TabBar/TabBar';
import { toUuid } from '../../../../utils/ids';
import { useClinicTimeZone } from '../../../../hooks/useClinicTimeZone';
import { useSheet } from '../../../../hooks/useSheet';
import { AppointmentActions } from './AppointmentActions';
import { AppointmentHeader } from './AppointmentHeader';
import { AppointmentInvoice } from './AppointmentInvoice';
import { BriefPanel } from './BriefPanel';
import { HomeCareSheet } from './HomeCareSheet';
import { VisitRecords } from './VisitRecords';
import { VisitNotesEditor } from './VisitNotesEditor';
import type { TabItem } from '../../../../components/ui/TabBar/TabBar';
import type { Appointment } from '../../../../api/generated';
import { useMutation } from '@tanstack/react-query';
import {
  cancelAppointmentMutation,
  completeAppointmentMutation,
  confirmAppointmentMutation,
  markAppointmentNoShowMutation,
} from '../../../../api/generated/@tanstack/react-query.gen';

const BRIEF_TAB: TabItem<AppointmentTab> = { value: 'brief', label: 'Brief', testId: 'tab-brief' };

const NOTES_TAB: TabItem<AppointmentTab> = {
  value: 'visit-notes',
  label: 'Visit notes',
  testId: 'tab-visit-notes',
};

const INVOICE_TAB: TabItem<AppointmentTab> = {
  value: 'invoice',
  label: 'Invoice',
  testId: 'tab-invoice',
};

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

function useAppointmentActions(appointmentId: string): AppointmentActions {
  const confirm = useMutation(confirmAppointmentMutation());
  const complete = useMutation(completeAppointmentMutation());
  const noShow = useMutation(markAppointmentNoShowMutation());
  const cancel = useMutation(cancelAppointmentMutation());
  const all = [confirm, complete, noShow, cancel];
  const reset = () => all.forEach((action) => action.reset());
  const path = { id: appointmentId };
  return {
    busy: all.some((action) => action.isPending),
    failure: all.find((action) => action.isError)?.error ?? null,
    reset,
    confirm: () => {
      reset();
      confirm.mutate({ path });
    },
    complete: () => {
      reset();
      complete.mutate({ path });
    },
    noShow: () => {
      reset();
      noShow.mutate({ path });
    },
    cancel: (reason, onCancelled) => {
      reset();
      cancel.mutate({ path, body: { reason } }, { onSuccess: onCancelled });
    },
  };
}

export type AppointmentTab = 'brief' | 'visit-notes' | 'invoice' | 'files';

export type AppointmentActions = {
  busy: boolean;
  failure: unknown;
  reset: () => void;
  confirm: () => void;
  complete: () => void;
  noShow: () => void;
  cancel: (reason: string, onCancelled: () => void) => void;
};

export function AppointmentPage() {
  const { appointmentId: appointmentParam = '' } = useParams();
  const appointmentId = toUuid(appointmentParam);
  const { user } = useAuth();
  const appointment = useQuery(getAppointmentOptions({ path: { id: appointmentId } }));
  const patient = useQuery({
    ...getPatientOptions({ path: { id: appointment.data?.petId ?? '' } }),
    enabled: appointment.data !== undefined,
  });
  const timeZone = useClinicTimeZone();
  const actions = useAppointmentActions(appointmentId);
  const homeCare = useSheet();
  const [homeCareSent, setHomeCareSent] = useState(false);
  const isAssigned =
    appointment.data !== undefined && user !== null && appointment.data.vetUserId === user.id;
  const tabs = tabsFor(appointment.data, isAssigned);
  const tab = useTab(tabs);

  return (
    <Box component="section" className="appointment-page" data-testid="appointment-page">
      <QueryView
        query={appointment}
        loading="Loading appointment"
        error="This appointment could not be loaded."
      >
        {(visit) => (
          <>
            <AppointmentHeader
              appointment={visit}
              patient={patient.data}
              timeZone={timeZone}
              actions={
                <AppointmentActions
                  appointment={visit}
                  isAssigned={isAssigned}
                  actions={actions}
                  onHomeCare={homeCare.show}
                />
              }
              tabs={<TabBar tabs={tabs} label="Appointment sections" />}
            />
            {actions.failure !== null && (
              <Alert
                severity="error"
                className="error"
                onClose={actions.reset}
                data-testid="appointment-error"
              >
                {errorMessage(actions.failure, 'The action failed. Try again.')}
              </Alert>
            )}
            {homeCareSent && (
              <Alert
                severity="success"
                className="error"
                onClose={() => setHomeCareSent(false)}
                data-testid="home-care-sent"
              >
                Home-care instructions sent to {visit.ownerDisplayName} and filed in {visit.petName}'s
                records.
              </Alert>
            )}
            {tab === 'brief' && <BriefPanel appointment={visit} />}
            {tab === 'visit-notes' && (
              <>
                <VisitNotesEditor appointment={visit} />
                <VisitRecords appointment={visit} />
              </>
            )}
            {tab === 'invoice' && <AppointmentInvoice appointmentId={visit.id} petId={visit.petId} />}
            {tab === 'files' && (
              <FileGallery
                scope={{ petId: visit.petId, appointmentId: visit.id }}
                title="Files from this visit"
                canDelete={() => true}
              />
            )}
            {visit.status === 'completed' && (
              <HomeCareSheet
                appointment={visit}
                key={homeCare.key}
                open={homeCare.open}
                onClose={homeCare.hide}
                onSent={() => {
                  homeCare.hide();
                  setHomeCareSent(true);
                }}
              />
            )}
          </>
        )}
      </QueryView>
    </Box>
  );
}
