import './PetDetailPage.css';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import MoreIcon from '@mui/icons-material/MoreVert';
import { Link as RouterLink, useNavigate, useParams } from 'react-router';
import { errorMessage } from '../../../../api/client';
import { allergiesOf } from '../../../../lib/records';
import type { Pet } from '../../../../api/generated/portal';
import { ConfirmDialog } from '../../../../components/ConfirmDialog';
import { ErrorState } from '../../../../components/ErrorState';
import { useAuth } from '../../../../auth/useAuth';
import { FileGallery } from '../../../../components/FileGallery';
import { LoadingState } from '../../../../components/LoadingState';
import { ObjectHeader } from '../../../../components/ObjectHeader/ObjectHeader';
import type { ObjectFact } from '../../../../components/ObjectHeader/ObjectHeader.types';
import { PetFormDialog } from '../../../../components/PetFormDialog';
import { StatusDot } from '../../../../components/StatusDot';
import { TabBar, useTab } from '../../../../components/TabBar/TabBar';
import type { TabItem } from '../../../../components/TabBar/TabBar.types';
import { toUuid } from '../../../../lib/ids';
import { describeAge, sexLabel } from '../../../../lib/pets';
import { formatCalendarDate } from '../../../../lib/format';
import { speciesLabel } from '../../../../lib/pets';
import { PetAppointments } from './PetAppointments';
import { PetInvoices } from './PetInvoices';
import { PetOverview } from './PetOverview';
import { PetPhotoButton } from '../../../../components/PetPhotoButton';
import { PetRecords } from './PetRecords';
import { useClinicTimeZone } from '../../../../lib/useClinicTimeZone';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  listAppointmentsOptions,
  archivePetMutation,
  getPetOptions,
  listPetRecordsOptions,
  removePetPhotoMutation,
  updatePetMutation,
} from '../../../../api/generated/portal/@tanstack/react-query.gen';
import type { PetTab } from './PetDetailPage.types';

const TABS: readonly TabItem<PetTab>[] = [
  { value: 'overview', label: 'Overview', testId: 'tab-overview' },
  { value: 'records', label: 'Records', testId: 'tab-records' },
  { value: 'appointments', label: 'Appointments', testId: 'tab-appointments' },
  { value: 'invoices', label: 'Invoices', testId: 'tab-invoices' },
  { value: 'files', label: 'Files', testId: 'tab-files' },
];

function factsOf(pet: Pet): ObjectFact[] {
  const age = describeAge(pet.birthDate);
  return [
    {
      label: 'Breed',
      value: (
        <Box component="span" data-testid="pet-breed">
          {pet.breed ?? '—'}
        </Box>
      ),
    },
    { label: 'Sex', value: sexLabel(pet.sex) ?? 'Unknown' },
    {
      label: 'Born',
      value: pet.birthDate ? `${formatCalendarDate(pet.birthDate)}${age ? ` · ${age}` : ''}` : '—',
    },
    { label: 'Neutered', value: pet.neutered ? 'Yes' : 'No' },
    { label: 'Microchip', value: pet.microchip ?? '—' },
  ];
}

