import './TodayPage.css';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import TodayIcon from '@mui/icons-material/EventAvailableOutlined';
import InboxIcon from '@mui/icons-material/MarkEmailUnreadOutlined';
import RequestsIcon from '@mui/icons-material/PendingActionsOutlined';
import InvoiceIcon from '@mui/icons-material/ReceiptLongOutlined';
import { Link as RouterLink } from 'react-router';
import { vetPath } from '../../../../app/paths';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { QueryView } from '../../../../components/ui/QueryView';
import { SettingsSection } from '../../../../components/ui/SettingsSection';
import { formatTime } from '../../../../lib/format';
import { DraftInvoices } from './DraftInvoices';
import { NoShowsSection } from './NoShowsSection';
import { RequestsSection } from './RequestsSection';
import { TodayAppointmentRow } from './TodayAppointmentRow';
import { daySummary, greetingFor, longDate } from './TodayPage.helpers';
import { useToday } from './TodayPage.hooks';
import { TodayStats } from './TodayStats';

export function TodayPage() {
  const day = useToday();
  const { timeZone, mine, todays } = day;
  const summary = daySummary(todays.length, day.next ? formatTime(day.next.startsAt, timeZone) : undefined);

  return (
    <Stack className="today-page" data-testid="today-page">
      <PageHeader
        title={greetingFor(day.now, timeZone, day.name)}
        actions={
          <Button component={RouterLink} to={vetPath.schedule()} variant="outlined">
            Open calendar
          </Button>
        }
      >
        <Typography variant="body1" className="lead" data-testid="today-lead">
          {longDate(day.now, timeZone)}. {summary}
        </Typography>
      </PageHeader>
      <TodayStats
        stats={[
          {
            id: 'today',
            label: 'Appointments today',
            value: mine.data ? todays.length : undefined,
            to: vetPath.schedule(),
            icon: <TodayIcon />,
          },
          {
            id: 'requests',
            label: 'Waiting for confirmation',
            value: day.pending?.length,
            to: vetPath.schedule(),
            icon: <RequestsIcon />,
          },
          {
            id: 'messages',
            label: 'Unread messages',
            value: day.unread,
            to: vetPath.inbox(),
            icon: <InboxIcon />,
          },
          {
            id: 'drafts',
            label: 'Invoices to issue',
            value: day.drafts,
            to: vetPath.billing('draft'),
            icon: <InvoiceIcon />,
          },
        ]}
      />
      <Stack direction="row" className="columns">
        <Stack className="main">
          <SettingsSection id="my-day" title="Your day">
            <QueryView
              query={mine}
              loading="Loading your day"
              error="Your day could not be loaded."
              isEmpty={() => todays.length === 0}
              empty={<EmptyState message="Nothing booked today" />}
            >
              {() => (
                <List disablePadding className="list" data-testid="today-list">
                  {todays.map((appointment) => (
                    <TodayAppointmentRow key={appointment.id} appointment={appointment} timeZone={timeZone} />
                  ))}
                </List>
              )}
            </QueryView>
          </SettingsSection>
          <RequestsSection
            pending={day.pending}
            timeZone={timeZone}
            confirming={day.confirm.isPending}
            onConfirm={(id) => day.confirm.mutate({ path: { id } })}
          />
        </Stack>
        <Stack className="side">
          {day.risksOn && <NoShowsSection risky={day.risky} timeZone={timeZone} />}
          <SettingsSection id="drafts" title="Invoices to issue">
            <DraftInvoices />
          </SettingsSection>
        </Stack>
      </Stack>
    </Stack>
  );
}
