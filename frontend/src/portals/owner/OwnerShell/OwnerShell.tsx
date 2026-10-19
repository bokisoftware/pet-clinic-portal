import './OwnerShell.css'
import { useParams } from 'react-router'
import { useClinic } from '../../../api/hooks/useClinics'
import { AppShell } from '../../../components/AppShell'

export function OwnerShell() {
  const { clinicSlug = '' } = useParams()
  const clinic = useClinic(clinicSlug)
  const base = `/portal/${clinicSlug}`
  return (
    <div className="owner-shell">
      <AppShell
        portal="owner"
        title={clinic.data?.name ?? 'Pet Portal'}
        clinic={clinic.data}
        nav={[
          { to: `${base}/pets`, label: 'Pets', testId: 'nav-pets' },
          { to: `${base}/appointments`, label: 'Appointments', testId: 'nav-appointments' },
          { to: `${base}/assistant`, label: 'Assistant', testId: 'nav-assistant' },
        ]}
      />
    </div>
  )
}
