import './VetShell.css';
import { useClinic } from '../../../api/hooks/useClinics';
import { useAuth } from '../../../auth/useAuth';
import ScheduleIcon from '@mui/icons-material/CalendarMonthOutlined';
import PatientsIcon from '@mui/icons-material/PetsOutlined';
import SettingsIcon from '@mui/icons-material/SettingsOutlined';
import TodayIcon from '@mui/icons-material/TodayOutlined';
import BillingIcon from '@mui/icons-material/ReceiptLongOutlined';
import InboxIcon from '@mui/icons-material/InboxOutlined';
import CampaignsIcon from '@mui/icons-material/CampaignOutlined';
import MailIcon from '@mui/icons-material/AlternateEmailOutlined';
import { useConversationUpdates, useUnreadConversations } from '../../../api/hooks/useConversations';
import { useUnreadMail } from '../../../api/hooks/useMailbox';
import { AppShell } from '../../../components/AppShell';

export function VetShell() {
  const { user, status } = useAuth();
  const unreadMail = useUnreadMail(status === 'authenticated');
  const clinic = useClinic(user?.clinicSlug ?? undefined);
  const unread = useUnreadConversations();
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
          { to: '/mail', label: 'Mail', testId: 'nav-mail', icon: <MailIcon />, badge: unreadMail },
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
