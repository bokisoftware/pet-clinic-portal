import type { CampaignResponse } from '../../../../api/generated';
import type { Rates, RateName } from './CampaignsPage.types';
import { ratio, formatRate } from '../../../../lib/campaigns';

export function when(campaign: CampaignResponse): string {
  return campaign.sentAt ?? campaign.scheduledAt ?? campaign.updatedAt;
}

export function rates(campaign: CampaignResponse): Rates {
  const people = campaign.summary.people;
  const recipients = Number(people.recipients);
  return {
    delivered: Number(people.delivered),
    opened: ratio(Number(people.opened), recipients),
    clicked: ratio(Number(people.clicked), recipients),
  };
}

export function rateText(campaign: CampaignResponse, key: RateName): string {
  const r = rates(campaign);
  return r.delivered > 0 ? formatRate(r[key]) : '–';
}
