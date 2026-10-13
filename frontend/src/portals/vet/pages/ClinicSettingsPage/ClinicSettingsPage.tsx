import './ClinicSettingsPage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Alert from '@mui/material/Alert'
import { refreshSession } from '../../../../api/client'
import { useUpdateClinic } from '../../../../api/hooks/useAdmin'
import { useClinic } from '../../../../api/hooks/useClinics'
import { useAuth } from '../../../../auth/useAuth'
import { ClinicFormDialog } from '../../../../components/ClinicFormDialog'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const

// /clinic/settings: name, address, hours and the portal name; shows the owner-portal link to hand out (ADR 0009).
export function ClinicSettingsPage() {
  const { user } = useAuth()
  const clinic = useClinic(user?.clinicSlug ?? undefined)
  const update = useUpdateClinic()
  const [editing, setEditing] = useState(false)
  const [copied, setCopied] = useState(false)
  const portalUrl = clinic.data ? `${window.location.origin}/portal/${clinic.data.slug}` : ''

  async function copy() {
    await navigator.clipboard.writeText(portalUrl)
    setCopied(true)
  }

  return (
    <section className="clinic-settings-page" data-testid="clinic-settings-page">
      <div className="header">
        <Typography variant="h4" component="h2">
          Clinic settings
        </Typography>
        <Button
          variant="contained"
          onClick={() => setEditing(true)}
          disabled={!clinic.data}
          data-testid="edit-clinic-button"
        >
          Edit
        </Button>
      </div>
      {clinic.isPending && <LoadingState label="Loading clinic" />}
      {clinic.isError && (
        <ErrorState message="The clinic could not be loaded." onRetry={() => void clinic.refetch()} />
      )}
      {clinic.data && (
        <>
          <div className="portal">
            <Typography variant="h6" component="h3">
              Pet owner portal
            </Typography>
            <Typography className="muted" variant="body2">
              Give this link to your clients. Changing the portal name below changes the link.
            </Typography>
            <div className="link-row">
              <TextField
                value={portalUrl}
                fullWidth
                size="small"
                slotProps={{ htmlInput: { readOnly: true, 'data-testid': 'portal-link' } }}
              />
              <Button variant="outlined" onClick={() => void copy()} data-testid="copy-portal-link-button">
                Copy
              </Button>
            </div>
            {copied && (
              <Alert severity="success" onClose={() => setCopied(false)}>
                Link copied.
              </Alert>
            )}
          </div>
          <dl className="facts">
            <dt>Name</dt>
            <dd data-testid="clinic-name">{clinic.data.name}</dd>
            <dt>Portal name</dt>
            <dd data-testid="clinic-slug">{clinic.data.slug}</dd>
            <dt>Address</dt>
            <dd data-testid="clinic-address">{clinic.data.address}</dd>
            <dt>Time zone</dt>
            <dd>{clinic.data.timezone}</dd>
            <dt>Hours</dt>
            <dd className="hours">
              {DAYS.map((d) => {
                const h = clinic.data.openingHours[d]
                return (
                  <span key={d} className="hour">
                    <span className="day">{d}</span> {h ? `${h.open}–${h.close}` : 'closed'}
                  </span>
                )
              })}
            </dd>
          </dl>
          <ClinicFormDialog
            open={editing}
            clinic={clinic.data}
            allowSlug
            onClose={() => setEditing(false)}
            onSubmit={async (body) => {
              await update.mutateAsync({ id: clinic.data.id, body })
              // A renamed portal changes the slug in the session; refresh so the page and shell follow it.
              await refreshSession()
            }}
          />
        </>
      )}
    </section>
  )
}
