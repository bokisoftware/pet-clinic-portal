import './PatientDetailPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import { useState } from 'react';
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
import type { Patient } from '../../../../api/generated';
import { FileGallery } from '../../../../components/files/FileGallery';
import { NewConversationSheet } from '../../../../components/messaging/NewConversationSheet';
import { ObjectHeader } from '../../../../components/ui/ObjectHeader/ObjectHeader';
import type { ObjectFact } from '../../../../components/ui/ObjectHeader/ObjectHeader.types';
import { RecordFormDialog } from '../../../../components/records/RecordFormDialog';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { TabBar } from '../../../../components/ui/TabBar';
import { useTab } from '../../../../components/ui/TabBar/TabBar.hooks';
import { toUuid } from '../../../../lib/ids';
import { describeAge, sexLabel } from '../../../../lib/pets';
import { allergiesOf } from '../../../../lib/records';
import { PatientAppointments } from './PatientAppointments';
import { PatientInvoices } from './PatientInvoices';
import { PatientOverview } from './PatientOverview';
import { PetPhotoButton } from '../../../../components/pets/PetPhotoButton';
import { PatientRecords } from './PatientRecords';
import { ClientInviteDialog } from '../../components/ClientInviteDialog';
import { VetBookingDialog } from '../../components/VetBookingDialog';
import { VET_RECORD_KINDS } from '../../lib/patientRecords';
import { RecordImportSheet } from './RecordImportSheet';
import { usePhone } from '../../../../lib/usePhone';
import { useClinicTimeZone } from '../../../../lib/useClinicTimeZone';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  getPatientOptions,
  listAppointmentsOptions,
  listPetRecordsOptions,
  createClientInviteMutation,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { TABS, SPECIES_LABEL } from './PatientDetailPage.constants';
import { newestFirst } from './PatientDetailPage.helpers';
import { appUrl, vetPath } from '../../../../app/paths';
import { NO_REFRESH } from '../../../../api/queryClient';
import { useSheet } from '../../../../lib/useSheet';

export function PatientDetailPage() {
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
  const timeZone = useClinicTimeZone();
  const tab = useTab(TABS);
  const adding = useSheet();
  const importing = useSheet();
  const booking = useSheet();
  const inviting = useSheet();
  const invite = useMutation({ ...createClientInviteMutation(), meta: NO_REFRESH });
  const messaging = useSheet();
  const navigate = useNavigate();
  const phone = usePhone();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const usesRecords = tab === 'overview' || tab === 'records';

  return (
    <Box component="section" className="patient-detail-page" data-testid="patient-detail-page">
      <QueryView query={patient} loading="Loading patient" error="This patient could not be loaded.">
        {(loadedPatient) => (
          <>
            <ObjectHeader
              testId="patient-header"
              back={{ to: vetPath.patients(), label: 'Patients', testId: 'back-to-patients-link' }}
              avatar={<PetPhotoButton pet={loadedPatient.pet} scope="patients" onError={setPhotoError} />}
              title={
                <Box component="span" data-testid="patient-name">
                  {loadedPatient.pet.name}
                </Box>
              }
              badges={
                <>
                  <Chip label={SPECIES_LABEL[loadedPatient.pet.species]} size="small" variant="outlined" />
                  {loadedPatient.pet.archivedAt && (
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
              facts={factsOf(loadedPatient)}
              actions={
                <>
                  {!loadedPatient.pet.archivedAt && (
                    <Button
                      variant="outlined"
                      startIcon={<EventIcon />}
                      onClick={booking.show}
                      data-testid="book-appointment-button"
                    >
                      {phone ? 'Book' : 'Book appointment'}
                    </Button>
                  )}
                  <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={adding.show}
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
                  importing.show();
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
                  messaging.show();
                }}
                data-testid="message-owner-button"
              >
                <ListItemIcon>
                  <MessageIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText>Message {loadedPatient.owner.displayName}</ListItemText>
              </MenuItem>
              {!loadedPatient.owner.portalActive && (
                <MenuItem
                  onClick={() => {
                    setMenuAnchor(null);
                    inviting.show();
                    invite.mutate({ path: { id: loadedPatient.owner.id } });
                  }}
                  data-testid="invite-owner-button"
                >
                  <ListItemIcon>
                    <LinkIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText>Portal invite for {loadedPatient.owner.displayName}</ListItemText>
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
            {usesRecords && (
              <QueryView query={records} loading="Loading records" error="Records could not be loaded.">
                {(loadedRecords) =>
                  tab === 'overview' ? (
                    <PatientOverview
                      petId={petId}
                      records={loadedRecords}
                      appointments={appointments.data ?? (appointments.isError ? [] : undefined)}
                      timeZone={timeZone}
                    />
                  ) : (
                    <PatientRecords records={loadedRecords} />
                  )
                }
              </QueryView>
            )}
            {tab === 'appointments' && (
              <QueryView
                query={appointments}
                loading="Loading appointments"
                error="Appointments could not be loaded."
              >
                {(loadedAppointments) => (
                  <PatientAppointments appointments={loadedAppointments} timeZone={timeZone} />
                )}
              </QueryView>
            )}
            {tab === 'invoices' && <PatientInvoices petId={petId} />}
            {tab === 'files' && <FileGallery scope={{ petId }} canDelete={() => true} />}
            <RecordFormDialog
              kinds={VET_RECORD_KINDS}
              canRefine
              species={loadedPatient.pet.species}
              key={adding.key}
              open={adding.open}
              petId={petId}
              onClose={adding.hide}
            />
            <RecordImportSheet
              key={importing.key}
              open={importing.open}
              petId={petId}
              onClose={importing.hide}
              onImported={(count) => setNotice(count === 1 ? '1 record added' : `${count} records added`)}
            />
            <VetBookingDialog
              key={booking.key}
              open={booking.open}
              patient={loadedPatient}
              onClose={booking.hide}
              onBooked={(appointment) => void navigate(vetPath.appointment(appointment.id))}
            />
            <NewConversationSheet
              key={messaging.key}
              open={messaging.open}
              title={`Message ${loadedPatient.owner.displayName}`}
              pets={[{ id: loadedPatient.pet.id, name: loadedPatient.pet.name }]}
              petId={loadedPatient.pet.id}
              ownerId={loadedPatient.owner.id}
              onClose={messaging.hide}
              onStarted={(started) => void navigate(vetPath.conversation(started.conversation.id))}
            />
            <ClientInviteDialog
              key={inviting.key}
              open={inviting.open}
              ownerName={loadedPatient.owner.displayName}
              link={invite.data ? appUrl(invite.data.path) : null}
              pending={invite.isPending}
              error={invite.error}
              onClose={inviting.hide}
              onCopied={() => {
                inviting.hide();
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
      </QueryView>
    </Box>
  );
}
