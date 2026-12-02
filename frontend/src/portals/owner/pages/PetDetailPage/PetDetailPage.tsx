import './PetDetailPage.css';
import { useState } from 'react';
import { useSheet } from '../../../../hooks/useSheet';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import MoreIcon from '@mui/icons-material/MoreVert';
import { Link as RouterLink, useParams } from 'react-router';
import { errorMessage } from '../../../../api/problems';
import { useAuth } from '../../../../auth/useAuth';
import { ObjectHeader } from '../../../../components/ui/ObjectHeader/ObjectHeader';
import { PetFormDialog } from '../../components/PetFormDialog';
import { TabBar } from '../../../../components/ui/TabBar';
import { useTab } from '../../../../components/ui/TabBar/TabBar';
import { toUuid } from '../../../../utils/ids';
import { PetPhotoButton } from '../../../../components/pets/PetPhotoButton';
import { useClinicTimeZone } from '../../../../hooks/useClinicTimeZone';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  listAppointmentsOptions,
  getPetOptions,
  listPetRecordsOptions,
  removePetPhotoMutation,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { PetActionsMenu } from './PetActionsMenu';
import { PetTabContent } from './PetTabContent';
import { PetBadges } from '../../../../components/pets/PetBadges';
import { QueryView } from '../../../../components/ui/QueryView';
import { ownerPath } from '../../../../app/paths';
import type { UseQueryResult } from '@tanstack/react-query';
import type { Appointment, PetRecord, ProblemDetails } from '../../../../api/generated';
import type { TabItem } from '../../../../components/ui/TabBar/TabBar';

const TABS: readonly TabItem<PetTab>[] = [
  { value: 'overview', label: 'Overview', testId: 'tab-overview' },
  { value: 'records', label: 'Records', testId: 'tab-records' },
  { value: 'appointments', label: 'Appointments', testId: 'tab-appointments' },
  { value: 'invoices', label: 'Invoices', testId: 'tab-invoices' },
  { value: 'files', label: 'Files', testId: 'tab-files' },
  { value: 'about', label: 'About', testId: 'tab-about' },
];

export type PetTab = 'overview' | 'records' | 'appointments' | 'invoices' | 'files' | 'about';

export type PetQueries = {
  records: UseQueryResult<PetRecord[], ProblemDetails>;
  appointments: UseQueryResult<Appointment[], ProblemDetails>;
};

export function PetDetailPage() {
  const { clinicSlug = '', petId: petParam = '' } = useParams();
  const petId = toUuid(petParam);
  const path = { id: petId };
  const pet = useQuery(getPetOptions({ path }));
  const records = useQuery(listPetRecordsOptions({ path }));
  const appointments = useQuery(listAppointmentsOptions());
  const timeZone = useClinicTimeZone();
  const removePhoto = useMutation(removePetPhotoMutation());
  const tab = useTab(TABS);
  const { user } = useAuth();
  const editing = useSheet();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const listUrl = ownerPath.pets(clinicSlug);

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
              avatar={<PetPhotoButton pet={loadedPet} canUpload onError={setPhotoError} />}
              title={
                <Box component="span" data-testid="pet-detail-name">
                  {loadedPet.name}
                </Box>
              }
              badges={
                <PetBadges
                  pet={loadedPet}
                  records={records.data}
                  archivedTestId="pet-archived-chip"
                  showSpecies={false}
                />
              }
              actions={
                <>
                  <Button
                    variant="contained"
                    component={RouterLink}
                    to={ownerPath.book(clinicSlug, { petId })}
                    data-testid="book-appointment-button"
                  >
                    Book visit
                  </Button>
                  {loadedPet.photoUpdatedAt && (
                    <IconButton
                      aria-label="More actions"
                      onClick={(event) => setMenuAnchor(event.currentTarget)}
                      data-testid="pet-actions-button"
                    >
                      <MoreIcon />
                    </IconButton>
                  )}
                </>
              }
              tabs={<TabBar tabs={TABS} label="Pet sections" />}
            />
            <PetActionsMenu
              anchor={menuAnchor}
              hasPhoto={Boolean(loadedPet.photoUpdatedAt)}
              onClose={() => setMenuAnchor(null)}
              onRemovePhoto={onRemovePhoto}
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
              onEdit={editing.show}
            />
            <PetFormDialog key={editing.key} open={editing.open} pet={loadedPet} onClose={editing.hide} />
          </>
        )}
      </QueryView>
    </Box>
  );
}
