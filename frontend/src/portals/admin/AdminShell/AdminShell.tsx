import './AdminShell.css';
import ClinicsIcon from '@mui/icons-material/LocalHospitalOutlined';
import OverviewIcon from '@mui/icons-material/DashboardOutlined';
import KnowledgeIcon from '@mui/icons-material/MenuBookOutlined';
import AnalyticsIcon from '@mui/icons-material/InsightsOutlined';
import CampaignsIcon from '@mui/icons-material/CampaignOutlined';
import AdministratorsIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import SettingsIcon from '@mui/icons-material/SettingsOutlined';
import { AppShell } from '../../../components/layout/AppShell';
import { adminPath } from '../../../app/paths';

export function AdminShell() {
  return (
    <div className="admin-shell">
      <AppShell
        portal="admin"
        title="Pet Portal Admin"
        nav={[
          { to: adminPath.overview(), label: 'Overview', testId: 'nav-overview', icon: <OverviewIcon /> },
          { to: adminPath.clinics(), label: 'Clinics', testId: 'nav-clinics', icon: <ClinicsIcon /> },
          { to: adminPath.knowledge(), label: 'Knowledge', testId: 'nav-knowledge', icon: <KnowledgeIcon /> },
          { to: adminPath.analytics(), label: 'Analytics', testId: 'nav-analytics', icon: <AnalyticsIcon /> },
          { to: adminPath.campaigns(), label: 'Campaigns', testId: 'nav-campaigns', icon: <CampaignsIcon /> },
          {
            to: adminPath.administrators(),
            label: 'Administrators',
            testId: 'nav-administrators',
            icon: <AdministratorsIcon />,
          },
          { to: adminPath.settings(), label: 'Settings', testId: 'nav-settings', icon: <SettingsIcon /> },
        ]}
      />
    </div>
  );
}