export function PetDetailPage() {
  const { clinicSlug = '', petId: petParam = '' } = useParams();
  const petId = toUuid(petParam);
  const path = { id: petId };
  const pet = useQuery(getPetOptions({ path }));
  const records = useQuery(listPetRecordsOptions({ path }));
  const appointments = useQuery(listAppointmentsOptions());
  const timeZone = useClinicTimeZone();
  const updatePet = useMutation(updatePetMutation());
  const archivePet = useMutation(archivePetMutation());
  const removePhoto = useMutation(removePetPhotoMutation());
  const navigate = useNavigate();
  const tab = useTab(TABS);
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const listUrl = `/portal/${clinicSlug}/pets`;
  const usesRecords = tab === 'overview' || tab === 'records';

  async function onArchive() {
    await archivePet.mutateAsync({ path });
    setArchiving(false);
    void navigate(listUrl, { replace: true });
  }

  async function onRemovePhoto() {
    setMenuAnchor(null);
    setPhotoError(null);
    try {
      await removePhoto.mutateAsync({ path });
    } catch (err) {
      setPhotoError(errorMessage(err, 'Remove failed'));
    }
  }

  return (
    <Box component="section" className="pet-detail-page" data-testid="pet-detail-page">
      {pet.isPending && <LoadingState label="Loading pet" />}
      {pet.isError && (
        <ErrorState message="This pet could not be loaded." onRetry={() => void pet.refetch()} />
      )}
      {pet.isSuccess && (
        <>
          <ObjectHeader
            testId="pet-header"
            back={{ to: listUrl, label: 'Pets', testId: 'back-to-pets-link' }}
            avatar={<PetPhotoButton pet={pet.data} scope="pets" onError={setPhotoError} />}
            title={
              <Box component="span" data-testid="pet-detail-name">
                {pet.data.name}
              </Box>
            }
            badges={
              <>
                <Chip label={speciesLabel(pet.data.species)} size="small" variant="outlined" />
                {pet.data.archivedAt && (
                  <StatusDot label="Archived" tone="neutral" testId="pet-archived-chip" />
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
            facts={factsOf(pet.data)}
            actions={
              <>
                <Button variant="outlined" onClick={() => setEditing(true)} data-testid="edit-pet-button">
                  Edit
                </Button>
                <Button
                  variant="contained"
                  component={RouterLink}
                  to={`/portal/${clinicSlug}/appointments/new?petId=${petParam}`}
                  data-testid="book-appointment-button"
                >
                  Book visit
                </Button>
                <IconButton
                  aria-label="More actions"
                  onClick={(event) => setMenuAnchor(event.currentTarget)}
                  data-testid="pet-actions-button"
                >
                  <MoreIcon />
                </IconButton>
              </>
            }
            tabs={<TabBar tabs={TABS} label="Pet sections" />}
          />
          <Menu
            anchorEl={menuAnchor}
            open={menuAnchor !== null}
            onClose={() => setMenuAnchor(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            {pet.data.photoUpdatedAt && (
              <MenuItem onClick={() => void onRemovePhoto()} data-testid="remove-photo-button">
                Remove photo
              </MenuItem>
            )}
            {pet.data.photoUpdatedAt && <Divider />}
            <MenuItem
              onClick={() => {
                setMenuAnchor(null);
                setArchiving(true);
              }}
              data-testid="archive-pet-button"
            >
              <Typography variant="inherit" color="error">
                Archive pet
              </Typography>
            </MenuItem>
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
          {tab === 'overview' && records.isSuccess && <PetOverview petId={petId} records={records.data} />}
          {tab === 'records' && records.isSuccess && <PetRecords petId={petId} records={records.data} />}
          {tab === 'appointments' && appointments.isPending && <LoadingState label="Loading appointments" />}
          {tab === 'appointments' && appointments.isError && (
            <ErrorState
              message="Appointments could not be loaded."
              onRetry={() => void appointments.refetch()}
            />
          )}
          {tab === 'appointments' && appointments.isSuccess && (
            <PetAppointments pet={pet.data} appointments={appointments.data} timeZone={timeZone} />
          )}
          {tab === 'invoices' && <PetInvoices petId={petId} />}
          {tab === 'files' && (
            <FileGallery scope={{ petId }} canDelete={(file) => file.uploadedByUserId === user?.id} />
          )}
          <PetFormDialog
            open={editing}
            pet={pet.data}
            onClose={() => setEditing(false)}
            onSubmit={async (values) => {
              await updatePet.mutateAsync({ path, body: values });
            }}
          />
          <ConfirmDialog
            open={archiving}
            title={`Archive ${pet.data.name}?`}
            confirmLabel="Archive"
            busy={archivePet.isPending}
            onConfirm={onArchive}
            onClose={() => setArchiving(false)}
          />
        </>
      )}
    </Box>
  );
}
