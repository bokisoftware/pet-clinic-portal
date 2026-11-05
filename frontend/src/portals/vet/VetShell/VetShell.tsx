import './VetShell.css';
import { useAuth } from '../../../auth/useAuth';
import ScheduleIcon from '@mui/icons-material/CalendarMonthOutlined';
import PatientsIcon from '@mui/icons-material/PetsOutlined';
import SettingsIcon from '@mui/icons-material/SettingsOutlined';
import TodayIcon from '@mui/icons-material/TodayOutlined';
import BillingIcon from '@mui/icons-material/ReceiptLongOutlined';
import InboxIcon from '@mui/icons-material/InboxOutlined';
import CampaignsIcon from '@mui/icons-material/CampaignOutlined';
import { AppShell } from '../../../components/layout/AppShell';
import { useQuery } from '@tanstack/react-query';
import {
  getClinicOptions,
  getUnreadConversationCountOptions,
} from '../../../api/generated/@tanstack/react-query.gen';
import { useConversationUpdates } from '../../../realtime/useConversationUpdates';
import { vetPath } from '../../../app/paths';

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
          { to: vetPath.today(), label: 'Today', testId: 'nav-today', icon: <TodayIcon /> },
          { to: vetPath.schedule(), label: 'Schedule', testId: 'nav-schedule', icon: <ScheduleIcon /> },
          { to: vetPath.patients(), label: 'Patients', testId: 'nav-patients', icon: <PatientsIcon /> },
          {
            to: vetPath.inbox(),
            label: 'Inbox',
            testId: 'nav-inbox',
            icon: <InboxIcon />,
            badge: unread.data?.count,
          },
          { to: vetPath.billing(), label: 'Billing', testId: 'nav-billing', icon: <BillingIcon /> },
          ...(user?.isManager
            ? [
                {
                  to: vetPath.campaigns(),
                  label: 'Campaigns',
                  testId: 'nav-campaigns',
                  icon: <CampaignsIcon />,
                },
              ]
            : []),
          { to: vetPath.settings(), label: 'Settings', testId: 'nav-settings', icon: <SettingsIcon /> },
        ]}
      />
    </div>
  );
}
