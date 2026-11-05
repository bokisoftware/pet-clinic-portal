import type { CampaignResponse } from '../../../../api/generated';
import { formatDateTime } from '../../../../lib/format';
import { NOT_SENT } from './CampaignDetailPage.constants';

export function count(value: number): string {
  return value.toLocaleString();
}

export function whenLabel(campaign: CampaignResponse): string {
  if (campaign.sentAt) return `Sent ${formatDateTime(campaign.sentAt)}`;
  if (campaign.scheduledAt) return `Scheduled for ${formatDateTime(campaign.scheduledAt)}`;
  return `Last changed ${formatDateTime(campaign.updatedAt)}`;
}

export function notYet(sent: boolean, message: string): string {
  return sent ? message : NOT_SENT;
}
