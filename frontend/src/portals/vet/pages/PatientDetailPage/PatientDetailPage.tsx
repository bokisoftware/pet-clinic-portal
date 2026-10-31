import './PatientDetailPage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import Link from '@mui/material/Link'
import Button from '@mui/material/Button'
import { Link as RouterLink, useParams } from 'react-router'
import { usePatient, usePatientSynopsis } from '../../../../api/hooks/usePatients'
import { useCreateRecord, usePetRecords } from '../../../../api/hooks/useRecords'
import { ErrorState } from '../../../../components/ErrorState'
import { HistorySummary } from '../../../../components/HistorySummary'
import { LoadingState } from '../../../../components/LoadingState'
import { PetPhotoPanel } from '../../../../components/PetPhotoPanel'
import { RecordTimeline } from '../../../../components/RecordTimeline'
import { RecordFormDialog } from '../../../../components/RecordFormDialog'
import { toUuid } from '../../../../lib/ids'
import { describeAge, sexLabel } from '../../../../lib/pets'

const VET_RECORD_KINDS = ['vaccination', 'visit', 'weight', 'medication', 'note'] as const

export function PatientDetailPage() {
  const { petId: petParam = '' } = useParams()
  const petId = toUuid(petParam)
  const patient = usePatient(petId)
  const records = usePetRecords(petId)
  const synopsis = usePatientSynopsis(petId)
  const createRecord = useCreateRecord(petId)
  const [adding, setAdding] = useState(false)

  return (
    <section className="patient-detail-page" data-testid="patient-detail-page">
      <Link
        className="back"
        component={RouterLink}
        to={`/clinic/patients`}
        data-testid="back-to-patients-link"
      >
        ← Patients
      </Link>
      {patient.isPending && <LoadingState label="Loading patient" />}
      {patient.isError && (
        <ErrorState message="This patient could not be loaded." onRetry={() => void patient.refetch()} />
      )}
      {patient.isSuccess && (
        <>
          <div className="header">
            <div className="title">
              <Typography variant="h4" component="h2" data-testid="patient-name">
                {patient.data.pet.name}
              </Typography>
              <Chip label={patient.data.pet.species} size="small" />
              {patient.data.pet.archivedAt && <Chip label="archived" size="small" color="warning" />}
            </div>
            <Button variant="contained" onClick={() => setAdding(true)} data-testid="add-record-button">
              Add record
            </Button>
          </div>
          <div className="profile">
            <PetPhotoPanel pet={patient.data.pet} scope="patients" canRemove={false} />
            <dl className="facts" data-testid="patient-facts">
              <dt>Owner</dt>
              <dd data-testid="patient-owner">
                {patient.data.owner.displayName} · {patient.data.owner.email} · {patient.data.owner.phone}
              </dd>
              <dt>Breed</dt>
              <dd>{patient.data.pet.breed ?? '—'}</dd>
              <dt>Sex</dt>
              <dd>{sexLabel(patient.data.pet.sex) ?? 'Unknown'}</dd>
              <dt>Born</dt>
              <dd>
                {patient.data.pet.birthDate
                  ? `${patient.data.pet.birthDate} (${describeAge(patient.data.pet.birthDate) ?? 'unknown age'})`
                  : '—'}
              </dd>
              <dt>Neutered</dt>
              <dd>{patient.data.pet.neutered ? 'yes' : 'no'}</dd>
              <dt>Microchip</dt>
              <dd>{patient.data.pet.microchip ?? '—'}</dd>
            </dl>
          </div>
          <HistorySummary
            lines={synopsis.data?.lines}
            isPending={synopsis.isPending}
            isError={synopsis.isError}
            onRetry={() => void synopsis.refetch()}
          />
          <Typography variant="h5" component="h3">
            Records
          </Typography>
          <RecordTimeline
            records={records.data}
            isPending={records.isPending}
            isError={records.isError}
            onRetry={() => void records.refetch()}
          />
          <RecordFormDialog
            kinds={VET_RECORD_KINDS}
            open={adding}
            onClose={() => setAdding(false)}
            onSubmit={async (body) => {
              await createRecord.mutateAsync(body)
            }}
          />
        </>
      )}
    </section>
  )
}
