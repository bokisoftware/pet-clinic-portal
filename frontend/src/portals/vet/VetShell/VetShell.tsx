import './VetShell.css';
import { useAuth } from '../../../auth/useAuth';
import ScheduleIcon from '@mui/icons-material/CalendarMonthOutlined';
import PatientsIcon from '@mui/icons-material/PetsOutlined';
import SettingsIcon from '@mui/icons-material/SettingsOutlined';
import TodayIcon from '@mui/icons-material/TodayOutlined';
import BillingIcon from '@mui/icons-material/ReceiptLongOutlined';
import InboxIcon from '@mui/icons-material/InboxOutlined';
import CampaignsIcon from '@mui/icons-material/CampaignOutlined';
import { AppShell } from '../../../components/AppShell';
import { useQuery } from '@tanstack/react-query';
import {
  getClinicOptions,
  getUnreadConversationCountOptions,
} from '../../../api/generated/portal/@tanstack/react-query.gen';
import { useConversationUpdates } from '../../../realtime/useConversationUpdates';

export function VetShell() {
  const { user } = useAuth();
  const clinicSlug = user?.clinicSlug ?? '';
  const clinic = useQuery({
    ...getClinicOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  const unread = useQuery(getUnreadConversationCountOptions());
  useConversationUpdates();
  return (
    <div className="vet-shell">
      <AppShell
        portal="vet"
        title={clinic.data?.name ?? 'Pet Portal'}
        clinic={clinic.data}
        nav={[
          { to: '/clinic/today', label: 'Today', testId: 'nav-today', icon: <TodayIcon /> },
          { to: '/clinic/schedule', label: 'Schedule', testId: 'nav-schedule', icon: <ScheduleIcon /> },
          { to: '/clinic/patients', label: 'Patients', testId: 'nav-patients', icon: <PatientsIcon /> },
          {
            to: '/clinic/inbox',
            label: 'Inbox',
            testId: 'nav-inbox',
            icon: <InboxIcon />,
            badge: unread.data?.count,
          },
          { to: '/clinic/billing', label: 'Billing', testId: 'nav-billing', icon: <BillingIcon /> },
          ...(user?.isManager
            ? [
                {
                  to: '/clinic/campaigns',
                  label: 'Campaigns',
                  testId: 'nav-campaigns',
                  icon: <CampaignsIcon />,
                },
              ]
            : []),
          { to: '/clinic/settings', label: 'Settings', testId: 'nav-settings', icon: <SettingsIcon /> },
        ]}
      />
    </div>
  );
}
