import './PatientDetailPage.css';
import { useCallback, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import AddIcon from '@mui/icons-material/Add';
import EventIcon from '@mui/icons-material/EventOutlined';
import LinkIcon from '@mui/icons-material/LinkOutlined';
import MessageIcon from '@mui/icons-material/MailOutlineOutlined';
import MoreIcon from '@mui/icons-material/MoreVert';
import UploadFileIcon from '@mui/icons-material/UploadFileOutlined';
import { useNavigate, useParams } from 'react-router';
import { formatCalendarDate } from '../../../../lib/format';
import type { NoteFormat, Patient } from '../../../../api/generated/portal';
import { ErrorState } from '../../../../components/ErrorState';
import { FileGallery } from '../../../../components/FileGallery';
import { LoadingState } from '../../../../components/LoadingState';
import { NewConversationSheet } from '../../../../components/NewConversationSheet';
import { ObjectHeader } from '../../../../components/ObjectHeader/ObjectHeader';
import type { ObjectFact } from '../../../../components/ObjectHeader/ObjectHeader.types';
import { RecordFormDialog } from '../../../../components/RecordFormDialog';
import { StatusDot } from '../../../../components/StatusDot';
import { TabBar, useTab } from '../../../../components/TabBar/TabBar';
import type { TabItem } from '../../../../components/TabBar/TabBar.types';
import { toShortId, toUuid } from '../../../../lib/ids';
import { describeAge, sexLabel } from '../../../../lib/pets';
import { allergiesOf } from '../../../../lib/records';
import { PatientAppointments } from './PatientAppointments';
import { PatientInvoices } from './PatientInvoices';
import { PatientOverview } from './PatientOverview';
import { PetPhotoButton } from '../../../../components/PetPhotoButton';
import { PatientRecords } from './PatientRecords';
import { ClientInviteDialog } from '../../components/ClientInviteDialog';
import { VetBookingDialog } from '../../components/VetBookingDialog';
import { VET_RECORD_KINDS } from '../../lib/patientRecords';
import { RecordImportSheet } from './RecordImportSheet';
import { usePhone } from '../../../../lib/usePhone';
import { useClinicTimeZone } from '../../../../lib/useClinicTimeZone';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  createRecordMutation,
  getPatientOptions,
  listAppointmentsOptions,
  listPetRecordsOptions,
} from '../../../../api/generated/portal/@tanstack/react-query.gen';
import { refineNotes, type Appointment } from '../../../../api/generated/portal';
import type { PatientTab } from './PatientDetailPage.types';

const TABS: readonly TabItem<PatientTab>[] = [
  { value: 'overview', label: 'Overview', testId: 'tab-overview' },
  { value: 'records', label: 'Records', testId: 'tab-records' },
  { value: 'appointments', label: 'Appointments', testId: 'tab-appointments' },
  { value: 'invoices', label: 'Invoices', testId: 'tab-invoices' },
  { value: 'files', label: 'Files', testId: 'tab-files' },
];

const SPECIES_LABEL: Record<Patient['pet']['species'], string> = {
  dog: 'Dog',
  cat: 'Cat',
  rabbit: 'Rabbit',
  bird: 'Bird',
  reptile: 'Reptile',
  other: 'Other',
};

function factsOf({ pet, owner }: Patient): ObjectFact[] {
  const age = describeAge(pet.birthDate);
  return [
    {
      label: 'Owner',
      testId: 'patient-owner',
      value: (
        <Box component="span" className="owner">
          <Box component="span">{owner.displayName}</Box>
          <Link href={`tel:${owner.phone.replace(/\s+/g, '')}`} className="contact">
            {owner.phone}
          </Link>
          <Link href={`mailto:${owner.email}`} className="contact">
            {owner.email}
          </Link>
        </Box>
      ),
    },
    { label: 'Breed', value: pet.breed ?? '—' },
    { label: 'Sex', value: sexLabel(pet.sex) ?? 'Unknown' },
    {
      label: 'Age',
      value: pet.birthDate ? `${age ?? '—'} · ${formatCalendarDate(pet.birthDate)}` : '—',
    },
    { label: 'Neutered', value: pet.neutered ? 'Yes' : 'No' },
    { label: 'Microchip', value: pet.microchip ?? '—' },
  ];
}

function newestFirst(appointments: Appointment[]): Appointment[] {
  return [...appointments].sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
}

