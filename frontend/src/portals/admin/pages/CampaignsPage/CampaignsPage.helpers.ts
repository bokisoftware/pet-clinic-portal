import type { CampaignResponse } from '../../../../api/generated';
import type { Rates, RateName } from './CampaignsPage.types';
import { ratio, formatRate } from '../../../../lib/campaigns';
import { formatDate } from '../../../../lib/format';

export function when(campaign: CampaignResponse): string {
  return campaign.sentAt ?? campaign.scheduledAt ?? campaign.updatedAt;
}

export function rates(campaign: CampaignResponse): Rates {
  const people = campaign.summary.people;
  const recipients = people.recipients;
  return {
    delivered: people.delivered,
    opened: ratio(people.opened, recipients),
    clicked: ratio(people.clicked, recipients),
  };
}

export function rateText(campaign: CampaignResponse, key: RateName): string {
  const shares = rates(campaign);
  return shares.delivered > 0 ? formatRate(shares[key]) : '–';
}

export function cardLine(campaign: CampaignResponse, admin: boolean): string {
  const engagement =
    rates(campaign).delivered > 0
      ? `${rateText(campaign, 'opened')} opened · ${rateText(campaign, 'clicked')} clicked`
      : null;
  return [
    admin ? campaign.clinicName : null,
    formatDate(when(campaign)),
    `${campaign.summary.recipients} recipients`,
    engagement,
  ]
    .filter(Boolean)
    .join(' · ');
}
