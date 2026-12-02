import { VerifyNotice } from './VerifyNotice';
import ArticlesIcon from '@mui/icons-material/MenuBookOutlined';
import { useAiFeature } from '../../../hooks/useAiFeature';
import './OwnerShell.css';
import { useParams } from 'react-router';
import HomeIcon from '@mui/icons-material/HomeOutlined';
import PetsIcon from '@mui/icons-material/PetsOutlined';
import EventIcon from '@mui/icons-material/EventOutlined';
import ReceiptIcon from '@mui/icons-material/ReceiptLongOutlined';
import AssistantIcon from '@mui/icons-material/AutoAwesomeOutlined';
import AccountIcon from '@mui/icons-material/PersonOutlineOutlined';
import MessagesIcon from '@mui/icons-material/MailOutlineOutlined';
import { AppShell } from '../../../components/layout/AppShell';
import { useQuery } from '@tanstack/react-query';
import {
  getClinicOptions,
  getUnreadConversationCountOptions,
} from '../../../api/generated/@tanstack/react-query.gen';
import { useConversationUpdates } from '../../../realtime/useConversationUpdates';
import { ownerPath } from '../../../app/paths';

export function OwnerShell() {
  const { clinicSlug = '' } = useParams();
  const clinic = useQuery({
    ...getClinicOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  const unread = useQuery(getUnreadConversationCountOptions());
  const assistantOn = useAiFeature('assistant');
  useConversationUpdates();
  return (
    <div className="owner-shell">
      <VerifyNotice />
      <AppShell
        portal="owner"
        title={clinic.data?.name ?? 'Pet Portal'}
        clinic={clinic.data}
        nav={[
          { to: ownerPath.home(clinicSlug), label: 'Home', testId: 'nav-home', icon: <HomeIcon /> },
          { to: ownerPath.pets(clinicSlug), label: 'Pets', testId: 'nav-pets', icon: <PetsIcon /> },
          {
            to: ownerPath.appointments(clinicSlug),
            label: 'Appointments',
            testId: 'nav-appointments',
            icon: <EventIcon />,
          },
          {
            to: ownerPath.messages(clinicSlug),
            label: 'Messages',
            testId: 'nav-messages',
            icon: <MessagesIcon />,
            badge: unread.data?.count,
          },
          {
            to: ownerPath.invoices(clinicSlug),
            label: 'Invoices',
            testId: 'nav-invoices',
            icon: <ReceiptIcon />,
          },
          ...(assistantOn
            ? [
                {
                  to: ownerPath.assistant(clinicSlug),
                  label: 'Assistant',
                  testId: 'nav-assistant',
                  icon: <AssistantIcon />,
                },
              ]
            : []),
          {
            to: ownerPath.articles(clinicSlug),
            label: 'Care articles',
            testId: 'nav-articles',
            icon: <ArticlesIcon />,
          },
          {
            to: ownerPath.account(clinicSlug),
            label: 'Account',
            testId: 'nav-account',
            icon: <AccountIcon />,
          },
        ]}
      />
    </div>
  );
}
