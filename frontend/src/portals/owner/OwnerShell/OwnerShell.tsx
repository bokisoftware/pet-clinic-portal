import './OwnerShell.css';
import { useParams } from 'react-router';
import HomeIcon from '@mui/icons-material/HomeOutlined';
import PetsIcon from '@mui/icons-material/PetsOutlined';
import EventIcon from '@mui/icons-material/EventOutlined';
import ReceiptIcon from '@mui/icons-material/ReceiptLongOutlined';
import AssistantIcon from '@mui/icons-material/ChatBubbleOutlineOutlined';
import AccountIcon from '@mui/icons-material/PersonOutlineOutlined';
import MessagesIcon from '@mui/icons-material/MailOutlineOutlined';
import MailIcon from '@mui/icons-material/AlternateEmailOutlined';
import { useConversationUpdates, useUnreadConversations } from '../../../api/hooks/useConversations';
import { useClinic } from '../../../api/hooks/useClinics';
import { useUnreadMail } from '../../../api/hooks/useMailbox';
import { useAuth } from '../../../auth/useAuth';
import { AppShell } from '../../../components/AppShell';

export function OwnerShell() {
  const { clinicSlug = '' } = useParams();
  const clinic = useClinic(clinicSlug);
  const base = `/portal/${clinicSlug}`;
  const unread = useUnreadConversations();
  const { status } = useAuth();
  const unreadMail = useUnreadMail(status === 'authenticated');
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
          { to: '/mail', label: 'Mail', testId: 'nav-mail', icon: <MailIcon />, badge: unreadMail },
          { to: `${base}/invoices`, label: 'Invoices', testId: 'nav-invoices', icon: <ReceiptIcon /> },
          { to: `${base}/assistant`, label: 'Assistant', testId: 'nav-assistant', icon: <AssistantIcon /> },
          { to: `${base}/account`, label: 'Account', testId: 'nav-account', icon: <AccountIcon /> },
        ]}
      />
    </div>
  );
}
