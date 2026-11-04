import './TodayPage.css';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { formatCents } from '../../../../lib/format';
import { DAY_MS, dateIsoIn } from '../../../../lib/format';
import { useAuth } from '../../../../auth/useAuth';
import { EmptyState } from '../../../../components/EmptyState';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { SettingsSection } from '../../../../components/SettingsSection';
import { StatusDot } from '../../../../components/StatusDot';
import { TodayAppointmentRow } from './TodayAppointmentRow';
import { dateTimeFormat, displayZone } from '../../../../lib/regional';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  confirmAppointmentMutation,
  getClinicOptions,
  listAppointmentsOptions,
} from '../../../../api/generated/portal/@tanstack/react-query.gen';
import { listInvoicesOptions } from '../../../../api/generated/billing/@tanstack/react-query.gen';
import { appointmentRisksQuery } from '../../lib/queries';
import { BILLING_PAGE_SIZE } from '../../lib/invoices';

function startOfDay(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function TodayPage() {
  const { user } = useAuth();
  const clinicSlug = user?.clinicSlug ?? '';
  const clinic = useQuery({
    ...getClinicOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  const timeZone = clinic.data?.timezone;
  const dayStart = startOfDay();
  const weekAhead = new Date(dayStart.getTime() + 8 * DAY_MS).toISOString();
  const mine = useQuery(
    listAppointmentsOptions({
      query: { mine: true, from: new Date(dayStart.getTime() - DAY_MS).toISOString(), to: weekAhead },
    }),
  );
  const requested = useQuery(
    listAppointmentsOptions({ query: { status: 'requested', from: dayStart.toISOString(), to: weekAhead } }),
  );
  const pending = (requested.data ?? []).filter((a) => Date.parse(a.startsAt) > Date.now());
  const drafts = useQuery(
    listInvoicesOptions({ query: { status: 'draft', page: 1, pageSize: BILLING_PAGE_SIZE } }),
  );
  const confirm = useMutation(confirmAppointmentMutation());
  const today = dateIsoIn(new Date().toISOString(), timeZone);
  const todays = (mine.data ?? []).filter((a) => dateIsoIn(a.startsAt, timeZone) === today);
  const upcoming = (mine.data ?? []).filter(
    (a) => Date.parse(a.startsAt) > Date.now() && (a.status === 'requested' || a.status === 'confirmed'),
  );
  const risks = useQuery(appointmentRisksQuery(upcoming.map((a) => a.id)));
  const risky = upcoming
    .map((a) => ({ appointment: a, risk: risks.data?.get(a.id) }))
    .filter((entry) => entry.risk && entry.risk.level !== 'low')
    .sort((a, b) => (b.risk?.probability ?? 0) - (a.risk?.probability ?? 0))
    .slice(0, 6);
  const title = dateTimeFormat({
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: displayZone(timeZone),
  }).format(new Date());

  return (
    <Stack className="today-page" data-testid="today-page">
      <PageHeader
        title={title}
        actions={
          <Button component={RouterLink} to="/clinic/schedule" variant="outlined">
            Open calendar
          </Button>
        }
      />
      <Stack direction="row" className="columns">
        <Stack className="main">
          <SettingsSection id="my-day" title="Your appointments">
            {mine.isPending && <LoadingState label="Loading your day" />}
            {mine.isError && (
              <ErrorState message="Your day could not be loaded." onRetry={() => void mine.refetch()} />
            )}
            {mine.data &&
              (todays.length === 0 ? (
                <EmptyState message="Nothing booked today" />
              ) : (
                <List disablePadding className="list" data-testid="today-list">
                  {todays.map((a) => (
                    <TodayAppointmentRow key={a.id} appointment={a} timeZone={timeZone} />
                  ))}
                </List>
              ))}
          </SettingsSection>
          <SettingsSection id="to-confirm" title="Waiting for confirmation">
            {requested.data &&
              (pending.length === 0 ? (
                <EmptyState message="No requests" />
              ) : (
                <List disablePadding className="list" data-testid="requests-list">
                  {pending.slice(0, 8).map((a) => (
                    <TodayAppointmentRow
                      key={a.id}
                      appointment={a}
                      timeZone={timeZone}
                      withDate
                      aside={
                        <Typography variant="caption" className="vet">
                          {a.vetDisplayName}
                        </Typography>
                      }
                      action={
                        <Button
                          size="small"
                          variant="outlined"
                          disabled={confirm.isPending}
                          onClick={() => confirm.mutate({ path: { id: a.id } })}
                          data-testid="quick-confirm-button"
                        >
                          Confirm
                        </Button>
                      }
                    />
                  ))}
                </List>
              ))}
          </SettingsSection>
        </Stack>
        <Stack className="side">
          <SettingsSection id="no-shows" title="Likely no-shows">
            {risky.length === 0 ? (
              <EmptyState message="None this week" />
            ) : (
              <List disablePadding className="list" data-testid="risk-list">
                {risky.map(({ appointment, risk }) => (
                  <TodayAppointmentRow
                    key={appointment.id}
                    appointment={appointment}
                    timeZone={timeZone}
                    withDate
                    aside={
                      <StatusDot
                        label={`${Math.round((risk?.probability ?? 0) * 100)}%`}
                        tone={risk?.level === 'high' ? 'error' : 'warning'}
                      />
                    }
                  />
                ))}
              </List>
            )}
          </SettingsSection>
          <SettingsSection id="drafts" title="Invoices to issue">
            {drafts.data &&
              (Number(drafts.data.total) === 0 ? (
                <EmptyState message="All invoices issued" />
              ) : (
                <Stack className="drafts">
                  {drafts.data.items.slice(0, 5).map((invoice) => (
                    <Stack direction="row" key={invoice.id} className="draft">
                      <Typography variant="body2">{invoice.petName}</Typography>
                      <Typography variant="body2" className="amount">
                        {formatCents(Number(invoice.totalCents), invoice.currency)}
                      </Typography>
                    </Stack>
                  ))}
                  <Link component={RouterLink} to="/clinic/billing?status=draft" data-testid="drafts-link">
                    All {Number(drafts.data.total)} drafts
                  </Link>
                </Stack>
              ))}
          </SettingsSection>
        </Stack>
      </Stack>
    </Stack>
  );
}
