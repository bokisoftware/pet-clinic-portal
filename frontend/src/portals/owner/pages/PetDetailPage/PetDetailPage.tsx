import './PetDetailPage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Link from '@mui/material/Link'
import { Link as RouterLink, useNavigate, useParams } from 'react-router'
import { useArchivePet, usePet, useUpdatePet } from '../../../../api/hooks/usePets'
import { useCreateRecord, usePetRecords } from '../../../../api/hooks/useRecords'
import { ConfirmDialog } from '../../../../components/ConfirmDialog'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'
import { PetFormDialog } from '../../../../components/PetFormDialog'
import { RecordFormDialog } from '../../../../components/RecordFormDialog'
import { RecordTimeline } from '../../../../components/RecordTimeline'
import { PetPhotoPanel } from '../../../../components/PetPhotoPanel'
import { toUuid } from '../../../../lib/ids'
import { describeAge, sexLabel } from '../../../../lib/pets'

const OWNER_RECORD_KINDS = ['weight', 'medication', 'note'] as const

export function PetDetailPage() {
  const { clinicSlug = '', petId: petParam = '' } = useParams()
  const petId = toUuid(petParam)
  const pet = usePet(petId)
  const updatePet = useUpdatePet(petId)
  const archivePet = useArchivePet()
  const navigate = useNavigate()
  const records = usePetRecords(petId)
  const createRecord = useCreateRecord(petId)
  const [editing, setEditing] = useState(false)
  const [archiving, setArchiving] = useState(false)
  const [addingRecord, setAddingRecord] = useState(false)
  const listUrl = `/portal/${clinicSlug}/pets`

  async function onArchive() {
    await archivePet.mutateAsync(petId)
    setArchiving(false)
    void navigate(listUrl, { replace: true })
  }

  return (
    <section className="pet-detail-page" data-testid="pet-detail-page">
      <Link className="back" component={RouterLink} to={listUrl} data-testid="back-to-pets-link">
        ← All pets
      </Link>

      {pet.isPending && <LoadingState label="Loading pet" />}
      {pet.isError && (
        <ErrorState message="This pet could not be loaded." onRetry={() => void pet.refetch()} />
      )}
      {pet.isSuccess && (
        <>
          <div className="header">
            <div className="title">
              <Typography variant="h4" component="h2" data-testid="pet-detail-name">
                {pet.data.name}
              </Typography>
              <Chip label={pet.data.species} size="small" />
              {pet.data.archivedAt && (
                <Chip label="archived" size="small" color="warning" data-testid="pet-archived-chip" />
              )}
            </div>
            <div className="actions">
              <Button variant="outlined" onClick={() => setEditing(true)} data-testid="edit-pet-button">
                Edit
              </Button>
              <Button
                variant="outlined"
                color="error"
                onClick={() => setArchiving(true)}
                data-testid="archive-pet-button"
              >
                Archive
              </Button>
            </div>
          </div>

          <div className="profile">
            <PetPhotoPanel pet={pet.data} scope="pets" canRemove />
            <dl className="facts" data-testid="pet-facts">
              <dt>Breed</dt>
              <dd data-testid="pet-breed">{pet.data.breed ?? '—'}</dd>
              <dt>Sex</dt>
              <dd>{sexLabel(pet.data.sex) ?? 'Unknown'}</dd>
              <dt>Born</dt>
              <dd>
                {pet.data.birthDate
                  ? `${pet.data.birthDate} (${describeAge(pet.data.birthDate) ?? 'unknown age'})`
                  : '—'}
              </dd>
              <dt>Neutered</dt>
              <dd>{pet.data.neutered ? 'yes' : 'no'}</dd>
              <dt>Microchip</dt>
              <dd>{pet.data.microchip ?? '—'}</dd>
            </dl>
          </div>

          <div className="records-header">
            <Typography variant="h5" component="h3">
              Records
            </Typography>
            <div className="actions">
              <Button
                variant="outlined"
                component={RouterLink}
                to={`/portal/${clinicSlug}/appointments/new?petId=${petParam}`}
                data-testid="book-appointment-button"
              >
                Book appointment
              </Button>
              <Button
                variant="contained"
                onClick={() => setAddingRecord(true)}
                data-testid="add-record-button"
              >
                Add record
              </Button>
            </div>
          </div>
          <RecordTimeline
            records={records.data}
            isPending={records.isPending}
            isError={records.isError}
            onRetry={() => void records.refetch()}
          />
          <RecordFormDialog
            kinds={OWNER_RECORD_KINDS}
            open={addingRecord}
            onClose={() => setAddingRecord(false)}
            onSubmit={async (body) => {
              await createRecord.mutateAsync(body)
            }}
          />

          <PetFormDialog
            open={editing}
            pet={pet.data}
            onClose={() => setEditing(false)}
            onSubmit={async (values) => {
              await updatePet.mutateAsync(values)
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
    </section>
  )
}
