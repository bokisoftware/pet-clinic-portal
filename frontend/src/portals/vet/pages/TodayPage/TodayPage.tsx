import './TodayPage.css';
import { QueryView } from '../../../../components/ui/QueryView';
import { useNow } from '../../../../lib/useNow';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { formatCents, DAY_MS, dateIsoIn } from '../../../../lib/format';
import { useAuth } from '../../../../auth/useAuth';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { SettingsSection } from '../../../../components/ui/SettingsSection';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { TodayAppointmentRow } from './TodayAppointmentRow';
import { dateTimeFormat, displayZone } from '../../../../lib/regional';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  confirmAppointmentMutation,
  getClinicOptions,
  listAppointmentsOptions,
  listInvoicesOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { appointmentRisksQuery } from '../../lib/queries';
import { BILLING_PAGE_SIZE } from '../../lib/invoices';
import { startOfDay } from './TodayPage.helpers';
import { vetPath } from '../../../../app/paths';

export function TodayPage() {
  const now = useNow();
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
  const pending = (requested.data ?? []).filter((appointment) => Date.parse(appointment.startsAt) > now);
  const drafts = useQuery(
    listInvoicesOptions({ query: { status: 'draft', page: 1, pageSize: BILLING_PAGE_SIZE } }),
  );
  const confirm = useMutation(confirmAppointmentMutation());
  const today = dateIsoIn(new Date(now).toISOString(), timeZone);
  const todays = (mine.data ?? []).filter(
    (appointment) => dateIsoIn(appointment.startsAt, timeZone) === today,
  );
  const upcoming = (mine.data ?? []).filter(
    (appointment) =>
      Date.parse(appointment.startsAt) > now &&
      (appointment.status === 'requested' || appointment.status === 'confirmed'),
  );
  const risks = useQuery(appointmentRisksQuery(upcoming.map((appointment) => appointment.id)));
  const risky = upcoming
    .map((appointment) => ({ appointment: appointment, risk: risks.data?.get(appointment.id) }))
    .filter((entry) => entry.risk && entry.risk.level !== 'low')
    .sort((first, second) => (second.risk?.probability ?? 0) - (first.risk?.probability ?? 0))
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
          <Button component={RouterLink} to={vetPath.schedule()} variant="outlined">
            Open calendar
          </Button>
        }
      />
      <Stack direction="row" className="columns">
        <Stack className="main">
          <SettingsSection id="my-day" title="Your appointments">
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
          <SettingsSection id="to-confirm" title="Waiting for confirmation">
            {requested.data &&
              (pending.length === 0 ? (
                <EmptyState message="No requests" />
              ) : (
                <List disablePadding className="list" data-testid="requests-list">
                  {pending.slice(0, 8).map((appointment) => (
                    <TodayAppointmentRow
                      key={appointment.id}
                      appointment={appointment}
                      timeZone={timeZone}
                      withDate
                      aside={
                        <Typography variant="caption" className="vet">
                          {appointment.vetDisplayName}
                        </Typography>
                      }
                      action={
                        <Button
                          size="small"
                          variant="outlined"
                          disabled={confirm.isPending}
                          onClick={() => confirm.mutate({ path: { id: appointment.id } })}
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
              (drafts.data.total === 0 ? (
                <EmptyState message="All invoices issued" />
              ) : (
                <Stack className="drafts">
                  {drafts.data.items.slice(0, 5).map((invoice) => (
                    <Stack direction="row" key={invoice.id} className="draft">
                      <Typography variant="body2">{invoice.petName}</Typography>
                      <Typography variant="body2" className="amount">
                        {formatCents(invoice.totalCents, invoice.currency)}
                      </Typography>
                    </Stack>
                  ))}
                  <Link component={RouterLink} to={vetPath.billing('draft')} data-testid="drafts-link">
                    All {drafts.data.total} drafts
                  </Link>
                </Stack>
              ))}
          </SettingsSection>
        </Stack>
      </Stack>
    </Stack>
  );
}
