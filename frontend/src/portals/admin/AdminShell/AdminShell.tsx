import './AdminShell.css';
import ClinicsIcon from '@mui/icons-material/LocalHospitalOutlined';
import OverviewIcon from '@mui/icons-material/DashboardOutlined';
import KnowledgeIcon from '@mui/icons-material/MenuBookOutlined';
import AnalyticsIcon from '@mui/icons-material/InsightsOutlined';
import CampaignsIcon from '@mui/icons-material/CampaignOutlined';
import AdministratorsIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import { AppShell } from '../../../components/AppShell';

export function AdminShell() {
  return (
    <div className="admin-shell">
      <AppShell
        portal="admin"
        title="Pet Portal Admin"
        nav={[
          { to: '/admin/overview', label: 'Overview', testId: 'nav-overview', icon: <OverviewIcon /> },
          { to: '/admin/clinics', label: 'Clinics', testId: 'nav-clinics', icon: <ClinicsIcon /> },
          { to: '/admin/knowledge', label: 'Knowledge', testId: 'nav-knowledge', icon: <KnowledgeIcon /> },
          { to: '/admin/analytics', label: 'Analytics', testId: 'nav-analytics', icon: <AnalyticsIcon /> },
          { to: '/admin/campaigns', label: 'Campaigns', testId: 'nav-campaigns', icon: <CampaignsIcon /> },
          {
            to: '/admin/administrators',
            label: 'Administrators',
            testId: 'nav-administrators',
            icon: <AdministratorsIcon />,
          },
        ]}
      />
    </div>
  );
}
