import './AdminShell.css'
import { AppShell } from '../../../components/AppShell'

export function AdminShell() {
  return (
    <div className="admin-shell">
      <AppShell
        portal="admin"
        title="Pet Portal Admin"
        nav={[
          { to: '/admin/clinics', label: 'Clinics', testId: 'nav-clinics' },
          { to: '/admin/knowledge', label: 'Knowledge', testId: 'nav-knowledge' },
          { to: '/admin/analytics', label: 'Analytics', testId: 'nav-analytics' },
        ]}
      />
    </div>
  )
}
