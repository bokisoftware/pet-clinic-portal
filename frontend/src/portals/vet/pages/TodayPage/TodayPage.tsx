import './TodayPage.css';
import List from '@mui/material/List';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import TodayIcon from '@mui/icons-material/EventAvailableOutlined';
import InboxIcon from '@mui/icons-material/MarkEmailUnreadOutlined';
import RequestsIcon from '@mui/icons-material/PendingActionsOutlined';
import InvoiceIcon from '@mui/icons-material/ReceiptLongOutlined';
import { vetPath } from '../../../../app/paths';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { QueryView } from '../../../../components/ui/QueryView';
import { SettingsSection } from '../../../../components/ui/SettingsSection';
import { NoShowsSection } from './NoShowsSection';
import { RequestsSection } from './RequestsSection';
import { TodayAppointmentRow } from './TodayAppointmentRow';
import { useToday } from './TodayPage.hooks';
import { TodayStats } from './TodayStats';
import type { Appointment, AppointmentRisk } from '../../../../api/generated';
import { dateTimeFormat, displayZone } from '../../../../utils/regional';

export const REQUESTS_SHOWN = 4;

const RISKY_SHOWN = 3;

function longDate(now: number, timeZone: string | undefined): string {
  return dateTimeFormat({
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: displayZone(timeZone),
  }).format(new Date(now));
}

export function startOfDay(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

export function riskiest(
  upcoming: Appointment[],
  risks: Map<string, AppointmentRisk> | undefined,
): RiskyAppointment[] {
  const risky: RiskyAppointment[] = [];
  for (const appointment of upcoming) {
    const risk = risks?.get(appointment.id);
    if (risk && risk.level !== 'low') risky.push({ appointment, risk });
  }
  return risky
    .sort((first, second) => second.risk.probability - first.risk.probability)
    .slice(0, RISKY_SHOWN);
}

export type RiskyAppointment = { appointment: Appointment; risk: AppointmentRisk };

export function TodayPage() {
  const day = useToday();
  const { timeZone, mine, todays } = day;

  return (
    <Stack className="today-page" data-testid="today-page">
      <PageHeader title="Today">
        <Typography variant="body1" className="lead" data-testid="today-lead">
          {longDate(day.now, timeZone)}
        </Typography>
      </PageHeader>
      <TodayStats
        stats={[
          {
            id: 'today',
            label: 'Appointments',
            value: mine.data ? todays.length : undefined,
            to: vetPath.schedule(),
            icon: <TodayIcon />,
          },
          {
            id: 'requests',
            label: 'Requests',
            value: day.pending?.length,
            to: vetPath.schedule(),
            icon: <RequestsIcon />,
          },
          {
            id: 'messages',
            label: 'Unread',
            value: day.unread,
            to: vetPath.inbox(),
            icon: <InboxIcon />,
          },
          {
            id: 'drafts',
            label: 'Drafts',
            value: day.drafts,
            to: vetPath.billing('draft'),
            icon: <InvoiceIcon />,
          },
        ]}
      />
      <Stack direction="row" className="columns">
        <Stack className="main">
          <SettingsSection id="my-day" title="Schedule">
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
        {day.risksOn && day.risky.length > 0 && (
          <Stack className="side">
            <NoShowsSection risky={day.risky} timeZone={timeZone} />
          </Stack>
        )}
      </Stack>
    </Stack>
  );
}
