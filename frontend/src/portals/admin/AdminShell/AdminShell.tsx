import './AdminShell.css'
import ClinicsIcon from '@mui/icons-material/LocalHospitalOutlined'
import KnowledgeIcon from '@mui/icons-material/MenuBookOutlined'
import AnalyticsIcon from '@mui/icons-material/InsightsOutlined'
import { AppShell } from '../../../components/AppShell'

export function AdminShell() {
  return (
    <div className="admin-shell">
      <AppShell
        portal="admin"
        title="Pet Portal Admin"
        nav={[
          { to: '/admin/clinics', label: 'Clinics', testId: 'nav-clinics', icon: <ClinicsIcon /> },
          { to: '/admin/knowledge', label: 'Knowledge', testId: 'nav-knowledge', icon: <KnowledgeIcon /> },
          { to: '/admin/analytics', label: 'Analytics', testId: 'nav-analytics', icon: <AnalyticsIcon /> },
        ]}
      />
    </div>
  )
}
