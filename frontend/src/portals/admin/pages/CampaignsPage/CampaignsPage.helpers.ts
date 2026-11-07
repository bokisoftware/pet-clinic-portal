import type { CampaignResponse } from '../../../../api/generated';
import type { Rates, RateName } from './CampaignsPage.types';
import { ratio, formatRate } from '../../../../lib/campaigns';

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
