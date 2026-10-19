import './VetShell.css'
import { useClinic } from '../../../api/hooks/useClinics'
import { useAuth } from '../../../auth/useAuth'
import { AppShell } from '../../../components/AppShell'

// Staff portal at /clinic/*: the clinic comes from the session, never from the URL (ADR 0009).
export function VetShell() {
  const { user } = useAuth()
  const clinic = useClinic(user?.clinicSlug ?? undefined)
  return (
    <div className="vet-shell">
      <AppShell
        portal="vet"
        title={clinic.data?.name ?? 'Pet Portal'}
        clinic={clinic.data}
        nav={[
          { to: '/clinic/schedule', label: 'Schedule', testId: 'nav-schedule' },
          { to: '/clinic/patients', label: 'Patients', testId: 'nav-patients' },
          { to: '/clinic/settings', label: 'Settings', testId: 'nav-settings' },
        ]}
      />
    </div>
  )
}
