import './VetShell.css'
import { useParams } from 'react-router'
import { useClinic } from '../../../api/hooks/useClinics'
import { AppShell } from '../../../components/AppShell'

export function VetShell() {
  const { clinicSlug = '' } = useParams()
  const clinic = useClinic(clinicSlug)
  const base = `/c/${clinicSlug}/vet`
  return (
    <div className="vet-shell">
      <AppShell
        portal="vet"
        title={clinic.data?.name ?? 'Pet Portal'}
        nav={[
          { to: `${base}/schedule`, label: 'Schedule', testId: 'nav-schedule' },
          { to: `${base}/patients`, label: 'Patients', testId: 'nav-patients' },
        ]}
      />
    </div>
  )
}
