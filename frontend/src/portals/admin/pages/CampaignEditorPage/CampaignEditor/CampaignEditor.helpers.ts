import type { AudienceFilter, TestSendResult } from '../../../../../api/generated';
import type { PreviewAudienceQuery } from './CampaignEditor.types';
import { formatDateTime } from '../../../../../lib/format';

export function testNotice(result: TestSendResult): string {
  if (result.email && result.inApp) return `Test sent to ${result.email} and to your notifications`;
  if (result.email) return `Test sent to ${result.email}`;
  if (result.inApp) return 'Test sent to your notifications';
  return 'Nothing was sent: your account has no email address.';
}

export function sendMessage(count: number, when: string | null): string {
  const owners = `${count} ${count === 1 ? 'pet owner' : 'pet owners'}`;
  const at = when ? new Date(when) : null;
  return at && !Number.isNaN(at.getTime())
    ? `It goes to ${owners} on ${formatDateTime(at.toISOString())}.`
    : `It goes to ${owners}.`;
}

export function audienceQuery(clinicId: string, audience: AudienceFilter): PreviewAudienceQuery {
  const query: PreviewAudienceQuery = { clinicId };
  if (audience.species) query.species = audience.species;
  if (typeof audience.vaccinationDue === 'boolean') query.vaccinationDue = audience.vaccinationDue;
  if (typeof audience.noVisitForMonths === 'number') query.noVisitForMonths = audience.noVisitForMonths;
  if (typeof audience.upcomingAppointment === 'boolean')
    query.upcomingAppointment = audience.upcomingAppointment;
  return query;
}

export function noticeOf(state: unknown): string | null {
  return typeof state === 'object' && state !== null && 'notice' in state && typeof state.notice === 'string'
    ? state.notice
    : null;
}
