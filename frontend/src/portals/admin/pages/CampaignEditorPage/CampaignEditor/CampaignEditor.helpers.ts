import type { AudienceFilter, CampaignResponse, TestSendResult } from '../../../../../api/generated';
import type { ClinicNameSource, PreviewAudienceQuery } from './CampaignEditor.types';
import type { CampaignFormValues, FieldKey } from '../CampaignEditorPage.types';
import { FIELD_KEYS } from '../CampaignEditorPage.constants';
import { oneOf } from '../../../../../lib/oneOf';
import { toUuid } from '../../../../../lib/ids';
import { AUDIENCE_FIELDS } from './CampaignEditor.constants';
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
  if (audience.ownerUserIds?.length) query.ownerUserIds = audience.ownerUserIds;
  return query;
}

export function errorKeyOf(key: string): FieldKey | undefined {
  if (key === 'inApp' || key === 'email') return 'channels';
  if (AUDIENCE_FIELDS.includes(key)) return 'audience';
  return oneOf(FIELD_KEYS, key);
}

export function initialClinicOf(
  admin: boolean,
  clinicParam: string | null,
  ownClinic: string | null | undefined,
): string {
  if (!admin) return ownClinic ?? '';
  return clinicParam ? toUuid(clinicParam) : '';
}

export function saveLabelOf(isNew: boolean, saving: boolean): string {
  if (isNew) return 'Save draft';
  return saving ? 'Saving' : 'Save';
}

export function clinicNameOf({
  admin,
  clinics,
  clinicId,
  campaignClinic,
  ownClinic,
}: ClinicNameSource): string {
  if (!admin) return ownClinic ?? 'Your clinic';
  return clinics?.find((clinic) => clinic.id === clinicId)?.name ?? campaignClinic ?? 'Your clinic';
}

export function titleOf(values: CampaignFormValues, campaign: CampaignResponse | undefined): string {
  if (!campaign) return 'New campaign';
  return values.name.trim() || campaign.name || 'Campaign';
}
