import './PetDetailPage.css';
import { useState } from 'react';
import { useSheet } from '../../../../lib/useSheet';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import MoreIcon from '@mui/icons-material/MoreVert';
import { Link as RouterLink, useNavigate, useParams } from 'react-router';
import { errorMessage } from '../../../../api/problems';
import { ConfirmDialog } from '../../../../components/ui/ConfirmDialog';
import { useAuth } from '../../../../auth/useAuth';
import { ObjectHeader } from '../../../../components/ui/ObjectHeader/ObjectHeader';
import { PetFormDialog } from '../../components/PetFormDialog';
import { TabBar } from '../../../../components/ui/TabBar';
import { useTab } from '../../../../components/ui/TabBar/TabBar.hooks';
import { toUuid } from '../../../../lib/ids';
import { PetPhotoButton } from '../../../../components/pets/PetPhotoButton';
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
import { petSummary } from '../../../../lib/pets';
import { petFacts } from './PetDetailPage.helpers';
import { PetActionsMenu } from './PetActionsMenu';
import { PetTabContent } from './PetTabContent';
import { PetBadges } from '../../../../components/pets/PetBadges';
import { QueryView } from '../../../../components/ui/QueryView';
import { ownerPath } from '../../../../app/paths';

export function PetDetailPage() {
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
              badges={<PetBadges pet={loadedPet} records={records.data} archivedTestId="pet-archived-chip" />}
              summary={petSummary(loadedPet)}
              facts={petFacts(loadedPet)}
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
            <PetActionsMenu
              anchor={menuAnchor}
              hasPhoto={Boolean(loadedPet.photoUpdatedAt)}
              onClose={() => setMenuAnchor(null)}
              onRemovePhoto={onRemovePhoto}
              onArchive={() => setArchiving(true)}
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
            <PetTabContent
              tab={tab}
              pet={loadedPet}
              queries={{ records, appointments }}
              timeZone={timeZone}
              userId={user?.id}
            />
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
