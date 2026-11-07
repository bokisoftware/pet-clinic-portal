import './PetDetailPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import { useState } from 'react';
import { useSheet } from '../../../../lib/useSheet';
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
import { errorMessage } from '../../../../api/problems';
import { allergiesOf } from '../../../../lib/records';
import type { Pet } from '../../../../api/generated';
import { ConfirmDialog } from '../../../../components/ui/ConfirmDialog';
import { useAuth } from '../../../../auth/useAuth';
import { FileGallery } from '../../../../components/files/FileGallery';
import { ObjectHeader } from '../../../../components/ui/ObjectHeader/ObjectHeader';
import type { ObjectFact } from '../../../../components/ui/ObjectHeader/ObjectHeader.types';
import { PetFormDialog } from '../../components/PetFormDialog';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { TabBar } from '../../../../components/ui/TabBar';
import { useTab } from '../../../../components/ui/TabBar/TabBar.hooks';
import { toUuid } from '../../../../lib/ids';
import { describeAge, sexLabel, speciesLabel } from '../../../../lib/pets';
import { formatCalendarDate } from '../../../../lib/format';
import { PetAppointments } from './PetAppointments';
import { PetInvoices } from './PetInvoices';
import { PetOverview } from './PetOverview';
import { PetPhotoButton } from '../../../../components/pets/PetPhotoButton';
import { PetRecords } from './PetRecords';
import { useClinicTimeZone } from '../../../../lib/useClinicTimeZone';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  listAppointmentsOptions,
  archivePetMutation,
  getPetOptions,
  listPetRecordsOptions,
  removePetPhotoMutation,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { TABS } from './PetDetailPage.constants';
import { ownerPath } from '../../../../app/paths';

export function PetDetailPage() {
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

  const { clinicSlug = '', petId: petParam = '' } = useParams();
  const petId = toUuid(petParam);
  const path = { id: petId };
  const pet = useQuery(getPetOptions({ path }));
  const records = useQuery(listPetRecordsOptions({ path }));
  const appointments = useQuery(listAppointmentsOptions());
  const timeZone = useClinicTimeZone();
  const archivePet = useMutation(archivePetMutation());
  const removePhoto = useMutation(removePetPhotoMutation());
  const navigate = useNavigate();
  const tab = useTab(TABS);
  const { user } = useAuth();
  const editing = useSheet();
  const [archiving, setArchiving] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const listUrl = ownerPath.pets(clinicSlug);
  const usesRecords = tab === 'overview' || tab === 'records';

  function onArchive() {
    archivePet.mutate({ path }, { onSuccess: () => void navigate(listUrl, { replace: true }) });
  }

  function closeArchive() {
    setArchiving(false);
    archivePet.reset();
  }

  function onRemovePhoto() {
    setMenuAnchor(null);
    setPhotoError(null);
    removePhoto.mutate({ path }, { onError: (error) => setPhotoError(errorMessage(error, 'Remove failed')) });
  }

  return (
    <Box component="section" className="pet-detail-page" data-testid="pet-detail-page">
      <QueryView query={pet} loading="Loading pet" error="This pet could not be loaded.">
        {(loadedPet) => (
          <>
            <ObjectHeader
              testId="pet-header"
              back={{ to: listUrl, label: 'Pets', testId: 'back-to-pets-link' }}
              avatar={<PetPhotoButton pet={loadedPet} scope="pets" onError={setPhotoError} />}
              title={
                <Box component="span" data-testid="pet-detail-name">
                  {loadedPet.name}
                </Box>
              }
              badges={
                <>
                  <Chip label={speciesLabel(loadedPet.species)} size="small" variant="outlined" />
                  {loadedPet.archivedAt && (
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
              facts={factsOf(loadedPet)}
              actions={
                <>
                  <Button variant="outlined" onClick={editing.show} data-testid="edit-pet-button">
                    Edit
                  </Button>
                  <Button
                    variant="contained"
                    component={RouterLink}
                    to={ownerPath.book(clinicSlug, { petId })}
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
              {loadedPet.photoUpdatedAt && (
                <MenuItem onClick={onRemovePhoto} data-testid="remove-photo-button">
                  Remove photo
                </MenuItem>
              )}
              {loadedPet.photoUpdatedAt && <Divider />}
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
            {usesRecords && (
              <QueryView query={records} loading="Loading records" error="Records could not be loaded.">
                {(loadedRecords) =>
                  tab === 'overview' ? (
                    <PetOverview petId={petId} records={loadedRecords} />
                  ) : (
                    <PetRecords petId={petId} records={loadedRecords} />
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
                  <PetAppointments pet={loadedPet} appointments={loadedAppointments} timeZone={timeZone} />
                )}
              </QueryView>
            )}
            {tab === 'invoices' && <PetInvoices petId={petId} />}
            {tab === 'files' && (
              <FileGallery scope={{ petId }} canDelete={(file) => file.uploadedByUserId === user?.id} />
            )}
            <PetFormDialog key={editing.key} open={editing.open} pet={loadedPet} onClose={editing.hide} />
            <ConfirmDialog
              open={archiving}
              title={`Archive ${loadedPet.name}?`}
              confirmLabel="Archive"
              busy={archivePet.isPending}
              error={archivePet.error}
              onConfirm={onArchive}
              onClose={closeArchive}
            />
          </>
        )}
      </QueryView>
    </Box>
  );
}