export function PatientDetailPage() {
  const { petId: petParam = '' } = useParams();
  const petId = toUuid(petParam);
  const path = { id: petId };
  const patient = useQuery(getPatientOptions({ path }));
  const records = useQuery(listPetRecordsOptions({ path }));
  const appointments = useQuery({
    ...listAppointmentsOptions({ query: { petId } }),
    enabled: petId !== '',
    select: newestFirst,
  });
  const createRecord = useMutation(createRecordMutation());
  const timeZone = useClinicTimeZone();
  const tab = useTab(TABS);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [booking, setBooking] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const navigate = useNavigate();
  const phone = usePhone();
  const refineNote = useCallback(
    async (notes: string, format: NoteFormat) =>
      (await refineNotes({ path: { id: petId }, body: { notes, format } })).data.refined,
    [petId],
  );
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const usesRecords = tab === 'overview' || tab === 'records';

  return (
    <Box component="section" className="patient-detail-page" data-testid="patient-detail-page">
      {patient.isPending && <LoadingState label="Loading patient" />}
      {patient.isError && (
        <ErrorState message="This patient could not be loaded." onRetry={() => void patient.refetch()} />
      )}
      {patient.isSuccess && (
        <>
          <ObjectHeader
            testId="patient-header"
            back={{ to: '/clinic/patients', label: 'Patients', testId: 'back-to-patients-link' }}
            avatar={<PetPhotoButton pet={patient.data.pet} scope="patients" onError={setPhotoError} />}
            title={
              <Box component="span" data-testid="patient-name">
                {patient.data.pet.name}
              </Box>
            }
            badges={
              <>
                <Chip label={SPECIES_LABEL[patient.data.pet.species]} size="small" variant="outlined" />
                {patient.data.pet.archivedAt && (
                  <StatusDot label="Archived" tone="neutral" testId="patient-archived" />
                )}
                {allergiesOf(records.data ?? []).map((allergy) => (
                  <StatusDot
                    key={allergy.substance}
                    label={`Allergic to ${allergy.substance}`}
                    tone="error"
                    testId="allergy-alert"
                  />
                ))}
              </>
            }
            facts={factsOf(patient.data)}
            actions={
              <>
                {!patient.data.pet.archivedAt && (
                  <Button
                    variant="outlined"
                    startIcon={<EventIcon />}
                    onClick={() => setBooking(true)}
                    data-testid="book-appointment-button"
                  >
                    {phone ? 'Book' : 'Book appointment'}
                  </Button>
                )}
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={() => setAdding(true)}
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
          <Menu
            anchorEl={menuAnchor}
            open={menuAnchor !== null}
            onClose={() => setMenuAnchor(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            <MenuItem
              onClick={() => {
                setMenuAnchor(null);
                setImporting(true);
              }}
              data-testid="import-records-button"
            >
              <ListItemIcon>
                <UploadFileIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText>Import records from PDF</ListItemText>
            </MenuItem>
            <MenuItem
              onClick={() => {
                setMenuAnchor(null);
                setMessaging(true);
              }}
              data-testid="message-owner-button"
            >
              <ListItemIcon>
                <MessageIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText>Message {patient.data.owner.displayName}</ListItemText>
            </MenuItem>
            {!patient.data.owner.portalActive && (
              <MenuItem
                onClick={() => {
                  setMenuAnchor(null);
                  setInviting(true);
                }}
                data-testid="invite-owner-button"
              >
                <ListItemIcon>
                  <LinkIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText>Portal invite for {patient.data.owner.displayName}</ListItemText>
              </MenuItem>
            )}
          </Menu>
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
          {usesRecords && records.isPending && <LoadingState label="Loading records" />}
          {usesRecords && records.isError && (
            <ErrorState message="Records could not be loaded." onRetry={() => void records.refetch()} />
          )}
          {tab === 'overview' && records.isSuccess && (
            <PatientOverview
              petId={petId}
              records={records.data}
              appointments={appointments.data ?? (appointments.isError ? [] : undefined)}
              timeZone={timeZone}
            />
          )}
          {tab === 'records' && records.isSuccess && <PatientRecords records={records.data} />}
          {tab === 'appointments' && appointments.isPending && <LoadingState label="Loading appointments" />}
          {tab === 'appointments' && appointments.isError && (
            <ErrorState
              message="Appointments could not be loaded."
              onRetry={() => void appointments.refetch()}
            />
          )}
          {tab === 'appointments' && appointments.data && (
            <PatientAppointments appointments={appointments.data} timeZone={timeZone} />
          )}
          {tab === 'invoices' && <PatientInvoices petId={petId} />}
          {tab === 'files' && <FileGallery scope={{ petId }} canDelete={() => true} />}
          <RecordFormDialog
            kinds={VET_RECORD_KINDS}
            onRefine={refineNote}
            species={patient.data.pet.species}
            open={adding}
            onClose={() => setAdding(false)}
            onSubmit={async (body) => {
              await createRecord.mutateAsync({ path, body });
            }}
          />
          <RecordImportSheet
            open={importing}
            petId={petId}
            onClose={() => setImporting(false)}
            onImported={(count) => setNotice(count === 1 ? '1 record added' : `${count} records added`)}
          />
          <VetBookingDialog
            open={booking}
            patient={patient.data}
            onClose={() => setBooking(false)}
            onBooked={(appointment) => void navigate(`/clinic/appointments/${toShortId(appointment.id)}`)}
          />
          <NewConversationSheet
            open={messaging}
            title={`Message ${patient.data.owner.displayName}`}
            pets={[{ id: patient.data.pet.id, name: patient.data.pet.name }]}
            petId={patient.data.pet.id}
            ownerId={patient.data.owner.id}
            onClose={() => setMessaging(false)}
            onStarted={(started) => void navigate(`/clinic/inbox/${toShortId(started.conversation.id)}`)}
          />
          <ClientInviteDialog
            open={inviting}
            ownerId={patient.data.owner.id}
            ownerName={patient.data.owner.displayName}
            onClose={() => setInviting(false)}
            onCopied={() => {
              setInviting(false);
              setNotice('Invite link copied');
            }}
          />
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
    </Box>
  );
}
