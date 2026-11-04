import './OwnerShell.css';
import { useParams } from 'react-router';
import HomeIcon from '@mui/icons-material/HomeOutlined';
import PetsIcon from '@mui/icons-material/PetsOutlined';
import EventIcon from '@mui/icons-material/EventOutlined';
import ReceiptIcon from '@mui/icons-material/ReceiptLongOutlined';
import AssistantIcon from '@mui/icons-material/ChatBubbleOutlineOutlined';
import AccountIcon from '@mui/icons-material/PersonOutlineOutlined';
import MessagesIcon from '@mui/icons-material/MailOutlineOutlined';
import { AppShell } from '../../../components/AppShell';
import { useQuery } from '@tanstack/react-query';
import {
  getClinicOptions,
  getUnreadConversationCountOptions,
} from '../../../api/generated/portal/@tanstack/react-query.gen';
import { useConversationUpdates } from '../../../realtime/useConversationUpdates';

export function OwnerShell() {
  const { clinicSlug = '' } = useParams();
  const clinic = useQuery({
    ...getClinicOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  const base = `/portal/${clinicSlug}`;
  const unread = useQuery(getUnreadConversationCountOptions());
  useConversationUpdates();
  return (
    <div className="owner-shell">
      <AppShell
        portal="owner"
        title={clinic.data?.name ?? 'Pet Portal'}
        clinic={clinic.data}
        nav={[
          { to: `${base}/home`, label: 'Home', testId: 'nav-home', icon: <HomeIcon /> },
          { to: `${base}/pets`, label: 'Pets', testId: 'nav-pets', icon: <PetsIcon /> },
          {
            to: `${base}/appointments`,
            label: 'Appointments',
            testId: 'nav-appointments',
            icon: <EventIcon />,
          },
          {
            to: `${base}/messages`,
            label: 'Messages',
            testId: 'nav-messages',
            icon: <MessagesIcon />,
            badge: unread.data?.count,
          },
          { to: `${base}/invoices`, label: 'Invoices', testId: 'nav-invoices', icon: <ReceiptIcon /> },
          { to: `${base}/assistant`, label: 'Assistant', testId: 'nav-assistant', icon: <AssistantIcon /> },
          { to: `${base}/account`, label: 'Account', testId: 'nav-account', icon: <AccountIcon /> },
        ]}
      />
    </div>
  );
}
