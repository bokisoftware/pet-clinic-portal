import { useMutation, useQuery } from '@tanstack/react-query';
import {
  confirmAppointmentMutation,
  getClinicOptions,
  getUnreadConversationCountOptions,
  listAppointmentsOptions,
  listInvoicesOptions,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../../auth/useAuth';
import { DAY_MS, dateIsoIn } from '../../../../lib/format';
import { useAiFeature } from '../../../../lib/useAiFeature';
import { useNow } from '../../../../lib/useNow';
import { BILLING_PAGE_SIZE } from '../../lib/invoices';
import { appointmentRisksQuery } from '../../lib/queries';
import { riskiest, startOfDay } from './TodayPage.helpers';

export function useToday() {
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
  const unread = useQuery(getUnreadConversationCountOptions());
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
  const risksOn = useAiFeature('no_show_risk');
  const risks = useQuery(
    appointmentRisksQuery(
      upcoming.map((appointment) => appointment.id),
      risksOn,
    ),
  );
  return {
    now,
    name: user?.displayName ?? '',
    timeZone,
    mine,
    todays,
    next: todays.find((appointment) => Date.parse(appointment.startsAt) > now),
    pending: requested.data?.filter((appointment) => Date.parse(appointment.startsAt) > now),
    confirm,
    unread: unread.data?.count,
    drafts: drafts.data?.total,
    risksOn,
    risky: riskiest(upcoming, risks.data),
  };
}
