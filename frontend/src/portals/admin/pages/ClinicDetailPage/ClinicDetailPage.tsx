import './ClinicDetailPage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Link from '@mui/material/Link'
import { Link as RouterLink, useParams } from 'react-router'
import { useAdminClinics, useDeactivateClinic, useUpdateClinic } from '../../../../api/hooks/useAdmin'
import { ClinicFormDialog } from '../../../../components/ClinicFormDialog'
import { ConfirmDialog } from '../../../../components/ConfirmDialog'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'
import { PatientsTable } from './PatientsTable'
import { StaffTable } from './StaffTable'

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const

export function ClinicDetailPage() {
  const { clinicId = '' } = useParams()
  const clinics = useAdminClinics()
  const update = useUpdateClinic()
  const deactivate = useDeactivateClinic()
  const [editing, setEditing] = useState(false)
  const [deactivating, setDeactivating] = useState(false)
  const clinic = clinics.data?.find((c) => c.id === clinicId)

  return (
    <section className="clinic-detail-page" data-testid="clinic-detail-page">
      <Link className="back" component={RouterLink} to="/admin/clinics" data-testid="back-to-clinics-link">
        ← Clinics
      </Link>
      {clinics.isPending && <LoadingState label="Loading clinic" />}
      {clinics.isError && (
        <ErrorState message="The clinic could not be loaded." onRetry={() => void clinics.refetch()} />
      )}
      {clinics.isSuccess && !clinic && <ErrorState message="No clinic with this id." />}
      {clinic && (
        <>
          <div className="header">
            <div className="title">
              <Typography variant="h4" component="h2" data-testid="clinic-name">
                {clinic.name}
              </Typography>
              <Chip
                label={clinic.isActive ? 'active' : 'inactive'}
                size="small"
                color={clinic.isActive ? 'success' : 'default'}
                data-testid="clinic-status"
              />
            </div>
            <div className="actions">
              <Button variant="outlined" onClick={() => setEditing(true)} data-testid="edit-clinic-button">
                Edit
              </Button>
              {clinic.isActive && (
                <Button
                  variant="outlined"
                  color="error"
                  onClick={() => setDeactivating(true)}
                  data-testid="deactivate-clinic-button"
                >
                  Deactivate
                </Button>
              )}
            </div>
          </div>
          <dl className="facts">
            <dt>Slug</dt>
            <dd>{clinic.slug}</dd>
            <dt>Address</dt>
            <dd data-testid="clinic-address">{clinic.address}</dd>
            <dt>Time zone</dt>
            <dd>{clinic.timezone}</dd>
            <dt>Hours</dt>
            <dd className="hours" data-testid="clinic-hours">
              {DAYS.map((d) => {
                const h = clinic.openingHours[d]
                return (
                  <span key={d} className="hour">
                    <span className="day">{d}</span> {h ? `${h.open}–${h.close}` : 'closed'}
                  </span>
                )
              })}
            </dd>
          </dl>

          <StaffTable clinic={clinic} />
          <PatientsTable clinicId={clinic.id} />

          <ClinicFormDialog
            open={editing}
            clinic={clinic}
            onClose={() => setEditing(false)}
            onSubmit={async (body) => {
              const { slug: _slug, ...rest } = body
              await update.mutateAsync({ id: clinic.id, body: rest })
            }}
          />
          <ConfirmDialog
            open={deactivating}
            title={`Deactivate ${clinic.name}?`}
            message="Staff and owners are deactivated and open appointments are cancelled. This cannot be undone from the portal."
            confirmLabel="Deactivate clinic"
            busy={deactivate.isPending}
            onConfirm={() => void deactivate.mutateAsync(clinic.id).then(() => setDeactivating(false))}
            onClose={() => setDeactivating(false)}
          />
        </>
      )}
    </section>
  )
}
