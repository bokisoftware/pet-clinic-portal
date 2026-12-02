import { petSummary } from '../../../../utils/pets';
import './PatientDetailPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Snackbar from '@mui/material/Snackbar';
import AddIcon from '@mui/icons-material/Add';
import EventIcon from '@mui/icons-material/EventOutlined';
import MoreIcon from '@mui/icons-material/MoreVert';
import { useParams } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  archivePatientMutation,
  getPatientOptions,
  restorePatientMutation,
  listAppointmentsOptions,
  listPetRecordsOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { vetPath } from '../../../../app/paths';
import { PetBadges } from '../../../../components/pets/PetBadges';
import { PetPhotoButton } from '../../../../components/pets/PetPhotoButton';
import { ObjectHeader } from '../../../../components/ui/ObjectHeader/ObjectHeader';
import { TabBar } from '../../../../components/ui/TabBar';
import { useTab } from '../../../../components/ui/TabBar/TabBar';
import { toUuid } from '../../../../utils/ids';
import { useClinicTimeZone } from '../../../../hooks/useClinicTimeZone';
import { OwnerContact } from './OwnerContact';
import { PatientActionsMenu } from './PatientActionsMenu';
import { PatientDialogs } from './PatientDialogs';
import { PatientTabContent } from './PatientTabContent';
import type { UseQueryResult } from '@tanstack/react-query';
import type { Appointment, PetRecord, ProblemDetails } from '../../../../api/generated';
import type { TabItem } from '../../../../components/ui/TabBar/TabBar';
import { createClientInviteMutation } from '../../../../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../api/queryClient';
import { useSheet } from '../../../../hooks/useSheet';

const TABS: readonly TabItem<PatientTab>[] = [
  { value: 'overview', label: 'Overview', testId: 'tab-overview' },
  { value: 'records', label: 'Records', testId: 'tab-records' },
  { value: 'appointments', label: 'Appointments', testId: 'tab-appointments' },
  { value: 'invoices', label: 'Invoices', testId: 'tab-invoices' },
  { value: 'files', label: 'Files', testId: 'tab-files' },
  { value: 'about', label: 'About', testId: 'tab-about' },
];

function newestFirst(appointments: Appointment[]): Appointment[] {
  return [...appointments].sort((first, second) => Date.parse(second.startsAt) - Date.parse(first.startsAt));
}

export function importedNotice(count: number): string {
  return count === 1 ? '1 record added' : `${count} records added`;
}

function usePatientSheets() {
  const invite = useMutation({ ...createClientInviteMutation(), meta: NO_REFRESH });
  return {
    adding: useSheet(),
    importing: useSheet(),
    booking: useSheet(),
    messaging: useSheet(),
    inviting: useSheet(),
    editing: useSheet(),
    invite,
  };
}

export type PatientTab = 'overview' | 'records' | 'appointments' | 'invoices' | 'files' | 'about';

export type PatientQueries = {
  records: UseQueryResult<PetRecord[], ProblemDetails>;
  appointments: UseQueryResult<Appointment[], ProblemDetails>;
};

export type PatientSheets = ReturnType<typeof usePatientSheets>;

export function PatientDetailPage() {
  const { petId: petParam = '' } = useParams();
  const petId = toUuid(petParam);
  const path = { id: petId };
  const patient = useQuery(getPatientOptions({ path }));
  const archive = useMutation(archivePatientMutation());
  const restore = useMutation(restorePatientMutation());
  const records = useQuery(listPetRecordsOptions({ path }));
  const appointments = useQuery({
    ...listAppointmentsOptions({ query: { petId } }),
    enabled: petId !== '',
    select: newestFirst,
  });
  const timeZone = useClinicTimeZone();
  const tab = useTab(TABS);
  const sheets = usePatientSheets();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <Box component="section" className="patient-detail-page" data-testid="patient-detail-page">
      <QueryView query={patient} loading="Loading patient" error="This patient could not be loaded.">
        {(loadedPatient) => (
          <>
            <ObjectHeader
              testId="patient-header"
              back={{ to: vetPath.patients(), label: 'Patients', testId: 'back-to-patients-link' }}
              avatar={<PetPhotoButton pet={loadedPatient.pet} canUpload={false} onError={setPhotoError} />}
              title={
                <Box component="span" data-testid="patient-name">
                  {loadedPatient.pet.name}
                </Box>
              }
              badges={
                <PetBadges pet={loadedPatient.pet} records={records.data} archivedTestId="patient-archived" />
              }
              summary={petSummary(loadedPatient.pet)}
              facts={[
                {
                  label: 'Owner',
                  testId: 'patient-owner',
                  value: <OwnerContact owner={loadedPatient.owner} />,
                },
              ]}
              actions={
                <>
                  {!loadedPatient.pet.archivedAt && (
                    <Button
                      variant="outlined"
                      startIcon={<EventIcon />}
                      onClick={sheets.booking.show}
                      data-testid="book-appointment-button"
                    >
                      Book
                    </Button>
                  )}
                  <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={sheets.adding.show}
                    data-testid="add-record-button"
                  >
                    Add record
                  </Button>
                  <IconButton
                    aria-label="More actions"
                    onClick={(event) => setMenuAnchor(event.currentTarget)}
                    data-testid="patient-actions-button"
                  >
                    <MoreIcon />
                  </IconButton>
                </>
              }
              tabs={<TabBar tabs={TABS} label="Patient sections" />}
            />
            <PatientActionsMenu
              anchor={menuAnchor}
              owner={loadedPatient.owner}
              archived={loadedPatient.pet.archivedAt !== null}
              onArchive={() =>
                loadedPatient.pet.archivedAt ? restore.mutate({ path, body: null }) : archive.mutate({ path })
              }
              onClose={() => setMenuAnchor(null)}
              onImport={sheets.importing.show}
              onMessage={sheets.messaging.show}
              onInvite={() => {
                sheets.inviting.show();
                sheets.invite.mutate({ path: { id: loadedPatient.owner.id } });
              }}
            />
            {photoError && (
              <Alert
                severity="error"
                className="photo-error"
                onClose={() => setPhotoError(null)}
                data-testid="photo-error"
              >
                {photoError}
              </Alert>
            )}
            <PatientTabContent
              tab={tab}
              petId={petId}
              patient={loadedPatient}
              onEdit={sheets.editing.show}
              queries={{ records, appointments }}
              timeZone={timeZone}
            />
            <PatientDialogs patient={loadedPatient} sheets={sheets} onNotice={setNotice} />
            <Snackbar
              open={notice !== null}
              autoHideDuration={4000}
              onClose={() => setNotice(null)}
              message={notice}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
              data-testid="patient-notice"
            />
          </>
        )}
      </QueryView>
    </Box>
  );
}
